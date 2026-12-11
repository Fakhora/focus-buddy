// Server-side authentication: scrypt password hashing + signed, HttpOnly,
// 20-hour cookie sessions. No password or secret ever reaches the browser.
import {
  createHmac, createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual,
} from 'node:crypto';
import { db, now, transaction } from './db.js';
import { COOKIE_NAME, IS_PRODUCTION, SESSION_TTL_MS } from './config.js';
import { getSessionSecret } from './secret.js';

export function uuid() { return randomUUID(); }

export function hashSecret(secret, salt) {
  return scryptSync(secret, salt, 64).toString('hex');
}

export function newSalt() { return randomBytes(16).toString('hex'); }

export function makeRecoveryCode() {
  const block = () => randomBytes(2).toString('hex').toUpperCase();
  return `FB-${block()}-${block()}-${block()}`;
}

export function makeAdminInviteCode() {
  const block = () => randomBytes(3).toString('hex').toUpperCase();
  return `FBA-${block()}-${block()}`;
}

export function normalizeCode(code) {
  return String(code || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function safeEqualHex(a, b) {
  const left = Buffer.from(String(a || ''), 'hex');
  const right = Buffer.from(String(b || ''), 'hex');
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}

export function signToken(token) {
  return createHmac('sha256', getSessionSecret()).update(token).digest('hex');
}

export function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function createSession(res, userId) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = now() + SESSION_TTL_MS;
  db.prepare('INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(tokenHash(token), userId, expiresAt, now());
  // Secure in production (HTTPS); SameSite=Lax works with the Vite dev proxy.
  const secure = IS_PRODUCTION ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}.${signToken(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure}`);
  return expiresAt;
}

export function destroySession(req, res) {
  const token = readToken(req);
  if (token) db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(tokenHash(token));
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${IS_PRODUCTION ? '; Secure' : ''}`);
}

function readToken(req) {
  const header = req.headers.cookie || '';
  const pair = header.split(';').map((p) => p.trim()).find((p) => p.startsWith(`${COOKIE_NAME}=`));
  if (!pair) return null;
  const raw = pair.slice(COOKIE_NAME.length + 1);
  const [token, signature] = raw.split('.');
  if (!token || !signature || !safeEqualHex(signature, signToken(token))) return null;
  return token;
}

export function currentUser(req) {
  const token = readToken(req);
  if (!token) return null;
  const row = db.prepare(`
    SELECT u.id, u.email, u.display_name AS displayName, u.username, u.role, u.onboarded,
           u.current_subject AS currentSubject, u.anonymous_in_rooms AS anonymousInRooms,
           s.expires_at AS expiresAt
    FROM auth_sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(tokenHash(token));
  if (!row) return null;
  if (row.expiresAt <= now()) {
    db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(tokenHash(token));
    return null;
  }
  return {
    id: row.id, email: row.email, displayName: row.displayName, username: row.username || '', role: row.role,
    onboarded: !!row.onboarded, currentSubject: row.currentSubject || '',
    anonymousInRooms: !!row.anonymousInRooms, expiresAt: row.expiresAt,
  };
}

export function isAdmin(user) { return !!user && user.role === 'admin'; }

/**
 * Server-controlled administrator provisioning. A one-time invite is created by
 * an operator on the server (see scripts/admin-cli.js) and can only be claimed
 * by an already-registered account with the exact invited email address.
 * The email alone never grants anything.
 */
export function createAdminInvite(email, createdBy = null, ttlMs = 24 * 60 * 60 * 1000) {
  const mail = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) throw new Error('Enter a valid email address.');
  const code = makeAdminInviteCode();
  const salt = newSalt();
  db.prepare(`INSERT INTO admin_invites (email, code_hash, salt, created_by, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .run(mail, hashSecret(normalizeCode(code), salt), salt, createdBy, now(), now() + ttlMs);
  return { email: mail, code };
}

export function claimAdminInvite(user, code) {
  const normalized = normalizeCode(code);
  if (!/^FBA-[0-9A-F]{6}-[0-9A-F]{6}$/.test(normalized)) return { ok: false, status: 400, error: 'That invitation code is not valid.' };
  const invite = db.prepare(`SELECT * FROM admin_invites WHERE email = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1`)
    .get(String(user.email || '').toLowerCase());
  if (!invite || invite.expires_at <= now()) return { ok: false, status: 403, error: 'No active administrator invitation exists for this account.' };
  if (!safeEqualHex(hashSecret(normalized, invite.salt), invite.code_hash)) return { ok: false, status: 403, error: 'That invitation code is not valid.' };
  const priorClaim = db.prepare('SELECT * FROM admin_claims WHERE email = ?').get(String(user.email).toLowerCase());
  if (priorClaim && priorClaim.user_id !== user.id) return { ok: false, status: 409, error: 'This identity has already claimed administrator access.' };
  transaction(() => {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run('admin', user.id);
    db.prepare('UPDATE admin_invites SET consumed_by = ?, consumed_at = ? WHERE id = ?').run(user.id, now(), invite.id);
    db.prepare(`INSERT INTO admin_claims (email, user_id, claimed_at) VALUES (?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET user_id = excluded.user_id, claimed_at = excluded.claimed_at`)
      .run(String(user.email).toLowerCase(), user.id, now());
  });
  return { ok: true, status: 200 };
}

export function purgeExpiredSessions() {
  db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(now());
}

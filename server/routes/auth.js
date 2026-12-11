// Real authentication endpoints. Passwords are hashed server-side with scrypt;
// only a signed HttpOnly cookie is returned to the browser.
import { db, generateUsername, normalizeUsername, now } from '../db.js';
import {
  createSession, destroySession, hashSecret, makeRecoveryCode, newSalt,
  normalizeCode, safeEqualHex, uuid,
} from '../auth.js';
import { clientKey, email as validEmail, fail, json, password as validPassword, rateLimit, readBody, text } from '../util.js';
import { ANIMAL_IDS, CHARACTER_TYPES, DRINK_IDS, SNACK_IDS, THEME_PALETTES, grantPersonalizationChoices } from '../profile-data.js';

function publicUser(user) {
  return {
    id: user.id, email: user.email, username: user.username ?? '',
    displayName: user.displayName ?? user.display_name, role: user.role, onboarded: !!user.onboarded,
  };
}

const animals = ANIMAL_IDS;
const characterTypes = CHARACTER_TYPES;
const drinks = DRINK_IDS;
const snacks = SNACK_IDS;
const palettes = THEME_PALETTES;
const oneOf = (value, allowed, fallback) => allowed.includes(value) ? value : fallback;

export async function handleAuth(req, res, path, user) {
  const method = req.method || 'GET';

  if (path === '/api/auth/me' && method === 'GET') {
    return json(res, 200, { user: user ? publicUser(user) : null, expiresAt: user?.expiresAt ?? null });
  }

  if (path === '/api/auth/signup' && method === 'POST') {
    if (!rateLimit(clientKey(req, 'signup'), 60, 60_000)) return fail(res, 429, 'Too many attempts. Try again in a minute.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const mail = validEmail(body.email);
    const pass = validPassword(body.password);
    const name = text(body.displayName, 40);
    if (!mail || !pass || !name) return fail(res, 400, 'Enter a valid email, a display name and a password of at least 8 characters.');
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(mail)) return fail(res, 409, 'An account with that email already exists.');
    const requestedUsername = body.username ? normalizeUsername(body.username) : null;
    if (body.username && !requestedUsername) return fail(res, 400, 'Choose a handle of 3–24 letters, numbers, dots or underscores.');
    if (requestedUsername && db.prepare('SELECT 1 FROM users WHERE username = ? COLLATE NOCASE').get(requestedUsername)) {
      return fail(res, 409, 'That handle is already taken.');
    }

    const salt = newSalt();
    const code = makeRecoveryCode();
    const id = uuid();
    const username = requestedUsername || generateUsername(mail.split('@')[0] || name, id);
    // Signup choices are validated and persisted here; a stale browser cache
    // cannot replace them with defaults on the next render.
    const personalization = {
      // Empty is a real value: a missing character choice is never guessed.
      characterType: oneOf(body.characterType, characterTypes, ''),
      companionAnimal: oneOf(body.companionAnimal, animals, 'cat'),
      drink: oneOf(body.drink, drinks, 'tea'),
      snack: oneOf(body.snack, snacks, 'biscuits'),
      themePalette: oneOf(body.themePalette, palettes, 'freshTeal'),
      personalizationChosen: true,
    };
    // Role is ALWAYS 'user'. Administrator access requires a server-issued,
    // one-time invitation claimed by the verified account holder.
    db.prepare(`INSERT INTO users
      (id, email, username, display_name, password_hash, salt, recovery_hash, recovery_used, role, onboarded, profile_json, settings_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'user', 0, ?, ?, ?)`)
      .run(id, mail, username, name, hashSecret(pass, salt), salt, hashSecret(normalizeCode(code), salt),
        JSON.stringify({
          username, bio: '', displayName: name, fullName: '', optionalRealName: '', university: '', department: '',
          academicYear: '', profilePicture: '', preferredTitle: '', college: 'other', customCollege: '',
          address: 'neutral', addressStyle: 'auto', language: 'ar', personality: 'adaptive',
          nicknamesEnabled: true,
        }), JSON.stringify(personalization), now());
    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    // A signup snack/drink is an explicit personalization choice. Persist it as
    // owned so later reward requirements never take away that chosen item.
    grantPersonalizationChoices(id, personalization, 'signup');
    const expiresAt = createSession(res, id);
    return json(res, 201, { user: publicUser(created), expiresAt, recoveryCode: code });
  }

  if (path === '/api/auth/login' && method === 'POST') {
    if (!rateLimit(clientKey(req, 'login'), 60, 60_000)) return fail(res, 429, 'Too many attempts. Try again in a minute.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const mail = validEmail(body.email);
    const pass = validPassword(body.password);
    if (!mail || !pass) return fail(res, 400, 'Enter a valid email and password.');
    const found = db.prepare('SELECT * FROM users WHERE email = ?').get(mail);
    // Compare against a dummy hash when the account is absent to reduce user enumeration.
    const salt = found?.salt || '00000000000000000000000000000000';
    const expected = found?.password_hash || hashSecret('not-a-real-password', salt);
    if (!found || !safeEqualHex(hashSecret(pass, salt), expected)) return fail(res, 401, 'Incorrect email or password.');
    const expiresAt = createSession(res, found.id);
    return json(res, 200, { user: publicUser(found), expiresAt });
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    destroySession(req, res);
    return json(res, 200, { ok: true });
  }

  if (path === '/api/auth/reset' && method === 'POST') {
    if (!rateLimit(clientKey(req, 'reset'), 60, 60_000)) return fail(res, 429, 'Too many attempts. Try again in a minute.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const mail = validEmail(body.email);
    const code = normalizeCode(body.code);
    const pass = validPassword(body.password);
    if (!mail || !pass || !/^FB-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/.test(code)) {
      return fail(res, 400, 'Enter your email, recovery code and a new password of at least 8 characters.');
    }
    const found = db.prepare('SELECT * FROM users WHERE email = ?').get(mail);
    if (!found || found.recovery_used || !safeEqualHex(hashSecret(code, found.salt), found.recovery_hash)) {
      return fail(res, 400, 'That recovery code is not valid or was already used.');
    }
    db.prepare('UPDATE users SET password_hash = ?, recovery_used = 1 WHERE id = ?')
      .run(hashSecret(pass, found.salt), found.id);
    db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(found.id);
    return json(res, 200, { ok: true });
  }

  if (path === '/api/auth/password' && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const current = validPassword(body.currentPassword);
    const next = validPassword(body.newPassword);
    if (!current || !next) return fail(res, 400, 'Passwords must be at least 8 characters.');
    const found = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    if (!found || !safeEqualHex(hashSecret(current, found.salt), found.password_hash)) return fail(res, 401, 'Current password is incorrect.');
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashSecret(next, found.salt), found.id);
    db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(found.id);
    destroySession(req, res);
    return json(res, 200, { ok: true, loggedOut: true });
  }

  if (path === '/api/auth/onboarded' && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    db.prepare('UPDATE users SET onboarded = 1 WHERE id = ?').run(user.id);
    return json(res, 200, { ok: true });
  }

  if (path === '/api/auth/account' && method === 'DELETE') {
    if (!user) return fail(res, 401, 'Log in first.');
    db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
    destroySession(req, res);
    return json(res, 200, { ok: true });
  }

  return false;
}

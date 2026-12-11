// Stable session-signing secret.
//
// On a serverless platform every instance starts in a fresh, read-only
// filesystem, so the old per-machine `server/data/.session-secret` file cannot
// be used. The secret is therefore stored in the database itself (app_meta),
// which is shared by every instance and survives restarts and cold boots.
// An explicit SESSION_SECRET environment variable always wins.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from './config.js';
import { db } from './db.js';

const SECRET_KEY = 'session_secret';
let cached = null;

function readStoredSecret() {
  const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get(SECRET_KEY);
  return row?.value || '';
}

function persistSecret(secret) {
  // INSERT OR IGNORE makes the first writer win when two cold instances boot at
  // the same time; both then read the same stored value.
  db.prepare('INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)').run(SECRET_KEY, secret);
  return readStoredSecret() || secret;
}

function legacyFileSecret() {
  try {
    const path = join(DATA_DIR, '.session-secret');
    return existsSync(path) ? readFileSync(path, 'utf8').trim() : '';
  } catch {
    return '';
  }
}

export function getSessionSecret() {
  if (cached) return cached;
  const fromEnv = String(process.env.SESSION_SECRET || '').trim();
  if (fromEnv) {
    cached = fromEnv;
    return cached;
  }
  const stored = readStoredSecret();
  if (stored) {
    cached = stored;
    return cached;
  }
  // Import a previously generated local secret so existing dev sessions keep
  // working after this upgrade. On serverless the file simply does not exist.
  cached = persistSecret(legacyFileSecret() || randomBytes(48).toString('hex'));
  return cached;
}

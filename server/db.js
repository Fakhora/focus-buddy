// SQLite persistence for the real backend. The connection itself lives in
// sqlite.js, which selects a local SQLite file in development and a hosted
// libSQL/Turso database on serverless production. The schema and SQL below are
// identical for both engines. All migrations are additive and safe to apply to
// an existing database.
import { IS_REMOTE_DB, db } from './sqlite.js';

export { db };

if (!IS_REMOTE_DB) {
  try { db.exec('PRAGMA journal_mode = WAL'); } catch { /* not supported by the active engine */ }
}
try { db.exec('PRAGMA foreign_keys = ON'); } catch { /* enforced by SQLite/libSQL defaults */ }

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  username TEXT COLLATE NOCASE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  recovery_hash TEXT NOT NULL,
  recovery_used INTEGER NOT NULL DEFAULT 0,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  current_subject TEXT NOT NULL DEFAULT '',
  anonymous_in_rooms INTEGER NOT NULL DEFAULT 0,
  onboarded INTEGER NOT NULL DEFAULT 0,
  settings_json TEXT NOT NULL DEFAULT '{}',
  profile_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_user_idx ON auth_sessions(user_id);

-- One-time administrator invitations. Only the server can create or consume one.
CREATE TABLE IF NOT EXISTS admin_invites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL COLLATE NOCASE,
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_by TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  consumed_at INTEGER
);
CREATE INDEX IF NOT EXISTS admin_invites_email_idx ON admin_invites(email, consumed_at);

-- An email identity can claim administrator exactly once, even after deletion.
CREATE TABLE IF NOT EXISTS admin_claims (
  email TEXT PRIMARY KEY COLLATE NOCASE,
  user_id TEXT,
  claimed_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS study_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  local_id TEXT,
  subject TEXT NOT NULL,
  goal TEXT NOT NULL DEFAULT '',
  planned_start INTEGER NOT NULL,
  planned_end INTEGER NOT NULL,
  actual_start INTEGER,
  actual_end INTEGER,
  study_mode TEXT NOT NULL DEFAULT 'screen',
  status TEXT NOT NULL DEFAULT 'completed',
  extension_minutes INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  abandoned INTEGER NOT NULL DEFAULT 0,
  actual_duration_ms INTEGER NOT NULL DEFAULT 0,
  break_ms INTEGER NOT NULL DEFAULT 0,
  pause_started_at INTEGER,
  end_prompted_at INTEGER,
  progress_percent INTEGER NOT NULL DEFAULT 0,
  task_total INTEGER NOT NULL DEFAULT 0,
  task_done INTEGER NOT NULL DEFAULT 0,
  celebration_shown INTEGER NOT NULL DEFAULT 0,
  encouragement_milestone INTEGER NOT NULL DEFAULT 0,
  chase_milestone INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS study_sessions_user_idx ON study_sessions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES study_sessions(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  completed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  completed_at INTEGER
);
CREATE INDEX IF NOT EXISTS tasks_user_idx ON tasks(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS tasks_session_idx ON tasks(session_id);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL COLLATE NOCASE,
  host_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  capacity INTEGER NOT NULL DEFAULT 50 CHECK (capacity BETWEEN 2 AND 200),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','private')),
  created_at INTEGER NOT NULL,
  closed_at INTEGER
);
CREATE INDEX IF NOT EXISTS rooms_subject_idx ON rooms(subject, closed_at);

CREATE TABLE IF NOT EXISTS room_members (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  joined_at INTEGER NOT NULL,
  left_at INTEGER,
  PRIMARY KEY (room_id, user_id)
);
CREATE INDEX IF NOT EXISTS room_members_user_idx ON room_members(user_id, left_at);

CREATE TABLE IF NOT EXISTS room_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('join','leave')),
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS room_events_room_idx ON room_events(room_id, at);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  body TEXT NOT NULL,
  client_message_id TEXT,
  at INTEGER NOT NULL,
  flagged INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS messages_room_idx ON messages(room_id, at);
-- The client-id uniqueness index is created in the additive migration below so
-- existing databases gain the column before the index references it.

CREATE TABLE IF NOT EXISTS room_join_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  decided_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  decided_at INTEGER
);
CREATE INDEX IF NOT EXISTS room_join_requests_room_idx ON room_join_requests(room_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS room_join_requests_pending_idx ON room_join_requests(room_id, user_id) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS room_presence (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_seen INTEGER NOT NULL,
  PRIMARY KEY (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS room_mutes (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  muted_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (room_id, muted_by, target_id)
);

CREATE TABLE IF NOT EXISTS blocks (
  blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  UNIQUE (reporter_id, message_id)
);

CREATE TABLE IF NOT EXISTS user_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  context TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  UNIQUE (reporter_id, target_id, context)
);

CREATE TABLE IF NOT EXISTS follows (
  follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followed_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (follower_id, followed_id),
  CHECK (follower_id <> followed_id)
);
CREATE INDEX IF NOT EXISTS follows_followed_idx ON follows(followed_id);

CREATE TABLE IF NOT EXISTS follow_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','cancelled')),
  created_at INTEGER NOT NULL,
  responded_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS follow_requests_pending_idx ON follow_requests(requester_id, target_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS follow_requests_target_idx ON follow_requests(target_id, status);

CREATE TABLE IF NOT EXISTS friend_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','cancelled')),
  created_at INTEGER NOT NULL,
  responded_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS friend_requests_pending_idx ON friend_requests(sender_id, recipient_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS friend_requests_recipient_idx ON friend_requests(recipient_id, status);

CREATE TABLE IF NOT EXISTS friendships (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  friend_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, friend_id),
  CHECK (user_id <> friend_id)
);

CREATE TABLE IF NOT EXISTS dm_threads (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  UNIQUE (user_a, user_b),
  CHECK (user_a < user_b)
);

CREATE TABLE IF NOT EXISTS dm_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id TEXT NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX IF NOT EXISTS dm_messages_thread_idx ON dm_messages(thread_id, at);

CREATE TABLE IF NOT EXISTS study_invites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  room_id TEXT REFERENCES rooms(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  created_at INTEGER NOT NULL,
  responded_at INTEGER
);
CREATE INDEX IF NOT EXISTS study_invites_recipient_idx ON study_invites(recipient_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS study_invites_pending_idx ON study_invites(sender_id, recipient_id, subject, COALESCE(room_id, '')) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  href TEXT NOT NULL DEFAULT '/friends',
  dedupe_key TEXT NOT NULL,
  at INTEGER NOT NULL,
  read_at INTEGER,
  UNIQUE (user_id, dedupe_key)
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id, read_at, at DESC);

CREATE TABLE IF NOT EXISTS presence (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  started_at INTEGER,
  last_seen INTEGER NOT NULL,
  visible INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reward_actions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  reward TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','approved','rejected','postponed','delivered')),
  decided_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  decided_at INTEGER,
  delivered_at INTEGER,
  delivered_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  delivery_note TEXT NOT NULL DEFAULT ''
);
`);

// Additive migrations for databases created by earlier revisions. Each is
// individually tolerated so applying this file twice is harmless.
const migrations = [
  `ALTER TABLE users ADD COLUMN username TEXT COLLATE NOCASE`,
  `ALTER TABLE rooms ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public'`,
  `ALTER TABLE messages ADD COLUMN client_message_id TEXT`,
  `ALTER TABLE users ADD COLUMN current_subject TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN anonymous_in_rooms INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN leaderboard_visible INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE users ADD COLUMN discoverable INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN last_active_at INTEGER`,
  `ALTER TABLE users ADD COLUMN settings_json TEXT NOT NULL DEFAULT '{}'`,
  `ALTER TABLE users ADD COLUMN profile_json TEXT NOT NULL DEFAULT '{}'`,
  `ALTER TABLE study_sessions ADD COLUMN local_id TEXT`,
  `ALTER TABLE study_sessions ADD COLUMN abandoned INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE study_sessions ADD COLUMN actual_duration_ms INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE study_sessions ADD COLUMN break_ms INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE study_sessions ADD COLUMN pause_started_at INTEGER`,
  `ALTER TABLE study_sessions ADD COLUMN end_prompted_at INTEGER`,
  `ALTER TABLE study_sessions ADD COLUMN progress_percent INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE study_sessions ADD COLUMN task_total INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE study_sessions ADD COLUMN task_done INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE study_sessions ADD COLUMN celebration_shown INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE study_sessions ADD COLUMN encouragement_milestone INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE study_sessions ADD COLUMN chase_milestone INTEGER NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS follow_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','cancelled')),
    created_at INTEGER NOT NULL,
    responded_at INTEGER
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS follow_requests_pending_idx ON follow_requests(requester_id, target_id) WHERE status = 'pending'`,
  `CREATE UNIQUE INDEX IF NOT EXISTS users_username_idx ON users(username) WHERE username IS NOT NULL`,
  `CREATE UNIQUE INDEX IF NOT EXISTS messages_client_id_idx ON messages(room_id, user_id, client_message_id) WHERE client_message_id IS NOT NULL`,
  `CREATE UNIQUE INDEX IF NOT EXISTS room_join_requests_pending_idx ON room_join_requests(room_id, user_id) WHERE status = 'pending'`,
  `CREATE UNIQUE INDEX IF NOT EXISTS study_invites_pending_idx ON study_invites(sender_id, recipient_id, subject, COALESCE(room_id, '')) WHERE status = 'pending'`,
  `CREATE TABLE IF NOT EXISTS room_presence (
    room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_seen INTEGER NOT NULL,
    PRIMARY KEY (room_id, user_id)
  )`,
  `ALTER TABLE reward_actions ADD COLUMN delivered_at INTEGER`,
  `ALTER TABLE reward_actions ADD COLUMN delivered_by TEXT`,
  `ALTER TABLE reward_actions ADD COLUMN delivery_note TEXT NOT NULL DEFAULT ''`,
  // Additive optimistic-concurrency marker for preference writes. Existing rows
  // start at 0; nothing is rewritten or cleared by this migration.
  `ALTER TABLE users ADD COLUMN preferences_rev INTEGER NOT NULL DEFAULT 0`,
  // Lifetime-hour reward engine. New accounts use the hourly schedule from the
  // start; rows that existed before this migration are seeded once from their
  // legacy session unlocks, so nobody loses a cosmetic they already earned.
  `ALTER TABLE users ADD COLUMN rewards_seeded INTEGER NOT NULL DEFAULT 1`,
  `CREATE TABLE IF NOT EXISTS reward_unlocks (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_key TEXT NOT NULL,
    category TEXT NOT NULL,
    unlocked_at INTEGER NOT NULL,
    source TEXT NOT NULL DEFAULT 'hours',
    PRIMARY KEY (user_id, item_key)
  )`,
  `CREATE INDEX IF NOT EXISTS reward_unlocks_user_idx ON reward_unlocks(user_id, category)`,
  // Achievement badges are persisted once earned, so a later missed streak day
  // never removes a badge or re-locks an achievement-gated reward.
  `CREATE TABLE IF NOT EXISTS user_achievements (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    achievement_id TEXT NOT NULL,
    earned_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, achievement_id)
  )`,
  `CREATE INDEX IF NOT EXISTS user_achievements_user_idx ON user_achievements(user_id)`,
  `CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
];
for (const sql of migrations) {
  try { db.exec(sql); } catch { /* column already present */ }
}
try { db.exec('CREATE UNIQUE INDEX IF NOT EXISTS study_sessions_local_id_idx ON study_sessions(user_id, local_id) WHERE local_id IS NOT NULL'); } catch { /* older SQLite */ }

// One-time marker: every account that already existed when this revision first
// started keeps its legacy unlocks. Accounts created afterwards are never
// seeded, so the hourly schedule applies to them from zero.
try {
  const marker = db.prepare("SELECT value FROM app_meta WHERE key = 'rewards_v2'").get();
  if (!marker) {
    db.prepare('UPDATE users SET rewards_seeded = 0').run();
    db.prepare("INSERT INTO app_meta(key, value) VALUES ('rewards_v2', '1')").run();
  }
} catch { /* app_meta unavailable: new accounts still default to seeded */ }

// One-time v3 marker. World furniture/decor used to be free (zero hours). When
// the progressive catalogue first runs, every account that already existed
// keeps those items as owned, even if its own history has not earned them yet.
// Accounts created afterwards start with only the documented starter set.
try {
  const marker = db.prepare("SELECT value FROM app_meta WHERE key = 'rewards_v3'").get();
  if (!marker) {
    const previouslyFree = [
      ['furniture', 'bookshelf'], ['furniture', 'lamp'],
      ['decor', 'stars'], ['decor', 'moon'], ['decor', 'garden'],
    ];
    const users = db.prepare('SELECT id FROM users').all();
    const insert = db.prepare(`INSERT OR IGNORE INTO reward_unlocks
      (user_id, item_key, category, unlocked_at, source) VALUES (?, ?, ?, ?, 'preserved')`);
    const stamp = Date.now();
    for (const user of users) {
      for (const [category, id] of previouslyFree) {
        insert.run(user.id, `${category}:${id}`, category, stamp);
      }
    }
    db.prepare("INSERT INTO app_meta(key, value) VALUES ('rewards_v3', '1')").run();
  }
} catch { /* app_meta unavailable: existing unlocks are still preserved */ }

const RESERVED_USERNAMES = new Set(['admin', 'root', 'support', 'moderator', 'focusbuddy', 'focus_buddy']);

/** @handle validation. Case is folded, so @Mariam.Study and @mariam.study collide. */
export function normalizeUsername(value) {
  const candidate = String(value ?? '').trim().replace(/^@/, '').toLowerCase()
    .replace(/[^a-z0-9._]/g, '').replace(/^[._]+/, '').replace(/[._]+$/, '')
    .replace(/\.{2,}/g, '.').slice(0, 24);
  if (candidate.length < 3 || RESERVED_USERNAMES.has(candidate)) return null;
  return candidate;
}

function usernameTaken(candidate, exceptId = '') {
  return !!db.prepare('SELECT 1 FROM users WHERE username = ? COLLATE NOCASE AND id <> ?').get(candidate, exceptId);
}

export function generateUsername(seed, exceptId = '') {
  let base = normalizeUsername(seed);
  if (!base) base = `buddy${String(Date.now()).slice(-5)}`;
  if (base.length < 3) base = `buddy${base}`;
  let candidate = base;
  let suffix = 2;
  while (usernameTaken(candidate, exceptId)) {
    const stem = base.slice(0, 20).replace(/[._]+$/, '');
    candidate = `${stem}.${suffix++}`;
  }
  return candidate;
}

// Every existing account gets a real, unique persistent handle on first boot.
for (const user of db.prepare('SELECT id, email, display_name, username FROM users').all()) {
  if (!user.username) {
    const seed = String(user.email || '').split('@')[0] || String(user.display_name || '');
    db.prepare('UPDATE users SET username = ? WHERE id = ?').run(generateUsername(seed, user.id), user.id);
  }
}

/** node:sqlite's DatabaseSync has no .transaction(); provide a safe wrapper. */
export function transaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch { /* nothing to roll back */ }
    throw error;
  }
}

export function now() { return Date.now(); }

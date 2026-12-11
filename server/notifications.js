// Small notification service. All writes are server-side and respect the
// recipient's opt-in preferences. No private message content is ever stored in
// a notification body beyond a short, safe summary.
import { db, now } from './db.js';

const TYPE_PREFERENCES = {
  friend_request: 'notifyFriendRequests',
  friend_accepted: 'notifyFriendRequests',
  follow_request: 'notifyFollowRequests',
  follow_accepted: 'notifyFollowRequests',
  dm: 'notifyDms',
  invite: 'notifyInvites',
  group: 'notifyGroupUpdates',
};

function preferenceAllows(userId, type) {
  const field = TYPE_PREFERENCES[String(type).split(':')[0]] || TYPE_PREFERENCES[String(type)];
  if (!field) return true;
  let settings = {};
  try {
    const row = db.prepare('SELECT settings_json FROM users WHERE id = ?').get(userId);
    settings = row?.settings_json ? JSON.parse(row.settings_json) : {};
  } catch { /* default to delivering */ }
  return settings[field] !== false;
}

export function notifyUser({ userId, type, actorId = null, title, body = '', href = '/community', dedupeKey, at = now() }) {
  if (!userId || !title || !dedupeKey) return false;
  if (actorId && (actorId === userId || db.prepare('SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?').get(userId, actorId))) return false;
  if (!preferenceAllows(userId, type)) return false;
  db.prepare(`INSERT OR IGNORE INTO notifications
    (user_id, type, actor_id, title, body, href, dedupe_key, at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(userId, String(type).slice(0, 60), actorId, String(title).slice(0, 120), String(body).slice(0, 200), String(href).slice(0, 160), String(dedupeKey).slice(0, 200), at);
  return true;
}

export function notificationCount(userId) {
  if (!userId) return 0;
  return db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL').get(userId).n;
}

// The ranking is deliberately small: a person, their lifetime completed study
// hours, and their longest single completed session. Only sessions the server
// marked as fully completed can contribute. Breaks are subtracted, abandoned
// and partial sessions are ignored, and a repeated client/local id is counted
// once so a retry can never inflate a ranking.
//
// Ties are broken consistently and deterministically:
//   1. more total completed study time,
//   2. then the longer single completed session,
//   3. then display name (localeCompare, English),
//   4. then user id as the final stable fallback.
import { db, now } from './db.js';
import { ANIMAL_IDS, characterFor, settingsFor, unlocksFor } from './profile-data.js';

const WINDOWS = { week: 7, month: 30, quarter: 90 };

export function periodStart(period) {
  const days = WINDOWS[period] || WINDOWS.week;
  return now() - days * 24 * 60 * 60 * 1000;
}

/** Active milliseconds for one genuinely completed session. */
function completedActiveMs(row) {
  if (Number(row.completed) !== 1 || Number(row.abandoned) === 1) return 0;
  const start = Number(row.actual_start || row.created_at);
  const end = Number(row.actual_end || row.planned_end || row.created_at);
  const fallback = Math.max(0, end - start);
  const raw = Number(row.actual_duration_ms || fallback);
  return Math.max(0, raw - Number(row.break_ms || 0));
}

/**
 * Lifetime totals per user, de-duplicated by the client local id when present.
 * The SQLite unique index already prevents normal duplicates; this second guard
 * keeps old/imported rows from being counted twice in the ranking.
 */
function studyTotals() {
  const rows = db.prepare(`SELECT id, user_id, local_id, completed, abandoned,
    actual_duration_ms, break_ms, actual_start, actual_end, planned_end, created_at
    FROM study_sessions WHERE completed = 1 AND abandoned = 0`).all();
  const unique = new Map();
  for (const row of rows) {
    const key = row.local_id ? `${row.user_id}:${row.local_id}` : `${row.user_id}:${row.id}`;
    const ms = completedActiveMs(row);
    const previous = unique.get(key);
    // Keep the longest honest copy if an old database contains two rows that
    // share a client id, instead of adding both to the total.
    if (!previous || ms > previous.ms) unique.set(key, { userId: row.user_id, ms });
  }
  const byUser = new Map();
  for (const { userId, ms } of unique.values()) {
    if (!byUser.has(userId)) byUser.set(userId, { totalMs: 0, longestMs: 0 });
    const totals = byUser.get(userId);
    totals.totalMs += ms;
    totals.longestMs = Math.max(totals.longestMs, ms);
  }
  return byUser;
}

function blockedIds(viewerId) {
  if (!viewerId) return new Set();
  const rows = db.prepare('SELECT blocker_id, blocked_id FROM blocks WHERE blocker_id = ? OR blocked_id = ?')
    .all(viewerId, viewerId);
  return new Set(rows.map((row) => (row.blocker_id === viewerId ? row.blocked_id : row.blocker_id)));
}

function followedIds(viewerId) {
  if (!viewerId) return new Set();
  return new Set(db.prepare('SELECT followed_id FROM follows WHERE follower_id = ?').all(viewerId).map((row) => row.followed_id));
}

function portraitFor(user, settings, isSelf) {
  let profile = {};
  try { profile = user.profile_json ? JSON.parse(user.profile_json) : {}; } catch { /* ignore */ }
  const animal = ANIMAL_IDS.includes(settings.companionAnimal) ? settings.companionAnimal : 'cat';
  const picture = (isSelf || settings.profilePictureVisible === true) && typeof profile.profilePicture === 'string'
    ? profile.profilePicture
    : '';
  const character = (isSelf || settings.cosmeticsVisible === true)
    ? characterFor(settings, unlocksFor(user.id))
    : null;
  return { animal, picture, character };
}

/**
 * The public ranking for one viewer. Private accounts are listed only for
 * themselves or an accepted follower, blocked accounts disappear in both
 * directions, and the existing leaderboard opt-out is always respected.
 * Only display name, portrait and the two requested study totals leave here.
 */
export function leaderboard(viewerId) {
  const totals = studyTotals();
  const blocked = blockedIds(viewerId);
  const followed = followedIds(viewerId);
  const users = db.prepare('SELECT id, display_name, profile_json FROM users').all();
  const entries = [];

  for (const user of users) {
    if (blocked.has(user.id)) continue;
    const settings = settingsFor(user.id);
    if (settings.leaderboardVisible === false) continue;
    const isSelf = user.id === viewerId;
    if (settings.discoverable !== true && !isSelf && !followed.has(user.id)) continue;
    const study = totals.get(user.id);
    if (!study || study.totalMs <= 0) continue;
    entries.push({
      userId: user.id,
      displayName: user.display_name,
      totalMinutes: Math.round(study.totalMs / 60_000),
      longestMinutes: Math.round(study.longestMs / 60_000),
      ...portraitFor(user, settings, isSelf),
      _totalMs: study.totalMs,
      _longestMs: study.longestMs,
    });
  }

  return entries
    .sort((a, b) => b._totalMs - a._totalMs
      || b._longestMs - a._longestMs
      || a.displayName.localeCompare(b.displayName, 'en')
      || a.userId.localeCompare(b.userId))
    .map(({ _totalMs, _longestMs, ...entry }, index) => ({ rank: index + 1, ...entry }));
}

export function rewardSuggestions() {
  const start = periodStart('quarter');
  const rows = db.prepare(`SELECT user_id, goal, planned_start, planned_end, actual_end, completed,
    task_total, task_done, created_at FROM study_sessions WHERE created_at >= ?`).all(start);
  const byUser = new Map();
  for (const row of rows) {
    if (!byUser.has(row.user_id)) byUser.set(row.user_id, []);
    byUser.get(row.user_id).push(row);
  }
  const names = new Map();
  const users = db.prepare('SELECT id, display_name, settings_json FROM users').all();
  for (const user of users) {
    let settings = {};
    try { settings = user.settings_json ? JSON.parse(user.settings_json) : {}; } catch { /* default visible */ }
    if (settings.leaderboardVisible !== false) names.set(user.id, user.display_name);
  }
  const decided = new Set(db.prepare("SELECT user_id FROM reward_actions WHERE status IN ('approved','rejected','delivered')").all().map((r) => r.user_id));
  return [...byUser.entries()]
    .filter(([userId]) => names.has(userId))
    .map(([userId, sessions]) => ({ userId, displayName: names.get(userId) || 'Buddy', ...scoreSessions(sessions) }))
    .filter((entry) => !decided.has(entry.userId) && entry.completed >= 5 && entry.activeDays >= 5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map((entry) => ({
      ...entry,
      reward: 'شوكولاتة صغيرة 🍫',
      reason: `نشاط على مدى ${entry.activeDays} يوم مع ${entry.completed} جلسة مخططة مكتملة خلال آخر 3 شهور.`,
    }));
}

/** Reward eligibility still uses the older consistency score; ranking does not. */
export function scoreSessions(rows) {
  let completed = 0;
  let goalsHit = 0;
  let minutes = 0;
  const days = new Set();
  for (const row of rows) {
    if (!row.completed) continue;
    completed += 1;
    const planned = Math.min(Math.max(row.planned_end - row.planned_start, 0), 180 * 60_000);
    minutes += planned / 60_000;
    const total = Number(row.task_total || 0);
    const done = Number(row.task_done || 0);
    if (total > 0 ? done >= total : !!(row.goal && String(row.goal).trim())) goalsHit += 1;
    days.add(new Date(row.actual_end || row.created_at).toISOString().slice(0, 10));
  }
  const consistency = days.size;
  const score = completed * 10 + consistency * 4 + Math.min(goalsHit, 30) * 2 + Math.min(minutes / 60, 20);
  return { completed, goalsHit, activeDays: consistency, minutes: Math.round(minutes), score: Math.round(score * 10) / 10 };
}

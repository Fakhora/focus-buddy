// Personal session lifecycle. Notes, camera state and private details are never
// sent here — only the minimum needed for honest progress and leaderboards.
// Every query is scoped to the authenticated owner.
import { db, now } from '../db.js';
import { uuid } from '../auth.js';
import { notifyUser } from '../notifications.js';
import { fail, intInRange, json, rateLimit, readBody, text } from '../util.js';
import { clientKey } from '../util.js';
import { claimedKeysFor, completedStats, earnedAchievementIds, rewardProgress, syncRewards } from '../profile-data.js';

const publicSession = (row) => row;

function owned(id, userId) {
  return db.prepare('SELECT * FROM study_sessions WHERE id = ? AND user_id = ?').get(id, userId);
}

function syncTaskSummary(sessionId, userId) {
  const total = db.prepare('SELECT COUNT(*) AS n FROM tasks WHERE session_id = ? AND user_id = ?').get(sessionId, userId).n;
  const done = db.prepare('SELECT COUNT(*) AS n FROM tasks WHERE session_id = ? AND user_id = ? AND completed = 1').get(sessionId, userId).n;
  db.prepare('UPDATE study_sessions SET task_total = ?, task_done = ? WHERE id = ? AND user_id = ?').run(total, done, sessionId, userId);
  return { total, done };
}

const ENCOURAGEMENT_MS = 25 * 60_000;
const ENCOURAGEMENT_PHRASES = [
  'ربع ساعة زيادة، والتركيز ماشي!',
  'برافو! ٢٥ دقيقة تركيز… التركيز مستمر.',
  '٢٥ دقيقة اتحولوا لإنجاز حقيقي، والتركيز مستمر!',
  'شغل كامل! نفس صغير والرجوع للتركيز.',
  'التركيز واضح جدًا النهارده… على مهل.',
  'خطوة صغيرة كل مرة، وإنت سبقت ٢٥ دقيقة!',
];

// Phase 1: a tiny, harmless world interaction at ten active minutes. It is a
// milestone only — no notification, achievement, reward or timer mutation.
const CHASE_MS = 10 * 60_000;
const CHASE_MESSAGE = 'يلا ركّز في مذاكرتك! 🐾';
const CHASE_VARIANTS = ['dart', 'hop', 'orbit', 'tag'];
const CHASE_DURATION_MS = 3800;

function settingAllows(userId, key, fallback = true) {
  try {
    const row = db.prepare('SELECT settings_json FROM users WHERE id = ?').get(userId);
    const settings = row?.settings_json ? JSON.parse(row.settings_json) : {};
    return settings[key] === undefined ? fallback : settings[key] !== false;
  } catch { return fallback; }
}

function settingIsTrue(userId, key) {
  try {
    const row = db.prepare('SELECT settings_json FROM users WHERE id = ?').get(userId);
    const settings = row?.settings_json ? JSON.parse(row.settings_json) : {};
    return settings[key] === true;
  } catch { return false; }
}

/** Wall-clock minus every recorded or currently open break. */
export function activeMsFor(row, at) {
  const start = row.actual_start || row.planned_start;
  const openPause = row.status === 'paused' && row.pause_started_at ? Math.max(0, at - row.pause_started_at) : 0;
  return Math.max(0, (at - start) - (row.break_ms || 0) - openPause);
}

/**
 * Server-owned, at-most-once encouragement for each completed 25 active minutes.
 * Refreshing, navigating, or polling cannot produce a second milestone because
 * the counter is guarded in SQL and notifications have a unique dedupe key.
 */
function encouragementFor(row, at) {
  if (!row || !['active', 'paused'].includes(row.status)) return null;
  if (!settingAllows(row.user_id, 'encouragementEnabled')) return null;
  const milestone = Math.floor(activeMsFor(row, at) / ENCOURAGEMENT_MS);
  if (milestone < 1 || milestone <= (row.encouragement_milestone || 0)) return null;
  const updated = db.prepare(`UPDATE study_sessions SET encouragement_milestone = ?
    WHERE id = ? AND user_id = ? AND encouragement_milestone < ?`)
    .run(milestone, row.id, row.user_id, milestone);
  if (Number(updated.changes || 0) < 1) return null;
  const phrase = ENCOURAGEMENT_PHRASES[(milestone - 1) % ENCOURAGEMENT_PHRASES.length];
  notifyUser({
    userId: row.user_id,
    type: 'encouragement',
    title: 'تشجيع صغير',
    body: phrase,
    href: '/room',
    dedupeKey: `encouragement:${row.id}:${milestone}`,
    at,
  });
  return { milestone, phrase };
}

/** Stable but varied interaction style, different for every ten-minute run. */
function chaseVariant(sessionId, milestone) {
  let hash = milestone >>> 0;
  for (let i = 0; i < sessionId.length; i += 1) hash = (hash * 31 + sessionId.charCodeAt(i)) >>> 0;
  return CHASE_VARIANTS[hash % CHASE_VARIANTS.length];
}

/**
 * One short chase for every completed ten active minutes. The SQL guard stores
 * the highest reached milestone, so a refresh, extra poll or second tab cannot
 * replay an interaction, while genuinely later milestones can still fire. It
 * never creates a notification or a reward. Reduced motion, animation-off
 * switches and breaks all suppress it; a suppressed milestone is not consumed,
 * so turning motion back on can still show it during the same active run.
 */
function chaseFor(row, at) {
  if (!row || row.status !== 'active') return null;
  if (!settingAllows(row.user_id, 'ambientAnimationsEnabled')) return null;
  if (!settingAllows(row.user_id, 'companionIdleAnimationsEnabled')) return null;
  if (settingIsTrue(row.user_id, 'reducedMotion')) return null;
  const reached = Math.floor(activeMsFor(row, at) / CHASE_MS);
  if (reached < 1 || reached <= (row.chase_milestone || 0)) return null;
  const updated = db.prepare(`UPDATE study_sessions SET chase_milestone = ?
    WHERE id = ? AND user_id = ? AND chase_milestone < ?`)
    .run(reached, row.id, row.user_id, reached);
  if (Number(updated.changes || 0) < 1) return null;
  return {
    sessionId: row.id,
    milestone: reached,
    message: CHASE_MESSAGE,
    variant: chaseVariant(row.id, reached),
    durationMs: CHASE_DURATION_MS,
  };
}

function withMilestones(row, at) {
  const encouragement = encouragementFor(row, at);
  const chase = chaseFor(row, at);
  return {
    encouragement,
    chase,
    session: encouragement || chase ? owned(row.id, row.user_id) : row,
  };
}

/** A session left running for a day is treated as abandoned, never completed. */
export function abandonStaleSessions() {
  db.prepare(`UPDATE study_sessions SET status = 'abandoned', abandoned = 1, completed = 0,
    actual_end = planned_end, pause_started_at = NULL
    WHERE status IN ('active','paused') AND planned_end < ?`).run(now() - 24 * 60 * 60_000);
}

export async function handleSessions(req, res, path, user) {
  const method = req.method || 'GET';
  if (!user) return false;

  if (path === '/api/sessions' && method === 'GET') {
    const rows = db.prepare('SELECT * FROM study_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 200').all(user.id);
    return json(res, 200, { sessions: rows.map(publicSession) });
  }

  if (path === '/api/sessions/active' && method === 'GET') {
    const at = now();
    const row = db.prepare("SELECT * FROM study_sessions WHERE user_id = ? AND status IN ('active','paused') ORDER BY created_at DESC LIMIT 1").get(user.id);
    const state = withMilestones(row, at);
    return json(res, 200, {
      session: state.session ? publicSession(state.session) : null,
      serverNow: at,
      encouragement: state.encouragement,
      chase: state.chase,
    });
  }

  // Start a genuinely new session. A fresh ID always means progress starts at 0.
  if (path === '/api/sessions/start' && method === 'POST') {
    if (!rateLimit(`${clientKey(req, 'session-start')}:${user.id}`, 20, 60_000)) return fail(res, 429, 'Too many sessions. Slow down.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const subject = text(body.subject, 80);
    if (!subject) return fail(res, 400, 'Choose a subject.');
    const plannedStart = intInRange(body.plannedStart, 0, now() + 365 * 24 * 3600_000, now());
    const plannedEnd = intInRange(body.plannedEnd, plannedStart + 60_000, now() + 366 * 24 * 3600_000, plannedStart + 90 * 60_000);
    const totalMinutes = Math.round((plannedEnd - plannedStart) / 60_000);
    if (totalMinutes < 5 || totalMinutes > 120 || Math.abs((plannedEnd - plannedStart) - totalMinutes * 60_000) > 1000) {
      return fail(res, 400, 'Choose a planned duration between 5 and 120 whole minutes.');
    }
    const id = uuid();
    const localId = text(body.localId, 80) || null;
    try {
      db.prepare(`INSERT INTO study_sessions
        (id, user_id, local_id, subject, goal, planned_start, planned_end, actual_start, study_mode,
         status, extension_minutes, completed, progress_percent, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, 0, 0, ?)`)
        .run(id, user.id, localId, subject, text(body.goal, 240), plannedStart, plannedEnd, body.actualStart ? intInRange(body.actualStart, 0, now(), now()) : now(), ['screen','paper','mixed'].includes(body.studyMode) ? body.studyMode : 'screen', now());
    } catch (e) {
      if (String(e.message).includes('UNIQUE')) return json(res, 200, { session: owned(localId, user.id) || db.prepare('SELECT * FROM study_sessions WHERE user_id = ? AND local_id = ?').get(user.id, localId), alreadyStarted: true });
      throw e;
    }
    for (const task of Array.isArray(body.tasks) ? body.tasks.slice(0, 30) : []) {
      const title = text(task.title, 200);
      if (title) db.prepare('INSERT INTO tasks (id, user_id, session_id, title, subject, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(uuid(), user.id, id, title, subject, now());
    }
    syncTaskSummary(id, user.id);
    return json(res, 201, { session: owned(id, user.id) });
  }

  const action = path.match(/^\/api\/sessions\/([^/]+)\/(extend|complete|abandon|celebration|tasks|pause|resume)$/);
  if (action) {
    const session = owned(action[1], user.id);
    if (!session) return fail(res, 404, 'Session not found.');

    if (action[2] === 'extend' && method === 'POST') {
      if (!['active', 'paused'].includes(session.status)) return fail(res, 409, 'Only a running session can be extended.');
      let body;
      try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
      const minutes = Number(body.minutes);
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) return fail(res, 400, 'Choose 1 to 120 extra minutes.');
      const requestedEnd = body.plannedEnd ? intInRange(body.plannedEnd, session.planned_end + 60_000, now() + 366 * 24 * 3600_000, session.planned_end + minutes * 60_000) : session.planned_end + minutes * 60_000;
      const added = Math.max(0, Math.round((requestedEnd - session.planned_end) / 60_000));
      if (added === 0) return fail(res, 400, 'The new end must be later than the current plan.');
      const start = session.actual_start || session.planned_start;
      const totalMinutes = Math.round((requestedEnd - start) / 60_000);
      if (totalMinutes > 120) return fail(res, 400, 'A session cannot grow beyond 120 minutes.');
      const at = Number(body.at) || now();
      const { encouragement, chase } = withMilestones(session, at);
      const extendedProgress = Math.max(0, Math.min(100, Math.round(((at - start) / Math.max(1, requestedEnd - start)) * 100)));
      db.prepare('UPDATE study_sessions SET planned_end = ?, extension_minutes = extension_minutes + ?, progress_percent = ?, status = ? WHERE id = ? AND user_id = ?')
        .run(requestedEnd, added, extendedProgress, session.status, session.id, user.id);
      return json(res, 200, { session: owned(session.id, user.id), sameSessionId: true, addedMinutes: added, encouragement, chase });
    }

    if (action[2] === 'complete' && method === 'POST') {
      if (session.status === 'completed') return json(res, 200, { session, alreadyCompleted: true });
      let body;
      try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
      const at = intInRange(body.at, session.planned_start, now() + 60_000, now());
      const { encouragement, chase } = withMilestones(session, at);
      const fullyCompleted = at >= session.planned_end && !session.abandoned;
      if (Array.isArray(body.tasks)) {
        for (const task of body.tasks) {
          if (task.completed && task.id) db.prepare('UPDATE tasks SET completed = 1, completed_at = ? WHERE id = ? AND user_id = ?').run(at, text(task.id, 80), user.id);
        }
      }
      const summary = syncTaskSummary(session.id, user.id);
      const actualMs = Math.max(0, at - (session.actual_start || session.planned_start));
      // Break time is always server-owned. The browser can no longer erase it
      // by sending breakMs: 0, so active-minute milestones stay honest.
      const openBreak = session.status === 'paused' && session.pause_started_at ? Math.max(0, at - session.pause_started_at) : 0;
      const totalBreak = Math.min(actualMs, (session.break_ms || 0) + openBreak);
      db.prepare(`UPDATE study_sessions SET status = ?, actual_end = ?, completed = ?, abandoned = 0,
        actual_duration_ms = ?, break_ms = ?, pause_started_at = NULL, progress_percent = ?, task_total = ?, task_done = ?
        WHERE id = ? AND user_id = ?`)
        .run(fullyCompleted ? 'completed' : 'partial', at, fullyCompleted ? 1 : 0, actualMs,
          totalBreak, fullyCompleted ? 100 : Math.min(99, Math.round((actualMs / Math.max(1, session.planned_end - session.planned_start)) * 100)),
          summary.total, summary.done, session.id, user.id);
      // The completed row is saved first. Only then can lifetime-hour rewards
      // be granted, so an abandoned or partial session can never unlock one.
      const rewards = fullyCompleted ? syncRewards(user.id) : [];
      const stats = completedStats(user.id);
      const progress = rewardProgress(stats, {
        claimed: claimedKeysFor(user.id),
        achievements: earnedAchievementIds(user.id, stats),
      });
      return json(res, 200, {
        session: owned(session.id, user.id), fullyCompleted,
        celebrationAllowed: fullyCompleted && !session.celebration_shown,
        encouragement, chase, rewards, progress,
      });
    }

    if (action[2] === 'abandon' && method === 'POST') {
      let body;
      try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
      const at = intInRange(body.at, 0, now() + 60_000, now());
      const { encouragement, chase } = withMilestones(session, at);
      db.prepare(`UPDATE study_sessions SET status = 'abandoned', abandoned = 1, completed = 0,
        actual_end = ?, actual_duration_ms = ?, progress_percent = ? WHERE id = ? AND user_id = ?`)
        .run(at, Math.max(0, at - (session.actual_start || session.planned_start)),
          Math.min(100, Math.round(((at - (session.actual_start || session.planned_start)) / Math.max(1, session.planned_end - session.planned_start)) * 100)), session.id, user.id);
      return json(res, 200, { session: owned(session.id, user.id), completed: false, encouragement, chase });
    }

    if (action[2] === 'celebration' && method === 'POST') {
      if (!session.completed) return fail(res, 409, 'Only a fully completed session can be celebrated.');
      if (session.celebration_shown) return json(res, 200, { ok: true, alreadyShown: true });
      db.prepare('UPDATE study_sessions SET celebration_shown = 1 WHERE id = ? AND user_id = ?').run(session.id, user.id);
      return json(res, 200, { ok: true, alreadyShown: false });
    }

    if (action[2] === 'pause' && method === 'POST') {
      if (session.status !== 'active') return fail(res, 409, 'Only an active session can be paused.');
      let body;
      try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
      const at = intInRange(body.at, 0, now() + 60_000, now());
      // A pause is a break, not a chase moment: never consume the milestone
      // here, even if the request arrives exactly as ten active minutes pass.
      const encouragement = encouragementFor(session, at);
      const chase = null;
      db.prepare("UPDATE study_sessions SET status = 'paused', pause_started_at = ? WHERE id = ? AND user_id = ?").run(at, session.id, user.id);
      return json(res, 200, { session: owned(session.id, user.id), encouragement, chase });
    }

    if (action[2] === 'resume' && method === 'POST') {
      if (session.status !== 'paused') return fail(res, 409, 'Only a paused session can be resumed.');
      let body;
      try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
      const at = intInRange(body.at, 0, now() + 60_000, now());
      const { encouragement, chase } = withMilestones(session, at);
      const extra = session.pause_started_at ? Math.max(0, at - session.pause_started_at) : 0;
      db.prepare("UPDATE study_sessions SET status = 'active', pause_started_at = NULL, break_ms = break_ms + ?, end_prompted_at = NULL WHERE id = ? AND user_id = ?")
        .run(extra, session.id, user.id);
      return json(res, 200, { session: owned(session.id, user.id), breakMs: (session.break_ms || 0) + extra, encouragement, chase });
    }

    if (action[2] === 'tasks' && method === 'GET') {
      const tasks = db.prepare('SELECT id, title, subject, completed, completed_at FROM tasks WHERE session_id = ? AND user_id = ? ORDER BY created_at').all(session.id, user.id);
      return json(res, 200, { tasks });
    }

    if (action[2] === 'tasks' && method === 'POST') {
      let body;
      try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
      const title = text(body.title, 200);
      if (!title) return fail(res, 400, 'Write a task first.');
      const id = uuid();
      db.prepare('INSERT INTO tasks (id, user_id, session_id, title, subject, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, user.id, session.id, title, session.subject, now());
      syncTaskSummary(session.id, user.id);
      return json(res, 201, { id });
    }
  }

  const taskAction = path.match(/^\/api\/tasks\/([^/]+)\/complete$/);
  if (taskAction && method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(taskAction[1], user.id);
    if (!task) return fail(res, 404, 'Task not found.');
    const at = intInRange(body.at, 0, now() + 60_000, now());
    db.prepare('UPDATE tasks SET completed = 1, completed_at = ? WHERE id = ? AND user_id = ?').run(at, task.id, user.id);
    if (task.session_id) syncTaskSummary(task.session_id, user.id);
    return json(res, 200, { ok: true });
  }

  if (path === '/api/tasks' && method === 'GET') {
    const rows = db.prepare('SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at DESC LIMIT 200').all(user.id);
    return json(res, 200, { tasks: rows });
  }

  // Legacy single-shot record endpoint, kept for older clients and tests. The
  // server alone decides completion; a client-supplied `completed` is ignored.
  if (path === '/api/sessions' && method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const subject = text(body.subject, 80);
    if (!subject) return fail(res, 400, 'Choose a subject.');
    const plannedStart = intInRange(body.plannedStart, 0, now() + 365 * 24 * 3600_000, now());
    const plannedEnd = intInRange(body.plannedEnd, plannedStart + 60_000, now() + 366 * 24 * 3600_000, plannedStart + 90 * 60_000);
    const actualStart = body.actualStart ? intInRange(body.actualStart, 0, now(), null) : null;
    const actualEnd = body.actualEnd ? intInRange(body.actualEnd, 0, now(), null) : null;
    const studyMode = ['screen', 'paper', 'mixed'].includes(body.studyMode) ? body.studyMode : 'screen';
    const abandoned = !!body.abandoned;
    const completed = !abandoned && !!actualEnd && actualEnd >= plannedEnd;
    const id = uuid();
    db.prepare(`INSERT INTO study_sessions
      (id, user_id, local_id, subject, goal, planned_start, planned_end, actual_start, actual_end,
       study_mode, status, extension_minutes, completed, abandoned, actual_duration_ms, progress_percent, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, user.id, text(body.localId, 80) || null, subject, text(body.goal, 240), plannedStart, plannedEnd,
        actualStart, actualEnd, studyMode, abandoned ? 'abandoned' : completed ? 'completed' : 'partial',
        intInRange(body.extensionMinutes, 0, 1000, 0), completed ? 1 : 0, abandoned ? 1 : 0,
        actualEnd && actualStart ? Math.max(0, actualEnd - actualStart) : 0, completed ? 100 : 0, now());
    if (completed) syncRewards(user.id);
    return json(res, 201, { id, completed });
  }

  return false;
}

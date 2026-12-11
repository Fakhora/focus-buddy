// Admin-only monitoring and reward decisions. Every endpoint re-checks the role
// on the server; hiding a button in the UI is never the security boundary.
import { db, now } from '../db.js';
import { claimAdminInvite, isAdmin } from '../auth.js';
import { leaderboard, rewardSuggestions } from '../leaderboard.js';
import { fail, intInRange, json, readBody, text } from '../util.js';

function guard(user, res) {
  if (!user) { fail(res, 401, 'Log in first.'); return false; }
  if (!isAdmin(user)) { fail(res, 403, 'Administrator access required.'); return false; }
  return true;
}

export async function handleAdmin(req, res, path, user) {
  const method = req.method || 'GET';

  // One-time administrator claim. Available to any logged-in account, but only
  // succeeds with a server-issued code that matches that account's email.
  if (path === '/api/admin/claim' && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const result = claimAdminInvite(user, body.code);
    if (!result.ok) return fail(res, result.status, result.error);
    return json(res, 200, { ok: true, role: 'admin' });
  }

  if (path === '/api/leaderboard' && method === 'GET') {
    if (!user) return fail(res, 401, 'Log in first.');
    // Lifetime, viewer-aware ranking: privacy, blocks and the leaderboard
    // opt-out are enforced inside the query helper, not by the browser.
    return json(res, 200, { entries: leaderboard(user.id) });
  }

  if (path === '/api/admin/overview' && method === 'GET') {
    if (!guard(user, res)) return true;
    const activeRooms = db.prepare(`
      SELECT r.id, r.subject, r.capacity, r.created_at,
        (SELECT COUNT(*) FROM room_members m WHERE m.room_id = r.id AND m.left_at IS NULL) AS participants
      FROM rooms r WHERE r.closed_at IS NULL ORDER BY r.created_at DESC LIMIT 50
    `).all();
    const members = db.prepare(`
      SELECT m.room_id, m.display_name, m.joined_at, m.left_at, r.subject
      FROM room_members m JOIN rooms r ON r.id = m.room_id
      ORDER BY m.joined_at DESC LIMIT 100
    `).all();
    const events = db.prepare('SELECT room_id, display_name, type, at FROM room_events ORDER BY id DESC LIMIT 100').all();
    const stats = {
      users: db.prepare('SELECT COUNT(*) AS n FROM users').get().n,
      activeRooms: activeRooms.length,
      activeUsers: db.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM room_members WHERE left_at IS NULL').get().n,
      // Deliberately no message, note, session-content, camera or mic fields:
      // the dashboard reports room membership metadata only.
      userReports: db.prepare("SELECT COUNT(*) AS n FROM user_reports WHERE status = 'open'").get().n,
    };
    return json(res, 200, { activeRooms, members, events, stats, generatedAt: now() });
  }

  if (path === '/api/admin/rewards' && method === 'GET') {
    if (!guard(user, res)) return true;
    const history = db.prepare('SELECT * FROM reward_actions ORDER BY id DESC LIMIT 100').all();
    return json(res, 200, { suggestions: rewardSuggestions(), history });
  }

  const delivery = path.match(/^\/api\/admin\/rewards\/(\d+)\/delivered$/);
  if (delivery && method === 'POST') {
    if (!guard(user, res)) return true;
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const id = Number(delivery[1]);
    const existing = db.prepare('SELECT * FROM reward_actions WHERE id = ?').get(id);
    if (!existing) return fail(res, 404, 'Reward not found.');
    if (existing.status !== 'approved') return fail(res, 409, 'Only an approved reward can be marked delivered.');
    db.prepare(`UPDATE reward_actions
      SET status = 'delivered', delivered_at = ?, delivered_by = ?, delivery_note = ? WHERE id = ?`)
      .run(now(), user.id, text(body.note, 240), id);
    return json(res, 200, { ok: true });
  }

  const decision = path.match(/^\/api\/admin\/rewards\/(\d+)\/decision$/);
  if (decision && method === 'POST') {
    if (!guard(user, res)) return true;
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const status = text(body.status, 20);
    if (!['approved', 'rejected', 'postponed'].includes(status)) return fail(res, 400, 'Unknown decision.');
    const id = Number(decision[1]);
    const existing = db.prepare('SELECT * FROM reward_actions WHERE id = ?').get(id);
    if (!existing) return fail(res, 404, 'Suggestion not found.');
    db.prepare('UPDATE reward_actions SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?')
      .run(status, user.id, now(), id);
    return json(res, 200, { ok: true });
  }

  if (path === '/api/admin/suggestions' && method === 'POST') {
    if (!guard(user, res)) return true;
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const userId = text(body.userId, 80);
    const target = db.prepare('SELECT id, display_name FROM users WHERE id = ?').get(userId);
    if (!target) return fail(res, 404, 'User not found.');
    const duplicate = db.prepare("SELECT 1 FROM reward_actions WHERE user_id = ? AND status = 'pending'").get(userId);
    if (duplicate) return json(res, 200, { ok: true, alreadyPending: true });
    // A reward is only suggested from real, recent completed sessions. An admin
    // cannot invent one for somebody with no qualifying activity.
    const suggestion = rewardSuggestions().find((s) => s.userId === userId);
    if (!suggestion) return fail(res, 422, 'This person has no qualifying activity in the last three months.');
    db.prepare(`INSERT INTO reward_actions (user_id, display_name, reward, reason, status, decided_by, created_at)
      VALUES (?, ?, ?, ?, 'pending', NULL, ?)`)
      .run(userId, target.display_name, suggestion.reward, suggestion.reason, now());
    return json(res, 201, { ok: true });
  }

  if (path.startsWith('/api/admin/')) return fail(res, 404, 'Unknown admin endpoint.');
  return false;
}

// Integration tests for the real backend. Run with: npm run test:server
// These tests drive the running HTTP server with real cookies and a temporary DB.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 4399;
const BASE = `http://localhost:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), 'focus-buddy-test-'));
const DB_FILE = join(dir, 'test.sqlite');
let serverProcess;
let authLib;
let dbLib;

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function request(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method: options.method || 'GET',
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.cookie ? { Cookie: options.cookie } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    redirect: 'manual',
    signal: options.signal,
  });
  const setCookie = response.headers.get('set-cookie');
  if (options.stream) {
    return {
      status: response.status, body: null, setCookie, headers: response.headers,
      cookie: setCookie ? setCookie.split(';')[0] : '', response,
    };
  }
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return {
    status: response.status, body, setCookie, headers: response.headers,
    cookie: setCookie ? setCookie.split(';')[0] : '',
    response,
  };
}

async function signup(email, displayName, password = 'Passw0rd!23') {
  const res = await request('/api/auth/signup', { method: 'POST', body: { email, displayName, password, role: 'admin' } });
  assert.equal(res.status, 201, `signup failed for ${email}: ${JSON.stringify(res.body)}`);
  assert.equal(res.body.user.role, 'user', 'ordinary signup can never grant admin');
  return { ...res.body.user, cookie: res.cookie, recoveryCode: res.body.recoveryCode };
}

async function completedSession(cookie, subject, dayOffset, goal = 'Read one chapter') {
  const plannedStart = Date.now() - dayOffset * 24 * 60 * 60_000 - 5 * 60_000;
  const plannedEnd = plannedStart + 5 * 60_000;
  const started = await request('/api/sessions/start', {
    method: 'POST', cookie,
    body: { subject, goal, plannedStart, plannedEnd, actualStart: plannedStart, tasks: [{ title: 'Finish one task' }] },
  });
  assert.equal(started.status, 201, JSON.stringify(started.body));
  const id = started.body.session.id;
  const tasks = await request(`/api/sessions/${id}/tasks`, { cookie });
  assert.equal(tasks.body.tasks.length, 1);
  const ticked = await request(`/api/tasks/${tasks.body.tasks[0].id}/complete`, { method: 'POST', cookie, body: {} });
  assert.equal(ticked.status, 200);
  const finished = await request(`/api/sessions/${id}/complete`, { method: 'POST', cookie, body: { at: plannedEnd } });
  assert.equal(finished.status, 200);
  assert.equal(finished.body.fullyCompleted, true);
  return finished.body.session;
}

async function completedSessionOf(cookie, subject, minutes, dayOffset = 0) {
  const plannedStart = Date.now() - dayOffset * 24 * 60 * 60_000 - minutes * 60_000;
  const plannedEnd = plannedStart + minutes * 60_000;
  const started = await request('/api/sessions/start', {
    method: 'POST', cookie,
    body: { subject, plannedStart, plannedEnd, actualStart: plannedStart },
  });
  assert.equal(started.status, 201, JSON.stringify(started.body));
  const finished = await request(`/api/sessions/${started.body.session.id}/complete`, {
    method: 'POST', cookie, body: { at: plannedEnd },
  });
  assert.equal(finished.status, 200);
  assert.equal(finished.body.fullyCompleted, true, 'the fixture session must be fully completed');
  return finished.body.session;
}

async function loginAs(email, password = 'Passw0rd!23') {
  const res = await request('/api/auth/login', { method: 'POST', body: { email, password } });
  assert.equal(res.status, 200, `login failed for ${email}: ${JSON.stringify(res.body)}`);
  return { ...res.body.user, cookie: res.cookie };
}

before(async () => {
  process.env.DB_FILE = DB_FILE;
  process.env.SESSION_SECRET = 'test-secret-only';
  authLib = await import('../auth.js');
  dbLib = await import('../db.js');
  serverProcess = spawn(process.execPath, ['server/index.js'], {
    cwd: join(dirname(fileURLToPath(import.meta.url)), '..', '..'),
    env: { ...process.env, PORT: String(PORT), DB_FILE, SESSION_SECRET: 'test-secret-only' },
    stdio: 'inherit',
  });
  if (serverProcess.exitCode !== null) throw new Error('server failed to start');
  let ready = false;
  for (let i = 0; i < 60; i += 1) {
    try { await request('/api/auth/me'); ready = true; break; } catch { await sleep(100); }
  }
  if (!ready) throw new Error('server did not become ready');
});

after(async () => {
  if (serverProcess && !serverProcess.killed) {
    const exited = new Promise((resolve) => serverProcess.once('exit', resolve));
    serverProcess.kill();
    await Promise.race([exited, sleep(2000)]);
  }
  for (let i = 0; i < 5; i += 1) {
    try { rmSync(dir, { recursive: true, force: true }); return; } catch { await sleep(200); }
  }
});

describe('backend authentication', () => {
  it('signs up with a one-time recovery code and a secure HttpOnly 20-hour cookie', async () => {
    const res = await signup('student@example.com', 'Zizo');
    assert.match(res.recoveryCode, /^FB-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    const me = await request('/api/auth/me', { cookie: res.cookie });
    assert.equal(me.body.user.email, 'student@example.com');
    const login = await request('/api/auth/login', { method: 'POST', body: { email: 'student@example.com', password: 'Passw0rd!23' } });
    assert.match(login.setCookie, /HttpOnly/);
    assert.match(login.setCookie, /SameSite=Lax/);
    assert.match(login.setCookie, /Max-Age=72000/);
    assert.ok(!/password|token/i.test(JSON.stringify(me.body)), 'no credentials returned to the browser');
  });

  it('rejects wrong passwords and validates password changes', async () => {
    const bad = await request('/api/auth/login', { method: 'POST', body: { email: 'student@example.com', password: 'WrongPass123' } });
    assert.equal(bad.status, 401);
    const login = await request('/api/auth/login', { method: 'POST', body: { email: 'student@example.com', password: 'Passw0rd!23' } });
    const cookie = login.cookie;
    const badChange = await request('/api/auth/password', { method: 'POST', cookie, body: { currentPassword: 'WrongPass123', newPassword: 'AnotherPass123' } });
    assert.equal(badChange.status, 401);
    const changed = await request('/api/auth/password', { method: 'POST', cookie, body: { currentPassword: 'Passw0rd!23', newPassword: 'AnotherPass123' } });
    assert.equal(changed.status, 200);
    const after = await request('/api/auth/me', { cookie });
    assert.equal(after.body.user, null, 'password change invalidates existing sessions');
  });

  it('ends the session immediately on logout', async () => {
    const login = await request('/api/auth/login', { method: 'POST', body: { email: 'student@example.com', password: 'AnotherPass123' } });
    const cookie = login.cookie;
    await request('/api/auth/logout', { method: 'POST', cookie });
    const me = await request('/api/auth/me', { cookie });
    assert.equal(me.body.user, null);
  });

  it('consumes the recovery code only once and invalidates old sessions', async () => {
    const user = await signup('reset@example.com', 'Nile');
    const session = await request('/api/auth/me', { cookie: user.cookie });
    assert.equal(session.body.user.id, user.id);
    const first = await request('/api/auth/reset', { method: 'POST', body: { email: 'reset@example.com', code: user.recoveryCode, password: 'NewPass123' } });
    assert.equal(first.status, 200);
    const stale = await request('/api/auth/me', { cookie: user.cookie });
    assert.equal(stale.body.user, null);
    const second = await request('/api/auth/reset', { method: 'POST', body: { email: 'reset@example.com', code: user.recoveryCode, password: 'OtherPass123' } });
    assert.equal(second.status, 400);
  });
});

describe('server-controlled administrator provisioning', () => {
  let adminCookie;
  let adminId;
  let userCookie;

  it('never grants admin by email, client input, profile edits or delete/recreate', async () => {
    const claimed = await signup('mariamfakher0@gmail.com', 'Mariam');
    adminId = claimed.id;
    const noCode = await request('/api/admin/claim', { method: 'POST', cookie: claimed.cookie, body: { code: 'FBA-000000-000000' } });
    assert.equal(noCode.status, 403, 'the identity alone grants nothing');

    const invite = authLib.createAdminInvite('mariamfakher0@gmail.com', 'test');
    const normal = await signup('normal@example.com', 'Normal');
    userCookie = normal.cookie;
    const wrongAccount = await request('/api/admin/claim', { method: 'POST', cookie: normal.cookie, body: { code: invite.code } });
    assert.equal(wrongAccount.status, 403, 'an invite cannot be claimed by another email');
    const wrongCode = await request('/api/admin/claim', { method: 'POST', cookie: claimed.cookie, body: { code: 'FBA-000000-000000' } });
    assert.equal(wrongCode.status, 403);

    const claim = await request('/api/admin/claim', { method: 'POST', cookie: claimed.cookie, body: { code: invite.code } });
    assert.equal(claim.status, 200);
    adminCookie = claimed.cookie;
    const me = await request('/api/auth/me', { cookie: adminCookie });
    assert.equal(me.body.user.role, 'admin');

    const replay = await request('/api/admin/claim', { method: 'POST', cookie: adminCookie, body: { code: invite.code } });
    assert.equal(replay.status, 403, 'one-time codes cannot be reused');

    await request('/api/auth/account', { method: 'DELETE', cookie: adminCookie });
    const recreated = await signup('mariamfakher0@gmail.com', 'Mariam Again');
    assert.equal(recreated.role, 'user', 'deleting and recreating cannot inherit admin');
    const replayAfterRecreate = await request('/api/admin/claim', { method: 'POST', cookie: recreated.cookie, body: { code: invite.code } });
    assert.ok([403, 409].includes(replayAfterRecreate.status), 'claimed identity stays claimed');

    // Restore a live admin for the remaining tests. The claim registry is a
    // server-side record, so an operator must explicitly clear it before issuing
    // a new invitation — exactly the protection this test just proved.
    dbLib.db.prepare('DELETE FROM admin_claims WHERE email = ?').run('mariamfakher0@gmail.com');
    const secondInvite = authLib.createAdminInvite('mariamfakher0@gmail.com', 'test');
    const restored = await request('/api/auth/login', { method: 'POST', body: { email: 'mariamfakher0@gmail.com', password: 'Passw0rd!23' } });
    adminCookie = restored.cookie;
    const secondClaim = await request('/api/admin/claim', { method: 'POST', cookie: adminCookie, body: { code: secondInvite.code } });
    assert.equal(secondClaim.status, 200, JSON.stringify(secondClaim.body));
  });

  it('blocks unauthenticated and ordinary users from every admin endpoint', async () => {
    const anonymous = await request('/api/admin/overview');
    assert.equal(anonymous.status, 401);
    const overview = await request('/api/admin/overview', { cookie: userCookie });
    assert.equal(overview.status, 403);
    const rewards = await request('/api/admin/rewards', { cookie: userCookie });
    assert.equal(rewards.status, 403);
    const decide = await request('/api/admin/rewards/1/decision', { method: 'POST', cookie: userCookie, body: { status: 'approved' } });
    assert.equal(decide.status, 403);
  });

  it('exposes only room metadata to the administrator', async () => {
    // Make a real room with a real member so the metadata projection is tested
    // against actual rows, not an empty list.
    const owner = await signup('metaowner@example.com', 'MetaOwner');
    const member = await signup('metamember@example.com', 'MetaMember');
    await request('/api/profile/study', { method: 'POST', cookie: owner.cookie, body: { subject: 'Geography' } });
    await request('/api/profile/study', { method: 'POST', cookie: member.cookie, body: { subject: 'Geography' } });
    const room = await request('/api/rooms', { method: 'POST', cookie: owner.cookie, body: { subject: 'Geography' } });
    assert.equal(room.status, 201);
    const joined = await request(`/api/rooms/${room.body.room.id}/join`, { method: 'POST', cookie: member.cookie, body: { subject: 'Geography' } });
    assert.equal(joined.status, 200, JSON.stringify(joined.body));
    const res = await request('/api/admin/overview', { cookie: adminCookie });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.ok(res.body.stats);
    const serialized = JSON.stringify(res.body);
    assert.ok(!/"(messages|notes|camera|mic|screen|password|recovery_code|private_notes)"/i.test(serialized), 'no private fields in the admin payload');
    const memberKeys = Object.keys(res.body.members[0] || {});
    assert.deepEqual(memberKeys.sort(), ['display_name', 'joined_at', 'left_at', 'room_id', 'subject'].sort());
  });
});

describe('honest sessions, tasks and rewards', () => {
  let adminCookie;
  let userCookie;
  let userId;

  before(async () => {
    const admin = await request('/api/auth/login', { method: 'POST', body: { email: 'mariamfakher0@gmail.com', password: 'Passw0rd!23' } });
    adminCookie = admin.cookie;
    const user = await signup('worker@example.com', 'Worker');
    userCookie = user.cookie;
    userId = user.id;
  });

  it('extends the same session ID, records breaks and recalculates progress', async () => {
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: userCookie,
      body: { subject: 'Physics', goal: 'Solve problems', plannedStart: Date.now() - 10 * 60_000, plannedEnd: Date.now() + 50 * 60_000, actualStart: Date.now() - 10 * 60_000 },
    });
    assert.equal(started.status, 201, JSON.stringify(started.body));
    const session = started.body.session;
    assert.equal(session.progress_percent, 0, 'a new session starts at zero progress');

    const at = Date.now();
    const paused = await request(`/api/sessions/${session.id}/pause`, { method: 'POST', cookie: userCookie, body: { at } });
    assert.equal(paused.body.session.status, 'paused');
    const resumed = await request(`/api/sessions/${session.id}/resume`, { method: 'POST', cookie: userCookie, body: { at: at + 4000 } });
    assert.equal(resumed.body.session.status, 'active');
    assert.ok(resumed.body.breakMs >= 4000);

    const extended = await request(`/api/sessions/${session.id}/extend`, { method: 'POST', cookie: userCookie, body: { minutes: 15 } });
    assert.equal(extended.status, 200);
    assert.equal(extended.body.session.id, session.id, 'extension keeps the same ID');
    assert.equal(extended.body.session.actual_start, session.actual_start, 'extension keeps the original start');
    assert.equal(extended.body.session.extension_minutes, 15);
    assert.ok(extended.body.session.planned_end > session.planned_end);
    assert.ok(extended.body.session.progress_percent < 100, 'extending cannot invent full progress');

    const early = await request(`/api/sessions/${session.id}/complete`, { method: 'POST', cookie: userCookie, body: { at: Date.now() + 60_000 } });
    assert.equal(early.body.fullyCompleted, false);
    assert.equal(early.body.session.completed, 0, 'ending early is never completed');
    assert.equal(early.body.celebrationAllowed, false);
  });

  it('starts a new session with a new ID and zero progress', async () => {
    const at = Date.now();
    const first = await request('/api/sessions/start', {
      method: 'POST', cookie: userCookie,
      body: { subject: 'Physics', plannedStart: at - 1000, plannedEnd: at + 5 * 60_000 },
    });
    const second = await request('/api/sessions/start', {
      method: 'POST', cookie: userCookie,
      body: { subject: 'Physics', plannedStart: at - 1000, plannedEnd: at + 5 * 60_000 },
    });
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.notEqual(second.body.session.id, first.body.session.id, 'a new session must have a new ID');
    assert.equal(second.body.session.progress_percent, 0);
    assert.equal(second.body.session.extension_minutes, 0);
  });

  it('celebrates a fully completed session exactly once', async () => {
    const plannedStart = Date.now() - 6 * 60_000;
    const plannedEnd = plannedStart + 5 * 60_000;
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: userCookie,
      body: { subject: 'Physics', plannedStart, plannedEnd, actualStart: plannedStart },
    });
    const id = started.body.session.id;
    const completed = await request(`/api/sessions/${id}/complete`, { method: 'POST', cookie: userCookie, body: { at: plannedEnd } });
    assert.equal(completed.status, 200, JSON.stringify(completed.body));
    assert.equal(completed.body.fullyCompleted, true);
    assert.equal(completed.body.session.completed, 1);
    const first = await request(`/api/sessions/${id}/celebration`, { method: 'POST', cookie: userCookie, body: {} });
    assert.equal(first.body.alreadyShown, false);
    const second = await request(`/api/sessions/${id}/celebration`, { method: 'POST', cookie: userCookie, body: {} });
    assert.equal(second.body.alreadyShown, true);
    const abandoned = await request('/api/sessions/start', {
      method: 'POST', cookie: userCookie, body: { subject: 'Physics', plannedStart: Date.now() - 1000, plannedEnd: Date.now() + 5 * 60_000 },
    });
    const dropped = await request(`/api/sessions/${abandoned.body.session.id}/abandon`, { method: 'POST', cookie: userCookie, body: {} });
    assert.equal(dropped.body.session.completed, 0);
    const blockedCelebration = await request(`/api/sessions/${abandoned.body.session.id}/celebration`, { method: 'POST', cookie: userCookie, body: {} });
    assert.equal(blockedCelebration.status, 409);
  });

  it('ignores a client-supplied completed flag on the legacy endpoint', async () => {
    const start = Date.now() - 70 * 60_000;
    const partial = await request('/api/sessions', {
      method: 'POST', cookie: userCookie,
      body: { subject: 'Chemistry', plannedStart: start, plannedEnd: start + 60 * 60_000, actualStart: start, actualEnd: start + 30 * 60_000, completed: true, abandoned: false },
    });
    assert.equal(partial.body.completed, false);
  });

  it('suggests and delivers a reward only after five honest completed sessions', async () => {
    const ineligible = await request('/api/admin/suggestions', { method: 'POST', cookie: adminCookie, body: { userId } });
    assert.equal(ineligible.status, 422, 'no reward without five active days of completed sessions');

    for (let day = 1; day <= 5; day += 1) await completedSession(userCookie, 'Biology', day);

    const suggestion = await request('/api/admin/suggestions', { method: 'POST', cookie: adminCookie, body: { userId } });
    assert.ok([200, 201].includes(suggestion.status));
    const pending = await request('/api/admin/rewards', { cookie: adminCookie });
    const row = pending.body.history.find((h) => h.user_id === userId && h.status === 'pending');
    assert.ok(row, 'a pending reward was recorded');

    const nonAdmin = await request(`/api/admin/rewards/${row.id}/decision`, { method: 'POST', cookie: userCookie, body: { status: 'approved' } });
    assert.equal(nonAdmin.status, 403);
    const tooEarly = await request(`/api/admin/rewards/${row.id}/delivered`, { method: 'POST', cookie: adminCookie, body: { note: 'handed over' } });
    assert.equal(tooEarly.status, 409);
    const approved = await request(`/api/admin/rewards/${row.id}/decision`, { method: 'POST', cookie: adminCookie, body: { status: 'approved' } });
    assert.equal(approved.status, 200);
    const delivered = await request(`/api/admin/rewards/${row.id}/delivered`, { method: 'POST', cookie: adminCookie, body: { note: 'handed over' } });
    assert.equal(delivered.status, 200);
    const after = await request('/api/admin/rewards', { cookie: adminCookie });
    const saved = after.body.history.find((h) => h.id === row.id);
    assert.equal(saved.status, 'delivered');
    assert.ok(saved.delivered_at);
    assert.equal(saved.delivery_note, 'handed over');
  });

  it('ranks only real completed study time and respects leaderboard visibility', async () => {
    const board = await request('/api/leaderboard', { cookie: userCookie });
    assert.equal(board.status, 200);
    const entry = board.body.entries.find((e) => e.userId === userId);
    assert.ok(entry, 'completed sessions appear');
    assert.ok(entry.totalMinutes >= 30, 'completed sessions contribute their active minutes');
    assert.ok(entry.longestMinutes >= 5, 'the longest completed session is reported separately');
    assert.equal(entry.score, undefined, 'the old composite score is gone');
    assert.equal(entry.goalsHit, undefined, 'ranking no longer uses goal counts');
    const hidden = await request('/api/me/preferences', {
      method: 'PUT', cookie: userCookie, body: { settings: { leaderboardVisible: false } },
    });
    assert.equal(hidden.status, 200);
    const hiddenBoard = await request('/api/leaderboard', { cookie: userCookie });
    assert.ok(!hiddenBoard.body.entries.some((e) => e.userId === userId));
    const anonymous = await request('/api/leaderboard');
    assert.equal(anonymous.status, 401);
  });
});

describe('group rooms, moderation and real-time events', () => {
  let ownerCookie;
  let memberCookie;
  let outsiderCookie;
  let roomId;
  let ownerId;
  let memberId;

  before(async () => {
    const owner = await signup('roomowner@example.com', 'RoomOwner');
    ownerCookie = owner.cookie;
    ownerId = owner.id;
    const member = await signup('roommember@example.com', 'RoomMember');
    memberCookie = member.cookie;
    memberId = member.id;
    const outsider = await signup('outsider@example.com', 'Outsider');
    outsiderCookie = outsider.cookie;
    await request('/api/profile/study', { method: 'POST', cookie: ownerCookie, body: { subject: 'Mathematics' } });
    await request('/api/profile/study', { method: 'POST', cookie: memberCookie, body: { subject: 'Mathematics' } });
    const created = await request('/api/rooms', { method: 'POST', cookie: ownerCookie, body: { subject: 'Mathematics' } });
    assert.equal(created.status, 201);
    roomId = created.body.room.id;
  });

  it('validates the subject on the server and supports owner-approved join requests', async () => {
    const wrong = await request(`/api/rooms/${roomId}/join`, { method: 'POST', cookie: outsiderCookie, body: { subject: 'Mathematics' } });
    assert.equal(wrong.status, 403, 'declaring a subject without studying it is rejected');

    const asked = await request(`/api/rooms/${roomId}/requests`, { method: 'POST', cookie: memberCookie, body: { subject: 'Mathematics' } });
    assert.equal(asked.status, 201);
    const asMember = await request(`/api/rooms/${roomId}/requests`, { cookie: memberCookie });
    assert.equal(asMember.status, 403, 'ordinary members cannot review requests');
    const listed = await request(`/api/rooms/${roomId}/requests`, { cookie: ownerCookie });
    assert.equal(listed.status, 200);
    const pending = listed.body.requests.find((r) => r.user_id === memberId);
    assert.ok(pending);
    const denied = await request(`/api/rooms/${roomId}/requests/${pending.id}/decline`, { method: 'POST', cookie: ownerCookie, body: {} });
    assert.equal(denied.body.status, 'declined');
    const stillBlocked = await request(`/api/rooms/${roomId}/details`, { cookie: memberCookie });
    assert.equal(stillBlocked.status, 403);

    const askedAgain = await request(`/api/rooms/${roomId}/requests`, { method: 'POST', cookie: memberCookie, body: { subject: 'Mathematics' } });
    assert.equal(askedAgain.status, 201);
    const again = await request(`/api/rooms/${roomId}/requests`, { cookie: ownerCookie });
    const requestId = again.body.requests.find((r) => r.user_id === memberId && r.status === 'pending').id;
    const approved = await request(`/api/rooms/${roomId}/requests/${requestId}/approve`, { method: 'POST', cookie: ownerCookie, body: {} });
    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    assert.equal(approved.body.status, 'approved');
    const details = await request(`/api/rooms/${roomId}/details`, { cookie: memberCookie });
    assert.equal(details.status, 200, `approved member can now read room metadata: ${JSON.stringify(details.body)} approve=${JSON.stringify(approved.body)}`);
    const notes = await request(`/api/rooms/${roomId}/messages`, { cookie: outsiderCookie });
    assert.equal(notes.status, 403);
  });

  it('sanitizes chat, limits reporting to members and supports block/mute', async () => {
    const message = await request(`/api/rooms/${roomId}/messages`, {
      method: 'POST', cookie: ownerCookie, body: { body: 'You idiot, focus please' },
    });
    assert.equal(message.status, 201);
    assert.ok(!message.body.message.body.includes('idiot'), 'insulting words are masked');
    const outsiderReport = await request('/api/messages/report', {
      method: 'POST', cookie: outsiderCookie, body: { messageId: message.body.message.id, reason: 'rude' },
    });
    assert.equal(outsiderReport.status, 403, 'non-members cannot report private room messages');
    await request('/api/messages/report', { method: 'POST', cookie: ownerCookie, body: { messageId: message.body.message.id, reason: 'rude' } });
    const flagged = await request('/api/messages/report', { method: 'POST', cookie: memberCookie, body: { messageId: message.body.message.id, reason: 'rude' } });
    assert.equal(flagged.status, 200);
    const messages = await request(`/api/rooms/${roomId}/messages`, { cookie: ownerCookie });
    assert.equal(messages.body.messages.find((m) => m.id === message.body.message.id).flagged, 1);

    const muted = await request(`/api/rooms/${roomId}/mute`, { method: 'POST', cookie: ownerCookie, body: { userId: memberId } });
    assert.equal(muted.status, 200);
    const muteList = await request(`/api/rooms/${roomId}/mute`, { cookie: ownerCookie });
    assert.ok(muteList.body.muted.includes(memberId));
    await request(`/api/rooms/${roomId}/mute?userId=${memberId}`, { method: 'DELETE', cookie: ownerCookie });

    const blocked = await request('/api/users/block', { method: 'POST', cookie: ownerCookie, body: { userId: memberId } });
    assert.equal(blocked.status, 200);
    const hidden = await request(`/api/rooms/${roomId}/messages`, { cookie: ownerCookie });
    assert.ok(!hidden.body.messages.some((m) => m.user_id === memberId), 'blocked members are hidden from this viewer');
  });

  it('streams room events over SSE to current members only', async () => {
    const controller = new AbortController();
    const stream = await request(`/api/rooms/${roomId}/events`, { cookie: memberCookie, signal: controller.signal, stream: true });
    assert.equal(stream.status, 200);
    assert.match(stream.headers.get('content-type') || '', /text\/event-stream/);
    const sent = await request(`/api/rooms/${roomId}/messages`, {
      method: 'POST', cookie: ownerCookie, body: { body: 'Streaming works' },
    });
    assert.equal(sent.status, 201);
    const reader = stream.response.body.getReader();
    const decoder = new TextDecoder();
    let received = '';
    const timeout = new Promise((resolve) => setTimeout(resolve, 1500));
    let chunk = await Promise.race([reader.read(), timeout]);
    if (chunk && chunk.value) received += decoder.decode(chunk.value, { stream: true });
    chunk = await Promise.race([reader.read(), timeout]);
    if (chunk && chunk.value) received += decoder.decode(chunk.value, { stream: true });
    controller.abort();
    assert.match(received, /event: message/);
    const dataLine = received.split('\n').find((line) => line.startsWith('data: '));
    assert.ok(dataLine, 'the SSE frame carries a JSON payload');
    const payload = JSON.parse(dataLine.slice(6));
    assert.deepEqual(Object.keys(payload).sort(), ['at', 'body', 'display_name', 'flagged', 'id', 'user_id'], 'SSE uses the same message shape as GET /messages');
  });
});

describe('friends, direct messages, presence and notifications', () => {
  let alice;
  let bob;
  let carol;

  before(async () => {
    alice = await signup('alice@example.com', 'Alice');
    bob = await signup('bob@example.com', 'Bob');
    carol = await signup('carol@example.com', 'Carol');
    await request('/api/profile/study', { method: 'POST', cookie: alice.cookie, body: { subject: 'History' } });
    await request('/api/profile/study', { method: 'POST', cookie: bob.cookie, body: { subject: 'History' } });
  });

  it('allows friend requests only with acceptance, then permits DMs', async () => {
    const sent = await request('/api/friends/request', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    assert.equal(sent.status, 201);
    const incoming = await request('/api/friends/requests', { cookie: bob.cookie });
    assert.ok(incoming.body.incoming.some((r) => r.userId === alice.id));
    const earlyDm = await request('/api/dm/messages', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id, body: 'hello' } });
    assert.equal(earlyDm.status, 403, 'DMs require an accepted friendship');
    const requestId = incoming.body.incoming.find((r) => r.userId === alice.id).id;
    const accepted = await request(`/api/friends/request/${requestId}/accept`, { method: 'POST', cookie: bob.cookie, body: {} });
    assert.equal(accepted.status, 200);
    const friends = await request('/api/friends', { cookie: alice.cookie });
    assert.ok(friends.body.friends.some((f) => f.id === bob.id));
    const dm = await request('/api/dm/messages', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id, body: 'After class?' } });
    assert.equal(dm.status, 201);
    const read = await request(`/api/dm/messages?with=${alice.id}`, { cookie: bob.cookie });
    assert.equal(read.status, 200);
    assert.equal(read.body.messages[0].body, 'After class?');
    const strangerRead = await request(`/api/dm/messages?with=${bob.id}`, { cookie: carol.cookie });
    assert.equal(strangerRead.status, 403, 'private DMs are not readable by strangers');
  });

  it('supports follows, discovery, study invites, reports and notification settings', async () => {
    // Direct follows belong to public accounts; private accounts always ask first.
    const publicBob = await request('/api/me/preferences', {
      method: 'PUT', cookie: bob.cookie, body: { settings: { discoverable: true } },
    });
    assert.equal(publicBob.status, 200);
    const follow = await request('/api/follows', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    assert.equal(follow.status, 200);
    const follows = await request('/api/follows', { cookie: alice.cookie });
    assert.ok(follows.body.following.some((u) => u.id === bob.id));
    const search = await request('/api/users/search?q=Bob', { cookie: alice.cookie });
    assert.ok(search.body.users.some((u) => u.id === bob.id));

    const invite = await request('/api/invites', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id, subject: 'History' } });
    assert.equal(invite.status, 201);
    const invites = await request('/api/invites', { cookie: bob.cookie });
    const inviteId = invites.body.invites[0].id;
    const inviteResult = await request(`/api/invites/${inviteId}/accept`, { method: 'POST', cookie: bob.cookie, body: {} });
    assert.equal(inviteResult.body.status, 'accepted');

    const report = await request('/api/users/report', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id, reason: 'spam' } });
    assert.equal(report.status, 201);
    const reportAgain = await request('/api/users/report', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id, reason: 'spam again' } });
    assert.equal(reportAgain.status, 201);
    const duplicate = await request('/api/users/report', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id, reason: 'spam again' } });
    assert.equal(duplicate.status, 201, 'duplicate reports are silently ignored');

    const before = await request('/api/notifications', { cookie: bob.cookie });
    assert.ok(before.body.unread >= 3, JSON.stringify(before.body));
    const ids = new Set(before.body.notifications.map((n) => n.id));
    assert.equal(ids.size, before.body.notifications.length, 'notifications are deduplicated');
    const quiet = await request('/api/me/preferences', {
      method: 'PUT', cookie: bob.cookie, body: { settings: { notifyDms: false } },
    });
    assert.equal(quiet.status, 200);
    const previous = before.body.unread;
    await request('/api/dm/messages', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id, body: 'quiet please' } });
    const after = await request('/api/notifications', { cookie: bob.cookie });
    assert.equal(after.body.unread, previous, 'notification preferences are respected');
    const readAll = await request('/api/notifications/read-all', { method: 'POST', cookie: bob.cookie, body: {} });
    assert.equal(readAll.status, 200);
    const cleared = await request('/api/notifications', { cookie: bob.cookie });
    assert.equal(cleared.body.unread, 0);
  });

  it('keeps presence minimal, opt-in and time-limited', async () => {
    const hidden = await request('/api/presence', {
      method: 'POST', cookie: alice.cookie,
      body: { visible: false, subject: 'History', startedAt: Date.now() },
    });
    assert.equal(hidden.status, 200);
    const none = await request('/api/presence', { cookie: bob.cookie });
    assert.ok(!none.body.presence.some((p) => p.user_id === alice.id));
    const shown = await request('/api/presence', {
      method: 'POST', cookie: alice.cookie,
      body: { visible: true, subject: 'History', startedAt: Date.now() },
    });
    assert.equal(shown.status, 200);
    const visible = await request('/api/presence', { cookie: bob.cookie });
    const entry = visible.body.presence.find((p) => p.user_id === alice.id);
    assert.ok(entry);
    assert.deepEqual(Object.keys(entry).sort(), ['display_name', 'last_seen', 'started_at', 'subject', 'user_id'].sort());
  });

  it('never lets a user edit another account role or preferences', async () => {
    const attempt = await request('/api/me/preferences', {
      method: 'PUT', cookie: carol.cookie,
      body: { profile: { role: 'admin', userId: bob.id }, settings: { voiceEnabled: true } },
    });
    assert.equal(attempt.status, 200);
    const bobMe = await request('/api/auth/me', { cookie: bob.cookie });
    assert.equal(bobMe.body.user.role, 'user');
    const bobPrefs = await request('/api/me/preferences', { cookie: bob.cookie });
    assert.ok(!('role' in bobPrefs.body.settings));
  });
});

describe('storage and access boundaries', () => {
  it('returns only the signed-in user\'s sessions and rejects unknown endpoints', async () => {
    const user = await signup('boundary@example.com', 'Boundary');
    const mine = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: { subject: 'Art', plannedStart: Date.now() - 1000, plannedEnd: Date.now() + 5 * 60_000 - 1000 },
    });
    const list = await request('/api/sessions', { cookie: user.cookie });
    assert.ok(list.body.sessions.every((s) => s.user_id === user.id));
    assert.ok(list.body.sessions.some((s) => s.id === mine.body.session.id));
    const unknown = await request('/api/not-a-real-endpoint', { cookie: user.cookie });
    assert.equal(unknown.status, 404);
    const badJson = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
    assert.equal(badJson.status, 400);
  });
});

describe('new additions: signup personalization, timer bounds and group-only screen sharing', () => {
  it('persists animal/drink choices at signup and validates later preference edits', async () => {
    const created = await request('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'personalize@example.com', displayName: 'Personalize', password: 'Passw0rd!23',
        companionAnimal: 'fox', drink: 'bubble_tea', snack: 'cookies', role: 'admin',
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.user.role, 'user', 'personalization data cannot escalate role');
    const prefs = await request('/api/me/preferences', { cookie: created.cookie });
    assert.equal(prefs.status, 200);
    assert.equal(prefs.body.settings.companionAnimal, 'fox');
    assert.equal(prefs.body.settings.drink, 'bubble_tea');
    assert.equal(prefs.body.settings.snack, 'cookies');
    assert.equal(prefs.body.settings.personalizationChosen, true, 'an explicit marker prevents repeat prompts');

    const invalid = await request('/api/me/preferences', {
      method: 'PUT', cookie: created.cookie,
      body: { settings: { companionAnimal: 'dragon', drink: 'soda', personalizationChosen: false } },
    });
    assert.equal(invalid.status, 400, 'invalid choices are rejected');
    const changed = await request('/api/me/preferences', {
      method: 'PUT', cookie: created.cookie,
      body: { settings: { companionAnimal: 'snake', drink: 'iced_coffee', personalizationChosen: true } },
    });
    assert.equal(changed.status, 200);
    const after = await request('/api/me/preferences', { cookie: created.cookie });
    assert.equal(after.body.settings.companionAnimal, 'snake');
    assert.equal(after.body.settings.drink, 'iced_coffee');

    const other = await request('/api/me/preferences', {
      method: 'PUT', cookie: created.cookie,
      body: { settings: { companionAnimal: 'other', drink: 'other', personalizationChosen: true } },
    });
    assert.equal(other.status, 200, 'explicit other choices are accepted');
    const afterOther = await request('/api/me/preferences', { cookie: created.cookie });
    assert.equal(afterOther.body.settings.companionAnimal, 'other');
    assert.equal(afterOther.body.settings.drink, 'other');

    const fallback = await request('/api/auth/signup', {
      method: 'POST',
      body: { email: 'personalize-default@example.com', displayName: 'Default', password: 'Passw0rd!23', companionAnimal: 'dragon' },
    });
    assert.equal(fallback.status, 201);
    const fallbackPrefs = await request('/api/me/preferences', { cookie: fallback.cookie });
    assert.equal(fallbackPrefs.body.settings.companionAnimal, 'cat', 'unknown choices fall back to safe defaults');
  });

  it('persists private profile fields and shares only the chosen animal in rooms', async () => {
    const user = await signup('private-profile@example.com', 'Private Student');
    const picture = 'data:image/png;base64,iVBORw0KGgo=';
    const saved = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie,
      body: {
        profile: {
          displayName: 'Private Student', fullName: 'Private Student Real Name', optionalRealName: 'P. Student',
          university: 'Cairo University', department: 'Computer Science', academicYear: 'Third year',
          preferredTitle: 'Engineer', college: 'engineering', address: 'feminine', addressStyle: 'firstName',
          language: 'ar', profilePicture: picture, companionIdleAnimationsEnabled: true,
        },
        settings: { companionAnimal: 'dog', companionIdleAnimationsEnabled: false, personalizationChosen: true },
        role: 'admin', email: 'escalate@example.com', passwordHash: 'nope', userId: 'someone-else',
      },
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const prefs = await request('/api/me/preferences', { cookie: user.cookie });
    assert.equal(prefs.body.profile.university, 'Cairo University');
    assert.equal(prefs.body.profile.department, 'Computer Science');
    assert.equal(prefs.body.profile.academicYear, 'Third year');
    assert.equal(prefs.body.profile.preferredTitle, 'Engineer');
    assert.equal(prefs.body.profile.addressStyle, 'firstName');
    assert.equal(prefs.body.profile.profilePicture, picture);
    assert.equal(prefs.body.settings.companionIdleAnimationsEnabled, false);
    assert.equal(prefs.body.profile.role, undefined, 'role is never part of the profile payload');
    assert.equal(prefs.body.profile.email, undefined, 'email is never part of the profile payload');

    const badStyle = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie, body: { profile: { addressStyle: 'guess-from-camera' } },
    });
    assert.equal(badStyle.status, 400, 'unsupported addressing styles are rejected');
    const badPicture = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie, body: { profile: { profilePicture: 'javascript:alert(1)' } },
    });
    assert.equal(badPicture.status, 400, 'profile pictures must be small image data URLs');

    const room = await request('/api/rooms', { method: 'POST', cookie: user.cookie, body: { subject: 'Privacy' } });
    assert.equal(room.status, 201);
    const details = await request(`/api/rooms/${room.body.room.id}/details`, { cookie: user.cookie });
    assert.equal(details.status, 200);
    const participant = details.body.participants.find((p) => p.user_id === user.id);
    assert.ok(participant);
    assert.equal(participant.animal, 'dog');
    assert.equal(participant.display_name, 'Private Student');
    assert.equal(participant.university, undefined);
    assert.equal(participant.profilePicture, undefined);
    assert.equal(participant.addressStyle, undefined);
  });

  it('enforces 5–120 whole-minute planned sessions and extension limits', async () => {
    const user = await signup('timer-bounds@example.com', 'TimerBounds');
    const now = Date.now();
    const tooShort = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: { subject: 'Physics', plannedStart: now - 1000, plannedEnd: now + 4 * 60_000 },
    });
    assert.equal(tooShort.status, 400, 'sessions shorter than 5 minutes are rejected');
    const tooLong = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: { subject: 'Physics', plannedStart: now - 1000, plannedEnd: now + 121 * 60_000 },
    });
    assert.equal(tooLong.status, 400, 'sessions longer than 120 minutes are rejected');
    const fractional = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: { subject: 'Physics', plannedStart: now - 1000, plannedEnd: now + 5 * 60_000 + 30_000 },
    });
    assert.equal(fractional.status, 400, 'fractional minutes are rejected');
    const valid = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: { subject: 'Physics', plannedStart: now - 1000, plannedEnd: now + 5 * 60_000 },
    });
    assert.equal(valid.status, 201, 'exactly five minutes is allowed');
    const overExtend = await request(`/api/sessions/${valid.body.session.id}/extend`, {
      method: 'POST', cookie: user.cookie, body: { minutes: 120 },
    });
    assert.equal(overExtend.status, 400, 'an extension cannot exceed the 120-minute total');
    const badExtend = await request(`/api/sessions/${valid.body.session.id}/extend`, {
      method: 'POST', cookie: user.cookie, body: { minutes: 0 },
    });
    assert.equal(badExtend.status, 400);
  });

  let roomId;
  let ownerCookie;
  let memberCookie;
  let outsiderCookie;
  let ownerId;
  let memberId;

  before(async () => {
    const owner = await signup('screen-owner@example.com', 'ScreenOwner');
    ownerCookie = owner.cookie; ownerId = owner.id;
    const member = await signup('screen-member@example.com', 'ScreenMember');
    memberCookie = member.cookie; memberId = member.id;
    const outsider = await signup('screen-outsider@example.com', 'ScreenOutsider');
    outsiderCookie = outsider.cookie;
    await request('/api/profile/study', { method: 'POST', cookie: ownerCookie, body: { subject: 'Biology' } });
    await request('/api/profile/study', { method: 'POST', cookie: memberCookie, body: { subject: 'Biology' } });
    const created = await request('/api/rooms', { method: 'POST', cookie: ownerCookie, body: { subject: 'Biology' } });
    assert.equal(created.status, 201);
    roomId = created.body.room.id;
    const asked = await request(`/api/rooms/${roomId}/requests`, { method: 'POST', cookie: memberCookie, body: { subject: 'Biology' } });
    assert.equal(asked.status, 201);
    const listed = await request(`/api/rooms/${roomId}/requests`, { cookie: ownerCookie });
    const requestId = listed.body.requests.find((r) => r.user_id === memberId && r.status === 'pending').id;
    const approved = await request(`/api/rooms/${roomId}/requests/${requestId}/approve`, { method: 'POST', cookie: ownerCookie, body: {} });
    assert.equal(approved.status, 200);
  });

  it('keeps screen-share signaling authenticated and group-member-only', async () => {
    const unauth = await request(`/api/rooms/${roomId}/screen/start`, { method: 'POST', body: {} });
    assert.equal(unauth.status, 401, 'anonymous users cannot start sharing');
    const outsiderStart = await request(`/api/rooms/${roomId}/screen/start`, { method: 'POST', cookie: outsiderCookie, body: {} });
    assert.equal(outsiderStart.status, 403, 'non-members cannot start sharing');
    const outsiderView = await request(`/api/rooms/${roomId}/screen`, { cookie: outsiderCookie });
    assert.equal(outsiderView.status, 403, 'non-members cannot even read share state');

    const started = await request(`/api/rooms/${roomId}/screen/start`, { method: 'POST', cookie: ownerCookie, body: {} });
    assert.equal(started.status, 200, JSON.stringify(started.body));
    assert.equal(started.body.share.ownerId, ownerId);
    assert.ok(started.body.share.startedAt);

    const second = await request(`/api/rooms/${roomId}/screen/start`, { method: 'POST', cookie: memberCookie, body: {} });
    assert.equal(second.status, 409, 'only one person can share at a time');

    const badStop = await request(`/api/rooms/${roomId}/screen/stop`, { method: 'POST', cookie: memberCookie, body: {} });
    assert.equal(badStop.status, 403, 'only the sharer can stop the session');

    const selfSignal = await request(`/api/rooms/${roomId}/screen/signal`, {
      method: 'POST', cookie: ownerCookie, body: { to: ownerId, type: 'offer', payload: { sdp: 'x', type: 'offer' } },
    });
    assert.equal(selfSignal.status, 400);
    const outsiderSignal = await request(`/api/rooms/${roomId}/screen/signal`, {
      method: 'POST', cookie: ownerCookie, body: { to: (await request('/api/auth/me', { cookie: outsiderCookie })).body.user.id, type: 'offer', payload: {} },
    });
    assert.equal(outsiderSignal.status, 403, 'signals cannot target non-members');
    const badType = await request(`/api/rooms/${roomId}/screen/signal`, {
      method: 'POST', cookie: ownerCookie, body: { to: memberId, type: 'steal-control', payload: {} },
    });
    assert.equal(badType.status, 400, 'unknown signaling types are rejected');

    const viewed = await request(`/api/rooms/${roomId}/screen`, { cookie: memberCookie });
    assert.equal(viewed.status, 200);
    assert.equal(viewed.body.share.ownerId, ownerId, 'members can see who is sharing');

    const stopped = await request(`/api/rooms/${roomId}/screen/stop`, { method: 'POST', cookie: ownerCookie, body: {} });
    assert.equal(stopped.status, 200);
    const afterStop = await request(`/api/rooms/${roomId}/screen`, { cookie: memberCookie });
    assert.equal(afterStop.body.share, null, 'state clears immediately after stopping');
  });

  it('never records screen media or persists signaling data', async () => {
    // Media is peer-to-peer; the server only keeps transient state in memory.
    // There must be no database table or column for screen frames, recordings
    // or signaling logs, and no public/guessable share URL can exist.
    const tables = dbLib.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
    assert.ok(!tables.some((name) => /screen|record|video|media/i.test(name)), `no screen media tables: ${tables.join(', ')}`);
    const guessable = await request(`/api/rooms/${roomId}/screen/live`, { cookie: outsiderCookie });
    assert.equal(guessable.status, 404, 'there is no public screen-viewing URL');
    const started = await request(`/api/rooms/${roomId}/screen/start`, { method: 'POST', cookie: ownerCookie, body: {} });
    assert.equal(started.status, 200);
    await request(`/api/rooms/${roomId}/leave`, { method: 'POST', cookie: ownerCookie, body: {} });
    const afterLeave = await request(`/api/rooms/${roomId}/screen`, { cookie: memberCookie });
    assert.equal(afterLeave.body.share, null, 'leaving the room stops the share immediately');
  });
});

describe('active-minute encouragement and server-owned breaks', () => {
  it('fires once after 25 active minutes, ignores breaks and survives polling', async () => {
    const user = await signup('encourage@example.com', 'Encouraged');
    const at = Date.now();
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: {
        subject: 'Chemistry',
        plannedStart: at - 30 * 60_000,
        plannedEnd: at + 10 * 60_000,
        actualStart: at - 30 * 60_000,
      },
    });
    assert.equal(started.status, 201, JSON.stringify(started.body));
    const id = started.body.session.id;

    // A six-minute break makes the same wall clock only 24 active minutes.
    const paused = await request(`/api/sessions/${id}/pause`, { method: 'POST', cookie: user.cookie, body: { at: at - 6 * 60_000 } });
    assert.equal(paused.status, 200);
    const resumed = await request(`/api/sessions/${id}/resume`, { method: 'POST', cookie: user.cookie, body: { at } });
    assert.equal(resumed.status, 200);
    assert.ok(resumed.body.breakMs >= 6 * 60_000 - 1000, 'break time is server-owned');

    const before = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(before.body.encouragement, null, '26 wall-clock minutes minus 6 break minutes is under 25 active minutes');

    // Move only the active clock forward; the recorded break stays untouched.
    dbLib.db.prepare('UPDATE study_sessions SET actual_start = ? WHERE id = ?').run(at - 34 * 60_000, id);
    const first = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(first.status, 200);
    assert.ok(first.body.encouragement, JSON.stringify(first.body));
    assert.equal(first.body.encouragement.milestone, 1);
    assert.match(first.body.encouragement.phrase, /[\u0600-\u06FF]/, 'the encouragement is Egyptian Arabic text');
    assert.equal(first.body.session.encouragement_milestone, 1);

    const again = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(again.body.encouragement, null, 'a second poll cannot replay the same milestone');
    const notes = await request('/api/notifications', { cookie: user.cookie });
    assert.equal(notes.body.notifications.filter((n) => n.type === 'encouragement').length, 1, 'notification dedupe holds');

    // A client sending breakMs: 0 cannot erase server-owned break accounting.
    const finished = await request(`/api/sessions/${id}/complete`, {
      method: 'POST', cookie: user.cookie, body: { at, breakMs: 0 },
    });
    assert.equal(finished.status, 200);
    assert.ok(finished.body.session.break_ms >= 6 * 60_000 - 1000, 'completion cannot erase breaks');
  });

  it('stays quiet when the encouragement setting is off', async () => {
    const user = await signup('no-encourage@example.com', 'QuietFocus');
    await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie, body: { settings: { encouragementEnabled: false } },
    });
    const at = Date.now();
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: { subject: 'Math', plannedStart: at - 30 * 60_000, plannedEnd: at + 10 * 60_000, actualStart: at - 30 * 60_000 },
    });
    const active = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(active.body.encouragement, null, 'the optional switch is respected');
    assert.equal(started.status, 201);
  });
});

describe('Phase 1: saved pet cosmetics and the ten-active-minute chase', () => {
  it('fires one short chase after ten active minutes, excludes breaks and grants no reward', async () => {
    const user = await signup('chase@example.com', 'Chaser');
    const at = Date.now();
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: {
        subject: 'Physics', plannedStart: at - 14 * 60_000,
        plannedEnd: at + 16 * 60_000, actualStart: at - 14 * 60_000,
      },
    });
    assert.equal(started.status, 201, JSON.stringify(started.body));
    const id = started.body.session.id;

    // Six recorded break minutes make fourteen wall-clock minutes only eight
    // active minutes, so there is no chase yet.
    const paused = await request(`/api/sessions/${id}/pause`, { method: 'POST', cookie: user.cookie, body: { at: at - 6 * 60_000 } });
    assert.equal(paused.status, 200);
    const resumed = await request(`/api/sessions/${id}/resume`, { method: 'POST', cookie: user.cookie, body: { at } });
    assert.equal(resumed.status, 200);
    const early = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(early.body.chase, null, 'break time never counts toward the chase');

    // Move only the active clock; the server-owned break remains untouched.
    // A five-second margin keeps the assertion clear of millisecond clock skew.
    dbLib.db.prepare('UPDATE study_sessions SET actual_start = ? WHERE id = ?').run(at - 16 * 60_000 - 5000, id);
    const first = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(first.status, 200);
    assert.ok(first.body.chase, JSON.stringify(first.body));
    assert.equal(first.body.chase.milestone, 1);
    assert.equal(first.body.chase.message, 'يلا ركّز في مذاكرتك! 🐾');
    assert.ok(first.body.chase.durationMs >= 3000 && first.body.chase.durationMs <= 5000, 'the interaction is 3–5 seconds');
    assert.ok(['dart', 'hop', 'orbit', 'tag'].includes(first.body.chase.variant));
    assert.equal(first.body.session.chase_milestone, 1);

    const again = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(again.body.chase, null, 'a poll or a refresh cannot replay the same milestone');

    // A later active ten minutes is a genuinely new milestone and may fire again.
    dbLib.db.prepare('UPDATE study_sessions SET actual_start = ? WHERE id = ?').run(at - 26 * 60_000 - 5000, id);
    const second = await request('/api/sessions/active', { cookie: user.cookie });
    assert.ok(second.body.chase, JSON.stringify(second.body));
    assert.equal(second.body.chase.milestone, 2, 'repeating chase follows real active time');
    assert.equal(second.body.session.chase_milestone, 2);
    const noReplay = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(noReplay.body.chase, null, 'duplicate poll cannot replay milestone two');

    const notes = await request('/api/notifications', { cookie: user.cookie });
    assert.equal(notes.body.notifications.filter((n) => ['encouragement', 'chase'].includes(n.type)).length, 0,
      'the chase is not an achievement, notification or reward');
  });

  it('does not consume a suppressed milestone and never animates a paused session', async () => {
    const user = await signup('chase-quiet@example.com', 'QuietChaser');
    await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie,
      body: { settings: { reducedMotion: true, ambientAnimationsEnabled: false } },
    });
    const at = Date.now();
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: {
        subject: 'Math', plannedStart: at - 20 * 60_000,
        plannedEnd: at + 10 * 60_000, actualStart: at - 20 * 60_000,
      },
    });
    assert.equal(started.status, 201);
    const id = started.body.session.id;
    const quiet = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(quiet.body.chase, null, 'reduced motion and the ambient-off switch are respected');
    assert.equal(quiet.body.session.chase_milestone, 0, 'a suppressed milestone is not consumed');

    await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie,
      body: { settings: { reducedMotion: false, ambientAnimationsEnabled: true } },
    });
    const paused = await request(`/api/sessions/${id}/pause`, { method: 'POST', cookie: user.cookie, body: { at } });
    assert.equal(paused.status, 200);
    const onBreak = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(onBreak.body.chase, null, 'a paused session stays still');
    assert.equal(onBreak.body.session.chase_milestone, 0);

    const resumed = await request(`/api/sessions/${id}/resume`, { method: 'POST', cookie: user.cookie, body: { at } });
    assert.equal(resumed.status, 200);
    const visible = await request('/api/sessions/active', { cookie: user.cookie });
    assert.equal(visible.body.chase.milestone, 2, 'the same real active run can still show the chase after motion is enabled');
  });

  it('persists owned pet cosmetics and unlocks the rest only after genuine lifetime hours', async () => {
    const owner = await signup('pet-cosmetics@example.com', 'PetOwner');
    const viewer = await signup('pet-viewer@example.com', 'PetViewer');
    const saved = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie,
      body: {
        settings: {
          companionAnimal: 'rabbit', pixelHairColor: 'auburn', ambientAnimationsEnabled: true,
          petOutfit: 'bandana', petAccessory: 'bow', cosmeticsVisible: true,
        },
      },
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));

    const prefs = await request('/api/me/preferences', { cookie: owner.cookie });
    assert.equal(prefs.body.settings.petOutfit, 'bandana', 'the starter pet outfit is owned immediately');
    assert.equal(prefs.body.settings.petAccessory, 'bow', 'the starter pet accessory is owned immediately');
    assert.equal(prefs.body.settings.pixelHairColor, 'dark', 'a locked hair colour is not saved by a forged request');
    assert.equal(prefs.body.settings.companionAnimal, 'rabbit');

    const fresh = await request('/api/me/world', { cookie: owner.cookie });
    assert.equal(fresh.body.character.hairColor, 'dark');
    assert.deepEqual(fresh.body.world.pet, { animal: 'rabbit', outfit: 'bandana', accessory: 'bow' },
      'only owned starter pet items are shown');
    assert.equal(fresh.body.progress.lifetimeHours, 0);
    assert.ok(!fresh.body.unlocks.petOutfit.includes('scarf'), 'non-starter pet outfits start locked');

    const forged = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie, body: { settings: { petOutfit: 'scarf' } },
    });
    assert.equal(forged.status, 200);
    const forgedPrefs = await request('/api/me/preferences', { cookie: owner.cookie });
    assert.equal(forgedPrefs.body.settings.petOutfit, 'bandana', 'a locked pet outfit falls back to an owned item');

    const rejected = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie, body: { settings: { petOutfit: 'crown' } },
    });
    assert.equal(rejected.status, 400, 'unknown pet cosmetic IDs are rejected');

    // Six genuine completed hours unlock the first pet reward (scarf at 6h).
    for (let i = 0; i < 3; i += 1) await completedSessionOf(owner.cookie, 'Biology', 120, i + 1);
    const six = await request('/api/me/world', { cookie: owner.cookie });
    assert.equal(six.body.progress.lifetimeHours, 6);
    assert.ok(six.body.unlocks.petOutfit.includes('scarf'), 'the six-hour pet outfit is unlocked');
    assert.ok(!six.body.unlocks.hairColor.includes('auburn'), 'the nine-hour hair colour is still locked');
    const scarfed = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie, body: { settings: { petOutfit: 'scarf' } },
    });
    assert.equal(scarfed.status, 200, JSON.stringify(scarfed.body));

    // Nine genuine hours unlock the first hair-colour reward (auburn at 9h).
    for (let i = 0; i < 3; i += 1) await completedSessionOf(owner.cookie, 'Biology', 60, i + 5);
    const nine = await request('/api/me/world', { cookie: owner.cookie });
    assert.equal(nine.body.progress.lifetimeHours, 9);
    assert.ok(nine.body.unlocks.hairColor.includes('auburn'));
    const coloured = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie, body: { settings: { pixelHairColor: 'auburn' } },
    });
    assert.equal(coloured.status, 200, JSON.stringify(coloured.body));

    const earned = await request('/api/me/world', { cookie: owner.cookie });
    assert.equal(earned.body.character.hairColor, 'auburn');
    assert.equal(earned.body.world.pet.outfit, 'scarf');
    assert.equal(earned.body.world.pet.accessory, 'bow');

    const asked = await request('/api/follows', { method: 'POST', cookie: viewer.cookie, body: { userId: owner.id } });
    assert.equal(asked.status, 200);
    const pending = await request('/api/follows/requests', { cookie: owner.cookie });
    await request(`/api/follows/requests/${pending.body.incoming[0].id}/accept`, {
      method: 'POST', cookie: owner.cookie, body: {},
    });
    const profile = await request(`/api/users/${owner.id}/profile`, { cookie: viewer.cookie });
    assert.equal(profile.status, 200);
    assert.equal(profile.body.profile.character.hairColor, 'auburn');
    assert.deepEqual(profile.body.profile.world.pet, { animal: 'rabbit', outfit: 'scarf', accessory: 'bow' },
      'the same decorated companion follows the opted-in public profile');
  });
});

describe('public profiles, follow requests and shared study rooms', () => {
  it('asks a private profile first and only shares opted-in aggregates', async () => {
    const owner = await signup('profile-owner@example.com', 'Profile Owner');
    const viewer = await signup('profile-viewer@example.com', 'Profile Viewer');
    const ownerId = owner.id;

    const privateView = await request(`/api/users/${ownerId}/profile`, { cookie: viewer.cookie });
    assert.equal(privateView.status, 200, 'a stranger can find the private account');
    const preview = privateView.body.profile;
    assert.equal(preview.isPrivate, true);
    assert.equal(preview.detailsUnlocked, false, 'the preview never unlocks details');
    assert.equal(preview.username, '', 'the handle stays behind the follow gate');
    assert.equal(preview.online, false, 'live presence stays behind the follow gate');
    assert.equal(preview.bio, '');
    assert.equal(preview.department, '');
    assert.equal(preview.college, '');
    assert.equal(preview.stats, null);
    assert.equal(preview.character, null);
    assert.equal(preview.world, null);
    assert.equal(preview.achievements.length, 0);
    assert.ok(!JSON.stringify(preview).includes('profile-owner@example.com'), 'no email in the preview');

    const ask = await request('/api/follows', { method: 'POST', cookie: viewer.cookie, body: { userId: ownerId } });
    assert.equal(ask.status, 200);
    assert.equal(ask.body.requested, true, 'a private profile creates a request instead of following');
    const pending = await request('/api/follows/requests', { cookie: owner.cookie });
    assert.ok(pending.body.incoming.some((r) => r.userId === viewer.id));
    const accepted = await request(`/api/follows/requests/${pending.body.incoming[0].id}/accept`, {
      method: 'POST', cookie: owner.cookie, body: {},
    });
    assert.equal(accepted.status, 200);
    const approvedView = await request(`/api/users/${ownerId}/profile`, { cookie: viewer.cookie });
    assert.equal(approvedView.status, 200, 'accepting the request opens the owner-chosen public fields');
    assert.equal(approvedView.body.profile.detailsUnlocked, true, 'an accepted follower sees the detail gate');
    assert.equal(approvedView.body.profile.stats, null, 'private aggregates stay hidden until opted in');
    const follows = await request('/api/follows', { cookie: viewer.cookie });
    assert.ok(follows.body.following.some((u) => u.id === ownerId));
    const duplicate = await request('/api/follows', { method: 'POST', cookie: viewer.cookie, body: { userId: ownerId } });
    assert.equal(duplicate.body.alreadyFollowing, true, 'duplicate follows are harmless');

    await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie,
      body: {
        profile: { college: 'engineering', department: 'Computer Science' },
        settings: {
          discoverable: true, themePalette: 'babyBlue', currentMood: 'happy',
          profileStatsVisible: true, collegeVisible: true, departmentVisible: false,
          profilePictureVisible: false, badgesVisible: true, companionAnimal: 'fox',
        },
      },
    });
    await completedSession(owner.cookie, 'Biology', 0);
    const profile = await request(`/api/users/${ownerId}/profile`, { cookie: viewer.cookie });
    assert.equal(profile.status, 200, JSON.stringify(profile.body));
    const data = profile.body.profile;
    assert.equal(data.college, 'engineering');
    assert.equal(data.department, '', 'department stays private');
    assert.equal(data.picture, '', 'a real picture stays private');
    assert.equal(data.animal, 'fox', 'the chosen animal is always safe to show');
    assert.equal(data.isFriend, false, 'following alone does not imply friendship');
    assert.equal(data.stats.sessions, 1);
    assert.equal(data.stats.minutes, 5);
    assert.ok(Array.isArray(data.badges));
    assert.ok(!JSON.stringify(data).includes('note'), 'no private notes or session details');

    const badPalette = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie, body: { settings: { themePalette: 'neon' } },
    });
    assert.equal(badPalette.status, 400, 'unknown palettes are rejected');
    const badMood = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie, body: { settings: { currentMood: 'inferred-from-camera' } },
    });
    assert.equal(badMood.status, 400, 'only manually chosen moods are accepted');
  });

  it('opens one subject-matched shared room when a study invitation is accepted', async () => {
    const alice = await signup('invite-alice@example.com', 'Invite Alice');
    const bob = await signup('invite-bob@example.com', 'Invite Bob');
    const requested = await request('/api/friends/request', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    assert.equal(requested.status, 201);
    const incoming = await request('/api/friends/requests', { cookie: bob.cookie });
    await request(`/api/friends/request/${incoming.body.incoming[0].id}/accept`, { method: 'POST', cookie: bob.cookie, body: {} });
    const friendProfile = await request(`/api/users/${bob.id}/profile`, { cookie: alice.cookie });
    assert.equal(friendProfile.body.profile.isFriend, true, 'friends can see the study-invite action');

    const invited = await request('/api/invites', {
      method: 'POST', cookie: alice.cookie, body: { userId: bob.id, subject: 'Astronomy' },
    });
    assert.equal(invited.status, 201);
    const invites = await request('/api/invites', { cookie: bob.cookie });
    const accepted = await request(`/api/invites/${invites.body.invites[0].id}/accept`, {
      method: 'POST', cookie: bob.cookie, body: {},
    });
    assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
    assert.equal(accepted.body.subject, 'astronomy');
    assert.ok(accepted.body.roomId, 'acceptance creates an authorised room');

    const members = dbLib.db.prepare('SELECT user_id FROM room_members WHERE room_id = ? AND left_at IS NULL').all(accepted.body.roomId);
    assert.deepEqual(members.map((m) => m.user_id).sort(), [alice.id, bob.id].sort());
    const room = dbLib.db.prepare('SELECT subject FROM rooms WHERE id = ?').get(accepted.body.roomId);
    assert.equal(room.subject, 'astronomy');
    const aliceRow = dbLib.db.prepare('SELECT current_subject FROM users WHERE id = ?').get(alice.id);
    const bobRow = dbLib.db.prepare('SELECT current_subject FROM users WHERE id = ?').get(bob.id);
    assert.equal(aliceRow.current_subject, 'astronomy');
    assert.equal(bobRow.current_subject, 'astronomy');

    const secondInvite = await request('/api/invites', {
      method: 'POST', cookie: alice.cookie, body: { userId: bob.id, subject: 'Biology' },
    });
    assert.equal(secondInvite.status, 201);
    const pending = await request('/api/invites', { cookie: bob.cookie });
    const declined = await request(`/api/invites/${pending.body.invites[0].id}/decline`, {
      method: 'POST', cookie: bob.cookie, body: {},
    });
    assert.equal(declined.body.status, 'declined');
    assert.equal(declined.body.roomId, null, 'declining does not create a room');
  });
});

describe('new profile, room and real-data guarantees', () => {
  it('normalises and persists a unique handle, including handle-based profile lookup', async () => {
    const created = await request('/api/auth/signup', {
      method: 'POST',
      body: { email: 'handle-owner@example.com', displayName: 'Handle Owner', password: 'Passw0rd!23', username: '@Mariam.Study' },
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.user.username, 'mariam.study');
    const viewer = await signup('handle-viewer@example.com', 'Handle Viewer');
    const taken = await request('/api/auth/signup', {
      method: 'POST',
      body: { email: 'handle-copy@example.com', displayName: 'Copy', password: 'Passw0rd!23', username: 'MARIAM.STUDY' },
    });
    assert.equal(taken.status, 409, 'handles are case-insensitive and unique');
    const invalid = await request('/api/me/preferences', {
      method: 'PUT', cookie: created.cookie, body: { profile: { username: 'admin' } },
    });
    assert.equal(invalid.status, 400, 'reserved handles cannot be claimed');
    const changed = await request('/api/me/preferences', {
      method: 'PUT', cookie: created.cookie,
      body: { profile: { username: '@New.Handle', bio: 'Study biology with me' }, settings: { discoverable: true, bioVisible: true } },
    });
    assert.equal(changed.status, 200, JSON.stringify(changed.body));
    const me = await request('/api/auth/me', { cookie: created.cookie });
    assert.equal(me.body.user.username, 'new.handle');
    const byHandle = await request('/api/users/@new.handle/profile', { cookie: viewer.cookie });
    assert.equal(byHandle.status, 200, JSON.stringify(byHandle.body));
    assert.equal(byHandle.body.profile.username, 'new.handle');
    assert.equal(byHandle.body.profile.bio, 'Study biology with me');
    assert.equal(byHandle.body.profile.stats, null, 'stats stay private until opted in');
  });

  it('keeps private rooms undiscoverable and makes chat retries idempotent', async () => {
    const host = await signup('private-host@example.com', 'Private Host');
    const guest = await signup('private-guest@example.com', 'Private Guest');
    await request('/api/profile/study', { method: 'POST', cookie: host.cookie, body: { subject: 'Astronomy' } });
    await request('/api/profile/study', { method: 'POST', cookie: guest.cookie, body: { subject: 'Astronomy' } });
    const privateRoom = await request('/api/rooms', {
      method: 'POST', cookie: host.cookie, body: { subject: 'Astronomy', visibility: 'private' },
    });
    assert.equal(privateRoom.status, 201);
    const privateId = privateRoom.body.room.id;
    const listed = await request('/api/rooms?subject=Astronomy', { cookie: guest.cookie });
    assert.ok(!listed.body.rooms.some((room) => room.id === privateId), 'private rooms never appear in discovery');
    const denied = await request(`/api/rooms/${privateId}/join`, {
      method: 'POST', cookie: guest.cookie, body: { subject: 'Astronomy' },
    });
    assert.equal(denied.status, 403, 'a guessed private room ID is denied');
    const deniedDetails = await request(`/api/rooms/${privateId}/details`, { cookie: guest.cookie });
    assert.equal(deniedDetails.status, 403);

    const publicRoom = await request('/api/rooms', { method: 'POST', cookie: host.cookie, body: { subject: 'Astronomy' } });
    const publicId = publicRoom.body.room.id;
    const joined = await request(`/api/rooms/${publicId}/join`, {
      method: 'POST', cookie: guest.cookie, body: { subject: 'Astronomy' },
    });
    assert.equal(joined.status, 200);
    const details = await request(`/api/rooms/${publicId}/details`, { cookie: host.cookie });
    assert.deepEqual(details.body.present.map((p) => p.user_id).sort(), [host.id, guest.id].sort(), 'presence is live and room-scoped');
    const first = await request(`/api/rooms/${publicId}/messages`, {
      method: 'POST', cookie: guest.cookie, body: { body: 'Retry-safe hello', clientMessageId: 'audit-msg-1' },
    });
    assert.equal(first.status, 201);
    const retry = await request(`/api/rooms/${publicId}/messages`, {
      method: 'POST', cookie: guest.cookie, body: { body: 'Retry-safe hello', clientMessageId: 'audit-msg-1' },
    });
    assert.equal(retry.status, 200);
    assert.equal(retry.body.duplicate, true);
    assert.equal(retry.body.message.id, first.body.message.id);
    const messages = await request(`/api/rooms/${publicId}/messages`, { cookie: host.cookie });
    assert.equal(messages.body.messages.filter((m) => m.body === 'Retry-safe hello').length, 1, 'a retry never duplicates chat');
  });

  it('publishes only opted-in highlights from completed sessions', async () => {
    const owner = await signup('highlight-owner@example.com', 'Highlight Owner');
    const viewer = await signup('highlight-viewer@example.com', 'Highlight Viewer');
    await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie,
      body: { settings: { discoverable: true, profileStatsVisible: true, badgesVisible: true, highlightsVisible: true, cosmeticsVisible: true, worldFurniture: 'plant' } },
    });
    await completedSession(owner.cookie, 'Chemistry', 0);
    const profile = await request(`/api/users/${owner.id}/profile`, { cookie: viewer.cookie });
    assert.equal(profile.status, 200);
    const data = profile.body.profile;
    assert.equal(data.stats.sessions, 1);
    assert.equal(data.stats.minutes, 5);
    assert.equal(data.stats.streak, 1);
    assert.deepEqual(data.achievements, ['أول جلسة']);
    assert.equal(data.highlights.length, 4);
    assert.equal(data.world.furniture, 'plant', 'an unlocked world item is reflected on the profile');
    assert.ok(!JSON.stringify(data).includes('Read one chapter'), 'private goals and session details are never published');
  });

  it('gates subject and start time in presence with the stored visibility settings', async () => {
    const owner = await signup('presence-owner@example.com', 'Presence Owner');
    const viewer = await signup('presence-viewer@example.com', 'Presence Viewer');
    const startedAt = Date.now() - 5000;
    await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie,
      body: { settings: { onlineVisible: true, subjectVisibility: false, startTimeVisibility: false } },
    });
    await request('/api/presence', {
      method: 'POST', cookie: owner.cookie, body: { visible: true, subject: 'Algebra', startedAt },
    });
    const hidden = await request('/api/presence', { cookie: viewer.cookie });
    const hiddenRow = hidden.body.presence.find((p) => p.user_id === owner.id);
    assert.equal(hiddenRow.subject, '');
    assert.equal(hiddenRow.started_at, null);
    await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie,
      body: { settings: { subjectVisibility: true, startTimeVisibility: true } },
    });
    await request('/api/presence', {
      method: 'POST', cookie: owner.cookie, body: { visible: true, subject: 'Algebra', startedAt },
    });
    const shown = await request('/api/presence', { cookie: viewer.cookie });
    const shownRow = shown.body.presence.find((p) => p.user_id === owner.id);
    assert.equal(shownRow.subject, 'algebra');
    assert.equal(typeof shownRow.started_at, 'number');
  });

  it('blocks DM reads as well as writes after a block', async () => {
    const alice = await signup('dm-block-alice@example.com', 'DM Alice');
    const bob = await signup('dm-block-bob@example.com', 'DM Bob');
    const sent = await request('/api/friends/request', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    assert.equal(sent.status, 201);
    const incoming = await request('/api/friends/requests', { cookie: bob.cookie });
    await request(`/api/friends/request/${incoming.body.incoming[0].id}/accept`, { method: 'POST', cookie: bob.cookie, body: {} });
    await request('/api/dm/messages', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id, body: 'hello' } });
    await request('/api/users/block', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    const blockedRead = await request(`/api/dm/messages?with=${alice.id}`, { cookie: bob.cookie });
    assert.equal(blockedRead.status, 403, 'blocking hides the thread in both directions');
    await request('/api/users/unblock', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    const restored = await request(`/api/dm/messages?with=${alice.id}`, { cookie: bob.cookie });
    assert.equal(restored.status, 200);
  });
});

describe('Phase 2 data preservation and preference catalogs', () => {
  it('keeps active study details across profile/preference patches and isolates accounts', async () => {
    const alice = await signup('phase2-alice@example.com', 'Phase2 Alice');
    const bob = await signup('phase2-bob@example.com', 'Phase2 Bob');
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: alice.cookie,
      body: {
        subject: 'Quantum Mechanics', goal: 'Solve sheet 4',
        plannedStart: Date.now(), plannedEnd: Date.now() + 30 * 60_000,
        tasks: [{ title: 'Question one' }],
      },
    });
    assert.equal(started.status, 201, JSON.stringify(started.body));
    const sessionId = started.body.session.id;

    const first = await request('/api/me/preferences', {
      method: 'PUT', cookie: alice.cookie,
      body: {
        profile: { university: 'Cairo University', college: 'engineering' },
        settings: {
          companionAnimal: 'rabbit', drink: 'bubble_tea', snack: 'cake', themePalette: 'lavenderLilac',
        },
      },
    });
    assert.equal(first.status, 200, JSON.stringify(first.body));
    assert.equal(typeof first.body.revision, 'number');

    // A profile-only patch must not erase any of the preference keys above.
    const second = await request('/api/me/preferences', {
      method: 'PUT', cookie: alice.cookie,
      body: { profile: { department: 'Physics' }, revision: first.body.revision },
    });
    assert.equal(second.status, 200, JSON.stringify(second.body));

    const after = await request('/api/me/preferences', { cookie: alice.cookie });
    assert.equal(after.body.profile.university, 'Cairo University');
    assert.equal(after.body.profile.department, 'Physics');
    assert.equal(after.body.settings.companionAnimal, 'rabbit');
    assert.equal(after.body.settings.drink, 'bubble_tea');
    assert.equal(after.body.settings.snack, 'cake');
    assert.equal(after.body.settings.themePalette, 'lavenderLilac');
    assert.equal(after.body.settings.personalizationChosen, true);

    const active = await request('/api/sessions/active', { cookie: alice.cookie });
    assert.equal(active.body.session.subject, 'Quantum Mechanics');
    assert.equal(active.body.session.goal, 'Solve sheet 4');
    const history = await request('/api/sessions', { cookie: alice.cookie });
    assert.ok(history.body.sessions.some((row) => row.id === sessionId && row.subject === 'Quantum Mechanics'));

    const bobActive = await request('/api/sessions/active', { cookie: bob.cookie });
    assert.equal(bobActive.body.session, null);
    const bobHistory = await request('/api/sessions', { cookie: bob.cookie });
    assert.ok(!bobHistory.body.sessions.some((row) => row.id === sessionId));
    const bobTasks = await request(`/api/sessions/${sessionId}/tasks`, { cookie: bob.cookie });
    assert.ok(bobTasks.status === 403 || bobTasks.status === 404);
    const bobAction = await request(`/api/sessions/${sessionId}/pause`, { method: 'POST', cookie: bob.cookie, body: {} });
    assert.ok(bobAction.status === 403 || bobAction.status === 404);
    const stillActive = await request('/api/sessions/active', { cookie: alice.cookie });
    assert.equal(stillActive.body.session.id, sessionId);
  });

  it('does not re-prompt legacy accounts that already saved a visual choice', async () => {
    const user = await signup('phase2-legacy@example.com', 'Phase2 Legacy');
    // Simulate an account created before the personalization marker existed.
    dbLib.db.prepare('UPDATE users SET settings_json = ? WHERE id = ?')
      .run(JSON.stringify({ drink: 'iced_coffee', themePalette: 'babyBlue' }), user.id);
    const prefs = await request('/api/me/preferences', { cookie: user.cookie });
    assert.equal(prefs.status, 200);
    assert.equal(prefs.body.settings.personalizationChosen, true);
    assert.equal(prefs.body.settings.drink, 'iced_coffee');
    assert.equal(prefs.body.settings.themePalette, 'babyBlue');

    const blank = await signup('phase2-blank@example.com', 'Phase2 Blank');
    dbLib.db.prepare('UPDATE users SET settings_json = ? WHERE id = ?').run('{}', blank.id);
    const blankPrefs = await request('/api/me/preferences', { cookie: blank.cookie });
    assert.notEqual(blankPrefs.body.settings.personalizationChosen, true);
  });

  it('rejects stale preference writes and accepts every catalog value', async () => {
    const user = await signup('phase2-catalogs@example.com', 'Phase2 Catalogs');
    const initial = await request('/api/me/preferences', { cookie: user.cookie });
    assert.equal(initial.body.revision, 0);

    const coffee = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie,
      body: { settings: { drink: 'coffee' }, revision: initial.body.revision },
    });
    assert.equal(coffee.status, 200, JSON.stringify(coffee.body));
    const stale = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie,
      body: { settings: { snack: 'cake' }, revision: initial.body.revision },
    });
    assert.equal(stale.status, 409, 'an old tab must not overwrite newer preferences');
    const afterConflict = await request('/api/me/preferences', { cookie: user.cookie });
    assert.equal(afterConflict.body.settings.drink, 'coffee');
    assert.notEqual(afterConflict.body.settings.snack, 'cake');

    let revision = afterConflict.body.revision;
    const animals = ['cat', 'dog', 'fox', 'rabbit', 'mouse', 'snake', 'other'];
    const drinks = ['tea', 'coffee', 'bubble_tea', 'iced_coffee', 'hot_chocolate', 'other'];
    const snacks = ['biscuits', 'cookies', 'cake', 'nuts', 'fruit'];
    const palettes = [
      'neutral', 'babyBlue', 'rosePink', 'freshTeal', 'warmPeach',
      'lavenderLilac', 'cozyCream', 'balancedColorful',
    ];
    for (const companionAnimal of animals) {
      const res = await request('/api/me/preferences', {
        method: 'PUT', cookie: user.cookie,
        body: { settings: { companionAnimal }, revision },
      });
      assert.equal(res.status, 200, `animal ${companionAnimal}: ${JSON.stringify(res.body)}`);
      revision = res.body.revision;
    }
    for (const drink of drinks) {
      const res = await request('/api/me/preferences', {
        method: 'PUT', cookie: user.cookie, body: { settings: { drink }, revision },
      });
      assert.equal(res.status, 200, `drink ${drink}: ${JSON.stringify(res.body)}`);
      revision = res.body.revision;
    }
    for (const snack of snacks) {
      const res = await request('/api/me/preferences', {
        method: 'PUT', cookie: user.cookie, body: { settings: { snack }, revision },
      });
      assert.equal(res.status, 200, `snack ${snack}: ${JSON.stringify(res.body)}`);
      revision = res.body.revision;
    }
    for (const themePalette of palettes) {
      const res = await request('/api/me/preferences', {
        method: 'PUT', cookie: user.cookie, body: { settings: { themePalette }, revision },
      });
      assert.equal(res.status, 200, `palette ${themePalette}: ${JSON.stringify(res.body)}`);
      revision = res.body.revision;
    }
    const invalid = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie, body: { settings: { drink: 'soda' }, revision },
    });
    assert.equal(invalid.status, 400);
    const invalidFlag = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie, body: { settings: { personalizationChosen: 'yes' }, revision },
    });
    assert.equal(invalidFlag.status, 400);
  });
});

describe('Phase 3: dedicated account and safe social controls', () => {
  it('reads only the signed-in account with server-owned stats and no private fields', async () => {
    const owner = await signup('phase3-account@example.com', 'Phase3 Owner');
    const other = await signup('phase3-other@example.com', 'Phase3 Other');
    const saved = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie,
      body: {
        profile: {
          displayName: 'Owner After Edit', username: 'phase3.owner', bio: 'Early morning reader',
          university: 'Cairo University', department: 'Physics',
        },
        settings: { profileStatsVisible: true, badgesVisible: true },
      },
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    await completedSession(owner.cookie, 'Math', 0);

    const mine = await request('/api/me/account', { cookie: owner.cookie });
    assert.equal(mine.status, 200, JSON.stringify(mine.body));
    const account = mine.body.account;
    assert.equal(account.userId, owner.id);
    assert.equal(account.username, 'phase3.owner');
    assert.equal(account.displayName, 'Owner After Edit');
    assert.equal(account.bio, 'Early morning reader');
    assert.equal(account.university, 'Cairo University');
    assert.equal(account.department, 'Physics');
    assert.equal(account.stats.sessions, 1);
    assert.ok(account.achievements.length > 0, 'achievements come from real completed sessions');
    assert.ok(!('email' in account), 'email is not part of the account view');
    assert.ok(!('password_hash' in account), 'credential hashes never leave the server');
    assert.ok(!JSON.stringify(account).includes('note'), 'private notes are never returned');

    // A guessed id in the query string cannot switch the account being read.
    const guessed = await request(`/api/me/account?userId=${encodeURIComponent(other.id)}`, { cookie: owner.cookie });
    assert.equal(guessed.status, 200);
    assert.equal(guessed.body.account.userId, owner.id);
    const anonymous = await request('/api/me/account');
    assert.equal(anonymous.status, 404, 'anonymous callers never reach the owner-only account route');
    assert.ok(!anonymous.body?.account);
  });

  it('prevents duplicate handles and never lets one account edit another', async () => {
    const alice = await signup('phase3-handle-a@example.com', 'Handle Alice');
    const bob = await signup('phase3-handle-b@example.com', 'Handle Bob');
    const claimed = await request('/api/me/preferences', {
      method: 'PUT', cookie: bob.cookie, body: { profile: { username: '@Phase3.Unique' } },
    });
    assert.equal(claimed.status, 200, JSON.stringify(claimed.body));

    const duplicate = await request('/api/me/preferences', {
      method: 'PUT', cookie: alice.cookie, body: { profile: { username: 'phase3.unique' } },
    });
    assert.equal(duplicate.status, 409, 'handle uniqueness is enforced on the server');

    const intrusion = await request('/api/me/preferences', {
      method: 'PUT', cookie: alice.cookie,
      body: { profile: { displayName: 'Not Bob', username: 'hacked.handle' }, userId: bob.id, targetUserId: bob.id },
    });
    assert.equal(intrusion.status, 200);
    const bobAfter = await request('/api/me/account', { cookie: bob.cookie });
    assert.equal(bobAfter.body.account.displayName, 'Handle Bob');
    assert.equal(bobAfter.body.account.username, 'phase3.unique');
    const aliceAfter = await request('/api/me/account', { cookie: alice.cookie });
    assert.equal(aliceAfter.body.account.displayName, 'Not Bob');
    assert.equal(aliceAfter.body.account.username, 'hacked.handle');
  });

  it('keeps follow requests and block controls server-authoritative', async () => {
    const alice = await signup('phase3-social-a@example.com', 'Social Alice');
    const bob = await signup('phase3-social-b@example.com', 'Social Bob');
    const publicBob = await request('/api/me/preferences', {
      method: 'PUT', cookie: bob.cookie, body: { settings: { discoverable: true } },
    });
    assert.equal(publicBob.status, 200);

    const follow = await request('/api/follows', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    assert.equal(follow.status, 200);
    assert.notEqual(follow.body.requested, true, 'a public profile follows immediately');
    let viewed = await request(`/api/users/${bob.id}/profile`, { cookie: alice.cookie });
    assert.equal(viewed.body.profile.isFollowing, true);
    assert.equal(viewed.body.profile.isBlockedByMe, false);
    assert.equal(viewed.body.profile.blockedMe, false);

    const unfollow = await request(`/api/follows?userId=${encodeURIComponent(bob.id)}`, { method: 'DELETE', cookie: alice.cookie });
    assert.equal(unfollow.status, 200);
    viewed = await request(`/api/users/${bob.id}/profile`, { cookie: alice.cookie });
    assert.equal(viewed.body.profile.isFollowing, false);

    // Follow again before blocking: the block must clear that outgoing follow,
    // so unblocking cannot silently restore it.
    const refollow = await request('/api/follows', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    assert.equal(refollow.body.requested, false);
    const blocked = await request('/api/users/block', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    assert.equal(blocked.status, 200);
    const hidden = await request(`/api/users/${bob.id}/profile`, { cookie: alice.cookie });
    assert.equal(hidden.status, 200, 'a reload still needs a way to unblock');
    assert.equal(hidden.body.profile.id, bob.id);
    assert.equal(hidden.body.profile.isBlockedByMe, true);
    assert.equal(hidden.body.profile.blockedMe, false);
    assert.equal(hidden.body.profile.displayName, '', 'a blocked profile has no public identity');
    assert.equal(hidden.body.profile.username, '');
    assert.equal(hidden.body.profile.stats, null);
    assert.ok(!JSON.stringify(hidden.body).includes('Social Bob'), 'blocked public fields never leak');
    const blockedFollow = await request('/api/follows', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    assert.equal(blockedFollow.status, 403, 'blocking prevents follow interactions');

    const unblocked = await request('/api/users/unblock', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    assert.equal(unblocked.status, 200);
    viewed = await request(`/api/users/${bob.id}/profile`, { cookie: alice.cookie });
    assert.equal(viewed.status, 200);
    assert.equal(viewed.body.profile.isFollowing, false, 'unblocking never auto-follows');
    assert.equal(viewed.body.profile.followRequested, false);
    assert.equal(viewed.body.profile.isBlockedByMe, false);

    // A block placed by the other person also hides everything, without giving
    // the blocked viewer an Unblock action they do not own.
    const reverseBlock = await request('/api/users/block', { method: 'POST', cookie: bob.cookie, body: { userId: alice.id } });
    assert.equal(reverseBlock.status, 200);
    const reverseHidden = await request(`/api/users/${bob.id}/profile`, { cookie: alice.cookie });
    assert.equal(reverseHidden.status, 200);
    assert.equal(reverseHidden.body.profile.blockedMe, true);
    assert.equal(reverseHidden.body.profile.isBlockedByMe, false);
    assert.equal(reverseHidden.body.profile.displayName, '');
    assert.ok(!JSON.stringify(reverseHidden.body).includes('Social Bob'));
    const reverseUnblock = await request('/api/users/unblock', { method: 'POST', cookie: bob.cookie, body: { userId: alice.id } });
    assert.equal(reverseUnblock.status, 200);

    const privateBob = await request('/api/me/preferences', {
      method: 'PUT', cookie: bob.cookie, body: { settings: { discoverable: false } },
    });
    assert.equal(privateBob.status, 200);
    const asked = await request('/api/follows', { method: 'POST', cookie: alice.cookie, body: { userId: bob.id } });
    assert.equal(asked.body.requested, true, 'normal follow-request rules return after unblock');
    const stillPrivate = await request(`/api/users/${bob.id}/profile`, { cookie: alice.cookie });
    assert.equal(stillPrivate.status, 200, 'a pending visitor can still see the small private preview');
    assert.equal(stillPrivate.body.profile.detailsUnlocked, false, 'a pending request does not unlock details');
    assert.equal(stillPrivate.body.profile.followRequested, true);
    assert.equal(stillPrivate.body.profile.stats, null);
    assert.equal(stillPrivate.body.profile.username, '');
    let outgoing = await request('/api/follows/requests', { cookie: alice.cookie });
    assert.ok(outgoing.body.outgoing.some((row) => row.userId === bob.id));
    await request(`/api/follows?userId=${encodeURIComponent(bob.id)}`, { method: 'DELETE', cookie: alice.cookie });
    outgoing = await request('/api/follows/requests', { cookie: alice.cookie });
    assert.ok(!outgoing.body.outgoing.some((row) => row.userId === bob.id), 'unfollowing cancels the pending request');
  });

  it('does not expose a study subject unless its owner opted in', async () => {
    const owner = await signup('phase3-subject-owner@example.com', 'Subject Owner');
    const viewer = await signup('phase3-subject-viewer@example.com', 'Subject Viewer');
    const opening = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie, body: { settings: { discoverable: true, subjectVisibility: false } },
    });
    assert.equal(opening.status, 200);
    dbLib.db.prepare('UPDATE users SET current_subject = ? WHERE id = ?').run('Secret Biology', owner.id);

    const hidden = await request(`/api/users/${owner.id}/profile`, { cookie: viewer.cookie });
    assert.equal(hidden.status, 200);
    assert.equal(hidden.body.profile.subject, '', 'a private study subject is not published');
    const search = await request('/api/users/search?q=Secret', { cookie: viewer.cookie });
    assert.ok(!search.body.users.some((row) => row.id === owner.id), 'a hidden subject cannot be searched');

    const shared = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie, body: { settings: { subjectVisibility: true } },
    });
    assert.equal(shared.status, 200);
    const visible = await request(`/api/users/${owner.id}/profile`, { cookie: viewer.cookie });
    assert.equal(visible.body.profile.subject, 'Secret Biology');
  });

  it('still credits a completed written goal after the task UI is removed', async () => {
    const user = await signup('phase3-goal-only@example.com', 'Goal Only');
    const at = Date.now();
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: {
        subject: 'History', goal: 'Read one chapter',
        plannedStart: at - 5 * 60_000, plannedEnd: at, actualStart: at - 5 * 60_000,
      },
    });
    assert.equal(started.status, 201, JSON.stringify(started.body));
    const finished = await request(`/api/sessions/${started.body.session.id}/complete`, {
      method: 'POST', cookie: user.cookie, body: { at },
    });
    assert.equal(finished.body.fullyCompleted, true);
    const board = await request('/api/leaderboard', { cookie: user.cookie });
    const entry = board.body.entries.find((row) => row.userId === user.id);
    assert.ok(entry, 'the completed session still appears on the leaderboard');
    assert.equal(entry.totalMinutes, 5, 'a completed written goal contributes its real study time');
    assert.equal(entry.longestMinutes, 5, 'the single completed session is also the longest');
  });
});

describe('simplified study leaderboard', () => {
  it('counts only completed active time, reports the longest session and breaks ties consistently', async () => {
    // These accounts already exist earlier in the suite and have no completed
    // study yet, so the totals below are exact without another signup.
    const alice = await loginAs('phase3-handle-a@example.com');
    const bob = await loginAs('phase3-handle-b@example.com');
    const viewer = await loginAs('screen-owner@example.com');
    for (const user of [alice, bob]) {
      const shared = await request('/api/me/preferences', {
        method: 'PUT', cookie: user.cookie,
        body: { settings: { discoverable: true, leaderboardVisible: true } },
      });
      assert.equal(shared.status, 200);
    }

    const thirty = await completedSessionOf(alice.cookie, 'Math', 30);
    await completedSessionOf(alice.cookie, 'Math', 20);
    await completedSessionOf(bob.cookie, 'Physics', 50);

    // A plan that was abandoned never contributes, and completion is idempotent.
    const dropped = await request('/api/sessions/start', {
      method: 'POST', cookie: alice.cookie,
      body: { subject: 'Math', plannedStart: Date.now() - 5 * 60_000, plannedEnd: Date.now(), actualStart: Date.now() - 5 * 60_000 },
    });
    assert.equal(dropped.status, 201, JSON.stringify(dropped.body));
    await request(`/api/sessions/${dropped.body.session.id}/abandon`, { method: 'POST', cookie: alice.cookie, body: { at: Date.now() } });
    await request(`/api/sessions/${thirty.id}/complete`, { method: 'POST', cookie: alice.cookie, body: { at: Date.now() } });

    const board = await request('/api/leaderboard', { cookie: viewer.cookie });
    assert.equal(board.status, 200);
    const aliceEntry = board.body.entries.find((e) => e.userId === alice.id);
    const bobEntry = board.body.entries.find((e) => e.userId === bob.id);
    assert.ok(aliceEntry && bobEntry, 'both public accounts appear');
    assert.equal(aliceEntry.totalMinutes, 50, 'abandoned and repeated sessions do not change the total');
    assert.equal(aliceEntry.longestMinutes, 30);
    assert.equal(bobEntry.totalMinutes, 50);
    assert.equal(bobEntry.longestMinutes, 50);
    assert.ok(bobEntry.rank < aliceEntry.rank, 'the longer single session wins an equal-hours tie');
    assert.equal(aliceEntry.score, undefined);
    assert.equal(aliceEntry.goalsHit, undefined);
    assert.ok(!('activeDays' in aliceEntry), 'only the requested study totals are exposed');
  });

  it('persists an explicit signup character type without ever guessing it', async () => {
    const res = await request('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'character-signup@example.com', displayName: 'Character Signup', password: 'Passw0rd!23',
        characterType: 'female', companionAnimal: 'fox', drink: 'tea', snack: 'cake', themePalette: 'rosePink',
      },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const prefs = await request('/api/me/preferences', { cookie: res.cookie });
    assert.equal(prefs.body.settings.characterType, 'female');
    assert.equal(prefs.body.settings.personalizationChosen, true);
    const world = await request('/api/me/world', { cookie: res.cookie });
    assert.equal(world.body.character.type, 'female');
    assert.equal(world.body.character.handheld, 'none');
    assert.ok(world.body.catalog.outfit.some((item) => item.id === 'dress' && item.for === 'female'));
    assert.ok(world.body.catalog.outfit.some((item) => item.id === 'vest' && item.for === 'male'));

    // A signup that omits the character is never guessed from its display name.
    const legacyRes = await request('/api/auth/signup', {
      method: 'POST',
      body: { email: 'character-legacy@example.com', displayName: 'Character Legacy', password: 'Passw0rd!23', companionAnimal: 'dog' },
    });
    assert.equal(legacyRes.status, 201, JSON.stringify(legacyRes.body));
    const legacyPrefs = await request('/api/me/preferences', { cookie: legacyRes.cookie });
    assert.equal(legacyPrefs.body.settings.characterType, '', 'an absent choice stays explicitly empty');
    const legacyWorld = await request('/api/me/world', { cookie: legacyRes.cookie });
    assert.equal(legacyWorld.body.character.type, '', 'an absent choice stays explicitly empty');
  });

  it('switches character type without losing unlocked progress or the saved outfit', async () => {
    const user = await loginAs('character-signup@example.com');
    // Simulate items this account already earned under the lifetime-hour engine.
    for (const [category, id] of [['hair', 'long'], ['outfit', 'dress'], ['handheld', 'book']]) {
      dbLib.db.prepare(`INSERT OR IGNORE INTO reward_unlocks
        (user_id, item_key, category, unlocked_at, source) VALUES (?, ?, ?, ?, ?)`)
        .run(user.id, `${category}:${id}`, category, Date.now(), 'hours');
    }
    const chose = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie, body: { settings: { characterType: 'female' } },
    });
    assert.equal(chose.status, 200, JSON.stringify(chose.body));

    for (let i = 0; i < 5; i += 1) await completedSession(user.cookie, 'Design', i);
    const dressed = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie,
      body: { settings: { pixelHair: 'long', pixelOutfit: 'dress', pixelHandheld: 'book' } },
    });
    assert.equal(dressed.status, 200, JSON.stringify(dressed.body));

    const female = await request('/api/me/world', { cookie: user.cookie });
    assert.equal(female.body.character.type, 'female');
    assert.equal(female.body.character.outfit, 'dress');
    assert.equal(female.body.character.hair, 'long');
    assert.equal(female.body.character.handheld, 'book');
    assert.equal(female.body.stats.sessions, 5);

    const male = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie, body: { settings: { characterType: 'male' } },
    });
    assert.equal(male.status, 200, JSON.stringify(male.body));
    const malePrefs = await request('/api/me/preferences', { cookie: user.cookie });
    assert.equal(malePrefs.body.settings.pixelOutfit, 'dress', 'the incompatible outfit stays safely saved');
    const maleWorld = await request('/api/me/world', { cookie: user.cookie });
    assert.equal(maleWorld.body.character.type, 'male');
    assert.equal(maleWorld.body.character.outfit, 'hoodie', 'only a compatible outfit is rendered');
    assert.equal(maleWorld.body.stats.sessions, 5, 'switching never resets study progress');

    const rejected = await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie, body: { settings: { pixelOutfit: 'dress' } },
    });
    assert.equal(rejected.status, 400, 'a dress cannot be saved for a male character');

    await request('/api/me/preferences', {
      method: 'PUT', cookie: user.cookie, body: { settings: { characterType: 'female' } },
    });
    const restored = await request('/api/me/world', { cookie: user.cookie });
    assert.equal(restored.body.character.outfit, 'dress', 'switching back restores the saved outfit');
    assert.equal(restored.body.character.handheld, 'book');
    assert.equal(restored.body.stats.sessions, 5);
  });

  it('hides private accounts, unlocks an accepted follower and removes blocked accounts', async () => {
    const owner = await loginAs('phase3-handle-a@example.com');
    const follower = await loginAs('phase3-handle-b@example.com');
    const other = await loginAs('screen-member@example.com');
    await completedSessionOf(owner.cookie, 'Biology', 15);

    const privateSetting = await request('/api/me/preferences', {
      method: 'PUT', cookie: owner.cookie, body: { settings: { discoverable: false, leaderboardVisible: true } },
    });
    assert.equal(privateSetting.status, 200);

    const ownBoard = await request('/api/leaderboard', { cookie: owner.cookie });
    assert.ok(ownBoard.body.entries.some((e) => e.userId === owner.id), 'people always see their own completed time');
    const visitorBoard = await request('/api/leaderboard', { cookie: other.cookie });
    assert.ok(!visitorBoard.body.entries.some((e) => e.userId === owner.id), 'a private account is hidden from visitors');
    assert.equal(JSON.stringify(visitorBoard.body).includes(owner.id), false, 'not even the account id leaks');

    const requested = await request('/api/follows', { method: 'POST', cookie: follower.cookie, body: { userId: owner.id } });
    assert.equal(requested.body.requested, true);
    const pendingBoard = await request('/api/leaderboard', { cookie: follower.cookie });
    assert.ok(!pendingBoard.body.entries.some((e) => e.userId === owner.id), 'a pending request never unlocks private stats');

    const incoming = await request('/api/follows/requests', { cookie: owner.cookie });
    const pending = incoming.body.incoming.find((row) => row.userId === follower.id);
    assert.ok(pending, 'the owner sees the follow request');
    const accepted = await request(`/api/follows/requests/${pending.id}/accept`, { method: 'POST', cookie: owner.cookie, body: {} });
    assert.equal(accepted.status, 200);
    const unlockedBoard = await request('/api/leaderboard', { cookie: follower.cookie });
    assert.ok(unlockedBoard.body.entries.some((e) => e.userId === owner.id && e.totalMinutes === 65), 'an accepted follower sees the private totals');

    const blocked = await request('/api/users/block', { method: 'POST', cookie: owner.cookie, body: { userId: follower.id } });
    assert.equal(blocked.status, 200);
    const blockedBoard = await request('/api/leaderboard', { cookie: follower.cookie });
    assert.ok(!blockedBoard.body.entries.some((e) => e.userId === owner.id), 'a block hides the account from the ranking');
  });

  it('grants exactly one reward at three lifetime hours, never early and never twice', async () => {
    // Reuse an existing fixture account to stay inside the signup rate limit,
    // and clear any reward/session state so this test has a clean baseline.
    const user = await loginAs('phase2-blank@example.com');
    dbLib.db.prepare('DELETE FROM reward_unlocks WHERE user_id = ?').run(user.id);
    dbLib.db.prepare('DELETE FROM study_sessions WHERE user_id = ?').run(user.id);
    dbLib.db.prepare('UPDATE users SET rewards_seeded = 1 WHERE id = ?').run(user.id);
    const finishMinutes = async (subject, minutes) => {
      const plannedStart = Date.now() - minutes * 60_000;
      const plannedEnd = plannedStart + minutes * 60_000;
      const started = await request('/api/sessions/start', {
        method: 'POST', cookie: user.cookie,
        body: { subject, plannedStart, plannedEnd, actualStart: plannedStart },
      });
      assert.equal(started.status, 201, JSON.stringify(started.body));
      const finished = await request(`/api/sessions/${started.body.session.id}/complete`, {
        method: 'POST', cookie: user.cookie, body: { at: plannedEnd },
      });
      assert.equal(finished.status, 200, JSON.stringify(finished.body));
      return finished.body;
    };

    // 60 + 60 + 59 = 179 genuine minutes, one minute short of the first reward.
    await finishMinutes('Chemistry', 60);
    await finishMinutes('Chemistry', 60);
    await finishMinutes('Chemistry', 59);
    const justBefore = await request('/api/me/world', { cookie: user.cookie });
    assert.equal(justBefore.body.progress.earned, 0, 'no reward before three whole hours');
    assert.equal(justBefore.body.progress.lifetimeHours, 2.98);
    assert.ok(!justBefore.body.unlocks.hair.includes('bun'));

    // Crossing three hours saves the session first and returns only the newly
    // granted reward, which is exactly what the one-time reveal consumes.
    const crossed = await finishMinutes('Chemistry', 5);
    assert.equal(crossed.fullyCompleted, true);
    assert.equal(crossed.rewards.length, 1, 'exactly one reward for this milestone');
    assert.equal(crossed.rewards[0].category, 'hair');
    assert.equal(crossed.rewards[0].id, 'bun');
    assert.equal(crossed.rewards[0].hours, 3);
    assert.equal(crossed.progress.earned, 1);

    const after = await request('/api/me/world', { cookie: user.cookie });
    assert.ok(after.body.unlocks.hair.includes('bun'));
    assert.equal(after.body.progress.earned, 1);

    // Polling and refreshing reuse the same rows and never reveal it again.
    const repeated = await request('/api/me/world', { cookie: user.cookie });
    assert.equal(repeated.body.progress.earned, 1, 'no duplicate unlock rows');
    const noRepeat = await finishMinutes('Chemistry', 5);
    assert.deepEqual(noRepeat.rewards, [], 'a later session below the next milestone grants nothing');

    // A partial and an abandoned session are saved for history but never count.
    const beforePartial = await request('/api/me/world', { cookie: user.cookie });
    const plannedStart = Date.now() - 60 * 60_000;
    const plannedEnd = plannedStart + 60 * 60_000;
    const partialStart = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: { subject: 'History', plannedStart, plannedEnd, actualStart: plannedStart },
    });
    assert.equal(partialStart.status, 201);
    const partialDone = await request(`/api/sessions/${partialStart.body.session.id}/complete`, {
      method: 'POST', cookie: user.cookie, body: { at: plannedEnd - 30 * 60_000 },
    });
    assert.equal(partialDone.status, 200);
    assert.equal(partialDone.body.fullyCompleted, false);
    assert.deepEqual(partialDone.body.rewards, [], 'a partial session never unlocks a reward');

    const abandonedStart = await request('/api/sessions/start', {
      method: 'POST', cookie: user.cookie,
      body: { subject: 'History', plannedStart, plannedEnd, actualStart: plannedStart },
    });
    assert.equal(abandonedStart.status, 201);
    const abandoned = await request(`/api/sessions/${abandonedStart.body.session.id}/abandon`, {
      method: 'POST', cookie: user.cookie, body: { at: plannedEnd },
    });
    assert.equal(abandoned.status, 200);
    const afterPartial = await request('/api/me/world', { cookie: user.cookie });
    assert.equal(afterPartial.body.progress.lifetimeMs, beforePartial.body.progress.lifetimeMs,
      'unfinished sessions add no lifetime time');
    assert.equal(afterPartial.body.progress.earned, 1, 'partial and abandoned sessions never unlock rewards');
  });
});

describe('progressive unlock journey with two real accounts', () => {
  // These tests map one-to-one to the thirteen verification scenarios. Every
  // hour is created through the real start/complete endpoints; the only direct
  // database writes are the migration fixtures for an existing account
  // (scenario 8) and the preserved-item check (scenario 7).
  const state = {
    alice: null,
    bob: null,
    aliceRewards: [],
    bobRewards: [],
    at6h: null,
    tenthSessionId: null,
    beforeLogout: null,
  };

  const worldOf = async (account) => {
    const res = await request('/api/me/world', { cookie: account.cookie });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return res.body;
  };

  const journeyItemOf = (data, key) => data.journey.find((item) => item.key === key);

  const finish = async (account, rewardsLog, subject, minutes, dayOffset = 0) => {
    const plannedStart = Date.now() - dayOffset * 24 * 60 * 60_000 - minutes * 60_000;
    const plannedEnd = plannedStart + minutes * 60_000;
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: account.cookie,
      body: { subject, plannedStart, plannedEnd, actualStart: plannedStart },
    });
    assert.equal(started.status, 201, JSON.stringify(started.body));
    const finished = await request(`/api/sessions/${started.body.session.id}/complete`, {
      method: 'POST', cookie: account.cookie, body: { at: plannedEnd },
    });
    assert.equal(finished.status, 200, JSON.stringify(finished.body));
    assert.equal(finished.body.fullyCompleted, true, 'the fixture session must be fully completed');
    const rewards = finished.body.rewards ?? [];
    rewardsLog.push(...rewards.map((reward) => reward.key));
    return { ...finished.body, sessionId: started.body.session.id };
  };

  before(async () => {
    // Reuse two accounts created earlier in this suite instead of adding more
    // signups near the per-IP rate limit. Clearing their temporary test database
    // rows gives each scenario a clean, genuine zero-hour starting point.
    state.alice = await loginAs('phase2-blank@example.com');
    state.bob = await loginAs('phase3-goal-only@example.com');
    for (const account of [state.alice, state.bob]) {
      dbLib.db.prepare('DELETE FROM study_sessions WHERE user_id = ?').run(account.id);
      dbLib.db.prepare('DELETE FROM reward_unlocks WHERE user_id = ?').run(account.id);
      dbLib.db.prepare('DELETE FROM user_achievements WHERE user_id = ?').run(account.id);
      dbLib.db.prepare('UPDATE users SET rewards_seeded = 1 WHERE id = ?').run(account.id);
    }
  });

  it('1. new accounts begin with only the intended starter items', async () => {
    const alice = await worldOf(state.alice);
    const bob = await worldOf(state.bob);
    assert.equal(alice.progress.lifetimeHours, 0);
    assert.equal(alice.progress.earned, 0);
    assert.equal(bob.progress.lifetimeHours, 0);
    assert.equal(bob.progress.earned, 0);

    assert.deepEqual(alice.unlocks.hair.sort(), ['curly', 'short']);
    assert.deepEqual(alice.unlocks.hairColor.sort(), ['brown', 'dark']);
    assert.deepEqual(alice.unlocks.outfit.sort(), ['hoodie', 'tee']);
    assert.deepEqual(alice.unlocks.shoes, ['sneakers']);
    assert.deepEqual(alice.unlocks.bag, ['none']);
    assert.deepEqual(alice.unlocks.accessory, ['none']);
    assert.deepEqual(alice.unlocks.handheld, ['none']);
    assert.deepEqual(alice.unlocks.furniture.sort(), ['desk', 'plant']);
    assert.deepEqual(alice.unlocks.decor, ['none']);
    assert.deepEqual(alice.unlocks.drink.sort(), ['bubble_tea', 'other', 'tea']);
    assert.deepEqual(alice.unlocks.snack.sort(), ['biscuits', 'cake']);
    assert.deepEqual(alice.unlocks.petOutfit.sort(), ['bandana', 'none']);
    assert.deepEqual(alice.unlocks.petAccessory.sort(), ['bow', 'none']);

    // The first timed reward is close (three genuine hours), and the locked
    // preview already carries its exact requirement and live progress.
    assert.equal(alice.progress.next.key, 'hair:bun');
    const bun = journeyItemOf(alice, 'hair:bun');
    assert.equal(bun.unlocked, false);
    assert.equal(bun.requirement.hours, 3);
    assert.equal(bun.requirement.achievements[0].id, 'first');
    assert.equal(bun.requirement.achievements[0].met, false);
    assert.equal(bun.progress.percent, 0);

    // The achievement-only crown is a multi-badge special and starts locked.
    const crown = journeyItemOf(alice, 'accessory:crown');
    assert.equal(crown.hours, 0);
    assert.equal(crown.unlocked, false);
    assert.deepEqual(crown.requirement.achievements.map((a) => a.id).sort(), ['ten-hours', 'twenty-five']);
    assert.equal(crown.requirement.type, 'achievements');

    assert.ok(alice.catalog.drink.some((item) => item.id === 'coffee' && item.hours === 15));
    assert.ok(alice.catalog.snack.some((item) => item.id === 'cookies' && item.hours === 18));
    assert.ok(alice.catalog.furniture.some((item) => item.id === 'bookshelf'));
    assert.ok(alice.catalog.decor.some((item) => item.id === 'garden'));
  });

  it('2. genuine completed study hours update progression and reward the first milestone only at 3h', async () => {
    const first = await finish(state.alice, state.aliceRewards, 'Mathematics', 60, 0);
    assert.deepEqual(first.rewards, [], 'one honest hour is not enough for a reward');
    let alice = await worldOf(state.alice);
    assert.equal(alice.progress.lifetimeHours, 1);
    assert.equal(alice.progress.earned, 0);
    const lockedBun = journeyItemOf(alice, 'hair:bun');
    assert.equal(lockedBun.progress.hoursMet, false);
    assert.equal(lockedBun.requirement.achievements[0].met, true, 'the first-session badge is already met');
    assert.equal(lockedBun.progress.percent, 33);

    await finish(state.alice, state.aliceRewards, 'Mathematics', 60, 1);
    alice = await worldOf(state.alice);
    assert.equal(alice.progress.lifetimeHours, 2);
    assert.equal(alice.progress.earned, 0);
    assert.ok(!alice.unlocks.hair.includes('bun'));

    const third = await finish(state.alice, state.aliceRewards, 'Mathematics', 60, 2);
    assert.deepEqual(third.rewards.map((reward) => reward.key), ['hair:bun']);
    assert.equal(third.progress.earned, 1);
    alice = await worldOf(state.alice);
    assert.equal(alice.progress.lifetimeHours, 3);
    assert.equal(alice.progress.earned, 1);
    assert.ok(alice.unlocks.hair.includes('bun'));
    assert.equal(journeyItemOf(alice, 'hair:bun').unlocked, true);
    assert.equal(journeyItemOf(alice, 'hair:bun').unlockedAt > 0, true);
    assert.equal(alice.achievements.find((item) => item.id === 'three-days').earned, true,
      'three consecutive real study days earn the streak badge');
    assert.equal(alice.progress.next.key, 'petOutfit:scarf');
    assert.equal(alice.progress.next.hours, 6);
  });

  it('3. genuine achievements unlock the correct timed rewards', async () => {
    await finish(state.alice, state.aliceRewards, 'Biology', 60, 0); // 4h
    const fifth = await finish(state.alice, state.aliceRewards, 'Biology', 120, 3); // 6h, 5 sessions
    assert.deepEqual(fifth.rewards.map((reward) => reward.key), ['petOutfit:scarf']);
    let alice = await worldOf(state.alice);
    state.at6h = alice;
    assert.equal(alice.progress.lifetimeHours, 6);
    assert.equal(alice.achievements.find((item) => item.id === 'regular').earned, true);
    assert.ok(alice.unlocks.petOutfit.includes('scarf'));
    assert.equal(journeyItemOf(alice, 'hairColor:auburn').unlocked, false,
      'the auburn colour still needs nine hours');

    await finish(state.alice, state.aliceRewards, 'Biology', 120, 4); // 8h
    const seventh = await finish(state.alice, state.aliceRewards, 'Biology', 60, 5); // 9h
    assert.deepEqual(seventh.rewards.map((reward) => reward.key), ['hairColor:auburn']);
    const tenth = await finish(state.alice, state.aliceRewards, 'Biology', 60, 6); // 10h, 8 sessions
    assert.deepEqual(tenth.rewards, []);
    state.tenthSessionId = tenth.sessionId;
    alice = await worldOf(state.alice);
    assert.equal(alice.progress.lifetimeHours, 10);
    assert.equal(alice.achievements.find((item) => item.id === 'ten-hours').earned, true);
    assert.equal(journeyItemOf(alice, 'petAccessory:bell').unlocked, false,
      'the bell waits for its twelve-hour milestone');
    assert.ok(!alice.unlocks.hairColor.includes('blonde'), 'later colours remain locked');

    const ninth = await finish(state.alice, state.aliceRewards, 'Biology', 120, 7); // 12h
    assert.deepEqual(ninth.rewards.map((reward) => reward.key), ['petAccessory:bell']);
    await finish(state.alice, state.aliceRewards, 'Biology', 120, 8); // 14h, 10 sessions
    alice = await worldOf(state.alice);
    assert.equal(alice.progress.lifetimeHours, 14);
    assert.equal(alice.achievements.find((item) => item.id === 'star').earned, true);
    assert.equal(alice.progress.next.key, 'drink:coffee');
    assert.equal(alice.progress.next.hours, 15);
  });

  it('4. rewards that need hours plus achievements do not unlock when only one condition is met', async () => {
    // At exactly six hours the regular badge was earned, but auburn needed 9h.
    const auburnAt6 = journeyItemOf(state.at6h, 'hairColor:auburn');
    assert.equal(auburnAt6.progress.hoursMet, false);
    assert.equal(auburnAt6.progress.achievementsMet, true);
    assert.equal(auburnAt6.progress.met, false);
    assert.equal(auburnAt6.unlocked, false);

    const alice = await worldOf(state.alice);
    // At 14h the ten-hour badge is earned and the crown's hour gate is zero,
    // but its second achievement (25 sessions) is still missing.
    const crown = journeyItemOf(alice, 'accessory:crown');
    const metById = Object.fromEntries(crown.requirement.achievements.map((a) => [a.id, a.met]));
    assert.equal(metById['ten-hours'], true);
    assert.equal(metById['twenty-five'], false);
    assert.equal(crown.progress.achievementsMet, false);
    assert.equal(crown.unlocked, false);
    // Coffee at 15h has its badge but not enough hours yet.
    const coffee = journeyItemOf(alice, 'drink:coffee');
    assert.equal(coffee.progress.hoursMet, false);
    assert.equal(coffee.progress.achievementsMet, true);
    assert.equal(coffee.unlocked, false);
    // A later timed item with multiple badges is locked as well.
    const nuts = journeyItemOf(alice, 'snack:nuts');
    assert.equal(nuts.requirement.achievements.length, 2);
    assert.equal(nuts.unlocked, false);
    const labcoat = journeyItemOf(alice, 'outfit:labcoat');
    assert.equal(labcoat.unlocked, false, '21h items stay out of reach at 14h');
  });

  it('5. incomplete and abandoned sessions never update lifetime progress', async () => {
    const before = await worldOf(state.bob);
    const plannedStart = Date.now() - 60 * 60_000;
    const plannedEnd = plannedStart + 60 * 60_000;
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: state.bob.cookie,
      body: { subject: 'History', plannedStart, plannedEnd, actualStart: plannedStart },
    });
    assert.equal(started.status, 201);
    const partial = await request(`/api/sessions/${started.body.session.id}/complete`, {
      method: 'POST', cookie: state.bob.cookie, body: { at: plannedStart + 10 * 60_000 },
    });
    assert.equal(partial.status, 200);
    assert.equal(partial.body.fullyCompleted, false);
    assert.deepEqual(partial.body.rewards, []);

    const second = await request('/api/sessions/start', {
      method: 'POST', cookie: state.bob.cookie,
      body: { subject: 'History', plannedStart, plannedEnd, actualStart: plannedStart },
    });
    assert.equal(second.status, 201);
    const abandoned = await request(`/api/sessions/${second.body.session.id}/abandon`, {
      method: 'POST', cookie: state.bob.cookie, body: { at: plannedStart + 50 * 60_000 },
    });
    assert.equal(abandoned.status, 200);
    assert.equal(abandoned.body.completed, false);

    const after = await worldOf(state.bob);
    assert.equal(after.progress.lifetimeMs, before.progress.lifetimeMs);
    assert.equal(after.progress.lifetimeHours, 0);
    assert.equal(after.progress.earned, 0);
    assert.ok(!after.unlocks.hair.includes('bun'));
  });

  it('6. replaying or duplicating a completed session never inflates hours', async () => {
    assert.ok(state.tenthSessionId);
    const before = await worldOf(state.alice);
    const sessionRow = dbLib.db.prepare('SELECT * FROM study_sessions WHERE id = ?').get(state.tenthSessionId);
    assert.ok(sessionRow && Number(sessionRow.completed) === 1);
    const repeats = await request(`/api/sessions/${state.tenthSessionId}/complete`, {
      method: 'POST', cookie: state.alice.cookie, body: { at: sessionRow.planned_end },
    });
    assert.equal(repeats.status, 200);
    assert.equal(repeats.body.alreadyCompleted, true);
    assert.equal(repeats.body.rewards, undefined, 'a replay can never re-grant a reward');
    const persisted = await worldOf(state.alice);
    assert.equal(persisted.progress.lifetimeMs, before.progress.lifetimeMs);
    assert.equal(persisted.progress.earned, before.progress.earned);
    const rowCount = dbLib.db.prepare('SELECT COUNT(*) AS n FROM study_sessions WHERE user_id = ?').get(state.alice.id).n;
    assert.equal(rowCount, 10, 'no duplicate session row was created');
  });

  it('7. previously owned items stay available even when requirements change', async () => {
    const before = await worldOf(state.alice);
    assert.ok(!before.unlocks.outfit.includes('starcloak'), 'the rare cloak is not earned from 14h yet');
    dbLib.db.prepare(`INSERT OR IGNORE INTO reward_unlocks
      (user_id, item_key, category, unlocked_at, source) VALUES (?, ?, ?, ?, 'legacy')`)
      .run(state.alice.id, 'outfit:starcloak', 'outfit', Date.now());

    const after = await worldOf(state.alice);
    assert.ok(after.unlocks.outfit.includes('starcloak'), 'a preserved row survives a stricter catalogue');
    const cloak = journeyItemOf(after, 'outfit:starcloak');
    assert.equal(cloak.unlocked, true);
    assert.equal(cloak.unlockedAt > 0, true);
    assert.equal(cloak.requirement.hours, 63, 'the catalogue still reports the new requirement');
    assert.ok(after.recentUnlocks.some((item) => item.key === 'outfit:starcloak'));
    // Earlier real rewards were not displaced by the preserved row.
    for (const key of ['hair:bun', 'petOutfit:scarf', 'hairColor:auburn', 'petAccessory:bell']) {
      assert.equal(journeyItemOf(after, key).unlocked, true, `${key} must remain owned`);
    }
  });

  it('8. an existing account receives rewards already supported by its genuine history', async () => {
    // Bob now earns three real hours through the same HTTP flow.
    await finish(state.bob, state.bobRewards, 'Physics', 60, 0);
    await finish(state.bob, state.bobRewards, 'Physics', 60, 1);
    await finish(state.bob, state.bobRewards, 'Physics', 60, 2);
    const earned = await worldOf(state.bob);
    assert.equal(earned.progress.lifetimeHours, 3);
    assert.ok(earned.unlocks.hair.includes('bun'));

    // Simulate the state of an account that existed before the hourly engine:
    // its history is real, but its legacy reward rows have not been written yet.
    dbLib.db.prepare('DELETE FROM reward_unlocks WHERE user_id = ?').run(state.bob.id);
    dbLib.db.prepare('UPDATE users SET rewards_seeded = 0 WHERE id = ?').run(state.bob.id);
    const migrated = await worldOf(state.bob);
    assert.equal(migrated.progress.lifetimeHours, 3, 'history is never reset by the migration');
    assert.ok(migrated.unlocks.outfit.includes('labcoat'), 'the legacy three-session outfit is restored');
    assert.ok(migrated.unlocks.decor.includes('stars'), 'the legacy three-session decoration is restored');
    assert.ok(migrated.unlocks.hair.includes('long'), 'the old catalogue hairstyle is preserved');
    assert.ok(migrated.unlocks.hairColor.includes('auburn'));
    const legacySource = dbLib.db.prepare('SELECT source FROM reward_unlocks WHERE user_id = ? AND item_key = ?')
      .get(state.bob.id, 'outfit:labcoat');
    assert.equal(legacySource.source, 'legacy');
    const seeded = dbLib.db.prepare('SELECT rewards_seeded FROM users WHERE id = ?').get(state.bob.id);
    assert.equal(Number(seeded.rewards_seeded), 1, 'the one-time migration marker is not repeated');
  });

  it('9. unlocks survive refresh, logout and login', async () => {
    state.beforeLogout = await worldOf(state.alice);
    const logout = await request('/api/auth/logout', { method: 'POST', cookie: state.alice.cookie });
    assert.equal(logout.status, 200);
    state.alice = await loginAs('phase2-blank@example.com');

    const refreshed = await worldOf(state.alice);
    assert.deepEqual(refreshed.unlocks, state.beforeLogout.unlocks);
    assert.equal(refreshed.progress.lifetimeMs, state.beforeLogout.progress.lifetimeMs);
    assert.equal(refreshed.progress.earned, state.beforeLogout.progress.earned);
    assert.deepEqual(
      refreshed.achievements.filter((a) => a.earned).map((a) => a.id).sort(),
      state.beforeLogout.achievements.filter((a) => a.earned).map((a) => a.id).sort(),
    );
    assert.deepEqual(
      refreshed.journey.filter((i) => i.unlocked).map((i) => i.key).sort(),
      state.beforeLogout.journey.filter((i) => i.unlocked).map((i) => i.key).sort(),
    );

    const dedicated = await request('/api/me/progress', { cookie: state.alice.cookie });
    assert.equal(dedicated.status, 200, JSON.stringify(dedicated.body));
    assert.equal(dedicated.body.progress.lifetimeHours, 14);
    assert.equal(dedicated.body.achievements.length, 6);
    assert.equal(dedicated.body.journey.length, 74, 'the dedicated page reads the same central catalogue');
    assert.equal(dedicated.body.recentUnlocks.length > 0, true);
  });

  it('10. forged preferences and request bodies cannot unlock locked rewards', async () => {
    const anonymous = await request('/api/me/world');
    assert.ok([401, 404].includes(anonymous.status), 'unauthenticated reads never return world data');
    assert.equal(anonymous.body?.journey, undefined);

    const fakeCosmetics = await request('/api/me/preferences', {
      method: 'PUT', cookie: state.bob.cookie,
      body: { settings: { pixelHairColor: 'pastelPink', pixelOutfit: 'starcloak', pixelAccessory: 'crown' } },
    });
    assert.equal(fakeCosmetics.status, 200);
    const saved = await request('/api/me/preferences', { cookie: state.bob.cookie });
    assert.equal(saved.body.settings.pixelHairColor, 'dark', 'a locked hair colour falls back');
    assert.equal(saved.body.settings.pixelOutfit, 'hoodie', 'a locked outfit falls back');
    assert.equal(saved.body.settings.pixelAccessory, 'none', 'a locked accessory falls back');
    const bob = await worldOf(state.bob);
    assert.ok(!bob.unlocks.hairColor.includes('pastelPink'));
    assert.ok(!bob.unlocks.outfit.includes('starcloak'));
    assert.ok(!bob.unlocks.accessory.includes('crown'));

    const before = bob.progress.lifetimeMs;
    const plannedStart = Date.now() - 5 * 60_000;
    const plannedEnd = plannedStart + 5 * 60_000;
    const started = await request('/api/sessions/start', {
      method: 'POST', cookie: state.bob.cookie,
      body: { subject: 'Forged', plannedStart, plannedEnd, actualStart: plannedStart },
    });
    assert.equal(started.status, 201);
    const forged = await request(`/api/sessions/${started.body.session.id}/complete`, {
      method: 'POST', cookie: state.bob.cookie,
      body: {
        at: plannedStart, completed: true, fullyCompleted: true,
        rewards: [{ key: 'outfit:starcloak', category: 'outfit', id: 'starcloak', hours: 0 }],
      },
    });
    assert.equal(forged.status, 200);
    assert.equal(forged.body.fullyCompleted, false, 'the server ignores a client-supplied completed flag');
    assert.deepEqual(forged.body.rewards, []);
    const after = await worldOf(state.bob);
    assert.equal(after.progress.lifetimeMs, before, 'a fabricated completion adds no time');
    assert.ok(!after.unlocks.outfit.includes('starcloak'));

    // Backwards-compatible preference write: the selected drink is stored, but
    // ownership stays locked (it appears only inside the ownership list below).
    const forgedDrink = await request('/api/me/preferences', {
      method: 'PUT', cookie: state.bob.cookie, body: { settings: { drink: 'coffee' } },
    });
    assert.equal(forgedDrink.status, 200, 'legacy drink preference writes remain accepted');
    const drinkWorld = await worldOf(state.bob);
    assert.ok(!drinkWorld.unlocks.drink.includes('coffee'), 'a preference never becomes an owned unlock');
  });

  it('11. unlock notifications are returned once and never repeat after refresh or login', async () => {
    assert.equal(state.aliceRewards.filter((key) => key === 'hair:bun').length, 1);
    assert.equal(state.aliceRewards.filter((key) => key === 'petOutfit:scarf').length, 1);
    assert.equal(state.aliceRewards.filter((key) => key === 'hairColor:auburn').length, 1);
    assert.equal(state.aliceRewards.filter((key) => key === 'petAccessory:bell').length, 1);

    // The six-hour completion response contained only the scarf; the earlier
    // bun was not sent again inside a later notification.
    const alice = await worldOf(state.alice);
    assert.equal('rewards' in alice, false, 'a refresh never replays notification payloads');
    const recentKeys = alice.recentUnlocks.map((item) => item.key);
    assert.equal(new Set(recentKeys).size, recentKeys.length, 'recent unlocks are unique');

    // A repeated completion (scenario 6) and a forced next completion never
    // contain an already-delivered reward.
    const sessionRow = dbLib.db.prepare('SELECT * FROM study_sessions WHERE id = ?').get(state.tenthSessionId);
    const replay = await request(`/api/sessions/${state.tenthSessionId}/complete`, {
      method: 'POST', cookie: state.alice.cookie, body: { at: sessionRow.planned_end },
    });
    assert.equal(replay.body.alreadyCompleted, true);
    assert.equal(replay.body.rewards, undefined);

    const noRepeat = await finish(state.alice, state.aliceRewards, 'Chemistry', 30, 0);
    assert.deepEqual(noRepeat.rewards, [], 'no reward was pending at 14.5h');
    assert.equal(state.aliceRewards.filter((key) => key === 'hair:bun').length, 1);
  });

  it('12. equipping and switching items never removes ownership', async () => {
    const equipped = await request('/api/me/preferences', {
      method: 'PUT', cookie: state.alice.cookie,
      body: { settings: { petOutfit: 'scarf', pixelHairColor: 'auburn', pixelOutfit: 'starcloak' } },
    });
    assert.equal(equipped.status, 200, JSON.stringify(equipped.body));
    let alice = await worldOf(state.alice);
    assert.equal(alice.world.pet.outfit, 'scarf');
    assert.equal(alice.character.hairColor, 'auburn');
    assert.equal(alice.character.outfit, 'starcloak');

    const switched = await request('/api/me/preferences', {
      method: 'PUT', cookie: state.alice.cookie,
      body: { settings: { petOutfit: 'bandana', pixelHairColor: 'dark', pixelOutfit: 'hoodie' } },
    });
    assert.equal(switched.status, 200, JSON.stringify(switched.body));
    alice = await worldOf(state.alice);
    assert.equal(alice.world.pet.outfit, 'bandana');
    assert.equal(alice.character.hairColor, 'dark');
    assert.equal(alice.character.outfit, 'hoodie');
    for (const [category, id] of [
      ['petOutfit', 'scarf'], ['hairColor', 'auburn'], ['outfit', 'starcloak'],
      ['hair', 'bun'], ['petAccessory', 'bell'],
    ]) {
      assert.ok(alice.unlocks[category].includes(id), `${category}:${id} must remain owned after switching`);
    }
    assert.equal(journeyItemOf(alice, 'petOutfit:scarf').unlocked, true);
    assert.equal(journeyItemOf(alice, 'hairColor:auburn').unlocked, true);
    assert.ok(alice.recentUnlocks.some((item) => item.key === 'petOutfit:scarf'));
  });

  it('13. existing study, profile, world, social and leaderboard features still work', async () => {
    const account = await request('/api/me/account', { cookie: state.alice.cookie });
    assert.equal(account.status, 200);
    assert.equal(account.body.account.achievementDetails.length, 6);
    assert.equal(account.body.account.progress.lifetimeHours, 14.5);

    const prefs = await request('/api/me/preferences', { cookie: state.alice.cookie });
    assert.equal(prefs.status, 200);
    const setTea = await request('/api/me/preferences', {
      method: 'PUT', cookie: state.alice.cookie, body: { settings: { drink: 'tea' } },
    });
    assert.equal(setTea.status, 200);
    const afterTea = await request('/api/me/preferences', { cookie: state.alice.cookie });
    assert.equal(afterTea.body.settings.drink, 'tea');
    const saved = await request('/api/me/preferences', {
      method: 'PUT', cookie: state.alice.cookie, body: { settings: { drink: 'bubble_tea' } },
    });
    assert.equal(saved.status, 200);
    const afterPrefs = await request('/api/me/preferences', { cookie: state.alice.cookie });
    assert.equal(afterPrefs.body.settings.drink, 'bubble_tea');

    const alice = await worldOf(state.alice);
    assert.equal(alice.character.type, '');
    assert.equal(alice.world.furniture, 'desk');
    assert.equal(alice.world.decor, 'none');
    assert.equal(alice.world.pet.animal, 'cat');
    assert.ok(alice.catalog.hair.length > 0);
    assert.ok(alice.catalog.furniture.length > 0);
    assert.ok(alice.catalog.drink.length > 0);
    assert.ok(alice.catalog.snack.length > 0);

    const sessions = await request('/api/sessions', { cookie: state.alice.cookie });
    assert.equal(sessions.status, 200);
    const aliceRows = sessions.body.sessions.filter((row) => row.user_id === state.alice.id);
    assert.equal(aliceRows.length, 11, 'ten milestone sessions plus the 14.5h check remain in history');

    const bobSessions = await request('/api/sessions', { cookie: state.bob.cookie });
    assert.equal(bobSessions.status, 200);
    assert.ok(bobSessions.body.sessions.some((row) => row.status === 'partial'));
    assert.ok(bobSessions.body.sessions.some((row) => row.status === 'abandoned'));

    const board = await request('/api/leaderboard', { cookie: state.alice.cookie });
    assert.equal(board.status, 200);
    const aliceEntry = board.body.entries.find((entry) => entry.userId === state.alice.id);
    const hiddenBob = board.body.entries.find((entry) => entry.userId === state.bob.id);
    assert.ok(aliceEntry, 'completed study remains on the leaderboard');
    assert.equal(hiddenBob, undefined, 'a private account is hidden until it opts in');
    for (const account of [state.alice, state.bob]) {
      const optedIn = await request('/api/me/preferences', {
        method: 'PUT', cookie: account.cookie, body: { settings: { discoverable: true } },
      });
      assert.equal(optedIn.status, 200, JSON.stringify(optedIn.body));
    }
    const visibleBoard = await request('/api/leaderboard', { cookie: state.alice.cookie });
    assert.equal(visibleBoard.status, 200);
    const bobEntry = visibleBoard.body.entries.find((entry) => entry.userId === state.bob.id);
    assert.ok(bobEntry, 'the second account appears after opting in to discovery');
    assert.equal(aliceEntry.totalMinutes, 870, 'only genuine completed minutes count');
    assert.equal(aliceEntry.longestMinutes, 120);
    assert.equal(bobEntry.totalMinutes, 180, 'partial, abandoned and forged sessions are excluded');
    assert.deepEqual(Object.keys(bobEntry).sort(), [
      'animal', 'character', 'displayName', 'longestMinutes', 'picture', 'rank', 'totalMinutes', 'userId',
    ], 'the leaderboard exposes only identity, portrait and the two study totals');

    const room = await request('/api/rooms', {
      method: 'POST', cookie: state.alice.cookie,
      body: { subject: 'Journey room', capacity: 4, visibility: 'public' },
    });
    assert.equal(room.status, 201, JSON.stringify(room.body));
    assert.equal(room.body.room.subject, 'journey room');
  });
});

// Subject-matched group rooms, real-time chat, moderation and membership events.
import { db, now, transaction } from '../db.js';
import { uuid } from '../auth.js';
import { ANIMAL_IDS, characterFor, settingsFor, unlocksFor, worldFor } from '../profile-data.js';
import { addClient, hasClient, publish, publishTo } from '../events.js';
import { notifyUser } from '../notifications.js';
import { clientKey, fail, intInRange, json, rateLimit, readBody, text } from '../util.js';

const BAD_WORDS = ['/clown/', 'idiot', 'stupid', 'fool']; // expandable basic filter
// In-memory only: screen shares are never written to the database and media
// never reaches this process. One active sharer per room keeps the P2P mesh small.
const activeShares = new Map();
const normalize = (value) => text(value, 80).replace(/\s+/g, ' ').toLowerCase();
const roomIdFrom = (path) => path.match(/^\/api\/rooms\/([^/]+)/)?.[1] || null;
const memberOf = (roomId, userId) => db.prepare('SELECT 1 FROM room_members WHERE room_id = ? AND user_id = ? AND left_at IS NULL').get(roomId, userId);
const PRESENCE_WINDOW = 45_000;

/** Private rooms are invite-only: no listing, no guessed-ID entry, no requests. */
function roomAllowsUser(room, userId) {
  if (!room || room.closed_at) return false;
  if (room.visibility === 'public') return true;
  if (memberOf(room.id, userId)) return true;
  return !!db.prepare(`SELECT 1 FROM study_invites
    WHERE room_id = ? AND status = 'accepted' AND (sender_id = ? OR recipient_id = ?) LIMIT 1`)
    .get(room.id, userId, userId);
}

function touchPresence(roomId, userId) {
  const at = now();
  db.prepare(`INSERT INTO room_presence (room_id, user_id, last_seen) VALUES (?, ?, ?)
    ON CONFLICT(room_id, user_id) DO UPDATE SET last_seen = excluded.last_seen`)
    .run(roomId, userId, at);
  // Heartbeats are real presence events too, so other members see the count
  // change immediately rather than waiting for their next poll.
  publish(roomId, 'presence', { type: 'here', user_id: userId, at });
}

function clearPresence(roomId, userId) {
  db.prepare('DELETE FROM room_presence WHERE room_id = ? AND user_id = ?').run(roomId, userId);
  const person = db.prepare('SELECT display_name, anonymous_in_rooms FROM users WHERE id = ?').get(userId);
  const displayName = !person || person.anonymous_in_rooms ? 'Buddy' : person.display_name;
  publish(roomId, 'presence', { type: 'left', user_id: userId, displayName, at: now() });
}

function presentUsers(roomId) {
  return db.prepare(`SELECT p.user_id, p.last_seen, u.display_name, u.anonymous_in_rooms, u.settings_json
    FROM room_presence p JOIN users u ON u.id = p.user_id
    WHERE p.room_id = ? AND p.last_seen >= ? ORDER BY p.last_seen`)
    .all(roomId, now() - PRESENCE_WINDOW)
    .map(({ settings_json, anonymous_in_rooms, ...row }) => {
      let settings = {};
      try { settings = settings_json ? JSON.parse(settings_json) : {}; } catch { /* keep a safe default */ }
      const animal = ANIMAL_IDS.includes(settings.companionAnimal) ? settings.companionAnimal : 'cat';
      const unlocks = unlocksFor(row.user_id);
      return {
        user_id: row.user_id,
        display_name: anonymous_in_rooms ? 'Buddy' : row.display_name,
        animal,
        // Cosmetic art is opt-in everywhere, including live presence.
        character: settings.cosmeticsVisible === true ? characterFor(settings, unlocks) : null,
        world: settings.cosmeticsVisible === true ? worldFor(settings, unlocks) : null,
        last_seen: row.last_seen,
      };
    });
}

function participantCount(roomId) {
  return db.prepare('SELECT COUNT(*) AS n FROM room_members WHERE room_id = ? AND left_at IS NULL').get(roomId).n;
}

function sanitize(body) {
  let out = text(body, 500);
  for (const word of BAD_WORDS) out = out.replace(new RegExp(word, 'gi'), '••••');
  return out;
}

function addEvent(roomId, user, type) {
  const name = user.anonymousInRooms ? 'Buddy' : user.displayName;
  db.prepare('INSERT INTO room_events (room_id, user_id, display_name, type, at) VALUES (?, ?, ?, ?, ?)')
    .run(roomId, user.id, name, type, now());
  publish(roomId, 'presence', { type, user_id: user.id, displayName: name, at: now() });
}

const roomIsOpen = (roomId) => !!db.prepare('SELECT 1 FROM rooms WHERE id = ? AND closed_at IS NULL').get(roomId);

function endShare(roomId, type = 'stop') {
  const share = activeShares.get(roomId);
  if (!share) return;
  activeShares.delete(roomId);
  publish(roomId, 'screen', { type, ownerId: share.ownerId, displayName: share.displayName, at: now() });
}

export async function handleRooms(req, res, path, user) {
  const method = req.method || 'GET';

  if (path === '/api/profile/study' && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    db.prepare('UPDATE users SET current_subject = ? WHERE id = ?').run(normalize(body.subject), user.id);
    return json(res, 200, { ok: true });
  }

  if (path === '/api/profile/privacy' && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    db.prepare('UPDATE users SET anonymous_in_rooms = ? WHERE id = ?').run(body.anonymousInRooms ? 1 : 0, user.id);
    return json(res, 200, { ok: true });
  }

  if (path === '/api/rooms' && method === 'GET') {
    if (!user) return fail(res, 401, 'Log in first.');
    const subject = normalize(new URL(req.url, 'http://localhost').searchParams.get('subject'));
    if (!subject) return fail(res, 400, 'Choose a subject first.');
    const rows = db.prepare(`
      SELECT r.id, r.subject, r.capacity, r.visibility, r.created_at,
        (SELECT COUNT(*) FROM room_members m WHERE m.room_id = r.id AND m.left_at IS NULL) AS participants
      FROM rooms r
      WHERE r.closed_at IS NULL AND r.visibility = 'public' AND r.subject = ?
      ORDER BY r.created_at DESC LIMIT 30
    `).all(subject);
    return json(res, 200, { rooms: rows, subject });
  }

  if (path === '/api/rooms' && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    if (!rateLimit(clientKey(req, 'room-create'), 10, 60_000)) return fail(res, 429, 'Too many rooms. Slow down.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const subject = normalize(body.subject);
    if (!subject) return fail(res, 400, 'Choose a subject for this room.');
    if (user.currentSubject && user.currentSubject !== subject) return fail(res, 400, 'Your current session has a different subject.');
    const capacity = intInRange(body.capacity, 2, 200, 50);
    const visibility = body.visibility === 'private' ? 'private' : 'public';
    const id = uuid();
    db.prepare('INSERT INTO rooms (id, subject, host_id, capacity, visibility, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, subject, user.id, capacity, visibility, now());
    db.prepare('UPDATE users SET current_subject = ? WHERE id = ?').run(subject, user.id);
    const name = user.anonymousInRooms ? 'Buddy' : user.displayName;
    db.prepare('INSERT INTO room_members (room_id, user_id, display_name, joined_at) VALUES (?, ?, ?, ?)')
      .run(id, user.id, name, now());
    touchPresence(id, user.id);
    addEvent(id, user, 'join');
    return json(res, 201, { room: { id, subject, capacity, visibility, participants: 1 } });
  }

  const roomId = roomIdFrom(path);

  // ---------------------------------------------------------- screen sharing
  // Signaling only. Every endpoint checks the signed-in user's active room
  // membership; media is peer-to-peer and is never recorded or persisted here.
  const screenMatch = roomId && path.match(/^\/api\/rooms\/([^/]+)\/screen\/(start|stop|signal)$/);
  if (screenMatch) {
    const id = screenMatch[1];
    if (!user) return fail(res, 401, 'Log in first.');
    if (!memberOf(id, user.id)) return fail(res, 403, 'Join the room first.');
    if (!roomIsOpen(id)) return fail(res, 404, 'That room is no longer open.');
    const limiter = screenMatch[2] === 'signal'
      ? rateLimit(`${clientKey(req, 'screen-signal')}:${user.id}`, 120, 10_000)
      : rateLimit(`${clientKey(req, 'screen')}:${user.id}`, 20, 10_000);
    if (!limiter) return fail(res, 429, 'Slow down — too many screen-share requests.');

    if (screenMatch[2] === 'start' && method === 'POST') {
      const active = activeShares.get(id);
      if (active && active.ownerId !== user.id) return fail(res, 409, 'Only one person can share at a time.');
      if (!active) {
        const share = {
          ownerId: user.id,
          displayName: user.anonymousInRooms ? 'Buddy' : user.displayName,
          startedAt: now(),
        };
        activeShares.set(id, share);
        publish(id, 'screen', { type: 'start', ...share, at: share.startedAt });
      }
      return json(res, 200, { share: activeShares.get(id) });
    }

    if (screenMatch[2] === 'stop' && method === 'POST') {
      const active = activeShares.get(id);
      if (!active) return json(res, 200, { ok: true });
      if (active.ownerId !== user.id) return fail(res, 403, 'Only the person sharing can stop it.');
      endShare(id, 'stop');
      return json(res, 200, { ok: true });
    }

    if (screenMatch[2] === 'signal' && method === 'POST') {
      const active = activeShares.get(id);
      if (!active) return fail(res, 409, 'Nobody is sharing in this room.');
      let body;
      try { body = await readBody(req, 128 * 1024); } catch (e) { return fail(res, 400, e.message); }
      const to = text(body.to, 80);
      const type = body.type;
      const payload = body.payload;
      if (!to || to === user.id) return fail(res, 400, 'Choose another room member.');
      if (!memberOf(id, to)) return fail(res, 403, 'The signaling target is not in this room.');
      if (!['offer', 'answer', 'ice'].includes(type)) return fail(res, 400, 'Unknown signaling message.');
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return fail(res, 400, 'Invalid signaling payload.');
      if (JSON.stringify(payload).length > 96 * 1024) return fail(res, 400, 'Signaling payload is too large.');
      publishTo(id, to, 'screen-signal', { type, from: user.id, to, payload, at: now() });
      return json(res, 200, { ok: true });
    }
  }

  if (roomId && path.endsWith('/screen') && method === 'GET') {
    if (!user || !memberOf(roomId, user.id)) return fail(res, 403, 'Join the room first.');
    return json(res, 200, { share: activeShares.get(roomId) ?? null });
  }

  if (roomId && path.endsWith('/join') && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    const room = db.prepare('SELECT * FROM rooms WHERE id = ? AND closed_at IS NULL').get(roomId);
    if (!room) return fail(res, 404, 'That room is no longer open.');
    if (!roomAllowsUser(room, user.id)) return fail(res, 403, 'This private room is invite-only.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const subject = normalize(body.subject || user.currentSubject);
    // The server remembers which subject the user declared they are studying;
    // a client cannot simply claim any subject to enter a room.
    if (!subject || subject !== room.subject || !user.currentSubject || user.currentSubject !== room.subject) {
      return fail(res, 403, 'You can only join a room for the subject you are studying.');
    }
    if (memberOf(roomId, user.id)) return json(res, 200, { ok: true, alreadyJoined: true });
    if (participantCount(roomId) >= room.capacity) return fail(res, 409, 'This room is full.');
    const name = user.anonymousInRooms ? 'Buddy' : user.displayName;
    db.prepare(`INSERT INTO room_members (room_id, user_id, display_name, joined_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(room_id, user_id) DO UPDATE SET left_at = NULL, display_name = excluded.display_name, joined_at = excluded.joined_at`)
      .run(roomId, user.id, name, now());
    touchPresence(roomId, user.id);
    addEvent(roomId, user, 'join');
    return json(res, 200, { ok: true });
  }

  if (roomId && path.endsWith('/leave') && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    if (!memberOf(roomId, user.id)) return json(res, 200, { ok: true });
    db.prepare('UPDATE room_members SET left_at = ? WHERE room_id = ? AND user_id = ? AND left_at IS NULL').run(now(), roomId, user.id);
    if (activeShares.get(roomId)?.ownerId === user.id) endShare(roomId, 'left');
    clearPresence(roomId, user.id);
    addEvent(roomId, user, 'leave');
    return json(res, 200, { ok: true });
  }

  if (roomId && path.endsWith('/events') && method === 'GET') {
    if (!user || !memberOf(roomId, user.id)) return fail(res, 403, 'Join the room first.');
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' });
    res.write(': connected\n\n');
    const remove = addClient(roomId, user.id, res);
    const heartbeat = setInterval(() => { try { res.write(': ping\n\n'); } catch { /* gone */ } }, 20_000);
    req.on('close', () => {
      clearInterval(heartbeat);
      remove();
      if (activeShares.get(roomId)?.ownerId === user.id && !hasClient(roomId, user.id)) endShare(roomId, 'disconnected');
    });
    return true;
  }

  if (roomId && path.endsWith('/messages') && method === 'GET') {
    if (!user || !memberOf(roomId, user.id)) return fail(res, 403, 'Join the room first.');
    const blocked = new Set(db.prepare('SELECT blocked_id FROM blocks WHERE blocker_id = ?').all(user.id).map((b) => b.blocked_id));
    const muted = new Set(db.prepare('SELECT target_id FROM room_mutes WHERE room_id = ? AND muted_by = ?').all(roomId, user.id).map((b) => b.target_id));
    const rows = db.prepare('SELECT id, user_id, display_name, body, client_message_id, at, flagged FROM messages WHERE room_id = ? ORDER BY id DESC LIMIT 100').all(roomId);
    return json(res, 200, { messages: rows.filter((m) => !blocked.has(m.user_id) && !muted.has(m.user_id)).reverse() });
  }

  // Per-room mute. Only affects what the muting user sees; the room owner can
  // remove a participant, which is handled by the leave endpoint.
  const muteMatch = path.match(/^\/api\/rooms\/([^/]+)\/mute$/);
  if (muteMatch && method === 'POST') {
    if (!user || !memberOf(muteMatch[1], user.id)) return fail(res, 403, 'Join the room first.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const target = text(body.userId, 80);
    if (!target || target === user.id) return fail(res, 400, 'Choose another participant.');
    db.prepare('INSERT OR REPLACE INTO room_mutes (room_id, muted_by, target_id, created_at) VALUES (?, ?, ?, ?)')
      .run(muteMatch[1], user.id, target, now());
    return json(res, 200, { ok: true });
  }
  if (muteMatch && method === 'DELETE') {
    if (!user || !memberOf(muteMatch[1], user.id)) return fail(res, 403, 'Join the room first.');
    const target = new URL(req.url, 'http://localhost').searchParams.get('userId') || '';
    db.prepare('DELETE FROM room_mutes WHERE room_id = ? AND muted_by = ? AND target_id = ?').run(muteMatch[1], user.id, target);
    return json(res, 200, { ok: true });
  }
  if (muteMatch && method === 'GET') {
    if (!user || !memberOf(muteMatch[1], user.id)) return fail(res, 403, 'Join the room first.');
    return json(res, 200, { muted: db.prepare('SELECT target_id FROM room_mutes WHERE room_id = ? AND muted_by = ?').all(muteMatch[1], user.id).map((r) => r.target_id) });
  }

  // Room-scoped live presence is a heartbeat, not the member count. A stale or
  // closed tab disappears after the window; leaving clears it immediately.
  if (roomId && path.endsWith('/presence') && method === 'POST') {
    if (!user || !memberOf(roomId, user.id)) return fail(res, 403, 'Join the room first.');
    touchPresence(roomId, user.id);
    return json(res, 200, { ok: true });
  }
  if (roomId && path.endsWith('/presence') && method === 'GET') {
    if (!user || !memberOf(roomId, user.id)) return fail(res, 403, 'Join the room first.');
    return json(res, 200, { present: presentUsers(roomId) });
  }

  // Join requests: server-side same-subject validation + owner approval.
  const requestPath = path.match(/^\/api\/rooms\/([^/]+)\/requests(?:\/(\d+)\/(approve|decline))?$/);
  if (requestPath && method === 'POST' && !requestPath[2]) {
    if (!user) return fail(res, 401, 'Log in first.');
    if (!rateLimit(`${clientKey(req, 'join-request')}:${user.id}`, 10, 60_000)) return fail(res, 429, 'Too many requests. Slow down.');
    const room = db.prepare('SELECT * FROM rooms WHERE id = ? AND closed_at IS NULL').get(requestPath[1]);
    if (!room) return fail(res, 404, 'That room is no longer open.');
    if (!roomAllowsUser(room, user.id)) return fail(res, 403, 'This private room is invite-only.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const subject = normalize(body.subject || user.currentSubject);
    if (!subject || subject !== room.subject || !user.currentSubject || user.currentSubject !== room.subject) {
      return fail(res, 403, 'You can only request to join a room for your current subject.');
    }
    if (memberOf(room.id, user.id)) return json(res, 200, { ok: true, alreadyJoined: true });
    const existing = db.prepare("SELECT 1 FROM room_join_requests WHERE room_id = ? AND user_id = ? AND status = 'pending'").get(room.id, user.id);
    if (existing) return json(res, 200, { ok: true, alreadyPending: true });
    db.prepare('INSERT INTO room_join_requests (room_id, user_id, subject, created_at) VALUES (?, ?, ?, ?)')
      .run(room.id, user.id, subject, now());
    return json(res, 201, { ok: true });
  }
  if (requestPath && method === 'GET' && !requestPath[2]) {
    if (!user || !memberOf(requestPath[1], user.id)) return fail(res, 403, 'Join the room first.');
    const room = db.prepare('SELECT host_id FROM rooms WHERE id = ?').get(requestPath[1]);
    if (!room || room.host_id !== user.id) return fail(res, 403, 'Only the room owner can review requests.');
    const requests = db.prepare(`SELECT j.id, j.user_id, j.subject, j.status, j.created_at, u.display_name
      FROM room_join_requests j JOIN users u ON u.id = j.user_id
      WHERE j.room_id = ? ORDER BY j.id DESC LIMIT 50`).all(requestPath[1]);
    return json(res, 200, { requests });
  }
  if (requestPath && requestPath[2] && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    const room = db.prepare('SELECT id, host_id, subject, capacity FROM rooms WHERE id = ?').get(requestPath[1]);
    if (!room || room.host_id !== user.id) return fail(res, 403, 'Only the room owner can decide requests.');
    const request = db.prepare('SELECT * FROM room_join_requests WHERE id = ? AND room_id = ?').get(Number(requestPath[2]), requestPath[1]);
    if (!request || request.status !== 'pending') return fail(res, 404, 'Request not found.');
    if (request.subject !== room.subject) return fail(res, 403, 'Subject mismatch.');
    const status = requestPath[3] === 'approve' ? 'approved' : 'declined';
    db.prepare('UPDATE room_join_requests SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?')
      .run(status, user.id, now(), request.id);
    if (status === 'approved') {
      const target = db.prepare('SELECT * FROM users WHERE id = ?').get(request.user_id);
      if (target && participantCount(room.id) < room.capacity) {
        const name = target.anonymousInRooms ? 'Buddy' : target.display_name;
        db.prepare(`INSERT INTO room_members (room_id, user_id, display_name, joined_at) VALUES (?, ?, ?, ?)
          ON CONFLICT(room_id, user_id) DO UPDATE SET left_at = NULL, display_name = excluded.display_name, joined_at = excluded.joined_at`)
          .run(room.id, target.id, name, now());
        touchPresence(room.id, target.id);
        addEvent(room.id, { id: target.id, displayName: name, anonymousInRooms: target.anonymous_in_rooms }, 'join');
      }
    }
    notifyUser({
      userId: request.user_id, type: 'group', actorId: user.id,
      title: status === 'approved' ? 'اتوافق على طلب الغرفة' : 'اترفض طلب الغرفة',
      body: status === 'approved' ? `انضممت إلى ${room.subject}.` : `طلبك للانضمام إلى ${room.subject} اترفض.`,
      href: '/groups', dedupeKey: `room-request:${request.id}:${status}`,
    });
    return json(res, 200, { ok: true, status });
  }

  if (roomId && path.endsWith('/messages') && method === 'POST') {
    if (!user || !memberOf(roomId, user.id)) return fail(res, 403, 'Join the room first.');
    if (!rateLimit(`${clientKey(req, 'chat')}:${user.id}`, 12, 10_000)) return fail(res, 429, 'Slow down — too many messages.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const message = sanitize(body.body);
    if (!message) return fail(res, 400, 'Write a short message first.');
    const clientMessageId = text(body.clientMessageId, 80) || null;
    if (clientMessageId) {
      const prior = db.prepare('SELECT id, user_id, display_name, body, client_message_id, at, flagged FROM messages WHERE room_id = ? AND user_id = ? AND client_message_id = ?')
        .get(roomId, user.id, clientMessageId);
      if (prior) return json(res, 200, { message: prior, duplicate: true });
    }
    const name = user.anonymousInRooms ? 'Buddy' : user.displayName;
    const at = now();
    let info;
    try {
      info = db.prepare('INSERT INTO messages (room_id, user_id, display_name, body, client_message_id, at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(roomId, user.id, name, message, clientMessageId, at);
    } catch (error) {
      if (clientMessageId) {
        const prior = db.prepare('SELECT id, user_id, display_name, body, client_message_id, at, flagged FROM messages WHERE room_id = ? AND user_id = ? AND client_message_id = ?')
          .get(roomId, user.id, clientMessageId);
        if (prior) return json(res, 200, { message: prior, duplicate: true });
      }
      throw error;
    }
    // Same shape as GET /messages so the browser can append streamed messages directly.
    const payload = {
      id: Number(info.lastInsertRowid), user_id: user.id, display_name: name, body: message,
      ...(clientMessageId ? { client_message_id: clientMessageId } : {}), at, flagged: 0,
    };
    publish(roomId, 'message', payload);
    return json(res, 201, { message: payload });
  }

  if (roomId && path.endsWith('/details') && method === 'GET') {
    if (!user || !memberOf(roomId, user.id)) return fail(res, 403, 'Join the room first.');
    const room = db.prepare('SELECT id, subject, capacity, visibility, created_at, host_id FROM rooms WHERE id = ?').get(roomId);
    const rows = db.prepare(`SELECT m.user_id, m.display_name, m.joined_at, u.settings_json
      FROM room_members m JOIN users u ON u.id = m.user_id
      WHERE m.room_id = ? AND m.left_at IS NULL ORDER BY m.joined_at`).all(roomId);
    const allowedAnimals = ANIMAL_IDS;
    // Only the chosen companion animal and user-approved cosmetics are shared,
    // never private profile fields, notes, camera state or study details.
    const participants = rows.map(({ settings_json, ...member }) => {
      let animal = 'cat';
      let settings = {};
      try {
        const saved = settings_json ? JSON.parse(settings_json) : {};
        settings = saved;
        if (allowedAnimals.includes(saved.companionAnimal)) animal = saved.companionAnimal;
      } catch { /* keep the safe default */ }
      const unlocks = unlocksFor(member.user_id);
      return {
        ...member, animal,
        character: settings.cosmeticsVisible === true ? characterFor(settings, unlocks) : null,
        world: settings.cosmeticsVisible === true ? worldFor(settings, unlocks) : null,
      };
    });
    const recent = db.prepare('SELECT display_name, type, at FROM room_events WHERE room_id = ? ORDER BY id DESC LIMIT 20').all(roomId);
    return json(res, 200, { room, participants, present: presentUsers(roomId), events: recent });
  }

  if (path === '/api/messages/report' && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const messageId = intInRange(body.messageId, 1, Number.MAX_SAFE_INTEGER, 0);
    const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId);
    if (!message) return fail(res, 404, 'Message not found.');
    if (!memberOf(message.room_id, user.id)) return fail(res, 403, 'You must be in this room to report a message from it.');
    db.prepare('INSERT OR IGNORE INTO reports (reporter_id, message_id, room_id, reason, at) VALUES (?, ?, ?, ?, ?)')
      .run(user.id, messageId, message.room_id, text(body.reason, 120) || 'Inappropriate', now());
    const count = db.prepare('SELECT COUNT(*) AS n FROM reports WHERE message_id = ?').get(messageId).n;
    if (count >= 2) db.prepare('UPDATE messages SET flagged = 1 WHERE id = ?').run(messageId);
    return json(res, 200, { ok: true });
  }

  if (path === '/api/users/block' && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    if (!rateLimit(`${clientKey(req, 'block')}:${user.id}`, 20, 60_000)) return fail(res, 429, 'Too many requests. Slow down.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const target = text(body.userId, 80);
    if (!target || target === user.id) return fail(res, 400, 'Choose another user.');
    if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(target)) return fail(res, 404, 'User not found.');
    // Blocking also clears this caller's outgoing follow/request, so unblocking
    // can never look like it silently followed someone again. The other
    // account's own rows are left untouched.
    transaction(() => {
      db.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').run(user.id, target, now());
      db.prepare('DELETE FROM follows WHERE follower_id = ? AND followed_id = ?').run(user.id, target);
      db.prepare("DELETE FROM follow_requests WHERE requester_id = ? AND target_id = ? AND status = 'pending'").run(user.id, target);
    });
    return json(res, 200, { ok: true });
  }

  if (path === '/api/users/unblock' && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    if (!rateLimit(`${clientKey(req, 'unblock')}:${user.id}`, 20, 60_000)) return fail(res, 429, 'Too many requests. Slow down.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const target = text(body.userId, 80);
    if (!target || target === user.id) return fail(res, 400, 'Choose another user.');
    if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(target)) return fail(res, 404, 'User not found.');
    // Only the blocker's own row is removed. Unblocking never creates a follow,
    // accepts a pending request or changes the other account's data.
    db.prepare('DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?').run(user.id, target);
    return json(res, 200, { ok: true });
  }

  // Opt-in, minimal presence: no notes, goals, camera state or session IDs.
  if (path === '/api/presence' && method === 'POST') {
    if (!user) return fail(res, 401, 'Log in first.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const visible = body.visible ? 1 : 0;
    const subject = normalize(body.subject);
    db.prepare(`INSERT INTO presence (user_id, display_name, subject, started_at, last_seen, visible)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET display_name = excluded.display_name, subject = excluded.subject,
        started_at = excluded.started_at, last_seen = excluded.last_seen, visible = excluded.visible`)
      .run(user.id, user.anonymousInRooms ? 'Buddy' : user.displayName, visible ? subject : '', body.startedAt ? intInRange(body.startedAt, 0, now(), now()) : null, now(), visible);
    return json(res, 200, { ok: true });
  }
  if (path === '/api/presence' && method === 'GET') {
    if (!user) return fail(res, 401, 'Log in first.');
    const rows = db.prepare(`SELECT p.user_id, p.display_name, p.subject, p.started_at, p.last_seen
      FROM presence p JOIN users u ON u.id = p.user_id
      WHERE p.visible = 1 AND p.last_seen >= ? AND p.user_id <> ? ORDER BY p.last_seen DESC LIMIT 50`)
      .all(now() - 2 * 60_000, user.id);
    const presence = rows.map(({ subject, started_at, ...row }) => {
      const settings = settingsFor(row.user_id);
      return {
        ...row,
        subject: settings.subjectVisibility === true ? subject : '',
        started_at: settings.startTimeVisibility === true ? started_at : null,
      };
    });
    return json(res, 200, { presence });
  }
  if (path === '/api/presence' && method === 'DELETE') {
    if (!user) return fail(res, 401, 'Log in first.');
    db.prepare('DELETE FROM presence WHERE user_id = ?').run(user.id);
    return json(res, 200, { ok: true });
  }

  if (path === '/api/users/blocks' && method === 'GET') {
    if (!user) return fail(res, 401, 'Log in first.');
    return json(res, 200, { blocked: db.prepare('SELECT blocked_id FROM blocks WHERE blocker_id = ?').all(user.id).map((r) => r.blocked_id) });
  }

  return false;
}

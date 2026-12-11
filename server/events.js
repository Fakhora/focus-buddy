// Server-sent events for real-time group chat, room membership and
// screen-share signaling. Each connection is authenticated by cookie first.
const clients = new Map(); // roomId -> Set<{ res, userId }>

export function addClient(roomId, userId, res) {
  if (!clients.has(roomId)) clients.set(roomId, new Set());
  const client = { res, userId };
  clients.get(roomId).add(client);
  return () => {
    const set = clients.get(roomId);
    if (set) {
      set.delete(client);
      if (set.size === 0) clients.delete(roomId);
    }
  };
}

export function hasClient(roomId, userId) {
  const set = clients.get(roomId);
  return !!set && [...set].some((client) => client.userId === userId);
}

function frame(event, payload) {
  return `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
}

export function publish(roomId, event, payload) {
  const set = clients.get(roomId);
  if (!set) return;
  const data = frame(event, payload);
  for (const client of set) {
    try { client.res.write(data); } catch { /* connection already gone */ }
  }
}

/** Target a signaling message to one authenticated room member only. */
export function publishTo(roomId, userId, event, payload) {
  const set = clients.get(roomId);
  if (!set) return;
  const data = frame(event, payload);
  for (const client of set) {
    if (client.userId !== userId) continue;
    try { client.res.write(data); } catch { /* connection already gone */ }
  }
}

export function closeAll() {
  for (const set of clients.values()) for (const client of set) client.res.end();
  clients.clear();
}

// Shared /api request handler. Used by the standalone Node server (local
// development) and by the Vercel serverless entry point (api/index.js), so both
// environments run exactly the same routing and authentication code.
import { currentUser, purgeExpiredSessions } from './auth.js';
import { fail } from './util.js';
import { handleAdmin } from './routes/admin.js';
import { handleAuth } from './routes/auth.js';
import { handleRooms } from './routes/rooms.js';
import { abandonStaleSessions, handleSessions } from './routes/sessions.js';
import { handleSocial } from './routes/social.js';

export function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
}

/** Expired sessions are pruned once per server/instance boot. */
export function runMaintenance() {
  try {
    purgeExpiredSessions();
    abandonStaleSessions();
  } catch (error) {
    console.error('[maintenance]', error);
  }
}

export async function handleApi(req, res, path) {
  try {
    const user = currentUser(req);
    const handlers = [handleAuth, handleSessions, handleRooms, handleSocial, handleAdmin];
    for (const handler of handlers) {
      const handled = await handler(req, res, path, user);
      if (handled !== false) return;
    }
    return fail(res, 404, 'Unknown endpoint.');
  } catch (error) {
    console.error('[api]', error);
    if (!res.headersSent) return fail(res, 500, 'Server error. Please try again.');
    return res.end();
  }
}

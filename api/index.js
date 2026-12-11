// Vercel serverless entry point.
//
// Vercel creates one function per file in /api. vercel.json rewrites every
// /api/* request to this single function (the approach Vercel recommends for
// shared routing). The original path is forwarded in `__fb_path`, so routing
// works whether Vercel exposes the rewritten or the original request URL.
import { applySecurityHeaders, handleApi, runMaintenance } from '../server/handler.js';

// Prune expired sessions once per cold start. The hosted database is shared by
// every instance, so this is safe to run here as well as in server/index.js.
runMaintenance();

export function resolvePath(req) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const forwarded = url.searchParams.get('__fb_path');

  // No rewrite happened: Vercel forwarded the original /api/... URL untouched.
  if (forwarded === null) return url.pathname;

  const suffix = forwarded.replace(/^\/+/, '');
  const path = suffix ? `/api/${suffix}` : '/api';

  // Restore any real query parameters (search, userId, with, subject...) that
  // accompanied the original request. Vercel also exposes them on `req.query`;
  // merge both so a real parameter is never lost, then hand route handlers the
  // reconstructed URL because several of them read the query string directly.
  const merged = new URLSearchParams();
  const add = (key, value) => {
    if (key === '__fb_path' || value === undefined || value === null) return;
    merged.append(key, String(value));
  };
  if (req.query && typeof req.query === 'object') {
    for (const [key, value] of Object.entries(req.query)) {
      if (Array.isArray(value)) value.forEach((item) => add(key, item));
      else add(key, value);
    }
  }
  for (const [key, value] of url.searchParams) {
    if (!merged.has(key)) add(key, value);
  }

  const search = merged.toString();
  req.url = `${path}${search ? `?${search}` : ''}`;
  return path;
}

export default async function handler(req, res) {
  applySecurityHeaders(res);
  const path = resolvePath(req);
  if (!path.startsWith('/api/')) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }
  return handleApi(req, res, path);
}

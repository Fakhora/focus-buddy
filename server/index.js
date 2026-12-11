// Focus Buddy backend — zero external dependencies.
// Run: node --env-file-if-exists=.env.local server/index.js
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { DIST_DIR, PORT } from './config.js';
import { closeAll } from './events.js';
import { fail } from './util.js';
import { applySecurityHeaders, handleApi, runMaintenance } from './handler.js';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.map': 'application/json',
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const path = url.pathname;

  applySecurityHeaders(res);

  if (path.startsWith('/api/')) return handleApi(req, res, path);

  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Method not allowed.');
  if (!existsSync(DIST_DIR)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Build the frontend first with `npm run build`, then restart this server.');
  }

  const requested = normalize(decodeURIComponent(path)).replace(/^([/\\])+/, '');
  let file = resolve(DIST_DIR, requested || 'index.html');
  if (!file.startsWith(resolve(DIST_DIR) + sep) && file !== resolve(DIST_DIR)) file = join(DIST_DIR, 'index.html');
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST_DIR, 'index.html');

  res.writeHead(200, {
    'Content-Type': MIME[extname(file)] || 'application/octet-stream',
    'Cache-Control': file.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') return res.end();
  return createReadStream(file).pipe(res);
});

runMaintenance();
const cleanup = setInterval(runMaintenance, 60 * 60_000);
server.listen(PORT, () => console.log(`Focus Buddy backend listening on http://localhost:${PORT}`));

function shutdown() {
  clearInterval(cleanup);
  closeAll();
  server.close(() => process.exit(0));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

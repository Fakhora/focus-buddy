// Verifies the Vercel entry point and the body helper used by the deployed API.
// These run without Vercel: the rewrite that vercel.json performs is simulated
// by handing the handler the same URLs Vercel would produce.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readBody } from '../util.js';

process.env.DB_FILE = join(mkdtempSync(join(tmpdir(), 'fb-vercel-test-')), 'test.sqlite');
process.env.NODE_ENV = 'development';
delete process.env.SESSION_SECRET;

const { default: handler, resolvePath } = await import('../../api/index.js');

function mockResponse() {
  return {
    status: 0,
    headers: {},
    body: '',
    headersSent: false,
    setHeader(name, value) { this.headers[String(name).toLowerCase()] = value; },
    writeHead(status, headers) {
      this.status = status;
      this.headersSent = true;
      for (const [name, value] of Object.entries(headers || {})) {
        this.headers[String(name).toLowerCase()] = value;
      }
      return this;
    },
    end(chunk = '') { if (chunk) this.body += chunk; return this; },
  };
}

async function call(url, { method = 'GET', headers = {}, body } = {}) {
  const req = { url, method, headers, socket: { remoteAddress: '127.0.0.1' } };
  if (body !== undefined) req.body = body;
  const res = mockResponse();
  await handler(req, res);
  let parsed = null;
  try { parsed = JSON.parse(res.body); } catch { parsed = res.body; }
  return { status: res.status, headers: res.headers, body: parsed, text: res.body };
}

test('Vercel rewrite form reaches the API and returns JSON, not a 404 page', async () => {
  const res = await call('/api?__fb_path=auth/me');
  assert.equal(res.status, 200);
  assert.equal(res.body.user, null);
  assert.match(res.headers['content-type'], /application\/json/);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
});

test('original /api path also works if Vercel forwards it unchanged', async () => {
  const res = await call('/api/auth/me');
  assert.equal(res.status, 200);
  assert.equal(res.body.user, null);
});

test('unknown endpoints stay JSON 404s instead of Vercel NOT_FOUND', async () => {
  const res = await call('/api?__fb_path=does-not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.body.error, 'Unknown endpoint.');
});

test('Vercel-parsed req.body is used instead of a consumed stream', async () => {
  const res = await call('/api?__fb_path=auth/login', {
    method: 'POST',
    body: { email: 'nobody@example.com', password: 'WrongPass123' },
  });
  assert.equal(res.status, 401);
  assert.notEqual(res.body.error, 'Invalid JSON body');
});

test('rewrite restores the path and keeps every real query parameter', () => {
  const req = {
    url: '/api?__fb_path=social/search',
    headers: { host: 'example.com' },
    query: { __fb_path: 'social/search', q: 'math', userId: 'u1' },
  };
  assert.equal(resolvePath(req), '/api/social/search');
  assert.equal(req.url, '/api/social/search?q=math&userId=u1');
});

test('query parameters already present in the rewritten URL are kept once', () => {
  const req = { url: '/api?__fb_path=rooms/r1/events&subject=Physics', headers: {} };
  assert.equal(resolvePath(req), '/api/rooms/r1/events');
  assert.equal(req.url, '/api/rooms/r1/events?subject=Physics');
});

test('an untouched original URL is left exactly as Vercel sent it', () => {
  const req = { url: '/api/auth/me?x=1', headers: {} };
  assert.equal(resolvePath(req), '/api/auth/me');
  assert.equal(req.url, '/api/auth/me?x=1');
});

test('readBody accepts objects, strings and buffers and rejects arrays', async () => {
  assert.deepEqual(await readBody({ body: { a: 1 } }), { a: 1 });
  assert.deepEqual(await readBody({ body: '{"a":2}' }), { a: 2 });
  assert.deepEqual(await readBody({ body: Buffer.from('{"a":3}') }), { a: 3 });
  await assert.rejects(() => readBody({ body: [1, 2] }), /Invalid body/);
  await assert.rejects(() => readBody({ body: '{oops' }), /Invalid JSON body/);
});

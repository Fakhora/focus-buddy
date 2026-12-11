// Small shared HTTP helpers. No framework required.
const MAX_BODY = 32 * 1024;
const buckets = new Map();

export function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export function fail(res, status, message) {
  json(res, status, { error: message });
}

export async function readBody(req, maxBytes = MAX_BODY) {
  // Vercel's Node runtime provides a lazily parsed `req.body` helper. Prefer it
  // when present so serverless invocations never read an already-consumed
  // stream. Traditional Node requests simply have `req.body === undefined`.
  try {
    const parsed = req.body;
    if (parsed !== undefined && parsed !== null) {
      if (typeof parsed === 'string') return JSON.parse(parsed);
      if (Buffer.isBuffer(parsed)) return JSON.parse(parsed.toString('utf8'));
      if (typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      throw new Error('Invalid body');
    }
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('Invalid JSON body');
    throw error;
  }

  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > maxBytes) throw new Error('Request too large');
  }
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid body');
    return parsed;
  } catch {
    throw new Error('Invalid JSON body');
  }
}

export function text(value, max = 200) {
  return String(value ?? '').trim().slice(0, max);
}

export function email(value) {
  const value2 = text(value, 120).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value2) ? value2 : null;
}

export function password(value) {
  const value2 = String(value ?? '');
  return value2.length >= 8 && value2.length <= 200 ? value2 : null;
}

export function intInRange(value, min, max, fallback = min) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? Math.floor(number) : fallback;
}

/** Simple in-memory rate limiter, adequate for a small self-hosted friend group. */
export function rateLimit(key, limit, windowMs) {
  const at = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || at - bucket.start > windowMs) {
    buckets.set(key, { start: at, count: 1 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

export function clientKey(req, scope) {
  // Behind Vercel (or any reverse proxy) the socket address is the proxy, so
  // use the forwarded visitor address when it is available.
  const forwarded = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || String(req.headers?.['x-real-ip'] || '').trim()
    || req.socket?.remoteAddress || 'unknown';
  return `${scope}:${ip}`;
}

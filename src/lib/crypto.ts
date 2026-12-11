/**
 * Legacy browser-storage credential helpers, kept only so old local data can be
 * read and purged. Real authentication now uses the Node backend with scrypt
 * hashes and a signed HttpOnly cookie; these helpers are never used for sign-in.
 */
const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomHex(bytes = 16): string {
  const values = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(values);
  else for (let i = 0; i < bytes; i += 1) values[i] = Math.floor(Math.random() * 256);
  return toHex(values.buffer);
}

export function makeRecoveryCode(): string {
  const blocks = [randomHex(2), randomHex(2), randomHex(2)].map((b) => b.toUpperCase());
  return `FB-${blocks.join('-')}`;
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '');
}

async function derive(password: string, salt: string, iterations = 120_000): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Secure browser cryptography is unavailable. Use HTTPS or localhost.');
  }
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(salt), iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return toHex(bits);
}

export async function hashSecret(secret: string, salt: string): Promise<string> {
  return derive(secret, salt);
}

export async function verifySecret(secret: string, salt: string, expected: string): Promise<boolean> {
  try {
    return (await hashSecret(secret, salt)) === expected;
  } catch {
    return false;
  }
}

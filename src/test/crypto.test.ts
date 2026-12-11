import { describe, expect, it } from 'vitest';
import { makeRecoveryCode, normalizeCode, randomHex } from '../lib/crypto';

describe('local demo credential helpers', () => {
  it('generates hexadecimal salts of the requested size', () => {
    expect(randomHex(8)).toMatch(/^[0-9a-f]{16}$/);
  });

  it('generates a readable, one-time recovery code', () => {
    expect(makeRecoveryCode()).toMatch(/^FB-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
  });

  it('normalises recovery codes without changing their value', () => {
    expect(normalizeCode(' fb-abcd efgh ijkl ')).toBe('FB-ABCDEFGHIJKL');
  });

  it('produces different salts on successive calls', () => {
    expect(randomHex(16)).not.toBe(randomHex(16));
  });
});

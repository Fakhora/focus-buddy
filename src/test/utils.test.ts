import { describe, expect, it } from 'vitest';
import { dayKey, formatDuration, fromLocalInput, pickFresh, toLocalInput } from '../lib/utils';

describe('formatting helpers', () => {
  it('formats durations without losing hours', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65_000)).toBe('01:05');
    expect(formatDuration(3_661_000)).toBe('1:01:01');
  });

  it('uses local calendar days for streak keys', () => {
    expect(dayKey(new Date(2026, 0, 3, 23, 30).getTime())).toBe('2026-01-03');
  });

  it('round-trips datetime-local values to minute precision', () => {
    const source = new Date(2026, 5, 12, 9, 30).getTime();
    expect(fromLocalInput(toLocalInput(source))).toBe(source);
  });
});

describe('pickFresh', () => {
  it('prefers items that were not shown recently', () => {
    const recent = ['a'];
    expect(pickFresh(['a', 'b'], recent)).toBe('b');
  });

  it('still works when every item was recently shown', () => {
    expect(['a', 'b']).toContain(pickFresh(['a', 'b'], ['a', 'b']));
  });
});

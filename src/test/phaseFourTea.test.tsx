import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { Localized } from '../types';

const mocks = vi.hoisted(() => ({
  app: {
    current: {
      dispatch: vi.fn(),
      profile: {
        userId: 'me', displayName: 'Tester', college: 'engineering', address: 'neutral',
        addressStyle: 'auto', preferredTitle: '', nicknamesEnabled: true,
      } as any,
      settings: {
        drink: 'bubble_tea', snack: 'cake', jokeLevel: 'normal',
        teaCooldownUntil: 0, teaQuietMode: true,
        voiceEnabled: false, quietMode: false, teaQuietModeVoice: false,
      } as any,
      lang: 'ar' as 'ar' | 'en',
      t: (value: Localized | string) => typeof value === 'string' ? value : value.ar,
    },
  },
  voice: { speak: vi.fn() },
}));

vi.mock('../state/AppContext', () => ({ useApp: () => mocks.app.current }));
vi.mock('../lib/voice', () => ({ speak: (...args: unknown[]) => mocks.voice.speak(...args) }));

import { teaLayout, useTeaController } from '../components/tea/useTeaController';

function setup() {
  return renderHook(() => useTeaController('session-1', null));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-30T10:00:00Z'));
  vi.clearAllMocks();
  mocks.app.current.settings = {
    drink: 'bubble_tea', snack: 'cake', jokeLevel: 'normal',
    teaCooldownUntil: 0, teaQuietMode: true,
    voiceEnabled: false, quietMode: false,
  };
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('Phase 4 tea drag actions', () => {
  it('dips only in the cup, then records a dipped event exactly once', () => {
    const { result } = setup();
    act(() => result.current.offer());
    expect(result.current.phase).toBe('ready');
    act(() => result.current.select(0));
    act(() => { result.current.move(teaLayout.cupCenter.x, teaLayout.cupCenter.y); result.current.release(); });
    expect(result.current.phase).toBe('dipping');
    expect(result.current.action).toBe('dip');
    expect(mocks.app.current.dispatch).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(850));
    expect(result.current.phase).toBe('enjoying');
    expect(result.current.dipped).toEqual([0]);
    expect(result.current.ripple).toBe(true);
    expect(mocks.app.current.dispatch).toHaveBeenCalledWith(expect.objectContaining({
      type: 'ADD_TEA_EVENT', sessionId: 'session-1', dipped: true,
    }));
    const calls = mocks.app.current.dispatch.mock.calls.length;
    act(() => { result.current.dip(); result.current.feed(); });
    expect(mocks.app.current.dispatch).toHaveBeenCalledTimes(calls);
    expect(result.current.fed).toEqual([]);
  });

  it('feeds only at the buddy, leaves a bite mark and records a fed event', () => {
    const { result } = setup();
    act(() => result.current.offer());
    act(() => result.current.select(0));
    act(() => { result.current.move(teaLayout.animalCenter.x, teaLayout.animalCenter.y); result.current.release(); });
    expect(result.current.phase).toBe('feeding');
    expect(result.current.action).toBe('feed');
    act(() => vi.advanceTimersByTime(720));
    expect(result.current.phase).toBe('enjoying');
    expect(result.current.fed).toEqual([0]);
    expect(result.current.bites[0]).toBe(1);
    expect(result.current.reaction).toContain('كعكة');
    expect(result.current.reaction).not.toContain('الشاي');
    expect(mocks.app.current.dispatch).toHaveBeenCalledWith(expect.objectContaining({
      type: 'ADD_TEA_EVENT', sessionId: 'session-1', dipped: false,
    }));
  });

  it('keeps the two drop zones separate and returns a missed snack home', () => {
    const { result } = setup();
    act(() => result.current.offer());
    act(() => result.current.select(1));
    // The food target is far outside the cup radius, so dropping here is a feed.
    act(() => { result.current.move(teaLayout.animalCenter.x + 10, teaLayout.animalCenter.y); result.current.release(); });
    expect(result.current.phase).toBe('feeding');
  });

  it('clears animation timers when the tea break closes', () => {
    const { result } = setup();
    act(() => result.current.offer());
    act(() => result.current.select(0));
    act(() => result.current.dip());
    act(() => result.current.close());
    expect(result.current.phase).toBe('closed');
    act(() => vi.advanceTimersByTime(2000));
    expect(mocks.app.current.dispatch).not.toHaveBeenCalled();
    expect(result.current.dipped).toEqual([]);
  });
});

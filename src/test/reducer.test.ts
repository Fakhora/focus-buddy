import { describe, expect, it } from 'vitest';
import { createInitialState, reducer, type Action } from '../state/AppContext';
import type { Account, AppData, StudySession } from '../types';

const account: Account = {
  id: 'user-1',
  email: 'student@example.com',
  passwordSalt: 'salt',
  passwordHash: 'hash',
  recoveryCodeHash: 'recovery',
  createdAt: 1000,
};

function signedIn(): AppData {
  return reducer(createInitialState(), { type: 'CREATE_ACCOUNT', account, displayName: 'Zizo' });
}

function session(): StudySession {
  return {
    id: 'session-1',
    userId: 'user-1',
    displayName: 'Zizo',
    college: 'engineering',
    customCollege: '',
    subject: 'Mechanics',
    goal: 'Finish sheet 2',
    plannedStart: 1000,
    plannedEnd: 6_010_000,
    studyMode: 'screen',
    personality: 'adaptive',
    voicePreference: false,
    cameraPreference: false,
    communityVisibility: false,
    status: 'scheduled',
    extensionMinutes: 0,
    notes: '',
    createdAt: 1000,
  };
}

function run(state: AppData, ...actions: Action[]): AppData {
  return actions.reduce(reducer, state);
}

describe('local demo store', () => {
  it('creates a private profile and settings with the account', () => {
    const state = signedIn();
    expect(state.currentUserId).toBe('user-1');
    expect(state.profiles[0].displayName).toBe('Zizo');
    expect(state.profiles[0].onboarded).toBe(false);
    expect(state.settings[0].cameraEnabledPreference).toBe(false);
    expect(state.settings[0].communityVisibility).toBe(false);
  });

  it('marks onboarding complete once', () => {
    const state = run(
      signedIn(),
      { type: 'COMPLETE_ONBOARDING', profile: { college: 'medicine', language: 'ar' } },
    );
    expect(state.profiles[0].onboarded).toBe(true);
    expect(state.profiles[0].college).toBe('medicine');
    expect(state.profiles[0].language).toBe('ar');
  });

  it('opens an interval when a session starts and closes it when the session ends', () => {
    const state = run(
      signedIn(),
      { type: 'CREATE_SESSION', session: session() },
      { type: 'START_SESSION', sessionId: 'session-1', at: 2000 },
    );
    expect(state.sessions[0].status).toBe('active');
    expect(state.intervals).toHaveLength(1);
    expect(state.intervals[0].end).toBeNull();

    const ended = reducer(state, { type: 'END_SESSION', sessionId: 'session-1', at: 5000 });
    expect(ended.sessions[0].status).toBe('completed');
    expect(ended.intervals[0].end).toBe(5000);
  });

  it('switches interval kind without leaving two intervals open', () => {
    const started = run(
      signedIn(),
      { type: 'CREATE_SESSION', session: session() },
      { type: 'START_SESSION', sessionId: 'session-1', at: 2000 },
    );
    const changed = reducer(started, {
      type: 'RECORD_OBSERVATION', sessionId: 'session-1', userId: 'user-1',
      at: 7000, kind: 'possible_interruption', source: 'camera', reason: 'sustained-absence',
    });
    expect(changed.intervals).toHaveLength(2);
    expect(changed.intervals.filter((i) => i.end === null)).toHaveLength(1);
    expect(changed.intervals[1].kind).toBe('possible_interruption');
  });

  it('lets the user correct an automatic label', () => {
    const started = run(
      signedIn(),
      { type: 'CREATE_SESSION', session: session() },
      { type: 'START_SESSION', sessionId: 'session-1', at: 2000 },
    );
    const corrected = reducer(started, {
      type: 'CORRECT_INTERVAL', intervalId: started.intervals[0].id, kind: 'uninterrupted',
    });
    expect(corrected.intervals[0].kind).toBe('uninterrupted');
    expect(corrected.intervals[0].userCorrected).toBe(true);
  });

  it('extends planned time without silently resuming a paused session', () => {
    const paused = run(
      signedIn(),
      { type: 'CREATE_SESSION', session: session() },
      { type: 'START_SESSION', sessionId: 'session-1', at: 2000 },
      { type: 'PAUSE_SESSION', sessionId: 'session-1', at: 5000 },
    );
    expect(paused.sessions[0].status).toBe('paused');
    const extended = reducer(paused, { type: 'EXTEND_SESSION', sessionId: 'session-1', minutes: 15 });
    expect(extended.sessions[0].status).toBe('paused');
    expect(extended.sessions[0].extensionMinutes).toBe(15);
    expect(extended.sessions[0].plannedEnd).toBe(paused.sessions[0].plannedEnd + 15 * 60_000);
    expect(extended.intervals.find((i) => i.end === null)?.kind).toBe('break');
  });

  it('applies a five-minute tea cooldown and records the event', () => {
    const next = reducer(signedIn(), {
      type: 'ADD_TEA_EVENT', sessionId: 'session-1', userId: 'user-1', dipped: true, at: 100_000,
    });
    expect(next.teaEvents).toHaveLength(1);
    expect(next.settings[0].teaCooldownUntil).toBe(400_000);
  });

  it('preserves personalizationChosen when a partial hydration omits it', () => {
    const chosen = run(
      signedIn(),
      { type: 'HYDRATE_PREFERENCES', userId: 'user-1', settings: { personalizationChosen: true, drink: 'bubble_tea' } },
    );
    const hydrated = reducer(chosen, {
      type: 'HYDRATE_PREFERENCES', userId: 'user-1', settings: { themePalette: 'lavenderLilac' },
    });
    expect(hydrated.settings[0].personalizationChosen).toBe(true);
    expect(hydrated.settings[0].drink).toBe('bubble_tea');
    expect(hydrated.settings[0].themePalette).toBe('lavenderLilac');
  });

  it('keeps unrelated settings when one section is patched', () => {
    const patched = run(
      signedIn(),
      { type: 'UPDATE_SETTINGS', patch: { drink: 'coffee' } },
      { type: 'UPDATE_SETTINGS', patch: { snack: 'cake' } },
    );
    expect(patched.settings[0].drink).toBe('coffee');
    expect(patched.settings[0].snack).toBe('cake');
    expect(patched.settings[0].themePalette).toBe('freshTeal');
    expect(patched.settings[0].voiceEnabled).toBe(false);
  });

  it('restores server study details while keeping private notes', () => {
    const local = run(
      signedIn(),
      { type: 'CREATE_SESSION', session: { ...session(), notes: 'My private notes' } },
    );
    const serverRow = {
      id: 'session-1', local_id: null, user_id: 'user-1', subject: 'Organic Chemistry',
      goal: 'Finish past paper', planned_start: 1000, planned_end: 6_010_000,
      actual_start: 2000, actual_end: null, status: 'active', extension_minutes: 0,
      completed: 0, abandoned: 0, actual_duration_ms: 0, break_ms: 0, progress_percent: 0,
      task_total: 0, task_done: 0, celebration_shown: 0, encouragement_milestone: 0,
      chase_milestone: 0, created_at: 1000,
    };
    const restored = reducer(local, {
      type: 'HYDRATE_SERVER_SESSIONS', userId: 'user-1', sessions: [serverRow],
    });
    expect(restored.sessions).toHaveLength(1);
    expect(restored.sessions[0].subject).toBe('Organic Chemistry');
    expect(restored.sessions[0].goal).toBe('Finish past paper');
    expect(restored.sessions[0].notes).toBe('My private notes');
  });

  it('deletes every owned record when the account is deleted', () => {
    const populated = run(
      signedIn(),
      { type: 'CREATE_SESSION', session: session() },
      { type: 'START_SESSION', sessionId: 'session-1', at: 2000 },
      { type: 'ADD_TEA_EVENT', sessionId: 'session-1', userId: 'user-1', dipped: true, at: 3000 },
      { type: 'SEE_MEME', userId: 'user-1', memeId: 'm-tea-1', at: 4000 },
    );
    const deleted = reducer(populated, { type: 'DELETE_ACCOUNT', userId: 'user-1' });
    expect(deleted.accounts).toHaveLength(0);
    expect(deleted.profiles).toHaveLength(0);
    expect(deleted.sessions).toHaveLength(0);
    expect(deleted.intervals).toHaveLength(0);
    expect(deleted.teaEvents).toHaveLength(0);
    expect(deleted.seenMemes).toHaveLength(0);
    expect(deleted.currentUserId).toBeNull();
  });
});

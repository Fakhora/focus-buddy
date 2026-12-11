import {
  createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState,
  type Dispatch, type ReactNode,
} from 'react';
import type {
  Account, AppData, ChaseEvent, FocusInterval, IntervalKind, JokeLevel, Localized, Profile, SessionStatus,
  ServerSession, StudySession, ThemePalette, Toast, UserSettings,
} from '../types';
import { tx } from '../i18n';
import { translatePlainString } from '../i18n/strings';
import { clamp, uid } from '../lib/utils';
import {
  defaultAnimal, defaultDrink, defaultSnack, normalizeAnimal, normalizeDrink, normalizeSnack,
} from '../data/personalization';
import { defaultThemePalette, normalizeThemePalette } from '../data/themes';
import { normalizeCharacterType } from '../data/character';
import { api, type ApiUser } from '../lib/api';
import { shouldShowChase } from '../lib/chase';

export const STORAGE_KEY = 'focus-buddy-state-v1';

const avatarColors = ['#0E5B5A', '#B66A2C', '#1C5D75', '#8B5E83', '#5C7A3F', '#A6533F'];

// These lists mirror the server whitelist. Only changed keys are sent, so a
// profile edit can never replace unrelated settings, and vice versa.
const PROFILE_PREFERENCE_KEYS = [
  'username', 'bio', 'displayName', 'fullName', 'optionalRealName', 'university', 'department', 'academicYear',
  'profilePicture', 'preferredTitle', 'college', 'customCollege', 'address', 'addressStyle',
  'language', 'personality', 'nicknamesEnabled', 'avatarColor',
] as const;
const SETTINGS_PREFERENCE_KEYS = [
  'voiceEnabled', 'voiceLanguage', 'voiceVolume', 'voiceRate', 'quietMode',
  'cameraEnabledPreference', 'handTrackingEnabled', 'batteryMode', 'theme', 'themePalette',
  'communityVisibility', 'subjectVisibility', 'startTimeVisibility',
  'onlineVisible', 'leaderboardVisible', 'discoverable', 'teaAnimationsEnabled', 'teaQuietMode',
  'reducedMotion', 'companionIdleAnimationsEnabled', 'jokeLevel', 'memeLevel',
  'companionAnimal', 'drink', 'snack', 'personalizationChosen',
  'soundEffects', 'celebrationSound', 'celebrationVolume', 'encouragementEnabled', 'currentMood',
  'profileStatsVisible', 'collegeVisible', 'departmentVisible', 'profilePictureVisible', 'badgesVisible',
  'bioVisible', 'highlightsVisible', 'cosmeticsVisible', 'ambientAnimationsEnabled',
  'characterType', 'pixelSkin', 'pixelHair', 'pixelHairColor', 'pixelOutfit', 'pixelAccessory', 'pixelHandheld',
  'pixelShoes', 'pixelBag', 'worldFurniture', 'worldDecor', 'petOutfit', 'petAccessory',
  'notifyFriendRequests', 'notifyDms', 'notifyInvites', 'notifyGroupUpdates', 'notifyFollowRequests',
] as const;

type PreferenceSnapshot = { profile: Record<string, unknown>; settings: Record<string, unknown>; revision: number };

function pickRecord(source: Record<string, unknown> | undefined, keys: readonly string[]): Record<string, unknown> {
  const picked: Record<string, unknown> = {};
  if (!source) return picked;
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(source, key)) picked[key] = source[key];
  }
  return picked;
}

function diffRecord(
  current: Record<string, unknown> | undefined,
  previous: Record<string, unknown> | undefined,
  keys: readonly string[],
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const key of keys) {
    const next = current?.[key];
    if (next !== undefined && next !== previous?.[key]) patch[key] = next;
  }
  return patch;
}

function userStorageKey(userId: string): string {
  return `${STORAGE_KEY}:${userId}`;
}

function readRawState(key: string): Partial<AppData> | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return parsed && parsed.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

function mergeById<T extends { id: string }>(preferred: T[], fallback: T[]): T[] {
  const merged = new Map<string, T>();
  for (const item of fallback) merged.set(item.id, item);
  for (const item of preferred) merged.set(item.id, item);
  return [...merged.values()];
}

function mergeByUserId<T extends { userId: string }>(preferred: T[], fallback: T[]): T[] {
  const merged = new Map<string, T>();
  for (const item of fallback) merged.set(item.userId, item);
  for (const item of preferred) merged.set(item.userId, item);
  return [...merged.values()];
}

function scopeState(state: Partial<AppData>, userId: string): Partial<AppData> {
  return {
    ...state,
    toasts: [],
    accounts: [],
    profiles: (state.profiles ?? []).filter((item) => item.userId === userId),
    settings: (state.settings ?? []).filter((item) => item.userId === userId),
    sessions: (state.sessions ?? []).filter((item) => item.userId === userId),
    intervals: (state.intervals ?? []).filter((item) => item.userId === userId),
    teaEvents: (state.teaEvents ?? []).filter((item) => item.userId === userId),
    presence: (state.presence ?? []).filter((item) => item.userId === userId),
    seenMemes: (state.seenMemes ?? []).filter((item) => item.userId === userId),
  };
}

/** Additive migration: old global cache is copied, never cleared or rewritten. */
export function readUserCache(userId: string): Partial<AppData> | null {
  try {
    const userState = readRawState(userStorageKey(userId));
    if (userState) return userState;
    const legacy = readRawState(STORAGE_KEY);
    if (!legacy) return null;
    const migrated = scopeState(legacy, userId);
    window.localStorage.setItem(userStorageKey(userId), JSON.stringify(migrated));
    return migrated;
  } catch {
    return null;
  }
}

/** Older browsers saved `full`; the current public scale is normal/reduced/off. */
function normalizeJokeLevel(value: unknown): JokeLevel {
  return value === 'off' || value === 'reduced' ? value : 'normal';
}

export function defaultProfile(userId: string, displayName: string, language: 'en' | 'ar' = 'ar', index = 0): Profile {
  return {
    userId,
    displayName,
    username: '',
    bio: '',
    fullName: '',
    optionalRealName: '',
    university: '',
    department: '',
    academicYear: '',
    profilePicture: '',
    preferredTitle: '',
    college: 'other',
    customCollege: '',
    address: 'neutral',
    addressStyle: 'auto',
    language,
    personality: 'adaptive',
    nicknamesEnabled: true,
    onboarded: false,
    avatarColor: avatarColors[index % avatarColors.length],
    createdAt: Date.now(),
  };
}

export function defaultSettings(userId: string): UserSettings {
  return {
    userId,
    voiceEnabled: false,
    voiceLanguage: 'ar',
    voiceVolume: 0.8,
    voiceRate: 1,
    quietMode: false,
    cameraEnabledPreference: false,
    handTrackingEnabled: false,
    batteryMode: 'balanced',
    theme: 'light',
    themePalette: defaultThemePalette,
    communityVisibility: false,
    subjectVisibility: false,
    startTimeVisibility: false,
    teaAnimationsEnabled: true,
    teaQuietMode: false,
    teaCooldownUntil: 0,
    memeCooldownUntil: 0,
    reducedMotion: false,
    companionIdleAnimationsEnabled: true,
    ambientAnimationsEnabled: true,
    jokeLevel: 'normal',
    memeLevel: 'normal',
    soundEffects: false,
    celebrationSound: false,
    celebrationVolume: 55,
    encouragementEnabled: true,
    currentMood: 'none',
    profileStatsVisible: false,
    collegeVisible: false,
    departmentVisible: false,
    profilePictureVisible: false,
    badgesVisible: false,
    bioVisible: false,
    highlightsVisible: false,
    cosmeticsVisible: false,
    characterType: '',
    pixelSkin: 'sand',
    pixelHair: 'short',
    pixelHairColor: 'dark',
    pixelOutfit: 'hoodie',
    pixelAccessory: 'none',
    pixelHandheld: 'none',
    pixelShoes: 'sneakers',
    pixelBag: 'none',
    worldFurniture: 'desk',
    worldDecor: 'none',
    petOutfit: 'none',
    petAccessory: 'none',
    companionAnimal: defaultAnimal,
    drink: defaultDrink,
    snack: defaultSnack,
    personalizationChosen: false,
    onlineVisible: false,
    leaderboardVisible: true,
    discoverable: false,
    notifyFriendRequests: true,
    notifyDms: true,
    notifyInvites: true,
    notifyGroupUpdates: true,
    notifyFollowRequests: true,
  };
}

export function createInitialState(): AppData {
  return {
    version: 1,
    accounts: [],
    profiles: [],
    settings: [],
    sessions: [],
    intervals: [],
    teaEvents: [],
    presence: [],
    seenMemes: [],
    currentUserId: null,
    userEmail: '',
    role: 'user',
    publicLang: 'ar',
    publicTheme: 'light',
    publicPalette: defaultThemePalette,
    toasts: [],
  };
}

export function loadState(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (parsed.version !== 1) return createInitialState();
    return {
      ...createInitialState(),
      ...parsed,
      // Legacy browser-side password hashes are purged; the server owns identity now.
      accounts: [],
      profiles: (parsed.profiles ?? []).map((p) => ({
        ...defaultProfile(String(p.userId ?? ''), p.displayName || '', p.language || 'ar'), ...p,
      })),
      settings: (parsed.settings ?? []).map((s) => ({
        ...defaultSettings(s.userId), ...s,
        jokeLevel: normalizeJokeLevel(s.jokeLevel),
        memeLevel: normalizeJokeLevel(s.memeLevel),
        themePalette: normalizeThemePalette(s.themePalette),
        companionAnimal: normalizeAnimal(s.companionAnimal),
        drink: normalizeDrink(s.drink),
        snack: normalizeSnack(s.snack),
        personalizationChosen: s.personalizationChosen === true,
      })),
      sessions: parsed.sessions ?? [],
      intervals: parsed.intervals ?? [],
      teaEvents: parsed.teaEvents ?? [],
      presence: parsed.presence ?? [],
      seenMemes: parsed.seenMemes ?? [],
      toasts: [],
      currentUserId: parsed.currentUserId ?? null,
      userEmail: parsed.userEmail ?? '',
      role: 'user', // Always revalidated against the server cookie.
      publicLang: parsed.publicLang ?? 'ar',
      publicTheme: parsed.publicTheme ?? 'light',
      publicPalette: normalizeThemePalette(parsed.publicPalette),
    };
  } catch {
    return createInitialState();
  }
}

export type Action =
  | { type: 'CREATE_ACCOUNT'; account: Account; displayName: string }
  | { type: 'HYDRATE_ACCOUNT'; userId: string; email: string; username: string; displayName: string; onboarded: boolean; role: 'user' | 'admin' }
  | { type: 'HYDRATE_PREFERENCES'; userId: string; profile?: Partial<Profile>; settings: Partial<UserSettings> }
  | { type: 'MERGE_USER_CACHE'; userId: string; cache: Partial<AppData> }
  | { type: 'HYDRATE_SERVER_SESSIONS'; userId: string; sessions: ServerSession[] }
  | { type: 'SYNC_SERVER_SESSION'; userId: string; session: ServerSession | null }
  | { type: 'LINK_SESSION_ID'; oldId: string; newId: string }
  | { type: 'FINISH_SESSION'; sessionId: string; at: number; status: SessionStatus; plannedEnd?: number; extensionMinutes?: number }
  | { type: 'MARK_LOCAL_SESSIONS_ABANDONED'; userId: string; at: number }
  | { type: 'SIGN_IN'; userId: string; role?: 'user' | 'admin' }
  | { type: 'SIGN_OUT' }
  | { type: 'RESET_PASSWORD'; userId: string; salt: string; hash: string }
  | { type: 'DELETE_ACCOUNT'; userId: string }
  | { type: 'COMPLETE_ONBOARDING'; profile: Partial<Profile> }
  | { type: 'UPDATE_PROFILE'; patch: Partial<Profile> }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<UserSettings> }
  | { type: 'CREATE_SESSION'; session: StudySession }
  | { type: 'START_SESSION'; sessionId: string; at: number }
  | { type: 'END_SESSION'; sessionId: string; at: number }
  | { type: 'EXTEND_SESSION'; sessionId: string; minutes: number; plannedEnd?: number }
  | { type: 'PROMPT_END'; sessionId: string; at: number }
  | { type: 'SET_NOTES'; sessionId: string; notes: string }
  | { type: 'PAUSE_SESSION'; sessionId: string; at: number }
  | { type: 'RESUME_SESSION'; sessionId: string; at: number }
  | { type: 'RECORD_OBSERVATION'; sessionId: string; userId: string; at: number; kind: IntervalKind; source: FocusInterval['source']; reason?: string }
  | { type: 'CORRECT_INTERVAL'; intervalId: string; kind: IntervalKind }
  | { type: 'ADD_TEA_EVENT'; sessionId: string; userId: string; dipped: boolean; expressionKey?: string; at: number }
  | { type: 'SET_PRESENCE'; presence: import('../types').Presence }
  | { type: 'CLEAR_STALE_PRESENCE'; now: number; ttlMs: number }
  | { type: 'SEE_MEME'; userId: string; memeId: string; at: number }
  | { type: 'SET_PUBLIC_LANG'; lang: 'en' | 'ar' }
  | { type: 'SET_PUBLIC_THEME'; theme: 'light' | 'dark' | 'system' }
  | { type: 'SET_PUBLIC_PALETTE'; palette: ThemePalette }
  | { type: 'TOAST'; message: string; tone?: Toast['tone'] }
  | { type: 'DISMISS_TOAST'; id: string };

function closeOpenIntervals(state: AppData, userId: string, at: number): FocusInterval[] {
  return state.intervals.map((i) => (i.userId === userId && i.end === null ? { ...i, end: at } : i));
}

function withToast(state: AppData, message: string, tone: Toast['tone'] = 'info'): AppData {
  return { ...state, toasts: [...state.toasts, { id: uid('toast'), message, tone }] };
}

function localStatus(value: string): SessionStatus {
  if (value === 'completed') return 'completed';
  if (value === 'partial') return 'partial';
  if (value === 'abandoned') return 'abandoned';
  if (value === 'paused') return 'paused';
  if (value === 'scheduled') return 'scheduled';
  return 'active';
}

function fromServerSession(row: ServerSession, state: AppData, userId: string): StudySession {
  const profile = state.profiles.find((p) => p.userId === userId);
  const settings = state.settings.find((s) => s.userId === userId);
  return {
    id: row.id,
    userId,
    displayName: profile?.displayName ?? '',
    college: profile?.college ?? 'other',
    customCollege: profile?.customCollege ?? '',
    subject: row.subject,
    goal: row.goal,
    plannedStart: row.planned_start,
    plannedEnd: row.planned_end,
    actualStart: row.actual_start ?? undefined,
    actualEnd: row.actual_end ?? undefined,
    breakMs: row.break_ms ?? 0,
    pauseStartedAt: row.pause_started_at ?? undefined,
    studyMode: row.study_mode ?? 'screen',
    personality: profile?.personality ?? 'adaptive',
    voicePreference: settings?.voiceEnabled ?? false,
    cameraPreference: settings?.cameraEnabledPreference ?? false,
    communityVisibility: settings?.communityVisibility ?? false,
    status: localStatus(row.status),
    extensionMinutes: row.extension_minutes,
    endPromptedAt: row.end_prompted_at ?? undefined,
    notes: '',
    createdAt: row.created_at,
  };
}

export function reducer(state: AppData, action: Action): AppData {
  const userId = state.currentUserId;
  switch (action.type) {
    case 'CREATE_ACCOUNT': {
      const profile: Profile = defaultProfile(action.account.id, action.displayName, state.publicLang, state.accounts.length);
      return {
        ...state,
        accounts: [...state.accounts, action.account],
        profiles: [...state.profiles, profile],
        settings: [...state.settings, defaultSettings(action.account.id)],
        currentUserId: action.account.id,
      };
    }
    case 'HYDRATE_ACCOUNT': {
      // The server owns identity and role. Local state only caches presentation
      // preferences for this browser; it never stores credentials.
      const hasProfile = state.profiles.some((p) => p.userId === action.userId);
      const hasSettings = state.settings.some((s) => s.userId === action.userId);
      return {
        ...state,
        currentUserId: action.userId,
        userEmail: action.email,
        role: action.role,
        accounts: [], // never keep credential material in browser storage
        profiles: hasProfile ? state.profiles.map((p) => p.userId === action.userId ? { ...p, username: action.username || p.username, onboarded: action.onboarded } : p) : [
          ...state.profiles,
          {
            ...defaultProfile(action.userId, action.displayName, state.publicLang, state.profiles.length),
            username: action.username, onboarded: action.onboarded,
          },
        ],
        settings: hasSettings ? state.settings : [...state.settings, defaultSettings(action.userId)],
      };
    }
    case 'HYDRATE_PREFERENCES': {
      // The server copy wins for shared settings; local-only cooldown timers stay local.
      const existing = state.settings.find((s) => s.userId === action.userId);
      const merged: UserSettings = {
        ...defaultSettings(action.userId), ...existing, ...action.settings,
        characterType: normalizeCharacterType(action.settings.characterType ?? existing?.characterType),
        jokeLevel: normalizeJokeLevel(action.settings.jokeLevel ?? existing?.jokeLevel),
        memeLevel: normalizeJokeLevel(action.settings.memeLevel ?? existing?.memeLevel),
        personalizationChosen: Object.prototype.hasOwnProperty.call(action.settings, 'personalizationChosen')
          ? action.settings.personalizationChosen === true
          : existing?.personalizationChosen ?? false,
        teaCooldownUntil: existing?.teaCooldownUntil ?? 0,
        memeCooldownUntil: existing?.memeCooldownUntil ?? 0,
        userId: action.userId,
      };
      return {
        ...state,
        settings: [...state.settings.filter((s) => s.userId !== action.userId), merged],
        profiles: state.profiles.map((p) => p.userId === action.userId
          ? { ...defaultProfile(p.userId, p.displayName, p.language), ...p, ...action.profile }
          : p),
      };
    }
    case 'MERGE_USER_CACHE': {
      const cached = scopeState(action.cache, action.userId);
      const ownProfiles = state.profiles.filter((item) => item.userId === action.userId);
      const ownSettings = state.settings.filter((item) => item.userId === action.userId);
      const ownSessions = state.sessions.filter((item) => item.userId === action.userId);
      const ownIntervals = state.intervals.filter((item) => item.userId === action.userId);
      const ownTeaEvents = state.teaEvents.filter((item) => item.userId === action.userId);
      return {
        ...state,
        profiles: [
          ...state.profiles.filter((item) => item.userId !== action.userId),
          ...mergeByUserId(cached.profiles ?? [], ownProfiles),
        ],
        settings: [
          ...state.settings.filter((item) => item.userId !== action.userId),
          ...mergeByUserId(cached.settings ?? [], ownSettings),
        ],
        sessions: [
          ...state.sessions.filter((item) => item.userId !== action.userId),
          ...mergeById(cached.sessions ?? [], ownSessions),
        ],
        intervals: [
          ...state.intervals.filter((item) => item.userId !== action.userId),
          ...mergeById(cached.intervals ?? [], ownIntervals),
        ],
        teaEvents: [
          ...state.teaEvents.filter((item) => item.userId !== action.userId),
          ...mergeById(cached.teaEvents ?? [], ownTeaEvents),
        ],
      };
    }
    case 'HYDRATE_SERVER_SESSIONS': {
      // Server rows are authoritative for study details. Local notes and tasks
      // are kept because the server intentionally never stores private notes.
      const remote = action.sessions.map((row) => {
        const local = state.sessions.find((s) => s.id === row.id || (row.local_id && s.id === row.local_id));
        return {
          ...local,
          ...fromServerSession(row, state, action.userId),
          id: row.id,
          notes: local?.notes ?? '',
          tasks: local?.tasks ?? [],
        } as StudySession;
      });
      const scheduled = state.sessions.filter((s) => s.userId === action.userId && s.status === 'scheduled'
        && !remote.some((r) => r.id === s.id));
      return {
        ...state,
        sessions: [...state.sessions.filter((s) => s.userId !== action.userId), ...remote, ...scheduled],
      };
    }
    case 'SYNC_SERVER_SESSION': {
      const row = action.session;
      if (!row) {
        // No running server session means any local timer is stale. Never count
        // a forgotten browser tab as a completed session.
        return {
          ...state,
          sessions: state.sessions.map((s) => (s.userId === action.userId && (s.status === 'active' || s.status === 'paused')
            ? { ...s, status: 'abandoned' as SessionStatus } : s)),
          intervals: closeOpenIntervals(state, action.userId, Date.now()),
        };
      }
      const byId = state.sessions.find((s) => s.id === row.id);
      const byLocalId = state.sessions.find((s) => row.local_id && s.id === row.local_id && s.id !== row.id);
      const existing = byId ?? byLocalId;
      const fresh = fromServerSession(row, state, action.userId);
      const linked = byLocalId ? {
        ...byLocalId, id: row.id,
      } : null;
      const merged: StudySession = existing
        ? {
          ...existing, ...fresh,
          id: row.id,
          notes: existing.notes,
        }
        : fresh;
      return {
        ...state,
        sessions: [
          ...state.sessions
            .filter((s) => s.id !== row.id && s.id !== (byLocalId?.id ?? ''))
            .map((s) => (s.userId === action.userId && s.status === 'active' && row.status !== 'scheduled'
              ? { ...s, status: 'paused' as SessionStatus } : s)),
          merged,
        ],
        intervals: linked
          ? state.intervals.map((i) => (i.sessionId === linked.id ? { ...i, sessionId: row.id } : i))
          : state.intervals,
      };
    }
    case 'LINK_SESSION_ID':
      return {
        ...state,
        sessions: state.sessions.map((s) => (s.id === action.oldId ? { ...s, id: action.newId } : s)),
        intervals: state.intervals.map((i) => (i.sessionId === action.oldId ? { ...i, sessionId: action.newId } : i)),
      };
    case 'FINISH_SESSION': {
      const target = state.sessions.find((s) => s.id === action.sessionId);
      if (!target) return state;
      return {
        ...state,
        sessions: state.sessions.map((s) => (s.id === action.sessionId ? {
          ...s,
          status: action.status,
          actualEnd: action.at,
          plannedEnd: action.plannedEnd ?? s.plannedEnd,
          extensionMinutes: action.extensionMinutes ?? s.extensionMinutes,
        } : s)),
        intervals: closeOpenIntervals(state, target.userId, action.at),
        presence: state.presence.filter((p) => p.userId !== target.userId),
      };
    }
    case 'MARK_LOCAL_SESSIONS_ABANDONED':
      return {
        ...state,
        sessions: state.sessions.map((s) => (s.userId === action.userId && (s.status === 'active' || s.status === 'paused')
          ? { ...s, status: 'abandoned' as SessionStatus, actualEnd: action.at } : s)),
        intervals: closeOpenIntervals(state, action.userId, action.at),
      };
    case 'SIGN_IN':
      return { ...state, currentUserId: action.userId, role: action.role ?? state.role };
    case 'SIGN_OUT':
      // Clear every user-scoped cache. A second person on this device must not
      // be able to read the previous user's private notes, progress or settings.
      return {
        ...state, currentUserId: null, userEmail: '', role: 'user', toasts: [],
        accounts: [], profiles: [], settings: [], sessions: [], intervals: [],
        teaEvents: [], presence: [], seenMemes: [],
      };
    case 'RESET_PASSWORD': {
      const accounts = state.accounts.map((a) => (a.id === action.userId ? { ...a, passwordSalt: action.salt, passwordHash: action.hash } : a));
      return withToast({ ...state, accounts }, 'Password updated. You can log in now.', 'success');
    }
    case 'DELETE_ACCOUNT': {
      const id = action.userId;
      return {
        ...state,
        accounts: state.accounts.filter((a) => a.id !== id),
        profiles: state.profiles.filter((p) => p.userId !== id),
        settings: state.settings.filter((s) => s.userId !== id),
        sessions: state.sessions.filter((s) => s.userId !== id),
        intervals: state.intervals.filter((i) => i.userId !== id),
        teaEvents: state.teaEvents.filter((t) => t.userId !== id),
        presence: state.presence.filter((p) => p.userId !== id),
        seenMemes: state.seenMemes.filter((m) => m.userId !== id),
        currentUserId: state.currentUserId === id ? null : state.currentUserId,
      };
    }
    case 'COMPLETE_ONBOARDING':
    case 'UPDATE_PROFILE': {
      if (!userId) return state;
      const patch = action.type === 'COMPLETE_ONBOARDING' ? action.profile : action.patch;
      return {
        ...state,
        profiles: state.profiles.map((p) => p.userId === userId
          ? { ...p, ...patch, ...(action.type === 'COMPLETE_ONBOARDING' ? { onboarded: true } : {}) }
          : p),
      };
    }
    case 'UPDATE_SETTINGS': {
      if (!userId) return state;
      return {
        ...state,
        settings: state.settings.map((s) => {
        if (s.userId !== userId) return s;
        const chosen = ['companionAnimal', 'drink', 'snack'].some((key) => Object.prototype.hasOwnProperty.call(action.patch, key));
        return { ...s, ...action.patch, ...(chosen ? { personalizationChosen: true } : {}) };
      }),
      };
    }
    case 'CREATE_SESSION':
      return { ...state, sessions: [...state.sessions, action.session] };
    case 'START_SESSION': {
      let intervals = closeOpenIntervals(state, userId ?? '', action.at);
      const sessions = state.sessions.map((s) => {
        if (s.id === action.sessionId) return { ...s, status: 'active' as SessionStatus, actualStart: s.actualStart ?? action.at, endPromptedAt: undefined };
        if (s.userId === userId && s.status === 'active') return { ...s, status: 'paused' as SessionStatus };
        return s;
      });
      const started = sessions.find((s) => s.id === action.sessionId);
      if (started) {
        intervals = [...intervals, {
          id: uid('int'), sessionId: started.id, userId: started.userId,
          start: action.at, end: null, kind: 'unknown', source: 'timer', userCorrected: false,
          reason: 'session-start',
        }];
      }
      return { ...state, sessions, intervals };
    }
    case 'END_SESSION': {
      const target = state.sessions.find((s) => s.id === action.sessionId);
      if (!target) return state;
      return {
        ...state,
        sessions: state.sessions.map((s) => (s.id === action.sessionId
          ? { ...s, status: 'completed' as SessionStatus, actualEnd: action.at }
          : s)),
        intervals: closeOpenIntervals(state, target.userId, action.at),
        presence: state.presence.filter((p) => p.userId !== target.userId),
      };
    }
    case 'EXTEND_SESSION':
      return {
        ...state,
        sessions: state.sessions.map((s) => (s.id === action.sessionId
          ? { ...s, plannedEnd: action.plannedEnd ?? s.plannedEnd + action.minutes * 60_000, extensionMinutes: s.extensionMinutes + action.minutes, endPromptedAt: undefined }
          : s)),
      };
    case 'PROMPT_END':
      return { ...state, sessions: state.sessions.map((s) => (s.id === action.sessionId ? { ...s, endPromptedAt: action.at } : s)) };
    case 'SET_NOTES':
      return { ...state, sessions: state.sessions.map((s) => (s.id === action.sessionId ? { ...s, notes: action.notes } : s)) };
    case 'PAUSE_SESSION': {
      const target = state.sessions.find((s) => s.id === action.sessionId);
      if (!target) return state;
      return {
        ...state,
        sessions: state.sessions.map((s) => (s.id === action.sessionId ? { ...s, status: 'paused' as SessionStatus, pauseStartedAt: action.at } : s)),
        intervals: [
          ...closeOpenIntervals(state, target.userId, action.at),
          { id: uid('int'), sessionId: target.id, userId: target.userId, start: action.at, end: null, kind: 'break', source: 'timer', userCorrected: false, reason: 'manual-break' },
        ],
        presence: state.presence.filter((p) => p.userId !== target.userId),
      };
    }
    case 'RESUME_SESSION': {
      const target = state.sessions.find((s) => s.id === action.sessionId);
      if (!target) return state;
      return {
        ...state,
        sessions: state.sessions.map((s) => {
          if (s.id === action.sessionId) return {
            ...s,
            status: 'active' as SessionStatus,
            endPromptedAt: undefined,
            breakMs: (s.breakMs ?? 0) + (s.pauseStartedAt ? Math.max(0, action.at - s.pauseStartedAt) : 0),
            pauseStartedAt: undefined,
          };
          if (s.userId === target.userId && s.status === 'active') return { ...s, status: 'paused' as SessionStatus };
          return s;
        }),
        intervals: [
          ...closeOpenIntervals(state, target.userId, action.at),
          { id: uid('int'), sessionId: target.id, userId: target.userId, start: action.at, end: null, kind: 'unknown', source: 'timer', userCorrected: false, reason: 'resumed' },
        ],
      };
    }
    case 'RECORD_OBSERVATION': {
      const open = state.intervals.find((i) => i.sessionId === action.sessionId && i.end === null);
      if (!open) return state;
      if (open.kind === action.kind && open.source === action.source) return state;
      return {
        ...state,
        intervals: [
          ...state.intervals.map((i) => (i.id === open.id ? { ...i, end: action.at } : i)),
          {
            id: uid('int'), sessionId: action.sessionId, userId: action.userId,
            start: action.at, end: null, kind: action.kind, source: action.source,
            userCorrected: false, reason: action.reason,
          },
        ],
      };
    }
    case 'CORRECT_INTERVAL':
      return {
        ...state,
        intervals: state.intervals.map((i) => (i.id === action.intervalId ? { ...i, kind: action.kind, userCorrected: true, reason: 'user-correction' } : i)),
      };
    case 'ADD_TEA_EVENT': {
      const settings = state.settings.map((s) => (s.userId === action.userId ? { ...s, teaCooldownUntil: action.at + 5 * 60_000 } : s));
      return { ...state, settings, teaEvents: [...state.teaEvents, { id: uid('tea'), sessionId: action.sessionId, userId: action.userId, at: action.at, dipped: action.dipped, expressionKey: action.expressionKey }] };
    }
    case 'SET_PRESENCE':
      return { ...state, presence: [...state.presence.filter((p) => p.userId !== action.presence.userId), action.presence] };
    case 'CLEAR_STALE_PRESENCE':
      return { ...state, presence: state.presence.filter((p) => action.now - p.lastSeen <= action.ttlMs) };
    case 'SEE_MEME':
      return { ...state, seenMemes: [...state.seenMemes.filter((m) => !(m.userId === action.userId && m.memeId === action.memeId)), { userId: action.userId, memeId: action.memeId, at: action.at }] };
    case 'SET_PUBLIC_LANG':
      return { ...state, publicLang: action.lang };
    case 'SET_PUBLIC_THEME':
      return { ...state, publicTheme: action.theme };
    case 'SET_PUBLIC_PALETTE':
      return { ...state, publicPalette: action.palette };
    case 'TOAST':
      return withToast(state, action.message, action.tone ?? 'info');
    case 'DISMISS_TOAST':
      return { ...state, toasts: state.toasts.filter((t) => t.id !== action.id) };
    default:
      return state;
  }
}

interface AppContextValue {
  state: AppData;
  dispatch: Dispatch<Action>;
  t: (value: Localized | string | undefined) => string;
  lang: 'en' | 'ar';
  profile: Profile | null;
  settings: UserSettings | null;
  account: Account | null;
  activeSession: StudySession | null;
  /** Short, server-deduplicated world animation; never persisted. */
  chase: ChaseEvent | null;
  /** Show a chase once per server milestone, respecting motion preferences. */
  showChase: (event: ChaseEvent | null) => void;
  role: 'user' | 'admin';
  authReady: boolean;
  /** Adopt a server-verified signup/login without racing the autosave. */
  adoptAccount: (user: ApiUser) => Promise<void>;
  /** Current server preference revision, used to reject stale cross-tab writes. */
  preferencesRevision: number;
  /** Save only the supplied whitelisted keys; never replace whole objects. */
  savePreferencePatch: (profilePatch?: Record<string, unknown>, settingsPatch?: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const [authReady, setAuthReady] = useState(false);
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null);
  const [chase, setChase] = useState<ChaseEvent | null>(null);
  const chaseSeen = useRef<Record<string, number>>({});
  const chaseTimer = useRef<number | null>(null);
  const [preferencesRevision, setPreferencesRevision] = useState(0);
  const preferencesRef = useRef<PreferenceSnapshot | null>(null);
  const savingPreferences = useRef(false);

  // Motion choices can change mid-session; keep the latest copy for the stable
  // showChase callback without making every poll re-subscribe.
  const currentSettings = state.settings.find((s) => s.userId === state.currentUserId) ?? null;
  const settingsRef = useRef(currentSettings);
  settingsRef.current = currentSettings;

  /**
   * Send a key-level patch with the last server revision. The server rejects a
   * stale revision instead of letting an old tab overwrite newer values.
   */
  const savePreferencePatch = useCallback(async (
    profilePatch: Record<string, unknown> = {},
    settingsPatch: Record<string, unknown> = {},
  ): Promise<{ ok: boolean; error?: string }> => {
    const last = preferencesRef.current;
    const result = await api.savePreferences(
      pickRecord(profilePatch, PROFILE_PREFERENCE_KEYS),
      pickRecord(settingsPatch, SETTINGS_PREFERENCE_KEYS),
      last?.revision,
    );
    if (result.ok && last) {
      preferencesRef.current = {
        profile: { ...last.profile, ...profilePatch },
        settings: { ...last.settings, ...settingsPatch },
        revision: result.data?.revision ?? last.revision + 1,
      };
      setPreferencesRevision(preferencesRef.current.revision);
    }
    return { ok: result.ok, error: result.error };
  }, []);

  // Load everything the server owns before any autosave is allowed to run.
  // In-app login/signup uses the same path, so freshly saved signup choices are
  // never overwritten by this browser's cached defaults.
  const adoptAccount = useCallback(async (user: ApiUser) => {
    dispatch({
      type: 'HYDRATE_ACCOUNT', userId: user.id, email: user.email,
      username: user.username, displayName: user.displayName, onboarded: user.onboarded, role: user.role,
    });
    const cached = readUserCache(user.id);
    if (cached) dispatch({ type: 'MERGE_USER_CACHE', userId: user.id, cache: cached });
    const [prefs, running, history] = await Promise.all([
      api.preferences(), api.activeSession(), api.sessions(),
    ]);
    if (prefs.ok && prefs.data) {
      dispatch({
        type: 'HYDRATE_PREFERENCES', userId: user.id,
        profile: prefs.data.profile as Partial<Profile>,
        settings: prefs.data.settings as Partial<UserSettings>,
      });
      const source = prefs.data as { profile?: Record<string, unknown>; settings?: Record<string, unknown>; revision?: number };
      preferencesRef.current = {
        profile: pickRecord(source.profile, PROFILE_PREFERENCE_KEYS),
        settings: pickRecord(source.settings, SETTINGS_PREFERENCE_KEYS),
        revision: typeof source.revision === 'number' ? source.revision : 0,
      };
      setPreferencesRevision(preferencesRef.current.revision);
    }
    // History is restored too: a missing active timer must not hide saved
    // subjects, goals and completed work after navigation or refresh.
    if (history.ok && history.data) {
      dispatch({ type: 'HYDRATE_SERVER_SESSIONS', userId: user.id, sessions: history.data.sessions });
    }
    // The server is authoritative about which timer is still alive.
    if (running.ok && running.data) {
      dispatch({ type: 'SYNC_SERVER_SESSION', userId: user.id, session: running.data.session });
    } else {
      dispatch({ type: 'MARK_LOCAL_SESSIONS_ABANDONED', userId: user.id, at: Date.now() });
    }
    setHydratedUserId(user.id);
  }, []);

  const preferencesReady = useRef(false);
  useEffect(() => {
    let active = true;
    (async () => {
      const result = await api.me();
      if (!active) return;
      const user = result.data?.user;
      if (user) await adoptAccount(user);
      else { dispatch({ type: 'SIGN_OUT' }); setHydratedUserId(null); }
      if (!active) return;
      preferencesReady.current = true;
      setAuthReady(true);
    })().catch(() => {
      // A network error must never leave the app stuck on "restoring session".
      if (active) { preferencesReady.current = true; setAuthReady(true); }
    });
    return () => { active = false; };
  }, [adoptAccount]);

  // A server milestone becomes a short local animation only once. The state is
  // intentionally outside persisted AppData: a refresh must never replay it.
  const showChase = useCallback((event: ChaseEvent | null) => {
    if (!event) return;
    const previous = chaseSeen.current[event.sessionId] ?? 0;
    if (event.milestone <= previous) return;
    const hidden = typeof document !== 'undefined' && document.hidden;
    // A suppressed milestone stays unconsumed locally too: if the tab becomes
    // visible or motion is enabled later, the server will send it again.
    if (!shouldShowChase(event, previous, settingsRef.current, hidden)) return;
    chaseSeen.current[event.sessionId] = event.milestone;
    setChase(event);
    if (chaseTimer.current !== null) window.clearTimeout(chaseTimer.current);
    const duration = event.durationMs >= 3000 && event.durationMs <= 5000 ? event.durationMs : 3800;
    chaseTimer.current = window.setTimeout(() => {
      setChase(null);
      chaseTimer.current = null;
    }, duration);
  }, []);

  useEffect(() => () => {
    if (chaseTimer.current !== null) window.clearTimeout(chaseTimer.current);
  }, []);

  // Persist only changed whitelisted keys. The server merge is key-safe; this
  // makes it patch-safe too, so saving one section cannot erase another.
  useEffect(() => {
    if (!authReady || !preferencesReady.current || !state.currentUserId || hydratedUserId !== state.currentUserId) return;
    const last = preferencesRef.current;
    if (!last || savingPreferences.current) return;
    const profile = state.profiles.find((p) => p.userId === state.currentUserId);
    const settings = state.settings.find((s) => s.userId === state.currentUserId);
    if (!profile || !settings) return;
    const profilePatch = diffRecord(profile as unknown as Record<string, unknown>, last.profile, PROFILE_PREFERENCE_KEYS);
    const settingsPatch = diffRecord(settings as unknown as Record<string, unknown>, last.settings, SETTINGS_PREFERENCE_KEYS);
    if (!Object.keys(profilePatch).length && !Object.keys(settingsPatch).length) return;
    const timer = window.setTimeout(() => {
      savingPreferences.current = true;
      void savePreferencePatch(profilePatch, settingsPatch).finally(() => {
        savingPreferences.current = false;
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [authReady, hydratedUserId, state.currentUserId, state.profiles, state.settings, preferencesRevision, savePreferencePatch]);

  // User-scoped browser cache. Writes merge by id with whatever is already on
  // disk, so an older tab can no longer drop a newer session from the array.
  useEffect(() => {
    try {
      const persisted: Partial<AppData> = { ...state, toasts: [] };
      const userId = state.currentUserId;
      if (!userId) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
        return;
      }
      const key = userStorageKey(userId);
      const existing = readRawState(key) ?? {};
      const incoming = scopeState(persisted, userId);
      const memes = new Map<string, { userId: string; memeId: string; at: number }>();
      for (const item of [...(existing.seenMemes ?? []), ...(incoming.seenMemes ?? [])]) {
        memes.set(`${item.userId}:${item.memeId}`, item);
      }
      const merged: Partial<AppData> = {
        ...existing, ...incoming,
        profiles: mergeByUserId(incoming.profiles ?? [], existing.profiles ?? []),
        settings: mergeByUserId(incoming.settings ?? [], existing.settings ?? []),
        sessions: mergeById(incoming.sessions ?? [], existing.sessions ?? []),
        intervals: mergeById(incoming.intervals ?? [], existing.intervals ?? []),
        teaEvents: mergeById(incoming.teaEvents ?? [], existing.teaEvents ?? []),
        presence: mergeByUserId(incoming.presence ?? [], existing.presence ?? []),
        seenMemes: [...memes.values()],
      };
      window.localStorage.setItem(key, JSON.stringify(merged));
    } catch {
      // Storage may be disabled. The app still works for this tab session.
    }
  }, [state]);

  const value = useMemo<AppContextValue>(() => {
    const profile = state.profiles.find((p) => p.userId === state.currentUserId) ?? null;
    const lang = profile?.language ?? state.publicLang;
    return {
      state,
      dispatch,
      t: (input) => typeof input === 'string' ? translatePlainString(lang, input) : tx(lang, input),
      lang,
      profile,
      settings: state.settings.find((s) => s.userId === state.currentUserId) ?? null,
      account: state.accounts.find((a) => a.id === state.currentUserId) ?? null,
      activeSession: state.sessions
        .filter((s) => s.userId === state.currentUserId && (s.status === 'active' || s.status === 'paused'))
        .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null,
      chase,
      showChase,
      role: state.role,
      authReady,
      adoptAccount,
      preferencesRevision,
      savePreferencePatch,
    };
  }, [state, authReady, adoptAccount, chase, showChase, preferencesRevision, savePreferencePatch]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

export function useSettings(): UserSettings {
  const { settings, state } = useApp();
  if (!settings) return defaultSettings(state.currentUserId ?? 'guest');
  return settings;
}

export function updateSetting(dispatch: Dispatch<Action>, patch: Partial<UserSettings>): void {
  dispatch({ type: 'UPDATE_SETTINGS', patch });
}

export const volume = (v: number) => clamp(v, 0, 1);

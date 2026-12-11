export type Lang = 'en' | 'ar';
export type Localized = { en: string; ar: string };

export type CollegeId =
  | 'engineering'
  | 'medicine'
  | 'dentistry'
  | 'pharmacy'
  | 'computer_science'
  | 'science'
  | 'commerce'
  | 'business'
  | 'other';

export type AddressPreference = 'masculine' | 'feminine' | 'neutral';
/** How the Egyptian Arabic companion addresses the student. */
export type AddressStyle = 'auto' | 'nickname' | 'title' | 'firstName' | 'off';
export type Personality = 'quiet' | 'funny' | 'adaptive';
export type StudyMode = 'screen' | 'paper' | 'mixed';
export type BatteryMode = 'performance' | 'balanced' | 'battery';
export type ThemeMode = 'light' | 'dark' | 'system';
/** An explicit, user-chosen character type. Never inferred from a name or email. */
export type CharacterType = 'female' | 'male';
export type ThemePalette =
  | 'neutral' | 'babyBlue' | 'rosePink'
  | 'freshTeal' | 'warmPeach' | 'lavenderLilac' | 'cozyCream' | 'balancedColorful';
export type MoodId = 'none' | 'happy' | 'okay' | 'sad' | 'tired' | 'anxious' | 'sleepy' | 'strong';
export type IntervalKind = 'uninterrupted' | 'possible_interruption' | 'break' | 'unknown';
export type SessionStatus = 'scheduled' | 'active' | 'paused' | 'completed' | 'partial' | 'abandoned';
export type AnimalId = 'cat' | 'dog' | 'fox' | 'rabbit' | 'mouse' | 'snake' | 'other';
export type DrinkId = 'tea' | 'coffee' | 'bubble_tea' | 'iced_coffee' | 'hot_chocolate' | 'other';
export type SnackId = 'biscuits' | 'cookies' | 'cake' | 'nuts' | 'fruit';
export type JokeLevel = 'off' | 'reduced' | 'normal';
export type CompanionState =
  | 'focus'
  | 'possible_distraction'
  | 'tea_break'
  | 'motivation'
  | 'rest'
  | 'celebration'
  | 'silent';

export interface Account {
  id: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  recoveryCodeHash: string;
  createdAt: number;
}

export interface Profile {
  userId: string;
  /** Preferred name shown in the app, group rooms and companion dialogue. */
  displayName: string;
  /** Unique, user-chosen public handle. The server owns uniqueness. */
  username: string;
  /** Optional short introduction. Only shared if bioVisible is enabled. */
  bio: string;
  /** Private full name. Never required and never shown to other users. */
  fullName: string;
  optionalRealName: string;
  university: string;
  department: string;
  academicYear: string;
  /** Optional data URL, chosen by the user. Never uploaded anywhere. */
  profilePicture: string;
  preferredTitle: string;
  college: CollegeId;
  customCollege: string;
  address: AddressPreference;
  addressStyle: AddressStyle;
  language: Lang;
  personality: Personality;
  nicknamesEnabled: boolean;
  onboarded: boolean;
  avatarColor: string;
  createdAt: number;
}

/** Owner-only read of My Account: chosen profile fields plus server aggregates. */
export interface AccountOverview extends Profile {
  stats: {
    sessions: number; minutes: number; activeDays: number; streak: number;
    weekSessions: number; weekMinutes: number; lifetimeHours?: number;
  };
  achievements: string[];
  achievementDetails?: AchievementDetail[];
  progress?: RewardProgress;
}

export interface UserSettings {
  userId: string;
  voiceEnabled: boolean;
  voiceLanguage: Lang;
  voiceVolume: number;
  voiceRate: number;
  quietMode: boolean;
  cameraEnabledPreference: boolean;
  handTrackingEnabled: boolean;
  batteryMode: BatteryMode;
  theme: ThemeMode;
  /** Calm palette layered over light/dark/system; never gender-assumptive. */
  themePalette: ThemePalette;
  communityVisibility: boolean;
  subjectVisibility: boolean;
  startTimeVisibility: boolean;
  teaAnimationsEnabled: boolean;
  teaQuietMode: boolean;
  teaCooldownUntil: number;
  memeCooldownUntil: number;
  reducedMotion: boolean;
  /** Calm companion idle motion; separate from global reduced motion. */
  companionIdleAnimationsEnabled: boolean;
  /** Opt-in for short, occasional world animations such as the ten-minute chase. */
  ambientAnimationsEnabled: boolean;
  /** Global gate for ALL proactive buddy jokes, teases and invitations. */
  jokeLevel: JokeLevel;
  /** Separate gate for meme breaks; never overrides jokeLevel Off. */
  memeLevel: JokeLevel;
  /** Opt-in interface sound effects (not voice). */
  soundEffects: boolean;
  /** Opt-in music/chime when a planned session is fully completed. */
  celebrationSound: boolean;
  /** Saved celebration music volume, 0–100. */
  celebrationVolume: number;
  /** One-shot 25-active-minute run, owned and deduplicated by the server. */
  encouragementEnabled: boolean;
  /** Private, manually chosen mood only. Never inferred or published. */
  currentMood: MoodId;
  /** Optional fields on the public profile. All default to private. */
  profileStatsVisible: boolean;
  collegeVisible: boolean;
  departmentVisible: boolean;
  profilePictureVisible: boolean;
  badgesVisible: boolean;
  bioVisible: boolean;
  highlightsVisible: boolean;
  /** Pixel Art human, world furniture and decor are opt-in too. */
  cosmeticsVisible: boolean;
  /** Empty until the person explicitly chooses; existing accounts are not guessed. */
  characterType: CharacterType | '';
  pixelSkin: string;
  pixelHair: string;
  pixelHairColor: string;
  pixelOutfit: string;
  pixelAccessory: string;
  /** Handheld prop drawn with the full-body character. */
  pixelHandheld: string;
  /** Footwear and a carried bag; both are separate reward categories. */
  pixelShoes: string;
  pixelBag: string;
  worldFurniture: string;
  worldDecor: string;
  /** Saved pet cosmetics; the server re-checks unlocks on read. */
  petOutfit: string;
  petAccessory: string;
  /** Primary companion and the treat shown during breaks. */
  companionAnimal: AnimalId;
  drink: DrinkId;
  snack: SnackId;
  /** True once the user has explicitly chosen animal and drink preferences. */
  personalizationChosen: boolean;
  /** Opt-in minimal presence and low-profile leaderboard entries. */
  onlineVisible: boolean;
  leaderboardVisible: boolean;
  discoverable: boolean;
  /** Async notification preferences, enforced on the server. */
  notifyFriendRequests: boolean;
  notifyDms: boolean;
  notifyInvites: boolean;
  notifyGroupUpdates: boolean;
  notifyFollowRequests: boolean;
}

export interface StudySession {
  id: string;
  userId: string;
  displayName: string;
  college: CollegeId;
  customCollege: string;
  subject: string;
  goal: string;
  plannedStart: number;
  plannedEnd: number;
  actualStart?: number;
  actualEnd?: number;
  /** Server-owned break accounting; active time never includes pauses. */
  breakMs?: number;
  pauseStartedAt?: number;
  studyMode: StudyMode;
  personality: Personality;
  voicePreference: boolean;
  cameraPreference: boolean;
  communityVisibility: boolean;
  status: SessionStatus;
  extensionMinutes: number;
  endPromptedAt?: number;
  notes: string;
  createdAt: number;
  tasks?: { id?: string; title: string; completed?: boolean }[];
}

export interface FocusInterval {
  id: string;
  sessionId: string;
  userId: string;
  start: number;
  /** null means the interval is still open. */
  end: number | null;
  kind: IntervalKind;
  source: 'camera' | 'manual' | 'timer';
  userCorrected: boolean;
  reason?: string;
}

export interface TeaEvent {
  id: string;
  sessionId: string;
  userId: string;
  at: number;
  dipped: boolean;
  expressionKey?: string;
}

export interface Presence {
  userId: string;
  displayName: string;
  college: CollegeId;
  customCollege: string;
  subject?: string;
  startedAt: number;
  lastSeen: number;
  status: 'studying';
}

export interface MemeSeen {
  userId: string;
  memeId: string;
  at: number;
}

export interface ServerSession {
  id: string; local_id: string | null; user_id: string; subject: string; goal: string;
  planned_start: number; planned_end: number; actual_start: number | null; actual_end: number | null;
  status: string; extension_minutes: number; completed: number; abandoned: number;
  actual_duration_ms: number; break_ms: number; progress_percent: number;
  task_total: number; task_done: number; celebration_shown: number; encouragement_milestone: number;
  chase_milestone: number; created_at: number;
  study_mode?: StudyMode; end_prompted_at?: number | null; pause_started_at?: number | null;
}

export interface ServerTask {
  id: string; title: string; subject: string; completed: number; completed_at: number | null;
}

export interface SocialUser {
  id: string; username?: string; displayName: string; college: string; subject: string;
  online: boolean; studyingWith: string; isFriend?: boolean;
  isFollowing?: boolean; followsYou?: boolean; followRequested?: boolean;
}

export interface PixelCharacter {
  skin: string; hair: string; outfit: string; accessory: string;
  /** Optional for older saved payloads; the server always supplies it. */
  hairColor?: string;
  /** Explicit saved character type. Empty for older accounts that never chose. */
  type?: CharacterType | '';
  /** Handheld cosmetic id. */
  handheld?: string;
  /** Separate shoe and bag reward categories. */
  shoes?: string;
  bag?: string;
}

/** A separate animal companion, never a second human avatar. */
export interface PixelPet {
  animal: AnimalId; outfit: string; accessory: string;
}

/** A lifetime-hour reward granted exactly once by the server. */
export interface RewardUnlock {
  key: string;
  category: string;
  id: string;
  hours: number;
  pet: boolean;
  source?: 'hours' | 'legacy' | 'achievements' | 'preserved' | 'signup' | 'choice';
  displayCategory?: string;
  group?: string;
  tier?: string;
  rare?: boolean;
  for?: CharacterType | 'all';
  unlockedAt?: number;
  reason?: string;
  requirement?: RewardRequirement | null;
}

export interface RewardRequirementAchievement {
  id: string;
  name: Localized;
  met: boolean;
}

/** Declarative requirement shown next to every locked item. */
export interface RewardRequirement {
  hours: number;
  achievements: RewardRequirementAchievement[];
  mode: 'all' | 'any';
  type: string;
}

export interface RewardProgress {
  lifetimeMs: number;
  lifetimeHours: number;
  earned: number;
  total: number;
  stepMs: number;
  toNextMs: number;
  next: null | {
    key?: string;
    hours: number;
    category: string;
    displayCategory: string;
    id: string;
    pet: boolean;
    group?: string;
    tier?: string;
    remainingMs: number;
    requirement?: RewardRequirement;
    blockedAchievements?: { id: string; name: Localized }[];
  };
}

export interface AchievementDetail {
  id: string;
  label: string;
  name: Localized;
  description: Localized;
  earned: boolean;
  earnedAt: number | null;
}

export interface JourneyItem {
  key: string;
  category: string;
  id: string;
  hours: number;
  displayCategory: string;
  group: 'human' | 'pet' | 'sip' | 'world' | 'special' | string;
  tier: string;
  pet: boolean;
  rare?: boolean;
  for?: CharacterType | 'all';
  requirement: RewardRequirement;
  unlocked: boolean;
  unlockedAt: number | null;
  progress: {
    hoursMet: boolean;
    achievementsMet: boolean;
    met: boolean;
    percent: number;
    remainingMs: number;
  };
}

export interface RecentUnlock {
  key: string;
  category: string;
  id: string;
  hours: number;
  displayCategory: string;
  group: string;
  tier: string;
  pet: boolean;
  rare?: boolean;
  for?: CharacterType | 'all';
  unlockedAt: number | null;
}

export interface PixelWorld {
  furniture: string; decor: string;
  /** The same decorated companion is shared with rooms and profiles. */
  pet?: PixelPet;
}

/** Server-owned, at-most-once world interaction. Carries no reward. */
export interface ChaseEvent {
  sessionId: string;
  milestone: number;
  message: string;
  variant: 'dart' | 'hop' | 'orbit' | 'tag';
  durationMs: number;
}

export interface PublicProfile {
  id: string; username: string; displayName: string; university: string; college: string; department: string; subject: string;
  online: boolean; studyingWith: string; isFriend?: boolean;
  isFollowing: boolean; followsYou: boolean; followRequested: boolean; animal: string; picture: string;
  isBlockedByMe: boolean; blockedMe: boolean;
  /** Private profiles return a preview only until a follow request is accepted. */
  isPrivate: boolean; detailsUnlocked: boolean;
  bio: string;
  character: PixelCharacter | null;
  world: PixelWorld | null;
  followers: number; following: number;
  stats: {
    sessions: number; minutes: number; activeDays: number; weekSessions: number;
    weekMinutes: number; streak: number; lifetimeHours?: number;
  } | null;
  achievements: string[];
  /** Older name for achievements, kept for compatibility. */
  badges: string[];
  highlights: { id: string; label: string; caption: string }[];
}

export interface AppNotification {
  id: number; type: string; actor_id: string | null; title: string; body: string;
  href: string; at: number; read_at: number | null;
}

export interface Toast {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

export interface AppData {
  version: 1;
  accounts: Account[];
  profiles: Profile[];
  settings: UserSettings[];
  sessions: StudySession[];
  intervals: FocusInterval[];
  teaEvents: TeaEvent[];
  presence: Presence[];
  seenMemes: MemeSeen[];
  currentUserId: string | null;
  /** Email from the authenticated server session. Never a credential. */
  userEmail: string;
  /** Server-side role; never trusted from client input. */
  role: 'user' | 'admin';
  /** Used before sign-in, when no profile exists yet. */
  publicLang: Lang;
  publicTheme: ThemeMode;
  publicPalette: ThemePalette;
  toasts: Toast[];
}

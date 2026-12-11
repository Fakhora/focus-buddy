// Browser client for the real Focus Buddy backend. Cookies are HttpOnly, so
// the browser sends them automatically; no token is stored in JS or localStorage.
import type {
  AccountOverview, AchievementDetail, AnimalId, AppNotification, CharacterType, ChaseEvent, DrinkId, JourneyItem,
  PixelCharacter, PixelWorld, PublicProfile, RecentUnlock, RewardProgress, RewardUnlock, ServerSession, ServerTask,
  SnackId, SocialUser, ThemePalette,
} from '../types';
import { translateApiError } from '../i18n/strings';
export interface ApiUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  role: 'user' | 'admin';
  onboarded: boolean;
  expiresAt?: number;
  currentSubject?: string;
  anonymousInRooms?: boolean;
}

export interface ApiResult<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}
export interface Encouragement {
  milestone: number;
  phrase: string;
}

function currentLang(): 'en' | 'ar' {
  return typeof document !== 'undefined' && document.documentElement.lang === 'ar' ? 'ar' : 'en';
}

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return { ok: false, status: response.status, error: translateApiError(currentLang(), payload.error || 'Something went wrong.') };
    return { ok: true, status: response.status, data: payload as T };
  } catch {
    return { ok: false, status: 0, error: translateApiError(currentLang(), 'Cannot reach the Focus Buddy server. Check that it is running.') };
  }
}

export const api = {
  me: () => request<{ user: ApiUser | null; expiresAt: number | null }>('/api/auth/me'),
  signup: (
    email: string, displayName: string, password: string,
    preferences: {
      username?: string; characterType?: CharacterType; companionAnimal?: AnimalId;
      drink?: DrinkId; snack?: SnackId; themePalette?: ThemePalette;
    } = {},
  ) => request<{ user: ApiUser; recoveryCode: string; expiresAt: number }>('/api/auth/signup', {
    method: 'POST', body: { email, displayName, password, ...preferences },
  }),
  login: (email: string, password: string) => request<{ user: ApiUser; expiresAt: number }>('/api/auth/login', { method: 'POST', body: { email, password } }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  reset: (email: string, code: string, password: string) => request<{ ok: boolean }>('/api/auth/reset', { method: 'POST', body: { email, code, password } }),
  changePassword: (currentPassword: string, newPassword: string) => request<{ ok: boolean; loggedOut: boolean }>('/api/auth/password', { method: 'POST', body: { currentPassword, newPassword } }),
  onboarded: () => request<{ ok: boolean }>('/api/auth/onboarded', { method: 'POST' }),
  deleteAccount: () => request<{ ok: boolean }>('/api/auth/account', { method: 'DELETE' }),
  setStudySubject: (subject: string) => request<{ ok: boolean }>('/api/profile/study', { method: 'POST', body: { subject } }),
  setRoomPrivacy: (anonymousInRooms: boolean) => request<{ ok: boolean }>('/api/profile/privacy', { method: 'POST', body: { anonymousInRooms } }),
  claimAdmin: (code: string) => request<{ ok: boolean; role: string }>('/api/admin/claim', { method: 'POST', body: { code } }),

  // Preferences are whitelisted and stored on the server. The UI keeps a local
  // cache for instant rendering, but the server copy is authoritative on boot.
  preferences: () => request<{ profile: Record<string, unknown>; settings: Record<string, unknown>; revision: number }>('/api/me/preferences'),
  /** Owner-only account view for the dedicated My Account page. */
  account: () => request<{ account: AccountOverview }>('/api/me/account'),
  savePreferences: (
    profile: Record<string, unknown>, settings: Record<string, unknown>, revision?: number,
  ) => request<{ ok: boolean; revision: number }>('/api/me/preferences', {
    method: 'PUT', body: { profile, settings, ...(revision === undefined ? {} : { revision }) },
  }),
  /** Authoritative unlocks and cosmetic state, derived from completed sessions. */
  world: () => request<WorldData>('/api/me/world'),
  /** Dedicated journey/achievements overview, same server-owned catalogue. */
  progress: () => request<JourneyData>('/api/me/progress'),

  // Server-owned study lifecycle. Every mutation is scoped to the cookie owner.
  sessions: () => request<{ sessions: ServerSession[] }>('/api/sessions'),
  activeSession: () => request<{ session: ServerSession | null; serverNow: number; encouragement: Encouragement | null; chase: ChaseEvent | null }>('/api/sessions/active'),
  startSession: (body: {
    localId?: string; subject: string; goal?: string; plannedStart: number; plannedEnd: number;
    actualStart?: number; studyMode?: string; tasks?: { title: string }[];
  }) => request<{ session: ServerSession; alreadyStarted?: boolean }>('/api/sessions/start', { method: 'POST', body }),
  sessionAction: (id: string, action: 'extend' | 'complete' | 'abandon' | 'celebration' | 'pause' | 'resume', body: Record<string, unknown> = {}) =>
    request<{ session: ServerSession; fullyCompleted?: boolean; celebrationAllowed?: boolean; alreadyShown?: boolean; breakMs?: number; sameSessionId?: boolean; encouragement?: Encouragement | null; chase?: ChaseEvent | null; rewards?: RewardUnlock[]; progress?: RewardProgress }>(`/api/sessions/${encodeURIComponent(id)}/${action}`, { method: 'POST', body }),
  sessionTasks: (id: string) => request<{ tasks: ServerTask[] }>(`/api/sessions/${encodeURIComponent(id)}/tasks`),
  addTask: (id: string, title: string) => request<{ id: string }>(`/api/sessions/${encodeURIComponent(id)}/tasks`, { method: 'POST', body: { title } }),
  completeTask: (id: string, at: number = Date.now()) => request<{ ok: boolean }>(`/api/tasks/${encodeURIComponent(id)}/complete`, { method: 'POST', body: { at } }),

  // Social features. DMs and notifications are readable only by their owner.
  searchUsers: (query: string) => request<{ users: SocialUser[] }>(`/api/users/search?q=${encodeURIComponent(query)}`),
  publicProfile: (userId: string) => request<{ profile: PublicProfile }>(`/api/users/${encodeURIComponent(userId)}/profile`),
  follows: () => request<{ following: { id: string; display_name: string }[]; followers: { id: string; display_name: string }[] }>('/api/follows'),
  followRequests: () => request<{ incoming: FriendRequest[]; outgoing: FriendRequest[] }>('/api/follows/requests'),
  follow: (userId: string) => request<{ ok: boolean; requested?: boolean; alreadyFollowing?: boolean; alreadyPending?: boolean }>('/api/follows', { method: 'POST', body: { userId } }),
  decideFollowRequest: (id: number, decision: 'accept' | 'decline' | 'cancel') => request<{ ok: boolean; status: string }>(`/api/follows/requests/${id}/${decision}`, { method: 'POST', body: {} }),
  unfollow: (userId: string) => request<{ ok: boolean }>(`/api/follows?userId=${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  friendRequests: () => request<{ incoming: FriendRequest[]; outgoing: FriendRequest[] }>('/api/friends/requests'),
  sendFriendRequest: (userId: string) => request<{ ok: boolean; alreadyPending?: boolean }>('/api/friends/request', { method: 'POST', body: { userId } }),
  decideFriendRequest: (id: number, decision: 'accept' | 'decline') => request<{ ok: boolean; accepted: boolean }>(`/api/friends/request/${id}/${decision}`, { method: 'POST', body: {} }),
  friends: () => request<{ friends: SocialUser[] }>('/api/friends'),
  unfriend: (userId: string) => request<{ ok: boolean }>(`/api/friends/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  dmThreads: () => request<{ threads: DmThread[] }>('/api/dm/threads'),
  directMessages: (withUserId: string) => request<{ messages: DirectMessage[] }>(`/api/dm/messages?with=${encodeURIComponent(withUserId)}`),
  sendDirectMessage: (userId: string, body: string) => request<{ message: DirectMessage }>('/api/dm/messages', { method: 'POST', body: { userId, body } }),
  studyInvites: () => request<{ invites: StudyInvite[] }>('/api/invites'),
  sendStudyInvite: (userId: string, subject: string, roomId?: string) => request<{ ok: boolean }>('/api/invites', { method: 'POST', body: { userId, subject, roomId } }),
  decideStudyInvite: (id: number, decision: 'accept' | 'decline') => request<{ ok: boolean; status: string; subject: string; roomId: string | null }>(`/api/invites/${id}/${decision}`, { method: 'POST', body: {} }),
  notifications: () => request<{ notifications: AppNotification[]; unread: number }>('/api/notifications'),
  readNotification: (id: number) => request<{ ok: boolean }>(`/api/notifications/${id}/read`, { method: 'POST', body: {} }),
  readAllNotifications: () => request<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST', body: {} }),
  reportUser: (userId: string, reason: string, context?: string) => request<{ ok: boolean }>('/api/users/report', { method: 'POST', body: { userId, reason, context } }),
  presence: () => request<{ presence: { user_id: string; display_name: string; subject: string; started_at: number | null; last_seen: number }[] }>('/api/presence'),
  setPresence: (visible: boolean, subject: string, startedAt: number) => request<{ ok: boolean }>('/api/presence', { method: 'POST', body: { visible, subject, startedAt } }),
  clearPresence: () => request<{ ok: boolean }>('/api/presence', { method: 'DELETE' }),

  // Group room join requests and server-enforced mutes.
  roomJoinRequests: (roomId: string) => request<{ requests: RoomJoinRequest[] }>(`/api/rooms/${encodeURIComponent(roomId)}/requests`),
  requestRoomJoin: (roomId: string, subject: string) => request<{ ok: boolean }>(`/api/rooms/${encodeURIComponent(roomId)}/requests`, { method: 'POST', body: { subject } }),
  decideRoomJoin: (roomId: string, requestId: number, decision: 'approve' | 'decline') => request<{ ok: boolean; status: string }>(`/api/rooms/${encodeURIComponent(roomId)}/requests/${requestId}/${decision}`, { method: 'POST', body: {} }),
  roomMutes: (roomId: string) => request<{ muted: string[] }>(`/api/rooms/${encodeURIComponent(roomId)}/mute`),
  muteUser: (roomId: string, userId: string) => request<{ ok: boolean }>(`/api/rooms/${encodeURIComponent(roomId)}/mute`, { method: 'POST', body: { userId } }),
  unmuteUser: (roomId: string, userId: string) => request<{ ok: boolean }>(`/api/rooms/${encodeURIComponent(roomId)}/mute?userId=${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  rooms: (subject: string) => request<{ rooms: RoomSummary[]; subject: string }>(`/api/rooms?subject=${encodeURIComponent(subject)}`),
  createRoom: (subject: string, capacity: number, visibility: 'public' | 'private' = 'public') =>
    request<{ room: RoomSummary }>('/api/rooms', { method: 'POST', body: { subject, capacity, visibility } }),
  joinRoom: (id: string, subject: string) => request<{ ok: boolean }>(`/api/rooms/${id}/join`, { method: 'POST', body: { subject } }),
  leaveRoom: (id: string) => request<{ ok: boolean }>(`/api/rooms/${id}/leave`, { method: 'POST' }),
  roomDetails: (id: string) => request<RoomDetails>(`/api/rooms/${id}/details`),
  roomPresence: (id: string) => request<{ present: PresentUser[] }>(`/api/rooms/${id}/presence`),
  pingPresence: (id: string) => request<{ ok: boolean }>(`/api/rooms/${id}/presence`, { method: 'POST' }),
  messages: (id: string) => request<{ messages: ChatMessage[] }>(`/api/rooms/${id}/messages`),
  sendMessage: (id: string, body: string, clientMessageId?: string) =>
    request<{ message: ChatMessage; duplicate?: boolean }>(`/api/rooms/${id}/messages`, {
      method: 'POST', body: clientMessageId ? { body, clientMessageId } : { body },
    }),
  reportMessage: (messageId: number, reason: string) => request<{ ok: boolean }>('/api/messages/report', { method: 'POST', body: { messageId, reason } }),
  blockUser: (userId: string) => request<{ ok: boolean }>('/api/users/block', { method: 'POST', body: { userId } }),
  unblockUser: (userId: string) => request<{ ok: boolean }>('/api/users/unblock', { method: 'POST', body: { userId } }),
  blocks: () => request<{ blocked: string[] }>('/api/users/blocks'),
  // Group-only screen-share signaling. Media never passes through or is stored
  // by the server; these endpoints only carry short WebRTC signaling messages.
  screenShare: (roomId: string) => request<{ share: ScreenShareState | null }>(`/api/rooms/${encodeURIComponent(roomId)}/screen`),
  startScreenShare: (roomId: string) => request<{ share: ScreenShareState }>(`/api/rooms/${encodeURIComponent(roomId)}/screen/start`, { method: 'POST', body: {} }),
  stopScreenShare: (roomId: string) => request<{ ok: boolean }>(`/api/rooms/${encodeURIComponent(roomId)}/screen/stop`, { method: 'POST', body: {} }),
  signalScreenShare: (roomId: string, to: string, type: 'offer' | 'answer' | 'ice', payload: Record<string, unknown>) =>
    request<{ ok: boolean }>(`/api/rooms/${encodeURIComponent(roomId)}/screen/signal`, { method: 'POST', body: { to, type, payload } }),

  recordSession: (session: SessionReport) => request<{ id: string; completed: boolean }>('/api/sessions', { method: 'POST', body: session }),
  leaderboard: () => request<{ entries: LeaderboardEntry[] }>('/api/leaderboard'),
  adminOverview: () => request<AdminOverview>('/api/admin/overview'),
  adminRewards: () => request<{ suggestions: RewardSuggestion[]; history: RewardAction[] }>('/api/admin/rewards'),
  decideReward: (id: number, status: 'approved' | 'rejected' | 'postponed') => request<{ ok: boolean }>(`/api/admin/rewards/${id}/decision`, { method: 'POST', body: { status } }),
  deliverReward: (id: number, note: string) => request<{ ok: boolean }>(`/api/admin/rewards/${id}/delivered`, { method: 'POST', body: { note } }),
  createRewardSuggestion: (userId: string) => request<{ ok: boolean; alreadyPending?: boolean }>('/api/admin/suggestions', { method: 'POST', body: { userId } }),
};

export interface RoomSummary {
  id: string; subject: string; capacity: number; participants: number;
  visibility: 'public' | 'private'; created_at: number;
}
export interface ChatMessage {
  id: number; user_id: string; display_name: string; body: string; at: number;
  client_message_id?: string | null; flagged?: number;
}
export interface PresentUser {
  user_id: string; display_name: string; animal: AnimalId; last_seen: number;
  character: PixelCharacter | null; world: PixelWorld | null;
}
export interface RoomParticipant {
  user_id: string; display_name: string; animal: AnimalId; joined_at: number;
  character: PixelCharacter | null; world: PixelWorld | null;
}
export interface RoomDetails {
  room: { id: string; subject: string; capacity: number; created_at: number; host_id?: string; visibility?: 'public' | 'private' };
  /** Only opted-in display details and cosmetics are shared in a room. */
  participants: RoomParticipant[];
  present: PresentUser[];
  events: { display_name: string; type: 'join' | 'leave'; at: number }[];
}
export interface CatalogItem {
  id: string;
  /** Lifetime completed hours required. Zero means a starter or special item. */
  hours: number;
  for?: CharacterType | 'all';
  rare?: boolean;
  group?: string;
  tier?: string;
  achievements?: string[];
  achievementMode?: 'all' | 'any';
  requirementType?: string;
}

export interface WorldData {
  stats: {
    sessions: number; minutes: number; activeDays: number; streak: number; longestStreak?: number;
    lifetimeMs: number; lifetimeHours: number;
  };
  progress: RewardProgress;
  unlocks: {
    skin: string[]; hair: string[]; hairColor: string[]; outfit: string[]; accessory: string[];
    handheld: string[]; shoes: string[]; bag: string[];
    furniture: string[]; decor: string[]; drink: string[]; snack: string[];
    petOutfit: string[]; petAccessory: string[];
  };
  character: PixelCharacter;
  world: PixelWorld;
  catalog: {
    skin: CatalogItem[]; hair: CatalogItem[]; hairColor: CatalogItem[];
    outfit: CatalogItem[]; accessory: CatalogItem[]; handheld: CatalogItem[];
    shoes: CatalogItem[]; bag: CatalogItem[];
    furniture: CatalogItem[]; decor: CatalogItem[]; drink: CatalogItem[]; snack: CatalogItem[];
    petOutfit: CatalogItem[]; petAccessory: CatalogItem[];
  };
  achievements?: AchievementDetail[];
  journey?: JourneyItem[];
  recentUnlocks?: RecentUnlock[];
}

/** Dedicated "My Journey" payload. */
export interface JourneyData {
  stats: WorldData['stats'];
  progress: RewardProgress;
  achievements: AchievementDetail[];
  journey: JourneyItem[];
  recentUnlocks: RecentUnlock[];
}
export interface ScreenShareState {
  ownerId: string; displayName: string; startedAt: number;
}
export interface ScreenEvent {
  type: 'start' | 'stop' | 'ended';
  ownerId?: string; displayName?: string; at: number;
}
export interface ScreenSignal {
  type: 'offer' | 'answer' | 'ice';
  from: string; to: string; payload: Record<string, unknown>; at: number;
}
export interface SessionReport {
  subject: string; goal: string; plannedStart: number; plannedEnd: number;
  actualStart?: number | null; actualEnd?: number | null; studyMode: string; extensionMinutes: number;
}
export interface FriendRequest {
  id: number; status: string; created_at: number; userId: string; displayName: string;
}
export interface DmThread {
  otherId: string; displayName: string; lastBody: string; lastAt: number | null; unread: number;
}
export interface DirectMessage {
  id: number; sender_id: string; body: string; at: number; read_at: number | null;
}
export interface StudyInvite {
  id: number; subject: string; room_id: string | null; status: string; created_at: number;
  senderId: string; senderName: string;
}
export interface RoomJoinRequest {
  id: number; user_id: string; subject: string; status: string; created_at: number; display_name: string;
}
export interface LeaderboardEntry {
  rank: number; userId: string; displayName: string;
  totalMinutes: number; longestMinutes: number;
  animal: AnimalId; picture: string; character: PixelCharacter | null;
}
export interface RewardSuggestion {
  userId: string; displayName: string; reward: string; reason: string;
  completed: number; activeDays: number; score: number;
}
export interface RewardAction {
  id: number; user_id: string; display_name: string; reward: string; reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'postponed' | 'delivered'; created_at: number;
  decided_at: number | null; delivered_at: number | null; delivery_note: string | null;
}
export interface AdminOverview {
  activeRooms: RoomSummary[];
  members: { room_id: string; display_name: string; joined_at: number; left_at: number | null; subject: string }[];
  events: { room_id: string; display_name: string; type: string; at: number }[];
  stats: Record<string, number>;
  generatedAt: number;
}

/** SSE stream for a group room. Returns a cleanup function. */
export function subscribeToRoom(
  id: string,
  onMessage: (m: ChatMessage) => void,
  onPresence: (e: { type: string; user_id?: string; displayName: string; at: number }) => void,
  onScreen?: (e: ScreenEvent) => void,
  onSignal?: (e: ScreenSignal) => void,
): () => void {
  const source = new EventSource(`/api/rooms/${id}/events`);
  source.addEventListener('message', (event) => {
    try { onMessage(JSON.parse((event as MessageEvent).data) as ChatMessage); } catch { /* ignore malformed */ }
  });
  source.addEventListener('presence', (event) => {
    try { onPresence(JSON.parse((event as MessageEvent).data)); } catch { /* ignore malformed */ }
  });
  if (onScreen) source.addEventListener('screen', (event) => {
    try { onScreen(JSON.parse((event as MessageEvent).data) as ScreenEvent); } catch { /* ignore malformed */ }
  });
  if (onSignal) source.addEventListener('screen-signal', (event) => {
    try { onSignal(JSON.parse((event as MessageEvent).data) as ScreenSignal); } catch { /* ignore malformed */ }
  });
  return () => source.close();
}

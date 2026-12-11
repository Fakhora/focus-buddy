// Friends, follows, direct messages, study invites and notifications.
// Every endpoint is ownership-checked on the server; the browser never sends
// another user's private data or decides who may read it.
import { db, normalizeUsername, now, transaction } from '../db.js';
import { uuid } from '../auth.js';
import {
  ANIMAL_IDS, CHARACTER_TYPES, DRINK_IDS, SNACK_IDS, THEME_PALETTES, PIXEL_CATALOG, achievementsFor,
  achievementDetailsFor, characterFor, claimedKeysFor, cleanCosmetics, completedStats, earnedAchievementIds,
  grantPersonalizationChoices, hasSavedPersonalization, journeyFor, outfitFitsType, petFor, recentUnlocksFor,
  rewardProgress, settingsFor, unlocksFor, worldFor,
} from '../profile-data.js';
import { notifyUser } from '../notifications.js';
import { clientKey, fail, intInRange, json, rateLimit, readBody, text } from '../util.js';

const normalize = (value) => text(value, 80).replace(/\s+/g, ' ').toLowerCase();
const exists = (id) => !!id && !!db.prepare('SELECT 1 FROM users WHERE id = ?').get(id);
const findUser = (identifier) => {
  const key = String(identifier || '').trim();
  if (key.startsWith('@')) {
    const handle = normalizeUsername(key);
    return handle ? db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(handle) : null;
  }
  return db.prepare('SELECT * FROM users WHERE id = ?').get(key);
};
const blockedBetween = (a, b) => !!db.prepare(`SELECT 1 FROM blocks
  WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1`).get(a, b, b, a);
const areFriends = (a, b) => {
  const [low, high] = a < b ? [a, b] : [b, a];
  return !!db.prepare('SELECT 1 FROM friendships WHERE user_id = ? AND friend_id = ?').get(low, high);
};
const isFollower = (followerId, followedId) =>
  !!db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND followed_id = ?').get(followerId, followedId);

function publicUser(row, viewerId) {
  let profile = {};
  try { profile = row.profile_json ? JSON.parse(row.profile_json) : {}; } catch { /* ignore */ }
  const settings = settingsFor(row.id);
  const presence = db.prepare('SELECT subject, last_seen, visible FROM presence WHERE user_id = ?').get(row.id);
  const isFollowing = viewerId ? !!db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND followed_id = ?').get(viewerId, row.id) : false;
  const followsYou = viewerId ? !!db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND followed_id = ?').get(row.id, viewerId) : false;
  // Search cards and public profiles share this projection. A study subject is
  // only ever shown when its owner explicitly opted in; the raw column never
  // leaves the server otherwise.
  const subject = settings.subjectVisibility === true ? row.current_subject || '' : '';
  return {
    id: row.id,
    username: row.username || profile.username || '',
    displayName: row.display_name,
    // University is the one academic field in the deliberately small preview.
    // Department, bio, totals and achievements stay behind the detail gate.
    university: text(profile.university, 60),
    college: settings.collegeVisible === true ? (profile.college || 'other') : '',
    subject,
    online: !!presence?.visible && now() - presence.last_seen < 2 * 60_000,
    studyingWith: viewerId && presence?.visible && subject ? presence.subject || '' : '',
    isFollowing,
    followsYou,
    isFriend: viewerId ? areFriends(viewerId, row.id) : false,
    followRequested: viewerId ? !!db.prepare("SELECT 1 FROM follow_requests WHERE requester_id = ? AND target_id = ? AND status = 'pending'").get(viewerId, row.id) : false,
    isBlockedByMe: viewerId ? !!db.prepare('SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?').get(viewerId, row.id) : false,
    blockedMe: viewerId ? !!db.prepare('SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?').get(row.id, viewerId) : false,
  };
}

function isPrivateProfile(row) {
  const settings = settingsFor(row.id);
  return settings.discoverable !== true;
}

/**
 * A block hides every public field in both directions, but the person who
 * placed the block still needs a way to undo it after a refresh or in another
 * tab. This response carries only the two block flags and no profile data.
 */
function blockedProfileState(row, viewer) {
  if (!row || !viewer || row.id === viewer.id) return null;
  const isBlockedByMe = !!db.prepare('SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?').get(viewer.id, row.id);
  const blockedMe = !!db.prepare('SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?').get(row.id, viewer.id);
  if (!isBlockedByMe && !blockedMe) return null;
  return {
    id: row.id,
    username: '', displayName: '', university: '', college: '', department: '', subject: '',
    online: false, studyingWith: '', isFriend: false,
    isFollowing: false, followsYou: false, followRequested: false,
    animal: 'cat', picture: '', bio: '', character: null, world: null,
    followers: 0, following: 0, stats: null, achievements: [], badges: [], highlights: [],
    isPrivate: false, detailsUnlocked: false, isBlockedByMe, blockedMe,
  };
}

/**
 * A private account unlocks details only for an accepted follower. A pending,
 * declined or cancelled request never grants access, and neither does simply
 * studying the same subject. Blocks hide everything in both directions.
 */
function canViewDetails(row, viewer) {
  if (!row || row.id === viewer.id) return true;
  if (blockedBetween(viewer.id, row.id)) return false;
  if (!isPrivateProfile(row)) return true;
  return isFollower(viewer.id, row.id);
}

/**
 * The limited preview is returned with 200 for any non-blocked visitor. It
 * carries no bio, department, totals, badges, highlights, subject or pixel
 * character, so an unauthorised API caller cannot recover hidden fields.
 */
function privatePreview(row, viewer) {
  const settings = settingsFor(row.id);
  let profile = {};
  try { profile = row.profile_json ? JSON.parse(row.profile_json) : {}; } catch { /* ignore */ }
  const animal = ANIMAL_IDS.includes(settings.companionAnimal) ? settings.companionAnimal : 'cat';
  const unlocks = unlocksFor(row.id);
  return {
    ...publicUser(row, viewer.id),
    // The preview deliberately omits the handle and live presence as well as
    // every locked detail. Only the two approved portrait options are allowed.
    username: '',
    online: false,
    animal,
    picture: settings.profilePictureVisible === true && typeof profile.profilePicture === 'string' ? profile.profilePicture : '',
    character: settings.cosmeticsVisible === true ? characterFor(settings, unlocks) : null,
    bio: '', college: '', department: '', subject: '', studyingWith: '',
    world: null,
    followers: 0, following: 0,
    stats: null, achievements: [], badges: [], highlights: [],
    isPrivate: true, detailsUnlocked: false,
  };
}

/** Aggregated, user-approved study totals only; never notes or session details. */
function publicProfile(row, viewer) {
  const settings = settingsFor(row.id);
  let profile = {};
  try { profile = row.profile_json ? JSON.parse(row.profile_json) : {}; } catch { /* ignore */ }
  const animal = ANIMAL_IDS.includes(settings.companionAnimal) ? settings.companionAnimal : 'cat';
  const stats = settings.profileStatsVisible === true ? completedStats(row.id) : null;
  const unlocks = unlocksFor(row.id);
  const achievements = settings.badgesVisible === true && stats ? achievementsFor(stats) : [];
  const highlights = settings.highlightsVisible === true && stats ? [
    { id: 'hours', label: `${Math.floor(stats.minutes / 60)}h ${stats.minutes % 60}m`, caption: 'active study time' },
    { id: 'sessions', label: String(stats.sessions), caption: 'completed sessions' },
    { id: 'streak', label: String(stats.streak), caption: 'day streak' },
    { id: 'best-day', label: `${stats.bestWeekDayMinutes}m`, caption: 'best study day' },
  ] : [];
  return {
    ...publicUser(row, viewer.id),
    animal,
    picture: settings.profilePictureVisible === true && typeof profile.profilePicture === 'string' ? profile.profilePicture : '',
    bio: settings.bioVisible === true ? text(profile.bio, 200) : '',
    college: settings.collegeVisible === true ? (profile.college || 'other') : '',
    department: settings.departmentVisible === true ? (profile.department || '') : '',
    character: settings.cosmeticsVisible === true ? characterFor(settings, unlocks) : null,
    world: settings.cosmeticsVisible === true ? worldFor(settings, unlocks) : null,
    followers: db.prepare('SELECT COUNT(*) AS n FROM follows WHERE followed_id = ?').get(row.id).n,
    following: db.prepare('SELECT COUNT(*) AS n FROM follows WHERE follower_id = ?').get(row.id).n,
    stats: stats ? {
      sessions: stats.sessions, minutes: stats.minutes, activeDays: stats.activeDays,
      weekSessions: stats.weekSessions, weekMinutes: stats.weekMinutes, streak: stats.streak,
      lifetimeHours: stats.lifetimeHours,
    } : null,
    achievements: achievements.map((item) => item.label),
    /** Kept for older clients; both arrays come from the same real-session data. */
    badges: achievements.map((item) => item.label),
    highlights,
    isPrivate: isPrivateProfile(row),
    detailsUnlocked: true,
  };
}

/** Accepted study invites open one authorised, subject-matched group room. */
function sharedRoomForInvite(invite) {
  let roomId = invite.room_id;
  const existing = roomId ? db.prepare('SELECT id, subject FROM rooms WHERE id = ? AND closed_at IS NULL').get(roomId) : null;
  if (!existing || existing.subject !== invite.subject) {
    roomId = uuid();
    db.prepare("INSERT INTO rooms (id, subject, host_id, capacity, visibility, created_at) VALUES (?, ?, ?, 2, 'private', ?)")
      .run(roomId, invite.subject, invite.sender_id, now());
  }
  db.prepare('UPDATE users SET current_subject = ? WHERE id IN (?, ?)').run(invite.subject, invite.sender_id, invite.recipient_id);
  for (const userId of [invite.sender_id, invite.recipient_id]) {
    const person = db.prepare('SELECT display_name, anonymous_in_rooms FROM users WHERE id = ?').get(userId);
    if (!person) continue;
    const name = person.anonymous_in_rooms ? 'Buddy' : person.display_name;
    db.prepare(`INSERT INTO room_members (room_id, user_id, display_name, joined_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(room_id, user_id) DO UPDATE SET left_at = NULL`)
      .run(roomId, userId, name, now());
  }
  return roomId;
}

function threadFor(a, b) {
  const [userA, userB] = a < b ? [a, b] : [b, a];
  db.prepare('INSERT OR IGNORE INTO dm_threads (id, user_a, user_b, created_at) VALUES (?, ?, ?, ?)')
    .run(`${userA}:${userB}`, userA, userB, now());
  return `${userA}:${userB}`;
}

export async function handleSocial(req, res, path, user) {
  const method = req.method || 'GET';
  if (!user) return false;

  // ---------------------------------------------------------------- preferences
  if (path === '/api/me/preferences' && method === 'GET') {
    let profile = {};
    let settings = {};
    let revision = 0;
    try {
      const row = db.prepare('SELECT profile_json, settings_json, preferences_rev FROM users WHERE id = ?').get(user.id);
      profile = row?.profile_json ? JSON.parse(row.profile_json) : {};
      settings = row?.settings_json ? JSON.parse(row.settings_json) : {};
      revision = row?.preferences_rev ?? 0;
      // Legacy accounts with saved choices have already personalised; only
      // the marker is added in the response, never written behind their back.
      if (hasSavedPersonalization(settings)) settings = { ...settings, personalizationChosen: true };
    } catch { /* keep defaults */ }
    return json(res, 200, { profile, settings, revision });
  }

  if (path === '/api/me/preferences' && method === 'PUT') {
    let body;
    // Profile pictures are resized in the browser to a small data URL; this
    // route needs a larger cap than the default 32 KB JSON body.
    try { body = await readBody(req, 96 * 1024); } catch (e) { return fail(res, 400, e.message); }
    // A stale tab must never overwrite newer preferences. Older clients omit
    // this field and keep working; new clients get a conflict instead.
    if (body.revision !== undefined) {
      const current = db.prepare('SELECT preferences_rev FROM users WHERE id = ?').get(user.id);
      const expected = Number(body.revision);
      if (!Number.isInteger(expected) || expected !== (current?.preferences_rev ?? 0)) {
        return fail(res, 409, 'Your preferences changed in another tab. Reload before saving.');
      }
    }
    // A strict whitelist prevents role, email, password and ownership changes.
    // Academic and picture fields are private profile data; they are never
    // included in public room payloads.
    const profileKeys = [
      'username', 'bio', 'displayName', 'fullName', 'optionalRealName', 'university', 'department', 'academicYear',
      'profilePicture', 'preferredTitle', 'college', 'customCollege', 'address', 'addressStyle',
      'language', 'personality', 'nicknamesEnabled', 'avatarColor',
    ];
    const settingKeys = [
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
    ];
    const pick = (source, keys) => Object.fromEntries(keys.filter((key) => source && Object.prototype.hasOwnProperty.call(source, key)).map((key) => [key, source[key]]));
    const cleanProfile = pick(body.profile, profileKeys);
    const cleanSettings = pick(body.settings, settingKeys);
    const choices = {
      college: ['engineering', 'medicine', 'dentistry', 'pharmacy', 'computer_science', 'science', 'commerce', 'business', 'other'],
      address: ['masculine', 'feminine', 'neutral'],
      addressStyle: ['auto', 'nickname', 'title', 'firstName', 'off'],
      language: ['en', 'ar'],
      personality: ['quiet', 'funny', 'adaptive'],
      companionAnimal: ANIMAL_IDS,
      characterType: ['', ...CHARACTER_TYPES],
      drink: DRINK_IDS,
      snack: SNACK_IDS,
      personalizationChosen: [true, false],
      jokeLevel: ['off', 'reduced', 'normal'],
      memeLevel: ['off', 'reduced', 'normal'],
      batteryMode: ['performance', 'balanced', 'battery'],
      theme: ['light', 'dark', 'system'],
      themePalette: THEME_PALETTES,
      currentMood: ['none', 'happy', 'okay', 'sad', 'tired', 'anxious', 'sleepy', 'strong'],
    };
    for (const [key, allowed] of Object.entries(choices)) {
      const source = key in cleanProfile ? cleanProfile : cleanSettings;
      if (source[key] !== undefined && !allowed.includes(source[key])) return fail(res, 400, `Invalid ${key}.`);
    }
    const cosmeticIds = (list) => list.map((item) => (typeof item === 'string' ? item : item.id));
    const cosmetics = {
      pixelSkin: cosmeticIds(PIXEL_CATALOG.skin), pixelHair: cosmeticIds(PIXEL_CATALOG.hair),
      pixelHairColor: cosmeticIds(PIXEL_CATALOG.hairColor),
      pixelOutfit: cosmeticIds(PIXEL_CATALOG.outfit), pixelAccessory: cosmeticIds(PIXEL_CATALOG.accessory),
      pixelHandheld: cosmeticIds(PIXEL_CATALOG.handheld),
      pixelShoes: cosmeticIds(PIXEL_CATALOG.shoes), pixelBag: cosmeticIds(PIXEL_CATALOG.bag),
      worldFurniture: cosmeticIds(PIXEL_CATALOG.furniture), worldDecor: cosmeticIds(PIXEL_CATALOG.decor),
      petOutfit: cosmeticIds(PIXEL_CATALOG.petOutfit), petAccessory: cosmeticIds(PIXEL_CATALOG.petAccessory),
    };
    for (const [key, allowed] of Object.entries(cosmetics)) {
      if (cleanSettings[key] !== undefined && !allowed.includes(cleanSettings[key])) return fail(res, 400, `Invalid ${key}.`);
    }
    const previousSettings = settingsFor(user.id);
    // A direct outfit change must fit the explicit character type. Changing
    // only the type is still allowed to leave the old outfit saved, so it can
    // return intact when the person switches back.
    if (cleanSettings.pixelOutfit !== undefined) {
      const effectiveType = cleanSettings.characterType !== undefined
        ? cleanSettings.characterType
        : previousSettings.characterType;
      if (!outfitFitsType(cleanSettings.pixelOutfit, effectiveType)) {
        return fail(res, 400, 'That outfit is not available for this character.');
      }
    }
    Object.assign(cleanSettings, cleanCosmetics(
      { ...previousSettings, ...cleanSettings }, unlocksFor(user.id), previousSettings,
    ));
    let normalizedHandle = null;
    if (cleanProfile.username !== undefined) {
      normalizedHandle = normalizeUsername(cleanProfile.username);
      if (!normalizedHandle) return fail(res, 400, 'Choose a handle of 3–24 letters, numbers, dots or underscores.');
      if (db.prepare('SELECT 1 FROM users WHERE username = ? COLLATE NOCASE AND id <> ?').get(normalizedHandle, user.id)) {
        return fail(res, 409, 'That handle is already taken.');
      }
      cleanProfile.username = normalizedHandle;
    }
    for (const key of ['fullName', 'optionalRealName', 'university', 'department', 'academicYear', 'preferredTitle', 'customCollege']) {
      if (cleanProfile[key] !== undefined) cleanProfile[key] = text(cleanProfile[key], 60);
    }
    if (cleanProfile.bio !== undefined) cleanProfile.bio = text(cleanProfile.bio, 200);
    if (cleanProfile.profilePicture !== undefined) {
      const picture = typeof cleanProfile.profilePicture === 'string' ? cleanProfile.profilePicture : '';
      if (picture && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(picture) || picture.length > 24_000)) {
        return fail(res, 400, 'Invalid profile picture.');
      }
      cleanProfile.profilePicture = picture;
    }
    for (const key of ['nicknamesEnabled', 'voiceEnabled', 'quietMode', 'cameraEnabledPreference', 'handTrackingEnabled',
      'communityVisibility', 'subjectVisibility', 'startTimeVisibility', 'onlineVisible', 'leaderboardVisible',
      'discoverable', 'teaAnimationsEnabled', 'teaQuietMode', 'reducedMotion', 'companionIdleAnimationsEnabled',
      'ambientAnimationsEnabled',
      'soundEffects', 'celebrationSound', 'encouragementEnabled', 'profileStatsVisible', 'collegeVisible',
      'departmentVisible', 'profilePictureVisible', 'badgesVisible', 'bioVisible', 'highlightsVisible',
      'cosmeticsVisible', 'notifyFriendRequests', 'notifyDms', 'notifyInvites', 'notifyGroupUpdates',
      'notifyFollowRequests']) {
      if (cleanProfile[key] !== undefined) cleanProfile[key] = !!cleanProfile[key];
      if (cleanSettings[key] !== undefined) cleanSettings[key] = !!cleanSettings[key];
    }
    if (cleanSettings.personalizationChosen !== undefined) cleanSettings.personalizationChosen = !!cleanSettings.personalizationChosen;
    if (cleanSettings.celebrationVolume !== undefined) {
      const volume = Number(cleanSettings.celebrationVolume);
      cleanSettings.celebrationVolume = Number.isFinite(volume) ? Math.max(0, Math.min(100, Math.round(volume))) : 55;
    }
    if (cleanProfile.displayName !== undefined) {
      cleanProfile.displayName = text(cleanProfile.displayName, 40);
      if (!cleanProfile.displayName) return fail(res, 400, 'Display name cannot be empty.');
      db.prepare('UPDATE users SET display_name = ? WHERE id = ?').run(cleanProfile.displayName, user.id);
    }
    if (cleanSettings.communityVisibility !== undefined) {
      db.prepare('UPDATE users SET anonymous_in_rooms = ? WHERE id = ?').run(cleanSettings.communityVisibility ? 0 : 1, user.id);
    }
    if (cleanSettings.leaderboardVisible !== undefined) {
      db.prepare('UPDATE users SET leaderboard_visible = ? WHERE id = ?').run(cleanSettings.leaderboardVisible ? 1 : 0, user.id);
    }
    if (cleanSettings.discoverable !== undefined) {
      db.prepare('UPDATE users SET discoverable = ? WHERE id = ?').run(cleanSettings.discoverable ? 1 : 0, user.id);
    }
    if (cleanSettings.onlineVisible !== undefined || cleanSettings.communityVisibility !== undefined) {
      const visible = cleanSettings.onlineVisible ?? cleanSettings.communityVisibility;
      db.prepare('UPDATE presence SET visible = ? WHERE user_id = ?').run(visible ? 1 : 0, user.id);
    }
    transaction(() => {
      const current = db.prepare('SELECT profile_json, settings_json FROM users WHERE id = ?').get(user.id);
      let savedProfile = {};
      let savedSettings = {};
      try { savedProfile = current.profile_json ? JSON.parse(current.profile_json) : {}; } catch { /* ignore */ }
      try { savedSettings = current.settings_json ? JSON.parse(current.settings_json) : {}; } catch { /* ignore */ }
      db.prepare('UPDATE users SET profile_json = ?, settings_json = ?, username = COALESCE(?, username), preferences_rev = preferences_rev + 1 WHERE id = ?')
        .run(JSON.stringify({ ...savedProfile, ...cleanProfile }), JSON.stringify({ ...savedSettings, ...cleanSettings }), normalizedHandle, user.id);
    });
    const revision = db.prepare('SELECT preferences_rev FROM users WHERE id = ?').get(user.id)?.preferences_rev ?? 0;
    return json(res, 200, { ok: true, revision });
  }

  // A dedicated read for "My Account". It is deliberately scoped to the
  // signed-in row: no target id is accepted, so another profile can never be
  // read or edited through this route. Email, notes and session details are
  // omitted; only the owner's chosen profile data and server-owned aggregates
  // are returned.
  if (path === '/api/me/account' && method === 'GET') {
    const row = db.prepare('SELECT id, username, display_name, profile_json, onboarded, created_at FROM users WHERE id = ?').get(user.id);
    if (!row) return fail(res, 404, 'Account not found.');
    let profile = {};
    try { profile = row.profile_json ? JSON.parse(row.profile_json) : {}; } catch { /* keep defaults */ }
    const stats = completedStats(user.id);
    return json(res, 200, {
      account: {
        userId: row.id,
        username: row.username || profile.username || '',
        displayName: row.display_name,
        bio: text(profile.bio, 200),
        fullName: text(profile.fullName, 60),
        optionalRealName: text(profile.optionalRealName, 60),
        university: text(profile.university, 60),
        department: text(profile.department, 60),
        academicYear: text(profile.academicYear, 60),
        profilePicture: typeof profile.profilePicture === 'string' ? profile.profilePicture : '',
        preferredTitle: text(profile.preferredTitle, 60),
        college: profile.college || 'other',
        customCollege: text(profile.customCollege, 60),
        address: profile.address || 'neutral',
        addressStyle: profile.addressStyle || 'auto',
        language: profile.language || 'ar',
        personality: profile.personality || 'adaptive',
        nicknamesEnabled: profile.nicknamesEnabled !== false,
        avatarColor: profile.avatarColor || '#0E5B5A',
        onboarded: !!row.onboarded,
        createdAt: row.created_at,
        stats: {
          sessions: stats.sessions, minutes: stats.minutes, activeDays: stats.activeDays,
          weekSessions: stats.weekSessions, weekMinutes: stats.weekMinutes, streak: stats.streak,
          lifetimeHours: stats.lifetimeHours,
        },
        achievements: achievementsFor(stats).map((item) => item.label),
        achievementDetails: achievementDetailsFor(user.id, stats),
        progress: rewardProgress(stats, {
          claimed: claimedKeysFor(user.id),
          achievements: earnedAchievementIds(user.id, stats),
        }),
      },
    });
  }

  // Cosmetic unlocks are computed from completed sessions only. The browser
  // never decides what is unlocked, and nothing here includes private details.
  if (path === '/api/me/world' && method === 'GET') {
    const settings = settingsFor(user.id);
    const stats = completedStats(user.id);
    // unlocksFor() also persists any newly earned achievement/reward rows.
    const unlocks = unlocksFor(user.id);
    const claimed = claimedKeysFor(user.id);
    const earned = earnedAchievementIds(user.id, stats);
    return json(res, 200, {
      stats: {
        sessions: stats.sessions, minutes: stats.minutes,
        activeDays: stats.activeDays, streak: stats.streak, longestStreak: stats.longestStreak,
        lifetimeMs: stats.lifetimeMs, lifetimeHours: stats.lifetimeHours,
      },
      progress: rewardProgress(stats, { claimed, achievements: earned }),
      unlocks,
      character: characterFor(settings, unlocks),
      world: worldFor(settings, unlocks),
      catalog: PIXEL_CATALOG,
      achievements: achievementDetailsFor(user.id, stats),
      journey: journeyFor(user.id, stats),
      recentUnlocks: recentUnlocksFor(user.id),
    });
  }

  // The dedicated "My Journey" overview. It reads the same server-owned
  // catalogue as completion, so a crafted browser cannot invent a reward.
  if (path === '/api/me/progress' && method === 'GET') {
    const stats = completedStats(user.id);
    unlocksFor(user.id);
    const claimed = claimedKeysFor(user.id);
    const earned = earnedAchievementIds(user.id, stats);
    return json(res, 200, {
      stats: {
        sessions: stats.sessions, minutes: stats.minutes,
        activeDays: stats.activeDays, streak: stats.streak, longestStreak: stats.longestStreak,
        lifetimeMs: stats.lifetimeMs, lifetimeHours: stats.lifetimeHours,
      },
      progress: rewardProgress(stats, { claimed, achievements: earned }),
      achievements: achievementDetailsFor(user.id, stats),
      journey: journeyFor(user.id, stats),
      recentUnlocks: recentUnlocksFor(user.id),
    });
  }

  // ------------------------------------------------------------------- discovery
  const publicProfileRoute = path.match(/^\/api\/users\/([^/]+)\/profile$/);
  if (publicProfileRoute && method === 'GET') {
    const target = findUser(publicProfileRoute[1]);
    if (!target) return fail(res, 404, 'User not found.');
    const blockState = blockedProfileState(target, user);
    if (blockState) return json(res, 200, { profile: blockState });
    // A private profile still has a public preview so visitors can find the
    // account and send a follow request. Only the detail projection is gated.
    const profile = canViewDetails(target, user)
      ? publicProfile(target, user)
      : privatePreview(target, user);
    return json(res, 200, { profile });
  }
  if (path.startsWith('/api/users/search') && method === 'GET') {
    const query = normalize(new URL(req.url, 'http://localhost').searchParams.get('q'));
    const rows = db.prepare(`SELECT u.id, u.username, u.display_name, u.current_subject, u.profile_json, u.discoverable,
      (SELECT COUNT(*) FROM friendships f WHERE (f.user_id = ? AND f.friend_id = u.id) OR (f.user_id = u.id AND f.friend_id = ?)) AS isFriend
      FROM users u WHERE u.id <> ? ORDER BY isFriend DESC, u.display_name LIMIT 50`).all(user.id, user.id, user.id);
    const blocked = new Set(db.prepare('SELECT blocked_id FROM blocks WHERE blocker_id = ?').all(user.id).map((r) => r.blocked_id));
    const visible = rows.filter((row) => !blocked.has(row.id) && (row.discoverable || row.isFriend))
      .map((row) => ({ ...publicUser(row, user.id), isFriend: !!row.isFriend }))
      .filter((row) => !query || row.displayName.toLowerCase().includes(query) || row.subject.toLowerCase().includes(query) || row.username.includes(query.replace(/^@/, '')));
    return json(res, 200, { users: visible });
  }

  // ---------------------------------------------------------------------- follows
  if (path === '/api/follows' && method === 'GET') {
    const following = db.prepare('SELECT u.id, u.username, u.display_name FROM follows f JOIN users u ON u.id = f.followed_id WHERE f.follower_id = ?').all(user.id);
    const followers = db.prepare('SELECT u.id, u.username, u.display_name FROM follows f JOIN users u ON u.id = f.follower_id WHERE f.followed_id = ?').all(user.id);
    return json(res, 200, { following, followers });
  }
  if (path === '/api/follows' && method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const target = text(body.userId, 80);
    if (!exists(target) || target === user.id) return fail(res, 400, 'Choose another account.');
    if (blockedBetween(user.id, target)) return fail(res, 403, 'This account is not available.');
    const targetRow = db.prepare('SELECT * FROM users WHERE id = ?').get(target);
    const already = db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND followed_id = ?').get(user.id, target);
    if (already) return json(res, 200, { ok: true, alreadyFollowing: true });
    // A private profile always asks first; nothing is followed or unlocked
    // until the owner accepts, including for friends and same-subject members.
    if (isPrivateProfile(targetRow)) {
      const pending = db.prepare("SELECT 1 FROM follow_requests WHERE requester_id = ? AND target_id = ? AND status = 'pending'").get(user.id, target);
      if (!pending) {
        db.prepare('INSERT INTO follow_requests (requester_id, target_id, created_at) VALUES (?, ?, ?)').run(user.id, target, now());
        notifyUser({
          userId: target, type: 'follow_request', actorId: user.id, title: 'طلب متابعة جديد',
          body: `طلب متابعة جديد من ${user.displayName}.`, href: '/community?tab=people',
          dedupeKey: `follow-request:${user.id}:${target}`,
        });
      }
      return json(res, 200, { ok: true, requested: true, alreadyPending: !!pending });
    }
    db.prepare('INSERT OR IGNORE INTO follows (follower_id, followed_id, created_at) VALUES (?, ?, ?)').run(user.id, target, now());
    return json(res, 200, { ok: true, requested: false });
  }
  if (path === '/api/follows' && method === 'DELETE') {
    const target = text(new URL(req.url, 'http://localhost').searchParams.get('userId'), 80);
    db.prepare('DELETE FROM follows WHERE follower_id = ? AND followed_id = ?').run(user.id, target);
    db.prepare("UPDATE follow_requests SET status = 'cancelled', responded_at = ? WHERE requester_id = ? AND target_id = ? AND status = 'pending'").run(now(), user.id, target);
    return json(res, 200, { ok: true });
  }
  if (path === '/api/follows/requests' && method === 'GET') {
    const incoming = db.prepare(`SELECT r.id, r.status, r.created_at, u.id AS userId, u.username, u.display_name AS displayName
      FROM follow_requests r JOIN users u ON u.id = r.requester_id
      WHERE r.target_id = ? AND r.status = 'pending' ORDER BY r.id DESC`).all(user.id);
    const outgoing = db.prepare(`SELECT r.id, r.status, r.created_at, u.id AS userId, u.username, u.display_name AS displayName
      FROM follow_requests r JOIN users u ON u.id = r.target_id
      WHERE r.requester_id = ? AND r.status = 'pending' ORDER BY r.id DESC`).all(user.id);
    return json(res, 200, { incoming, outgoing });
  }
  const followDecision = path.match(/^\/api\/follows\/requests\/(\d+)\/(accept|decline|cancel)$/);
  if (followDecision && method === 'POST') {
    const id = Number(followDecision[1]);
    const decision = followDecision[2];
    const requestRow = db.prepare("SELECT * FROM follow_requests WHERE id = ? AND status = 'pending'").get(id);
    if (!requestRow) return fail(res, 404, 'Follow request not found.');
    if (decision === 'cancel') {
      if (requestRow.requester_id !== user.id) return fail(res, 403, 'Only the requester can cancel.');
      db.prepare("UPDATE follow_requests SET status = 'cancelled', responded_at = ? WHERE id = ?").run(now(), id);
      return json(res, 200, { ok: true, status: 'cancelled' });
    }
    if (requestRow.target_id !== user.id) return fail(res, 403, 'Only the profile owner can decide.');
    if (blockedBetween(requestRow.requester_id, user.id)) return fail(res, 403, 'This account is not available.');
    const accepted = decision === 'accept';
    transaction(() => {
      db.prepare('UPDATE follow_requests SET status = ?, responded_at = ? WHERE id = ?').run(accepted ? 'accepted' : 'declined', now(), id);
      if (accepted) db.prepare('INSERT OR IGNORE INTO follows (follower_id, followed_id, created_at) VALUES (?, ?, ?)').run(requestRow.requester_id, requestRow.target_id, now());
    });
    if (accepted) notifyUser({
      userId: requestRow.requester_id, type: 'follow_accepted', actorId: user.id, title: 'اتقبل طلب المتابعة',
      body: `تم قبول طلب المتابعة من ${user.displayName}.`, href: `/users/${encodeURIComponent(user.id)}`,
      dedupeKey: `follow-accepted:${id}`,
    });
    return json(res, 200, { ok: true, status: accepted ? 'accepted' : 'declined' });
  }

  // --------------------------------------------------------------- friend requests
  if (path === '/api/friends/requests' && method === 'GET') {
    const incoming = db.prepare(`SELECT r.id, r.status, r.created_at, u.id AS userId, u.username, u.display_name AS displayName
      FROM friend_requests r JOIN users u ON u.id = r.sender_id
      WHERE r.recipient_id = ? AND r.status = 'pending' ORDER BY r.id DESC`).all(user.id);
    const outgoing = db.prepare(`SELECT r.id, r.status, r.created_at, u.id AS userId, u.username, u.display_name AS displayName
      FROM friend_requests r JOIN users u ON u.id = r.recipient_id
      WHERE r.sender_id = ? AND r.status = 'pending' ORDER BY r.id DESC`).all(user.id);
    return json(res, 200, { incoming, outgoing });
  }
  if (path === '/api/friends/request' && method === 'POST') {
    if (!rateLimit(`${clientKey(req, 'friend-request')}:${user.id}`, 15, 60_000)) return fail(res, 429, 'Too many requests. Slow down.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const target = text(body.userId, 80);
    if (!exists(target) || target === user.id) return fail(res, 400, 'Choose another account.');
    if (blockedBetween(user.id, target)) return fail(res, 403, 'This account is not available.');
    if (areFriends(user.id, target)) return fail(res, 409, 'You are already friends.');
    const pending = db.prepare("SELECT 1 FROM friend_requests WHERE sender_id = ? AND recipient_id = ? AND status = 'pending'").get(user.id, target);
    if (pending) return json(res, 200, { ok: true, alreadyPending: true });
    db.prepare('INSERT INTO friend_requests (sender_id, recipient_id, created_at) VALUES (?, ?, ?)').run(user.id, target, now());
    notifyUser({
      userId: target, type: 'friend_request', actorId: user.id, title: 'طلب صداقة جديد',
      body: `طلب صداقة جديد من ${user.displayName}.`, href: '/community?tab=friends',
      dedupeKey: `friend-request:${user.id}:${target}`,
    });
    return json(res, 201, { ok: true });
  }
  const friendDecision = path.match(/^\/api\/friends\/request\/(\d+)\/(accept|decline)$/);
  if (friendDecision && method === 'POST') {
    const id = Number(friendDecision[1]);
    const requestRow = db.prepare("SELECT * FROM friend_requests WHERE id = ? AND recipient_id = ? AND status = 'pending'").get(id, user.id);
    if (!requestRow) return fail(res, 404, 'Request not found.');
    const accept = friendDecision[2] === 'accept';
    transaction(() => {
      db.prepare('UPDATE friend_requests SET status = ?, responded_at = ? WHERE id = ?').run(accept ? 'accepted' : 'declined', now(), id);
      if (accept) {
        const [low, high] = user.id < requestRow.sender_id ? [user.id, requestRow.sender_id] : [requestRow.sender_id, user.id];
        db.prepare('INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)').run(low, high, now());
      }
    });
    if (accept) notifyUser({
      userId: requestRow.sender_id, type: 'friend_accepted', actorId: user.id, title: 'اتقبل طلب الصداقة',
      body: `تم قبول طلب الصداقة الخاص بك بواسطة ${user.displayName}.`, href: '/community?tab=friends',
      dedupeKey: `friend-accepted:${requestRow.id}`,
    });
    return json(res, 200, { ok: true, accepted: accept });
  }

  if (path === '/api/friends' && method === 'GET') {
    const rows = db.prepare(`SELECT u.id, u.username, u.display_name, u.current_subject, u.profile_json
      FROM friendships f JOIN users u ON u.id = CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END
      WHERE f.user_id = ? OR f.friend_id = ? ORDER BY u.display_name`).all(user.id, user.id, user.id);
    return json(res, 200, { friends: rows.filter((row) => !blockedBetween(user.id, row.id)).map((row) => publicUser(row, user.id)) });
  }
  if (path.startsWith('/api/friends/') && method === 'DELETE') {
    const target = path.split('/').pop();
    const [low, high] = user.id < target ? [user.id, target] : [target, user.id];
    db.prepare('DELETE FROM friendships WHERE user_id = ? AND friend_id = ?').run(low, high);
    return json(res, 200, { ok: true });
  }

  // ---------------------------------------------------------------------- direct messages
  if (path === '/api/dm/messages' && method === 'GET') {
    const target = text(new URL(req.url, 'http://localhost').searchParams.get('with'), 80);
    if (!exists(target)) return fail(res, 404, 'User not found.');
    if (!areFriends(user.id, target)) return fail(res, 403, 'Only accepted friends can message each other.');
    if (blockedBetween(user.id, target)) return fail(res, 403, 'This account is not available.');
    const threadId = threadFor(user.id, target);
    const rows = db.prepare('SELECT id, sender_id, body, at, read_at FROM dm_messages WHERE thread_id = ? ORDER BY id DESC LIMIT 100').all(threadId);
    db.prepare('UPDATE dm_messages SET read_at = ? WHERE thread_id = ? AND sender_id = ? AND read_at IS NULL').run(now(), threadId, target);
    return json(res, 200, { messages: rows.reverse() });
  }
  if (path === '/api/dm/messages' && method === 'POST') {
    if (!rateLimit(`${clientKey(req, 'dm')}:${user.id}`, 20, 30_000)) return fail(res, 429, 'Too many messages. Slow down.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const target = text(body.userId, 80);
    const message = text(body.body, 500);
    if (!exists(target)) return fail(res, 404, 'User not found.');
    if (!areFriends(user.id, target)) return fail(res, 403, 'Only accepted friends can message each other.');
    if (blockedBetween(user.id, target)) return fail(res, 403, 'This account is not available.');
    if (!message) return fail(res, 400, 'Write a short message first.');
    const threadId = threadFor(user.id, target);
    const at = now();
    const info = db.prepare('INSERT INTO dm_messages (thread_id, sender_id, body, at) VALUES (?, ?, ?, ?)').run(threadId, user.id, message, at);
    notifyUser({
      userId: target, type: 'dm', actorId: user.id, title: `رسالة من ${user.displayName}`,
      body: message.slice(0, 120), href: `/community?tab=dm&with=${encodeURIComponent(user.id)}`,
      dedupeKey: `dm:${Number(info.lastInsertRowid)}`,
    });
    return json(res, 201, { message: { id: Number(info.lastInsertRowid), sender_id: user.id, body: message, at } });
  }
  if (path === '/api/dm/threads' && method === 'GET') {
    const rows = db.prepare(`SELECT t.id, t.user_a, t.user_b,
      (SELECT body FROM dm_messages m WHERE m.thread_id = t.id ORDER BY m.id DESC LIMIT 1) AS lastBody,
      (SELECT at FROM dm_messages m WHERE m.thread_id = t.id ORDER BY m.id DESC LIMIT 1) AS lastAt,
      (SELECT COUNT(*) FROM dm_messages m WHERE m.thread_id = t.id AND m.sender_id <> ? AND m.read_at IS NULL) AS unread
      FROM dm_threads t WHERE t.user_a = ? OR t.user_b = ? ORDER BY lastAt DESC`).all(user.id, user.id, user.id);
    const threads = rows.map((row) => {
      const otherId = row.user_a === user.id ? row.user_b : row.user_a;
      const other = db.prepare('SELECT display_name FROM users WHERE id = ?').get(otherId);
      return { otherId, displayName: other?.display_name || 'Buddy', lastBody: row.lastBody || '', lastAt: row.lastAt, unread: row.unread };
    }).filter((row) => !blockedBetween(user.id, row.otherId));
    return json(res, 200, { threads });
  }

  // ---------------------------------------------------------------------- study invites
  if (path === '/api/invites' && method === 'POST') {
    if (!rateLimit(`${clientKey(req, 'invite')}:${user.id}`, 10, 60_000)) return fail(res, 429, 'Too many invitations. Slow down.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const targetUser = findUser(body.userId);
    const target = targetUser?.id;
    const subject = normalize(body.subject);
    if (!target || target === user.id) return fail(res, 400, 'Choose another account.');
    if (!areFriends(user.id, target)) return fail(res, 403, 'Only accepted friends can send study invitations.');
    if (blockedBetween(user.id, target)) return fail(res, 403, 'This account is not available.');
    if (!subject) return fail(res, 400, 'Choose a subject for the invitation.');
    const roomId = body.roomId ? text(body.roomId, 80) : null;
    const room = roomId ? db.prepare('SELECT id, subject, closed_at FROM rooms WHERE id = ?').get(roomId) : null;
    if (roomId && (!room || room.closed_at)) return fail(res, 404, 'That room is no longer open.');
    if (room && room.subject !== subject) return fail(res, 403, 'The invitation subject must match the room.');
    // A room ID is only accepted from someone who is actually in that room.
    if (room && !db.prepare('SELECT 1 FROM room_members WHERE room_id = ? AND user_id = ? AND left_at IS NULL').get(roomId, user.id)) {
      return fail(res, 403, 'You must be in that room to invite someone to it.');
    }
    const pending = db.prepare("SELECT 1 FROM study_invites WHERE sender_id = ? AND recipient_id = ? AND subject = ? AND COALESCE(room_id, '') = COALESCE(?, '') AND status = 'pending'")
      .get(user.id, target, subject, roomId);
    if (pending) return json(res, 200, { ok: true, alreadyPending: true });
    db.prepare('INSERT INTO study_invites (sender_id, recipient_id, subject, room_id, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(user.id, target, subject, roomId, now());
    notifyUser({
      userId: target, type: 'invite', actorId: user.id, title: 'دعوة مذاكرة',
      body: `دعوة مذاكرة جديدة من ${user.displayName} لمادة ${subject}.`, href: '/community?tab=invites',
      dedupeKey: `invite:${user.id}:${target}:${subject}:${roomId || ''}`,
    });
    return json(res, 201, { ok: true });
  }
  if (path === '/api/invites' && method === 'GET') {
    const rows = db.prepare(`SELECT i.id, i.subject, i.room_id, i.status, i.created_at, u.id AS senderId, u.display_name AS senderName
      FROM study_invites i JOIN users u ON u.id = i.sender_id WHERE i.recipient_id = ? ORDER BY i.id DESC LIMIT 50`).all(user.id);
    return json(res, 200, { invites: rows });
  }
  const inviteDecision = path.match(/^\/api\/invites\/(\d+)\/(accept|decline)$/);
  if (inviteDecision && method === 'POST') {
    const invite = db.prepare("SELECT * FROM study_invites WHERE id = ? AND recipient_id = ? AND status = 'pending'").get(Number(inviteDecision[1]), user.id);
    if (!invite) return fail(res, 404, 'Invitation not found.');
    const status = inviteDecision[2] === 'accept' ? 'accepted' : 'declined';
    let roomId = invite.room_id;
    transaction(() => {
      db.prepare('UPDATE study_invites SET status = ?, responded_at = ? WHERE id = ?').run(status, now(), invite.id);
      if (status === 'accepted') roomId = sharedRoomForInvite(invite);
      if (roomId) db.prepare('UPDATE study_invites SET room_id = ? WHERE id = ?').run(roomId, invite.id);
    });
    notifyUser({
      userId: invite.sender_id, type: 'invite', actorId: user.id,
      title: status === 'accepted' ? 'اتقبلت دعوة المذاكرة' : 'اترفضت دعوة المذاكرة',
      body: `تم ${status === 'accepted' ? 'قبول' : 'رفض'} دعوة المذاكرة لمادة ${invite.subject}.`,
      href: status === 'accepted' && roomId ? `/groups/${encodeURIComponent(roomId)}` : '/community?tab=invites',
      dedupeKey: `invite-result:${invite.id}:${status}`,
    });
    return json(res, 200, { ok: true, status, subject: invite.subject, roomId });
  }

  // ------------------------------------------------------------------ notifications
  if (path === '/api/notifications' && method === 'GET') {
    const rows = db.prepare('SELECT id, type, actor_id, title, body, href, at, read_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 60').all(user.id);
    const unread = rows.filter((n) => !n.read_at).length;
    return json(res, 200, { notifications: rows, unread });
  }
  const notificationRead = path.match(/^\/api\/notifications\/(\d+)\/read$/);
  if (notificationRead && method === 'POST') {
    db.prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?').run(now(), Number(notificationRead[1]), user.id);
    return json(res, 200, { ok: true });
  }
  if (path === '/api/notifications/read-all' && method === 'POST') {
    db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(now(), user.id);
    return json(res, 200, { ok: true });
  }

  // ------------------------------------------------------------------ safety report
  if (path === '/api/users/report' && method === 'POST') {
    if (!rateLimit(`${clientKey(req, 'user-report')}:${user.id}`, 10, 60_000)) return fail(res, 429, 'Too many reports. Slow down.');
    let body;
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
    const target = text(body.userId, 80);
    if (!exists(target) || target === user.id) return fail(res, 400, 'Choose another account.');
    db.prepare('INSERT OR IGNORE INTO user_reports (reporter_id, target_id, reason, context, at) VALUES (?, ?, ?, ?, ?)')
      .run(user.id, target, text(body.reason, 240) || 'Inappropriate behaviour', text(body.context, 80), now());
    return json(res, 201, { ok: true });
  }

  return false;
}

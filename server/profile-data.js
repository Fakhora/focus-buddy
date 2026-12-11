// Aggregated profile data computed only from genuine, completed study sessions.
// No private notes, goals, individual sessions, messages or camera state leave here.
import { db, now } from './db.js';

/** One shared catalogue for auth, preferences, rooms, profiles and the saved pet. */
export const CHARACTER_TYPES = ['female', 'male'];
export const ANIMAL_IDS = ['cat', 'dog', 'fox', 'rabbit', 'mouse', 'snake', 'other'];
export const DRINK_IDS = ['tea', 'coffee', 'bubble_tea', 'iced_coffee', 'hot_chocolate', 'other'];
export const SNACK_IDS = ['biscuits', 'cookies', 'cake', 'nuts', 'fruit'];
export const THEME_PALETTES = [
  'neutral', 'babyBlue', 'rosePink', 'freshTeal', 'warmPeach',
  'lavenderLilac', 'cozyCream', 'balancedColorful',
];

const HOUR_MS = 60 * 60_000;
/** Base cadence for timed rewards. Achievement-only specials sit outside it. */
export const REWARD_STEP_HOURS = 3;

// ---------------------------------------------------------------------------
// Catalogue
// ---------------------------------------------------------------------------
// A single configurable source of truth for every collectible. Each key below
// is either a starter (owned immediately) or a real milestone in REWARD_CATALOG.
// New categories are additive: drinks, snacks, furniture and decor use the same
// reward_unlocks rows as the human and pet wardrobes.
const CATALOG_IDS = {
  skin: ['sand', 'olive', 'rose', 'deep'],
  hair: ['short', 'curly', 'bun', 'wave', 'long', 'ponytail', 'braids', 'pixie', 'spacebuns', 'wolfcut'],
  hairColor: ['dark', 'brown', 'auburn', 'blonde', 'black', 'pastelPink', 'oceanBlue', 'silver'],
  outfit: [
    'hoodie', 'tee', 'labcoat', 'sporty', 'dress', 'vest', 'sundress', 'plaid',
    'overalls', 'kimono', 'raincoat', 'starcloak', 'royalRobe', 'auroraDress',
  ],
  shoes: ['sneakers', 'boots', 'sandals', 'hightops', 'heels', 'slippers'],
  bag: ['none', 'backpack', 'tote', 'satchel', 'miniBag'],
  accessory: ['none', 'glasses', 'scarf', 'headphones', 'beret', 'flowerCrown', 'catEars', 'crown'],
  handheld: ['none', 'book', 'pencil', 'mug', 'tablet', 'lantern', 'trophy'],
  furniture: ['desk', 'plant', 'bookshelf', 'lamp'],
  decor: ['none', 'stars', 'moon', 'garden'],
  drink: ['tea', 'coffee', 'bubble_tea', 'iced_coffee', 'hot_chocolate', 'other'],
  snack: ['biscuits', 'cookies', 'cake', 'nuts', 'fruit'],
  petOutfit: ['none', 'bandana', 'scarf', 'starCape', 'raincoat', 'sweater', 'royalCape', 'overalls'],
  petAccessory: ['none', 'bow', 'bell', 'tinyCrown', 'flower', 'collar', 'winterHat', 'glasses', 'pearlCollar', 'royalCrown', 'backpack'],
};

const STARTER_IDS = {
  skin: ['sand', 'olive', 'rose', 'deep'],
  hair: ['short', 'curly'],
  hairColor: ['dark', 'brown'],
  outfit: ['hoodie', 'tee'],
  shoes: ['sneakers'],
  bag: ['none'],
  accessory: ['none'],
  handheld: ['none'],
  furniture: ['desk', 'plant'],
  decor: ['none'],
  // A small usable treat set. Everything else is earned through real study.
  drink: ['tea', 'bubble_tea', 'other'],
  snack: ['biscuits', 'cake'],
  petOutfit: ['none', 'bandana'],
  petAccessory: ['none', 'bow'],
};

const OUTFIT_META = {
  hoodie: { for: 'all' }, tee: { for: 'all' },
  labcoat: { for: 'all' }, sporty: { for: 'all' },
  dress: { for: 'female' }, vest: { for: 'male' },
  sundress: { for: 'female' }, plaid: { for: 'all' },
  overalls: { for: 'all' }, kimono: { for: 'all' }, raincoat: { for: 'all' },
  starcloak: { for: 'all', rare: true },
  royalRobe: { for: 'male', rare: true },
  auroraDress: { for: 'female', rare: true },
};

const HUMAN_CATEGORY_ORDER = ['hair', 'hairColor', 'outfit', 'shoes', 'bag', 'accessory', 'handheld', 'rare'];
const PET_CATEGORY_ORDER = ['petOutfit', 'petAccessory'];

/** Items that were already earned under the old session-count catalogue. */
const LEGACY_RULES = [
  ...['short', 'curly', 'bun', 'wave', 'long', 'ponytail'].map((id) => ({ category: 'hair', id, sessions: 0 })),
  ...['dark', 'brown', 'auburn', 'blonde'].map((id) => ({ category: 'hairColor', id, sessions: 0 })),
  { category: 'outfit', id: 'labcoat', sessions: 3 },
  { category: 'outfit', id: 'sporty', sessions: 10 },
  { category: 'outfit', id: 'starcloak', sessions: 25 },
  { category: 'outfit', id: 'dress', sessions: 5 },
  { category: 'outfit', id: 'vest', sessions: 5 },
  { category: 'accessory', id: 'glasses', sessions: 5 },
  { category: 'accessory', id: 'scarf', sessions: 8 },
  { category: 'accessory', id: 'headphones', sessions: 12 },
  { category: 'accessory', id: 'crown', sessions: 50 },
  { category: 'handheld', id: 'book', sessions: 1 },
  { category: 'handheld', id: 'pencil', sessions: 3 },
  { category: 'handheld', id: 'mug', sessions: 6 },
  { category: 'handheld', id: 'trophy', sessions: 15 },
  { category: 'furniture', id: 'plant', sessions: 1 },
  { category: 'furniture', id: 'bookshelf', sessions: 5 },
  { category: 'furniture', id: 'lamp', sessions: 10 },
  { category: 'decor', id: 'stars', sessions: 3 },
  { category: 'decor', id: 'moon', sessions: 10 },
  { category: 'decor', id: 'garden', sessions: 20 },
  { category: 'petOutfit', id: 'bandana', sessions: 3 },
  { category: 'petOutfit', id: 'scarf', sessions: 8 },
  { category: 'petOutfit', id: 'starCape', sessions: 25 },
  { category: 'petAccessory', id: 'bow', sessions: 5 },
  { category: 'petAccessory', id: 'bell', sessions: 10 },
  { category: 'petAccessory', id: 'tinyCrown', sessions: 50 },
];

function buildSchedule() {
  const queues = {
    hair: ['bun', 'wave', 'long', 'ponytail', 'braids', 'pixie', 'spacebuns', 'wolfcut'],
    hairColor: ['auburn', 'blonde', 'black', 'pastelPink', 'oceanBlue', 'silver'],
    outfit: ['labcoat', 'sporty', 'dress', 'vest', 'sundress', 'plaid', 'overalls', 'kimono', 'raincoat'],
    shoes: ['boots', 'sandals', 'hightops', 'heels', 'slippers'],
    bag: ['backpack', 'tote', 'satchel', 'miniBag'],
    accessory: ['glasses', 'scarf', 'headphones', 'beret', 'flowerCrown', 'catEars'],
    handheld: ['book', 'pencil', 'mug', 'tablet', 'lantern', 'trophy'],
    rare: ['starcloak', 'royalRobe', 'auroraDress'],
    petOutfit: ['scarf', 'starCape', 'raincoat', 'sweater', 'royalCape', 'overalls'],
    petAccessory: ['bell', 'tinyCrown', 'flower', 'collar', 'winterHat', 'glasses', 'pearlCollar', 'royalCrown', 'backpack'],
  };
  const schedule = [];
  let humanCursor = 0;
  let petCursor = 0;
  for (let n = 1; n <= 240; n += 1) {
    const preferHuman = n % 2 === 1;
    const take = (human) => {
      const order = human ? HUMAN_CATEGORY_ORDER : PET_CATEGORY_ORDER;
      const cursor = human ? humanCursor : petCursor;
      for (let k = 0; k < order.length; k += 1) {
        const index = (cursor + k) % order.length;
        const category = order[index];
        if (!queues[category].length) continue;
        if (human) humanCursor = (index + 1) % order.length;
        else petCursor = (index + 1) % order.length;
        const id = queues[category].shift();
        return {
          hours: n * REWARD_STEP_HOURS,
          // `rare` is an outfit, so it shares the outfit storage key.
          category: category === 'rare' ? 'outfit' : category,
          displayCategory: category,
          id,
          pet: !human,
        };
      }
      return null;
    };
    const entry = take(preferHuman) ?? take(!preferHuman);
    if (!entry) break;
    schedule.push(entry);
  }
  return schedule;
}

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------
// These are computed from genuine completed sessions only. Once earned they are
// persisted in user_achievements, so a later missed day never removes a badge
// or re-locks an achievement-gated reward.
export const ACHIEVEMENTS = [
  {
    id: 'first', label: 'أول جلسة',
    name: { en: 'First session', ar: 'أول جلسة' },
    description: { en: 'Finish one real study session.', ar: 'خلّص جلسة مذاكرة حقيقية واحدة.' },
    test: (stats) => stats.sessions >= 1,
  },
  {
    id: 'regular', label: 'مثابر',
    name: { en: 'Steady', ar: 'مثابر' },
    description: { en: 'Finish five completed sessions.', ar: 'خلّص خمس جلسات مكتملة.' },
    test: (stats) => stats.sessions >= 5,
  },
  {
    id: 'star', label: 'نجم المذاكرة',
    name: { en: 'Study star', ar: 'نجم المذاكرة' },
    description: { en: 'Finish ten completed sessions.', ar: 'خلّص عشر جلسات مكتملة.' },
    test: (stats) => stats.sessions >= 10,
  },
  {
    id: 'ten-hours', label: '١٠ ساعات فعلية',
    name: { en: 'Ten real hours', ar: '١٠ ساعات فعلية' },
    description: { en: 'Reach ten hours of completed, break-excluded study.', ar: 'اوصل لعشر ساعات مذاكرة مكتملة من غير الاستراحات.' },
    test: (stats) => stats.minutes >= 600,
  },
  {
    id: 'three-days', label: '٣ أيام متتالية',
    name: { en: 'Three-day streak', ar: '٣ أيام متتالية' },
    description: { en: 'Study on three consecutive days.', ar: 'ذاكر تلات أيام ورا بعض.' },
    test: (stats) => (stats.longestStreak ?? stats.streak) >= 3,
  },
  {
    id: 'twenty-five', label: '٢٥ جلسة مكتملة',
    name: { en: 'Twenty-five sessions', ar: '٢٥ جلسة مكتملة' },
    description: { en: 'Finish twenty-five completed sessions.', ar: 'خلّص ٢٥ جلسة مكتملة.' },
    test: (stats) => stats.sessions >= 25,
  },
];
const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map((item) => [item.id, item]));

/** Achievement IDs earned by these stats, in catalogue order. */
function achievementIdsFor(stats) {
  return ACHIEVEMENTS.filter((item) => item.test(stats)).map((item) => item.id);
}

/**
 * The historical display helper keeps its original `{ id, label }` shape so
 * account and public-profile responses stay backwards compatible.
 */
export function achievementsFor(stats) {
  return ACHIEVEMENTS
    .filter((item) => item.test(stats))
    .map((item) => ({ id: item.id, label: item.label }));
}

// ---------------------------------------------------------------------------
// Timed milestones + achievement-gated specials
// ---------------------------------------------------------------------------
// The first four milestones are intentionally unchanged from the original
// catalogue so existing tests, earned items and player expectations survive:
// 3h bun, 6h pet scarf, 9h auburn hair, 12h pet bell. New drinks, snacks and
// world items are interleaved afterwards. Every extra item is additive.
const EXTRA_REWARDS = [
  { after: 3, category: 'drink', id: 'coffee' },
  { after: 3, category: 'snack', id: 'cookies' },
  { after: 5, category: 'furniture', id: 'bookshelf' },
  { after: 7, category: 'drink', id: 'iced_coffee' },
  { after: 9, category: 'snack', id: 'nuts' },
  { after: 13, category: 'furniture', id: 'lamp' },
  { after: 17, category: 'decor', id: 'stars' },
  { after: 25, category: 'drink', id: 'hot_chocolate' },
  { after: 32, category: 'decor', id: 'moon' },
  { after: 40, category: 'snack', id: 'fruit' },
  { after: 50, category: 'decor', id: 'garden' },
];

/**
 * Every requirement is declarative. `hours` is the primary cadence and the
 * `achievements` array is an AND-list, so a milestone can require one or many
 * badges. An entry with `hours: 0` is an achievement-only special reward.
 */
const REQUIREMENTS = {
  'hair:bun': ['first'],
  'petOutfit:scarf': ['first'],
  'hairColor:auburn': ['regular'],
  'petAccessory:bell': ['ten-hours'],
  'drink:coffee': ['first'],
  'snack:cookies': ['regular'],
  'outfit:labcoat': ['regular'],
  'furniture:bookshelf': ['regular'],
  'petOutfit:starCape': ['star'],
  'hair:wave': ['ten-hours'],
  'shoes:boots': ['ten-hours'],
  'bag:backpack': ['regular'],
  'accessory:glasses': ['regular'],
  'petAccessory:tinyCrown': ['star'],
  'drink:iced_coffee': ['regular'],
  'snack:nuts': ['regular', 'ten-hours'],
  'petAccessory:pearlCollar': ['star', 'ten-hours'],
  'petAccessory:royalCrown': ['star', 'ten-hours'],
  'outfit:starcloak': ['star', 'ten-hours'],
  'outfit:royalRobe': ['star', 'three-days'],
  'outfit:auroraDress': ['star', 'ten-hours', 'three-days'],
  'furniture:lamp': ['star'],
  'decor:stars': ['regular', 'ten-hours'],
  'decor:moon': ['star', 'ten-hours'],
  'drink:hot_chocolate': ['star'],
  'snack:fruit': ['star', 'three-days'],
  'decor:garden': ['twenty-five', 'ten-hours'],
  'handheld:trophy': ['twenty-five'],
  'accessory:catEars': ['star'],
  'accessory:flowerCrown': ['three-days'],
  'hair:wolfcut': ['twenty-five'],
  'outfit:kimono': ['twenty-five'],
  'outfit:raincoat': ['ten-hours'],
  'accessory:crown': ['twenty-five', 'ten-hours'],
};

function groupFor(category, id) {
  if (category === 'drink' || category === 'snack') return 'sip';
  if (category === 'furniture' || category === 'decor') return 'world';
  if (category.startsWith('pet')) {
    return ['royalCape', 'royalCrown', 'pearlCollar'].includes(id) ? 'special' : 'pet';
  }
  if (category === 'outfit' && OUTFIT_META[id]?.rare) return 'special';
  if (category === 'accessory' && id === 'crown') return 'special';
  return 'human';
}

function tierFor(hours, group) {
  if (group === 'special') return 'special';
  if (hours <= 18) return 'early';
  if (hours <= 60) return 'mid';
  if (hours <= 120) return 'advanced';
  return 'longterm';
}

function requirementType(hours, achievements) {
  if (hours === 0 && achievements.length) return 'achievements';
  if (achievements.length === 0) return 'hours';
  if (achievements.length === 1) return 'hours+achievement';
  return 'hours+achievements';
}

function catalogEntry(category, id, displayCategory, overrides = {}) {
  const key = `${category}:${id}`;
  const meta = category === 'outfit' ? (OUTFIT_META[id] ?? { for: 'all' }) : {};
  const group = groupFor(category, id);
  const hours = overrides.hours ?? 0;
  const achievements = REQUIREMENTS[key] ?? [];
  const entry = {
    key,
    category,
    id,
    hours,
    // `rare` was the old display category for special outfits. Keep it so
    // existing UI copy and payloads do not change unexpectedly.
    displayCategory: meta.rare ? 'rare' : (displayCategory || category),
    group,
    tier: overrides.tier ?? tierFor(hours, group),
    pet: category.startsWith('pet'),
    achievements,
    achievementMode: 'all',
    requirementType: requirementType(hours, achievements),
  };
  if (meta.for) entry.for = meta.for;
  if (meta.rare) entry.rare = true;
  return entry;
}

function buildCatalog() {
  const extrasByAfter = new Map();
  for (const extra of EXTRA_REWARDS) {
    if (!extrasByAfter.has(extra.after)) extrasByAfter.set(extra.after, []);
    extrasByAfter.get(extra.after).push(extra);
  }
  const ordered = [];
  buildSchedule().forEach((base, index) => {
    ordered.push(catalogEntry(base.category, base.id, base.displayCategory));
    for (const extra of extrasByAfter.get(index) ?? []) {
      ordered.push(catalogEntry(extra.category, extra.id, extra.category));
    }
  });
  // Timed entries are re-numbered after interleaving so the cadence stays one
  // primary reward every three hours. The special below never takes a slot.
  ordered.forEach((entry, index) => {
    entry.hours = (index + 1) * REWARD_STEP_HOURS;
    entry.tier = tierFor(entry.hours, entry.group);
    entry.requirementType = requirementType(entry.hours, entry.achievements);
  });
  // Achievement-only special: a visual crown for people who genuinely reach
  // both 10 real hours and 25 completed sessions. It has no three-hour slot.
  ordered.push(catalogEntry('accessory', 'crown', 'accessory', { hours: 0, tier: 'special' }));
  return ordered;
}

/** Central, ordered reward catalogue used by every grant and progress read. */
export const REWARD_CATALOG = buildCatalog();
export const REWARD_SCHEDULE = REWARD_CATALOG;

const CATALOG_BY_KEY = new Map(REWARD_CATALOG.map((entry) => [entry.key, entry]));
const HOURS_BY_KEY = new Map(REWARD_CATALOG.map((entry) => [entry.key, entry.hours]));

const STARTER_KEYS = new Set(
  Object.entries(STARTER_IDS).flatMap(([category, ids]) => ids.map((id) => `${category}:${id}`)),
);

function catalogItem(category, id) {
  const key = `${category}:${id}`;
  const entry = CATALOG_BY_KEY.get(key);
  const meta = category === 'outfit' ? (OUTFIT_META[id] ?? { for: 'all' }) : {};
  const item = {
    id,
    hours: entry?.hours ?? 0,
    group: entry?.group ?? groupFor(category, id),
    tier: entry?.tier ?? 'starter',
    achievements: entry?.achievements ?? [],
    achievementMode: entry?.achievementMode ?? 'all',
    requirementType: entry ? requirementType(entry.hours, entry.achievements) : 'starter',
  };
  if (meta.for) item.for = meta.for;
  if (meta.rare) item.rare = true;
  return item;
}

export const PIXEL_CATALOG = Object.fromEntries(
  Object.entries(CATALOG_IDS).map(([category, ids]) => [category, ids.map((id) => catalogItem(category, id))]),
);

const allowedStatic = (list, value, fallback) => list.includes(value) ? value : fallback;
const idsOf = (list) => list.map((item) => (typeof item === 'string' ? item : item.id));

/** A unisex item fits everyone; a typed item fits only that explicit type. */
export function outfitFitsType(id, characterType) {
  const item = PIXEL_CATALOG.outfit.find((entry) => entry.id === id);
  if (!item) return false;
  if (!characterType) return item.for === 'all';
  return item.for === 'all' || item.for === characterType;
}

function dayKey(at) {
  const date = new Date(at);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function settingsFor(userId) {
  try {
    const row = db.prepare('SELECT settings_json FROM users WHERE id = ?').get(userId);
    return row?.settings_json ? JSON.parse(row.settings_json) : {};
  } catch { return {}; }
}

/**
 * Older accounts can already have saved visual choices without the newer
 * marker. Those values are genuine preferences, so they must never trigger a
 * second first-login prompt. This is derived from the one stored settings row;
 * it does not create a second preference record.
 */
export function hasSavedPersonalization(settings) {
  if (!settings || typeof settings !== 'object') return false;
  return settings.personalizationChosen === true
    || [
      'characterType', 'companionAnimal', 'drink', 'snack', 'themePalette',
      'pixelSkin', 'pixelHair', 'pixelHairColor', 'pixelOutfit', 'pixelAccessory',
      'pixelHandheld', 'pixelShoes', 'pixelBag',
      'worldFurniture', 'worldDecor', 'petOutfit', 'petAccessory',
    ].some((key) => Object.prototype.hasOwnProperty.call(settings, key));
}

/** One row per completed session; active time always excludes recorded breaks. */
export function completedStats(userId) {
  const rows = db.prepare(`SELECT actual_duration_ms, break_ms, actual_end, planned_end, created_at
    FROM study_sessions WHERE user_id = ? AND completed = 1`).all(userId);
  let activeMs = 0;
  const days = new Set();
  const byDay = new Map();
  const today = now();
  const weekStart = today - 7 * 24 * 60 * 60 * 1000;
  let weekMinutes = 0;
  let weekSessions = 0;
  for (const row of rows) {
    const fallback = Math.max(0, Number(row.actual_end || row.planned_end || row.created_at) - Number(row.created_at));
    const raw = Number(row.actual_duration_ms || fallback);
    const active = Math.max(0, raw - Number(row.break_ms || 0));
    activeMs += active;
    const end = Number(row.actual_end || row.planned_end || row.created_at);
    const key = dayKey(end);
    days.add(key);
    byDay.set(key, (byDay.get(key) || 0) + active);
    if (end >= weekStart) {
      weekSessions += 1;
      weekMinutes += active;
    }
  }
  // A missed day is simply the end of a run, never a penalty. If today has no
  // activity yet but yesterday does, the streak is still counted today.
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  if (!days.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  const minutes = Math.round(activeMs / 60_000);
  // Longest run of consecutive study days, computed from real history. This is
  // the permanent achievement input; `streak` stays the current-run convenience
  // value shown in the UI and is allowed to end without penalty.
  let longestStreak = 0;
  if (days.size) {
    const ordered = [...days].sort();
    let run = 0;
    let previous = null;
    for (const key of ordered) {
      const day = new Date(`${key}T12:00:00`);
      if (previous && Math.round((day.getTime() - previous.getTime()) / 86_400_000) === 1) run += 1;
      else run = 1;
      longestStreak = Math.max(longestStreak, run);
      previous = day;
    }
  }
  return {
    sessions: rows.length,
    minutes,
    activeMs,
    /** Lifetime reward inputs. Only genuinely completed sessions reach here. */
    lifetimeMs: activeMs,
    lifetimeHours: Number((activeMs / HOUR_MS).toFixed(2)),
    activeDays: days.size,
    weekSessions,
    weekMinutes: Math.round(weekMinutes / 60_000),
    bestWeekDayMinutes: Math.max(0, ...[...byDay.values()].map((ms) => Math.round(ms / 60_000))),
    streak,
    longestStreak,
  };
}

function claimKey(category, id) {
  return `${category}:${id}`;
}

/** Rows are the durable source of ownership, separate from any preference. */
function claimedRowsFor(userId) {
  try {
    return db.prepare('SELECT item_key, unlocked_at, source FROM reward_unlocks WHERE user_id = ?').all(userId);
  } catch { return []; }
}

function claimedMapFor(userId) {
  return new Map(claimedRowsFor(userId).map((row) => [row.item_key, row.unlocked_at]));
}

/** Durable ownership keys, used to count progress without double-granting. */
export function claimedKeysFor(userId) {
  return new Set(claimedRowsFor(userId).map((row) => row.item_key));
}

/**
 * Persist achievement badges once earned. A later missed day never removes one,
 * which is why gating never uses the raw current streak.
 */
export function syncAchievements(userId, stats = completedStats(userId)) {
  const ids = achievementIdsFor(stats);
  const newly = [];
  try {
    const stmt = db.prepare(`INSERT OR IGNORE INTO user_achievements
      (user_id, achievement_id, earned_at) VALUES (?, ?, ?)`);
    for (const id of ids) {
      const result = stmt.run(userId, id, now());
      if (Number(result.changes || 0) > 0) newly.push(id);
    }
  } catch { /* an older database still gets the computed set below */ }
  return { earned: new Set(ids), newly };
}

export function earnedAchievementIds(userId, stats = completedStats(userId)) {
  const earned = new Set(achievementIdsFor(stats));
  try {
    const rows = db.prepare('SELECT achievement_id FROM user_achievements WHERE user_id = ?').all(userId);
    // Union, never replace: a badge once persisted stays earned even if today's
    // computed stats would no longer include it (for example a broken streak).
    for (const row of rows) earned.add(row.achievement_id);
  } catch { /* computed achievements are still returned */ }
  return earned;
}

/** Earned-achievement details for the journey page, with permanent dates. */
export function achievementDetailsFor(userId, stats = completedStats(userId)) {
  let earnedAt = new Map();
  try {
    earnedAt = new Map(
      db.prepare('SELECT achievement_id, earned_at FROM user_achievements WHERE user_id = ?')
        .all(userId).map((row) => [row.achievement_id, row.earned_at]),
    );
  } catch { /* computed fallback below */ }
  const computed = new Set(achievementIdsFor(stats));
  return ACHIEVEMENTS.map((item) => ({
    id: item.id,
    label: item.label,
    name: item.name,
    description: item.description,
    earned: earnedAt.has(item.id) || computed.has(item.id),
    earnedAt: earnedAt.get(item.id) ?? null,
  }));
}

function achievementsMet(entry, earnedIds) {
  if (!entry.achievements.length) return true;
  if (entry.achievementMode === 'any') return entry.achievements.some((id) => earnedIds.has(id));
  return entry.achievements.every((id) => earnedIds.has(id));
}

function requirementMet(entry, stats, earnedIds) {
  if (entry.hours > 0 && stats.lifetimeMs < entry.hours * HOUR_MS) return false;
  return achievementsMet(entry, earnedIds);
}

function requirementPayload(entry, earnedIds) {
  return {
    hours: entry.hours,
    achievements: entry.achievements.map((id) => ({
      id,
      name: ACHIEVEMENT_BY_ID.get(id)?.name ?? { en: id, ar: id },
      met: earnedIds.has(id),
    })),
    mode: entry.achievementMode,
    type: entry.requirementType,
  };
}

/**
 * Persist every reward the account has genuinely earned. Inserts are
 * `OR IGNORE`, so polling, refreshes and multiple tabs can never duplicate a
 * reward. Accounts that predate the hourly engine are seeded once from their
 * legacy session unlocks; new accounts are never seeded.
 *
 * Returns only the items inserted by this call, which is exactly what the
 * completion response needs for a one-time reveal animation.
 */
export function syncRewards(userId, stats = completedStats(userId)) {
  syncAchievements(userId, stats);
  // Use the permanent union of persisted and computed badges: a reward that
  // requires a historical achievement stays earned even after a streak breaks.
  const earned = earnedAchievementIds(userId, stats);
  const claimed = new Set(claimedRowsFor(userId).map((row) => row.item_key));
  const newly = [];
  const grant = (category, id, source) => {
    const key = claimKey(category, id);
    if (claimed.has(key)) return;
    const unlockedAt = now();
    const result = db.prepare(`INSERT OR IGNORE INTO reward_unlocks
      (user_id, item_key, category, unlocked_at, source) VALUES (?, ?, ?, ?, ?)`)
      .run(userId, key, category, unlockedAt, source);
    if (Number(result.changes || 0) < 1) return;
    claimed.add(key);
    const entry = CATALOG_BY_KEY.get(key);
    newly.push({
      key,
      category,
      id,
      hours: entry?.hours ?? HOURS_BY_KEY.get(key) ?? 0,
      pet: category.startsWith('pet'),
      source,
      displayCategory: entry?.displayCategory ?? category,
      group: entry?.group ?? groupFor(category, id),
      tier: entry?.tier ?? 'starter',
      rare: !!entry?.rare,
      ...(entry?.for ? { for: entry.for } : {}),
      unlockedAt,
      reason: source === 'legacy' ? 'legacy' : (entry?.hours ? 'hours+achievements' : 'achievements'),
      requirement: entry ? requirementPayload(entry, earned) : null,
    });
  };

  try {
    const user = db.prepare('SELECT rewards_seeded FROM users WHERE id = ?').get(userId);
    if (user && Number(user.rewards_seeded) === 0) {
      // Legacy grants are preserved exactly, even if the new catalogue would
      // gate the same item behind achievements.
      for (const rule of LEGACY_RULES) {
        if (stats.sessions >= rule.sessions) grant(rule.category, rule.id, 'legacy');
      }
      db.prepare('UPDATE users SET rewards_seeded = 1 WHERE id = ?').run(userId);
    }
    for (const entry of REWARD_CATALOG) {
      if (!requirementMet(entry, stats, earned)) continue;
      grant(entry.category, entry.id, entry.hours > 0 ? 'hours' : 'achievements');
    }
  } catch { /* a read-only or older database must never break the world page */ }

  return newly;
}

/**
 * A signup drink/snack is an explicit personalization choice, not a study
 * reward. Persist it as owned so later preference edits never strip it.
 */
export function grantPersonalizationChoices(userId, settings, source = 'signup') {
  if (!settings || typeof settings !== 'object') return;
  for (const category of ['drink', 'snack']) {
    const id = settings[category];
    if (!id || !CATALOG_IDS[category]?.includes(id)) continue;
    const key = claimKey(category, id);
    if (STARTER_KEYS.has(key)) continue;
    try {
      db.prepare(`INSERT OR IGNORE INTO reward_unlocks
        (user_id, item_key, category, unlocked_at, source) VALUES (?, ?, ?, ?, ?)`)
        .run(userId, key, category, now(), source);
    } catch { /* a preference is still saved even if ownership cannot be written */ }
  }
}

export function unlocksFor(userId) {
  const stats = completedStats(userId);
  syncRewards(userId, stats);
  const claimed = new Set(claimedRowsFor(userId).map((row) => row.item_key));
  const result = {};
  for (const [category, ids] of Object.entries(CATALOG_IDS)) {
    result[category] = ids.filter((id) => {
      const key = claimKey(category, id);
      return STARTER_KEYS.has(key) || claimed.has(key);
    });
  }
  return result;
}

/**
 * Progress to the next timed reward. Achievement-only specials never become
 * the "next 3h" bar; they appear in the journey as special unlocks.
 */
export function rewardProgress(stats, options = {}) {
  const earnedIds = options.achievements ?? new Set(achievementIdsFor(stats));
  const claimed = options.claimed ?? null;
  const ordered = [...REWARD_CATALOG].sort((a, b) => (a.hours - b.hours) || a.key.localeCompare(b.key));
  const isEarned = (entry) => claimed
    ? claimed.has(entry.key)
    : requirementMet(entry, stats, earnedIds);
  const earned = ordered.filter(isEarned).length;
  const next = ordered.find((entry) => entry.hours > 0 && !isEarned(entry)) ?? null;
  const stepMs = REWARD_STEP_HOURS * HOUR_MS;
  const toNextMs = next ? Math.max(0, next.hours * HOUR_MS - stats.lifetimeMs) : 0;
  const blockedAchievements = next
    ? next.achievements.filter((id) => !earnedIds.has(id))
    : [];
  return {
    lifetimeMs: stats.lifetimeMs,
    lifetimeHours: stats.lifetimeHours,
    earned,
    total: ordered.length,
    stepMs,
    toNextMs,
    next: next ? {
      key: next.key,
      hours: next.hours,
      category: next.category,
      displayCategory: next.displayCategory,
      id: next.id,
      pet: next.pet,
      group: next.group,
      tier: next.tier,
      remainingMs: toNextMs,
      requirement: requirementPayload(next, earnedIds),
      blockedAchievements: blockedAchievements.map((id) => ({
        id,
        name: ACHIEVEMENT_BY_ID.get(id)?.name ?? { en: id, ar: id },
      })),
    } : null,
  };
}

/** Full catalogue view for /progress: upcoming, recent and every requirement. */
export function journeyFor(userId, stats = completedStats(userId), claimed = claimedMapFor(userId)) {
  const earnedIds = earnedAchievementIds(userId, stats);
  return REWARD_CATALOG.map((entry) => {
    const hoursMet = entry.hours === 0 || stats.lifetimeMs >= entry.hours * HOUR_MS;
    const achievementsAreMet = achievementsMet(entry, earnedIds);
    const unlocked = claimed.has(entry.key) || (hoursMet && achievementsAreMet);
    const rawPercent = entry.hours > 0
      ? Math.min(100, Math.round((stats.lifetimeMs / (entry.hours * HOUR_MS)) * 100))
      : (achievementsAreMet ? 100 : 0);
    return {
      key: entry.key,
      category: entry.category,
      id: entry.id,
      hours: entry.hours,
      displayCategory: entry.displayCategory,
      group: entry.group,
      tier: entry.tier,
      pet: entry.pet,
      rare: !!entry.rare,
      ...(entry.for ? { for: entry.for } : {}),
      requirement: requirementPayload(entry, earnedIds),
      unlocked,
      unlockedAt: claimed.get(entry.key) ?? null,
      progress: {
        hoursMet,
        achievementsMet: achievementsAreMet,
        met: hoursMet && achievementsAreMet,
        percent: unlocked ? 100 : Math.min(99, rawPercent),
        remainingMs: Math.max(0, (entry.hours * HOUR_MS) - stats.lifetimeMs),
      },
    };
  });
}

export function recentUnlocksFor(userId, limit = 8) {
  const claimed = claimedMapFor(userId);
  return REWARD_CATALOG
    .filter((entry) => claimed.has(entry.key))
    .sort((a, b) => (claimed.get(b.key) || 0) - (claimed.get(a.key) || 0))
    .slice(0, limit)
    .map((entry) => ({
      key: entry.key,
      category: entry.category,
      id: entry.id,
      hours: entry.hours,
      displayCategory: entry.displayCategory,
      group: entry.group,
      tier: entry.tier,
      pet: entry.pet,
      rare: !!entry.rare,
      ...(entry.for ? { for: entry.for } : {}),
      unlockedAt: claimed.get(entry.key) ?? null,
    }));
}

export function characterFor(settings, unlocks) {
  const type = CHARACTER_TYPES.includes(settings.characterType) ? settings.characterType : '';
  const savedOutfit = settings.pixelOutfit;
  return {
    type,
    skin: allowedStatic(PIXEL_CATALOG.skin.map((item) => item.id), settings.pixelSkin, 'sand'),
    hair: allowedStatic(PIXEL_CATALOG.hair.map((item) => item.id), settings.pixelHair, 'short'),
    hairColor: allowedStatic(PIXEL_CATALOG.hairColor.map((item) => item.id), settings.pixelHairColor, 'dark'),
    // An incompatible saved outfit is kept in preferences, but the visible
    // character falls back to a safe unisex hoodie until the type changes back.
    outfit: unlocks.outfit.includes(savedOutfit) && outfitFitsType(savedOutfit, type) ? savedOutfit : 'hoodie',
    accessory: unlocks.accessory.includes(settings.pixelAccessory) ? settings.pixelAccessory : 'none',
    handheld: unlocks.handheld.includes(settings.pixelHandheld) ? settings.pixelHandheld : 'none',
    shoes: unlocks.shoes.includes(settings.pixelShoes) ? settings.pixelShoes : 'sneakers',
    bag: unlocks.bag.includes(settings.pixelBag) ? settings.pixelBag : 'none',
  };
}

export function worldFor(settings, unlocks) {
  return {
    furniture: unlocks.furniture.includes(settings.worldFurniture) ? settings.worldFurniture : 'desk',
    decor: unlocks.decor.includes(settings.worldDecor) ? settings.worldDecor : 'none',
    // The companion lives inside the same saved world so rooms and profiles
    // show the exact same decorated pet as My Little World.
    pet: petFor(settings, unlocks),
  };
}

/** Saved pet look, re-gated at read time so old or forged values stay harmless. */
export function petFor(settings, unlocks) {
  return {
    animal: ANIMAL_IDS.includes(settings.companionAnimal) ? settings.companionAnimal : 'cat',
    outfit: unlocks.petOutfit.includes(settings.petOutfit) ? settings.petOutfit : 'none',
    accessory: unlocks.petAccessory.includes(settings.petAccessory) ? settings.petAccessory : 'none',
  };
}

const COSMETIC_KEYS = {
  skin: 'pixelSkin', hair: 'pixelHair', hairColor: 'pixelHairColor', outfit: 'pixelOutfit',
  accessory: 'pixelAccessory', handheld: 'pixelHandheld', shoes: 'pixelShoes', bag: 'pixelBag',
  furniture: 'worldFurniture', decor: 'worldDecor', petOutfit: 'petOutfit', petAccessory: 'petAccessory',
};

/**
 * Validate cosmetic IDs against the catalog. When unlock lists are supplied,
 * a value that has not been earned is replaced by the previously saved owned
 * value when possible, then by a safe starter item. This means a forged or
 * stale payload can never equip a locked item or silently wipe a valid look.
 */
export function cleanCosmetics(settings, unlocks, previous = {}) {
  const owned = (category, value) => {
    const list = idsOf(PIXEL_CATALOG[category]);
    if (!list.includes(value)) return false;
    if (unlocks && Array.isArray(unlocks[category]) && !unlocks[category].includes(value)) return false;
    return true;
  };
  const pick = (category, fallback) => {
    const key = COSMETIC_KEYS[category];
    if (owned(category, settings[key])) return settings[key];
    if (owned(category, previous[key])) return previous[key];
    return fallback;
  };
  return {
    pixelSkin: pick('skin', 'sand'),
    pixelHair: pick('hair', 'short'),
    pixelHairColor: pick('hairColor', 'dark'),
    pixelOutfit: pick('outfit', 'hoodie'),
    pixelAccessory: pick('accessory', 'none'),
    pixelHandheld: pick('handheld', 'none'),
    pixelShoes: pick('shoes', 'sneakers'),
    pixelBag: pick('bag', 'none'),
    worldFurniture: pick('furniture', 'desk'),
    worldDecor: pick('decor', 'none'),
    petOutfit: pick('petOutfit', 'none'),
    petAccessory: pick('petAccessory', 'none'),
  };
}

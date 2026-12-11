import {
  collegeNicknames, companionLines, dipReactions, englishNicknames, teaInvites,
  treatInteractionWords, treatOpeners, treatReactions,
  type Line,
} from '../data/dialogues';
import { drinkOptions, snackOptions } from '../data/personalization';
import type {
  AddressPreference, AddressStyle, CollegeId, CompanionState, DrinkId, JokeLevel, Lang,
  Localized, Profile, SnackId, UserSettings,
} from '../types';
import { pick } from './utils';

export interface AddressContext {
  preferredTitle?: string;
  displayName?: string;
  addressStyle?: AddressStyle;
}

export interface LineArgs extends AddressContext {
  college: CollegeId;
  address: AddressPreference;
  lang: Lang;
  nicknamesEnabled: boolean;
  /** Saved break preferences. Missing values fall back only as a last resort. */
  drink?: DrinkId;
  snack?: SnackId;
}

export interface LineRequest extends LineArgs {
  state: CompanionState;
  recent?: string[];
}

/** One profile-to-dialogue adapter so every surface addresses the student the same way. */
export function profileLineArgs(profile: Profile, lang: Lang): LineArgs {
  return {
    college: profile.college,
    address: profile.address,
    lang,
    nicknamesEnabled: profile.nicknamesEnabled,
    addressStyle: profile.addressStyle,
    preferredTitle: profile.preferredTitle,
    displayName: profile.displayName,
  };
}

/**
 * One adapter for treat dialogue: profile address fields plus the drink/snack
 * the student actually saved. Never guesses a preference from the companion
 * animal or from a previous line.
 */
export function treatLineArgs(
  profile: Profile | null,
  settings: Pick<UserSettings, 'drink' | 'snack'> | null,
  lang: Lang,
): LineArgs {
  return {
    ...(profile ? profileLineArgs(profile, lang) : lineArgsForProfile(null, lang)),
    drink: settings?.drink,
    snack: settings?.snack,
  };
}

function withVocative(value: string, lang: Lang): string {
  const clean = value.trim().replace(/^يا\s+/, '');
  if (!clean) return '';
  return lang === 'ar' ? `يا ${clean}` : clean;
}

/**
 * Returns the exact form of address, or an empty string when the user has not
 * supplied a supported value. Nothing is guessed from the camera or college.
 */
export function nicknameFor(
  college: CollegeId,
  address: AddressPreference,
  lang: Lang,
  enabled: boolean,
  context: AddressContext = {},
): string {
  const style = context.addressStyle ?? 'auto';
  if (style === 'off') return '';

  // A chosen form of address is only used when the profile actually has a
  // value for it. Nothing is guessed from the camera or from a missing field.
  if (style === 'title') {
    return withVocative(context.preferredTitle ?? '', lang);
  }
  if (style === 'firstName') {
    const first = (context.displayName ?? '').trim().split(/\s+/)[0] ?? '';
    return withVocative(first, lang);
  }
  if (!enabled) return '';
  return lang === 'ar' ? collegeNicknames[college][address] : englishNicknames[college][address];
}

function render(line: Line, args: LineArgs, nick: string): string {
  // Arabic nicknames already include the vocative "يا". Avoid "يا يا هندسة".
  const template = args.lang === 'ar' ? line.ar.replace(/يا \{nick\}/g, '{nick}') : line.en;
  return template.split('{nick}').join(nick);
}

/** Address-free Egyptian Arabic / English lines for private, neutral wording. */
const neutralCompanionLines: Record<CompanionState, Line[]> = {
  focus: [
    { ar: 'الجلسة شغالة. التركيز على الخطوة اللي قدامك، وأنا هنا لو احتجت حاجة.', en: 'Your session is running. Focus on the next step; I am here if you need me.' },
    { ar: 'كل سطر بيفرق. نفس عميق، وبعدها نكمل بالراحة.', en: 'Every line counts. Take a breath and keep going steadily.' },
    { ar: 'مفيش استعجال. الشغل على مهلك هيخلص.', en: 'There is no rush. Steady work will get there.' },
    { ar: 'أنا بتابع معاك خطوة بخطوة، من غير ضغط.', en: 'I am following along step by step, without pressure.' },
  ],
  possible_distraction: [
    { ar: 'مفيش حاجة لازم تتغير. الرجوع للسطر اللي وقفنا عليه في الوقت اللي يناسبك.', en: 'Nothing needs fixing. Come back to your page whenever you are ready.' },
    { ar: 'حصلت لحظة تشتت؟ طبيعي جدًا. نفس عميق وبعدها رجوع.', en: 'Did your attention drift? That is normal. Take a breath and return.' },
    { ar: 'مفيش عقاب على التوقف. المهم إنك ترجع.', en: 'There is no penalty for pausing. What matters is coming back.' },
  ],
  tea_break: [
    { ar: 'لو تحب، استراحة قصيرة. دي اختيارية تمامًا.', en: 'You can take a short break if you like. It is completely optional.' },
    { ar: 'المشروب جاهز. تقدر تاخده أو تكمّل زي ما تفضّل.', en: 'Your drink is ready. Take it or continue — whichever you prefer.' },
    { ar: 'استراحة صغيرة مش هتضيّع الوقت. الأمر لك.', en: 'A small break will not waste time. It is entirely up to you.' },
  ],
  motivation: [
    { ar: 'خطوة صغيرة دلوقتي أحسن من تأجيل كبير.', en: 'One small step now beats a big delay later.' },
    { ar: 'سؤال واحد كفاية للبداية، والباقي هيجي.', en: 'Start with one question; the rest will follow.' },
    { ar: 'التركيز بيرجع بهدوء مع محاولة تانية.', en: 'Focus returns gently. Try again.' },
  ],
  rest: [
    { ar: 'الوقت اللي خططت له خلص. تقدر تكمّل، تاخد استراحة، أو تنهي الجلسة.', en: 'Your planned time is up. You can extend, take a break, or finish.' },
    { ar: 'راحة تستاهلها. الراحة جزء من المذاكرة.', en: 'Take the rest you deserve. Rest is part of studying.' },
    { ar: 'وقفة صغيرة وstretch، وأنا هنا.', en: 'Stand up and stretch a little; I will wait for you.' },
  ],
  celebration: [
    { ar: 'كملت الجلسة اللي خططت لها. أحسنت!', en: 'You completed the session you planned. Well done!' },
    { ar: 'وصلت للنهاية. دي خطوة حقيقية.', en: 'You reached the end. That is a real step forward.' },
    { ar: 'الجلسة اتسجّلت. استمتع بالفرحة.', en: 'The session was saved. Enjoy the moment.' },
  ],
  silent: [
    { ar: 'هتفضل هادي معاك، وأنا هنا لو احتجتني.', en: 'I will stay quiet, but I am here whenever you need me.' },
  ],
};

function linePool(req: LineRequest, generic: Line[]): Line[] {
  const args: LineArgs = req;
  const nick = nicknameFor(args.college, args.address, args.lang, args.nicknamesEnabled, args);
  if (!nick) return neutralCompanionLines[req.state] ?? generic;
  const style = args.addressStyle ?? 'auto';
  // A chosen title or first name should not be mixed with generic college
  // nicknames written into older lines. Only use lines with an explicit slot.
  if (style === 'title' || style === 'firstName') {
    const slotted = generic.filter((line) => line[args.lang].includes('{nick}'));
    return slotted.length ? slotted : generic;
  }
  return generic;
}

/** Pick a line while avoiding recent repeats, comparing the final rendered text. */
function pickLine(pool: readonly Line[], recent: readonly string[], args: LineArgs): string {
  const rendered = pool.map((line) => render(line, args, nicknameFor(args.college, args.address, args.lang, args.nicknamesEnabled, args)));
  const excluded = recent.slice(-4);
  const available = rendered.filter((text) => !excluded.includes(text));
  return pick(available.length ? available : rendered);
}

export function companionLine(req: LineRequest): string {
  return pickLine(linePool(req, companionLines[req.state]), req.recent ?? [], req);
}

/** Profile data for a line request, shared by every companion surface. */
export function lineArgsForProfile(profile: Profile | null, lang: Lang): LineArgs {
  return profile ? profileLineArgs(profile, lang) : {
    college: 'other', address: 'neutral', lang, nicknamesEnabled: false, addressStyle: 'off',
  };
}

const neutralTeaInvite: Record<Lang, string> = {
  ar: 'لو تحب، استراحة قصيرة. الشاي جاهز، والأمر لك.',
  en: 'If you like, take a short break. Tea is ready; it is entirely up to you.',
};

const neutralDipReaction: Record<Lang, string> = {
  ar: 'تمام. نفس صغير، والباقي بالطريقة اللي تناسبك.',
  en: 'Good. Take a breath and continue in the way that suits you.',
};

/** Only used when a saved preference is genuinely absent, never as a correction of it. */
const fallbackDrinkLabels: Record<DrinkId, Localized> = {
  tea: { en: 'Egyptian tea', ar: 'الشاي' },
  bubble_tea: { en: 'bubble tea', ar: 'البوبا تي' },
  coffee: { en: 'hot coffee', ar: 'القهوة السخنة' },
  iced_coffee: { en: 'iced coffee', ar: 'القهوة المثلجة' },
  hot_chocolate: { en: 'hot chocolate', ar: 'الشوكولاتة السخنة' },
  other: { en: 'a surprise drink', ar: 'مشروب مفاجئ' },
};
const fallbackSnackLabels: Record<SnackId, Localized> = {
  biscuits: { en: 'biscuits', ar: 'بسكويت' },
  cookies: { en: 'cookies', ar: 'كوكيز' },
  cake: { en: 'cake', ar: 'كعكة' },
  nuts: { en: 'nuts', ar: 'مكسرات' },
  fruit: { en: 'fruit', ar: 'فاكهة' },
};

const drinkLabels = {
  ...fallbackDrinkLabels,
  ...(Object.fromEntries(drinkOptions.map((option) => [option.id, option.label])) as Partial<Record<DrinkId, Localized>>),
} as Record<DrinkId, Localized>;
const snackLabels = {
  ...fallbackSnackLabels,
  ...(Object.fromEntries(snackOptions.map((option) => [option.id, option.label])) as Partial<Record<SnackId, Localized>>),
} as Record<SnackId, Localized>;

function drinkLabel(drink: DrinkId | undefined, lang: Lang): string {
  return drinkLabels[drink ?? 'tea'][lang];
}

/**
 * Reaction copy uses the familiar short name. Bubble tea never falls back to
 * the Egyptian-tea wording, so a boba break cannot produce a tea message.
 */
function reactionDrinkLabel(drink: DrinkId | undefined, lang: Lang): string {
  if (drink === 'bubble_tea') return lang === 'ar' ? 'البوبا' : 'boba';
  return drinkLabel(drink, lang);
}

function snackLabel(snack: SnackId | undefined, lang: Lang): string {
  return snackLabels[snack ?? 'biscuits'][lang];
}

/** Canonical localized labels for UI surfaces that render the saved treat. */
export function treatLocalizedLabels(drink?: DrinkId, snack?: SnackId): { drink: Localized; snack: Localized } {
  return { drink: drinkLabels[drink ?? 'tea'], snack: snackLabels[snack ?? 'biscuits'] };
}

/**
 * Feminine wording is used only for an explicit feminine address preference or
 * a clearly feminine preferred title. Animals, drinks and snacks carry no gender.
 */
function wantsFeminineWording(args: LineArgs): boolean {
  if (args.address === 'feminine') return true;
  const title = (args.preferredTitle ?? '').trim();
  if (!title) return false;
  return /(دكتورة|أستاذة|مهندسة|بشمهندسة|عالمة|صاحبتي|طبيبة)|\b(ms|mrs|miss)\b/i.test(title);
}

/**
 * Exact, saved-drink invitation. It is already playful-free, so jokeLevel off
 * keeps the same neutral wording instead of substituting a different item.
 */
function inviteForTreat(req: LineArgs): string {
  const opener = treatOpeners[req.drink ?? 'tea'] ?? treatOpeners.tea;
  const line = wantsFeminineWording(req) ? opener.feminine : opener.neutral;
  return req.lang === 'ar' ? line.ar : line.en;
}

function treatPool(args: LineArgs, generic: Line[]): Line[] {
  const nick = nicknameFor(args.college, args.address, args.lang, args.nicknamesEnabled, args);
  if (!nick) return [{ ar: neutralTeaInvite.ar, en: neutralTeaInvite.en }];
  const style = args.addressStyle ?? 'auto';
  if (style === 'title' || style === 'firstName') {
    const slotted = generic.filter((line) => line[args.lang].includes('{nick}'));
    if (slotted.length) return slotted;
  }
  return generic;
}

function pickText(pool: readonly string[], recent: readonly string[]): string {
  const excluded = recent.slice(-4);
  const available = pool.filter((text) => !excluded.includes(text));
  return pick(available.length ? available : pool);
}

function renderTreatLine(line: Line, args: LineArgs, snack: string, drink: string): string {
  const template = args.lang === 'ar' ? line.ar : line.en;
  const nick = nicknameFor(args.college, args.address, args.lang, args.nicknamesEnabled, args);
  return template
    .split('{nick}').join(nick)
    .split('{snack}').join(snack)
    .split('{drink}').join(drink)
    .replace(/\s+/g, ' ')
    .trim();
}

export function teaInviteLine(req: LineArgs & { recent?: string[]; jokeLevel?: JokeLevel }): string {
  if (req.drink === undefined && req.snack === undefined) {
    if (req.jokeLevel === 'off' || req.jokeLevel === 'reduced') return neutralTeaInvite[req.lang];
    return pickLine(treatPool(req, teaInvites), req.recent ?? [], req);
  }
  return inviteForTreat(req);
}

export function dipReactionLine(req: LineArgs & { recent?: string[]; jokeLevel?: JokeLevel }): string {
  if (req.drink === undefined && req.snack === undefined) {
    if (req.jokeLevel === 'off' || req.jokeLevel === 'reduced') return neutralDipReaction[req.lang];
    const nick = nicknameFor(req.college, req.address, req.lang, req.nicknamesEnabled, req);
    if (!nick) return neutralDipReaction[req.lang];
    return pickLine(treatPool(req, dipReactions), req.recent ?? [], req);
  }

  const snack = req.snack ?? 'biscuits';
  const name = snackLabel(snack, req.lang);
  if (req.jokeLevel === 'off' || req.jokeLevel === 'reduced') {
    const word = treatInteractionWords[snack] ?? treatInteractionWords.biscuits;
    return req.lang === 'ar'
      ? `تمام. ${word.ar} ${name} مريحة، ونفس صغير.`
      : `Good — ${word.en} ${name} is a gentle moment. Take a breath.`;
  }
  const pool = treatReactions[snack] ?? treatReactions.biscuits;
  const lines = pool.map((line) => renderTreatLine(line, req, name, reactionDrinkLabel(req.drink, req.lang)));
  return pickText(lines, req.recent ?? []);
}

/** Happy, item-aware reaction after the companion receives a fed snack. */
export function feedReactionLine(req: LineArgs & { recent?: string[]; jokeLevel?: JokeLevel }): string {
  const snack = snackLabel(req.snack, req.lang);
  const drink = reactionDrinkLabel(req.drink, req.lang);
  if (req.jokeLevel === 'off' || req.jokeLevel === 'reduced') {
    return req.lang === 'ar'
      ? `أحسنت! ${snack} صغير ولطيف مع ${drink}. خُد نفس وكمّل.`
      : `Well done! A small ${snack} bite with ${drink}. Take a breath and carry on.`;
  }
  const lines = req.lang === 'ar'
    ? [
      `يا سلام! ${snack} وصل لصاحبك وابتسم. كملت خطوة صغيرة بهدوء!`,
      `قضمة ${snack} فرحت صاحبك جدًا. استراحة صغيرة ونرجع!`,
      `${snack} اتشال بحنية مع ${drink}. النفس جاي بعد كده!`,
    ]
    : [
      `Bravo! Your buddy happily took the ${snack}. One small win!`,
      `That ${snack} bite made your companion smile. Small break, then back to it.`,
      `The ${snack} was enjoyed with ${drink}. Take a gentle breath!`,
    ];
  return pickText(lines, req.recent ?? []);
}

export interface StateInput {
  quietMode: boolean;
  voiceEnabled: boolean;
  teaCooldownActive: boolean;
  sustainedAbsenceMs: number;
  breakActive: boolean;
  justCelebrated: boolean;
  lowMotivation: boolean;
}

/** Conservative state selection. Silence wins whenever evidence is weak. */
const neutralLines: Record<Lang, Partial<Record<CompanionState, string>>> = {
  ar: {
    focus: neutralCompanionLines.focus[0].ar,
    rest: neutralCompanionLines.rest[0].ar,
    tea_break: neutralTeaInvite.ar,
    possible_distraction: neutralCompanionLines.possible_distraction[0].ar,
    motivation: neutralCompanionLines.motivation[0].ar,
    celebration: neutralCompanionLines.celebration[0].ar,
    silent: '',
  },
  en: {
    focus: neutralCompanionLines.focus[0].en,
    rest: neutralCompanionLines.rest[0].en,
    tea_break: neutralTeaInvite.en,
    possible_distraction: neutralCompanionLines.possible_distraction[0].en,
    motivation: neutralCompanionLines.motivation[0].en,
    celebration: neutralCompanionLines.celebration[0].en,
    silent: '',
  },
};

/** One gate for every proactive line. User-initiated requests may still be playful. */
export function proactiveLine(req: LineRequest & { jokeLevel: JokeLevel }): string {
  // A saved treat must never be overwritten by the generic tea/biscuit pool.
  if (req.state === 'tea_break' && (req.drink !== undefined || req.snack !== undefined)) {
    return inviteForTreat(req);
  }
  if (req.jokeLevel === 'off' || req.jokeLevel === 'reduced') {
    return neutralLines[req.lang][req.state] || companionLine(req);
  }
  return companionLine(req);
}

export function chooseCompanionState(input: StateInput): CompanionState {
  if (input.quietMode) return 'silent';
  if (input.justCelebrated) return 'celebration';
  if (input.breakActive) return input.teaCooldownActive ? 'rest' : 'tea_break';
  if (input.sustainedAbsenceMs >= 45_000) return 'rest';
  if (input.sustainedAbsenceMs >= 12_000) return 'possible_distraction';
  if (input.lowMotivation) return 'motivation';
  if (!input.voiceEnabled) return 'silent';
  return 'focus';
}

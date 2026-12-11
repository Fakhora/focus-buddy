import type { CollegeId, CompanionState, DrinkId, SnackId } from '../types';

export interface Line {
  ar: string;
  en: string;
}

/**
 * Every line is original. {nick} is replaced with the user's chosen nickname.
 * Arabic is written with gender-neutral phrasing by default: no line assumes a
 * masculine or feminine listener. Only an explicit feminine address preference
 * switches the saved-drink opener below.
 */
export const companionLines: Record<CompanionState, Line[]> = {
  focus: [
    { ar: 'يلا {nick}، ورينا الهمة النهارده!', en: 'Let’s go {nick} — show me today’s energy!' },
    { ar: 'خلّينا نركز مع بعض، إحنا لسه ورانا شغل!', en: 'Stay with me {nick}, we still have work to do!' },
    { ar: 'خطوة خطوة يا {nick}، المسألة دي مش هتحل نفسها!', en: 'One step at a time {nick} — this problem won’t solve itself!' },
    { ar: 'خطوة بخطوة، والوصول أكيد!', en: 'I know you’ve got this {nick}. Keep going step by step.' },
    { ar: 'الله ينور عليك! شغل عالي يا {nick}!', en: 'Looking good {nick}! Nice work.' },
    { ar: 'الورقة دي هتخلص، نفس عميق وبعدها نكمل!', en: 'This page will get done {nick}. Breathe and keep going.' },
    { ar: 'يا {nick}، الدنيا هتفرق بعد السطر ده، أصبر شوية!', en: '{nick}, things get clearer after this line. Hang in there.' },
    { ar: 'تمام! العين على السطر اللي جاي!', en: 'That’s it {nick}! Eyes on the next line.' },
    { ar: 'شغل محترم يا {nick}، أنا بتابع معاك!', en: 'Solid work {nick} — I’m right here with you.' },
    { ar: 'كل سطر بيفرق يا {nick}. يلا بينا!', en: 'Every line counts {nick}. Come on!' },
    { ar: 'الهمة بتيجي بعد أول سؤال. خطوة واحدة كفاية للبداية.', en: 'Motivation arrives after question one {nick}. Just start.' },
  ],
  possible_distraction: [
    { ar: 'إيه يا {nick}؟ رجعنا من الرحلة ولا لسه؟ 😂', en: 'Hey {nick} — are we back from the little trip or still away? 😂' },
    { ar: 'لو التركيز شرد شوية... مفيش مشكلة، نرجع بهدوء!', en: 'I noticed you drifted a bit {nick}. No worries — let’s come back.' },
    { ar: 'يالا يا {nick}، ناخد نفس ونكمّل السطر اللي وقفنا عليه!', en: 'Come on {nick}, one breath and back to the line we stopped at.' },
    { ar: 'مفيش ضغط يا {nick}، بس الكمبيوتر لسه مفتوح! 😄', en: 'No pressure {nick}, but your book is still open! 😄' },
    { ar: 'أنا مش بزعل، بس بتذكّرك بلطف إنك ورانا شغل!', en: 'I’m not judging {nick} — just a gentle nudge that we have work left.' },
    { ar: 'رجّعنا الدنيا لمكانها يا {nick}؟ تمام، يلا!', en: 'Back to where we were {nick}? Great, let’s go!' },
    { ar: 'لو فيه حاجة لاستراحة، أنا أجهّز الشاي!', en: 'If you need a break {nick}, just say so and I’ll brew the tea.' },
    { ar: 'غيابك مش عقوبة يا {nick}، بس إنك ترجع أحلى!', en: 'Stepping away isn’t a crime {nick}. Coming back is the good part.' },
  ],
  tea_break: [
    { ar: 'الشاي وصل يا {nick}، والبسكوت كمان على حسابنا!', en: 'Tea has arrived {nick}, and the biscuits are on us!' },
    { ar: 'كوباية شاي تفوّق، وبعدها نرجع نكمل!', en: 'Here’s a cup to perk you up {nick}, then we’ll carry on.' },
    { ar: 'أهو الشاي جه يا {nick}، ناقص بس نخلص المحاضرة!', en: 'Tea is here {nick} — now we just finish the lecture!' },
    { ar: 'صحة وعافية يا {nick}!', en: 'Enjoy it {nick}! Health and happiness.' },
    { ar: 'الشاي من غير بسكوت؟ دي مش استراحة دي عقوبة!', en: 'Tea without biscuits? That’s not a break {nick}, that’s a trap!' },
    { ar: 'الاستراحة جاهزة يا {nick}، صغيرة وبعدها نكسر الدنيا!', en: 'Help yourself {nick}. Small break, then we’ll smash it!' },
  ],
  motivation: [
    { ar: 'يا {nick}، المستقبل مستني الخطوة الجاية! خطوة بخطوة!', en: '{nick}, your future self is waiting for you — step by step!' },
    { ar: 'الورقة بتاعتك مستنية يا {nick}، وإحنا جنبك!', en: 'Your paper is waiting {nick}, and we’re right beside you.' },
    { ar: 'فكر في السؤال ده زي لغز صغير يا {nick}، والحل هيتوضح!', en: 'Treat this question like a little puzzle {nick} — you’ll crack it.' },
    { ar: 'لو الملخص طويل، قسّمه يا {nick}، كل سطر لوحده!', en: 'If the notes are long, split them up {nick} — one line at a time.' },
    { ar: 'خطوة بخطوة، والوصول أكيد يا {nick}!', en: 'I know you can do it {nick}. Keep going step by step.' },
    { ar: 'إنت أقوى من السؤال ده بكتيييير يا {nick}!', en: 'You’re way stronger than this question {nick}!' },
    { ar: 'كل سؤال بتحلّه بيفتح لك باب يا {nick}!', en: 'Every question you solve opens a door {nick}.' },
    { ar: 'إيدك على السؤال الجاي يا {nick}، وإحنا معاك!', en: 'Reach for the next question {nick} — we’re with you.' },
    { ar: 'شوية تركيز وكل حاجة هتقع في مكانها يا {nick}!', en: 'A little more focus and it’ll all click {nick}!' },
  ],
  rest: [
    { ar: 'كفاية كده يا {nick}، راحة تستاهلها!', en: 'That’s enough for now {nick} — take a rest you deserve.' },
    { ar: 'إيه الأخبار؟ نرجع نكمل ولا ناخد نفس صغير؟', en: 'How are we doing {nick}? Continue or take a little breather?' },
    { ar: 'العقل محتاج شحن يا {nick}، راحة صغيرة!', en: 'Your brain needs a recharge {nick}. Rest a little.' },
    { ar: 'الراحة مش خسارة يا {nick}، جزء من الشغل!', en: 'Rest isn’t losing {nick}, it’s part of the work.' },
    { ar: 'stretch بسيط يا {nick}، وأنا هنا!', en: 'Stand up and stretch {nick} — I’ll wait for you.' },
  ],
  celebration: [
    { ar: 'أيوه كده! عاش! شغل حقيقي!', en: 'Yes! That’s the way {nick}!' },
    { ar: 'الله ينور عليك! شغل عالي يا {nick}!', en: 'Brilliant work {nick}! Really well done.' },
    { ar: 'خلصت؟! أهو ده الكلام يا {nick}! 🎉', en: 'You finished?! That’s what I’m talking about {nick}! 🎉' },
    { ar: 'سجّلتها في تقدّمك يا {nick}. خطوة تستاهل الفخر!', en: 'I’ve saved that in your progress {nick}. Be proud!' },
    { ar: 'مبروك يا {nick}! خطوة أكبر من اللي فاتت!', en: 'Congratulations {nick}! That was a big step.' },
    { ar: 'النتيجة دي تستاهل شاي إضافي يا {nick}!', en: 'That result deserves an extra tea {nick}!' },
  ],
  silent: [
    { ar: 'هتفضل صامت يا {nick}، وأنا هنا لو احتجتني!', en: 'I’ll stay quiet {nick}, but I’m here whenever you need me.' },
    { ar: 'تمام يا {nick}، هادي معاك!', en: 'Got it {nick} — quiet mode on.' },
  ],
};

export const teaInvites: Line[] = [
  { ar: 'وقت الشاي! بسكوتة سقسقة ونفس صغير، وبعدها نكمل.', en: 'Tea time {nick}! Dip a biscuit, take a breath, then come back.' },
  { ar: 'اتفضلوا يا ناس، الشاي جاهز والبسكوت مستني!', en: 'Come on in — tea is ready and the biscuits are waiting!' },
  { ar: 'الشاي وصل يا {nick}، والبسكوت كمان على حسابنا!', en: 'Tea is served {nick}, and the biscuits are on the house!' },
  { ar: 'الشاي جاهز! استراحة صغيرة وبعدها نرجع للمذاكرة.', en: 'Enjoy {nick} — just don’t forget we study after tea!' },
  { ar: 'الشاي من غير بسكوت؟ دي مش استراحة دي عقوبة!', en: 'Tea without a biscuit? That’s a punishment, not a break!' },
  { ar: 'أهو الشاي جه، ناقص بس نخلص المحاضرة!', en: 'Tea is here — now we only have the lecture left!' },
  { ar: 'صحة وعافية يا {nick}!', en: 'Cheers {nick}! Enjoy every sip.' },
  { ar: 'استراحة صغيرة يا {nick}؟ الشاي جاهز والبسكوت مستني!', en: 'A small break {nick}? Tea is ready and the biscuits are waiting.' },
  { ar: 'الشاي بيقول: نفس عميق، وأنا مستني! 🫖', en: 'The teapot says: take a breath, champion — I’ll wait for you! 🫖' },
  { ar: 'البسكوت اتصفّ صفين وهو مستني يغرق في الشاي!', en: 'The biscuits lined up, ready to make a heroic dip.' },
  { ar: 'يا {nick}، حتى القط بيشرب شاي... يعني ده نظام!', en: 'Even the cat drinks tea {nick} — it’s basically a rule.' },
  { ar: 'استراحة من غير شاي؟ كأنك كملت المذاكرة من غير مراجعة!', en: 'A break without tea is like finishing revision without checking your answers.' },
  { ar: 'الشاي جاهز، والبسكوت قال إنه مستعد للتضحية!', en: 'Tea is ready, and the biscuit volunteered for the dunk.' },
  { ar: 'بسكوتة صغيرة يا {nick}، والدنيا مش هتقع لو أخدنا وقفة قصيرة!', en: 'Have a biscuit {nick} — the world won’t fall apart if you stretch your legs.' },
  { ar: 'شاي يا {nick}؟ السكر بيادّي تحياته!', en: 'Tea {nick}? The sugar sends its regards!' },
  { ar: 'قطّي الصغير حطّ لك الشاي على المكتب، بس متقولش إنه انا!', en: 'My tiny cat put tea on your desk — but don’t tell him it was me.' },
];

export const dipReactions: Line[] = [
  { ar: 'يا سلام! كده البسكوت بقى مظبوط!', en: 'Perfection! That biscuit is now exactly right.' },
  { ar: 'بالراحة، من غير غرق للبسكوتة! 😂', en: 'Gently now — don’t drown the biscuit! 😂' },
  { ar: 'أهو ده الكلام، شاي وبسكوت وبعدها نرجع نكسر الدنيا!', en: 'That’s the spirit — tea, biscuit, then back to conquering.' },
  { ar: 'استنّى، دي لسه محتاجة سقسقة كمان!', en: 'Wait — that one needs another little dip!' },
  { ar: 'سقسقة يا {nick}؟ عاش!', en: 'A proper dip {nick}? Beautiful!' },
  { ar: 'البسكوتة دي اتدربت على التركيز!', en: 'That biscuit has been practising focus!' },
  { ar: 'شاي وبسكوت... كده الدنيا تمام يا {nick}!', en: 'Tea and biscuits... now the world is right {nick}.' },
  { ar: 'القط صفّق! أو بالأحرى حرك ذيله، دي نفس الحاجة!', en: 'The cat applauded! Well, it wagged its tail — same thing.' },
  { ar: 'دي كانت سقسقة بطولية، هنسجلها في السجلات!', en: 'That was a heroic dip — we’re writing it into the record books!' },
  { ar: 'البسكوتة خلصت، بس الشاي لسه بيقول كلمة واحدة: «كمل»!', en: 'The biscuit is gone, but the tea still has one word: “continue”!' },
  { ar: 'يا {nick}، حتى السمكة غارت من البسكوتة!', en: '{nick}, even the fish is jealous of that biscuit!' },
  { ar: 'بالراحة، إحنا مش بنغرق البسكوت، إحنا بنمنحه إجازة!', en: 'Easy now — we’re not drowning the biscuit, we’re giving it a holiday.' },
  { ar: 'تمام! دلوقتي عندك طاقة تكمل ربع ساعة كمان!', en: 'Perfect! Now you have energy for another fifteen minutes!' },
  { ar: 'القط أخد رشفة وبعت لك تحياته يا {nick}!', en: 'The cat took a sip and sent you its regards {nick}!' },
  { ar: 'لو البسكوتة نزلت، اعتبرها غطست في بحر الشاي!', en: 'If the biscuit slips, just call it a swim in the tea sea.' },
];

/**
 * Saved-preference invitations. The neutral form is completely gender-free.
 * Only an explicit feminine address preference switches to the feminine form.
 */
export const treatOpeners: Record<DrinkId, { neutral: Line; feminine: Line }> = {
  tea: {
    neutral: { ar: 'الشاي جاهز!', en: 'Here is your tea!' },
    feminine: { ar: 'اتفضلي الشاي بتاعك!', en: 'Here is your tea!' },
  },
  bubble_tea: {
    neutral: { ar: 'البوبا تي جاهز!', en: 'Here is your bubble tea!' },
    feminine: { ar: 'اتفضلي البوبا تي بتاعتك!', en: 'Here is your bubble tea!' },
  },
  coffee: {
    neutral: { ar: 'قهوتك جاهزة!', en: 'Here is your coffee!' },
    feminine: { ar: 'اتفضلي قهوتك!', en: 'Here is your coffee!' },
  },
  iced_coffee: {
    neutral: { ar: 'القهوة المثلجة جاهزة!', en: 'Here is your iced coffee!' },
    feminine: { ar: 'اتفضلي القهوة المثلجة بتاعتك!', en: 'Here is your iced coffee!' },
  },
  hot_chocolate: {
    neutral: { ar: 'الشوكولاتة السخنة جاهزة والمارشميلو!', en: 'Here is your hot chocolate with marshmallows!' },
    feminine: { ar: 'اتفضلي الشوكولاتة السخنة بتاعتك والمارشميلو!', en: 'Here is your hot chocolate with marshmallows!' },
  },
  other: {
    neutral: { ar: 'مشروبك المفاجئ جاهز!', en: 'Here is your surprise drink!' },
    feminine: { ar: 'اتفضلي مشروبك المفاجئ!', en: 'Here is your surprise drink!' },
  },
};

/** {snack} and {drink} are replaced with the saved catalog labels at render time. */
export const treatReactions: Record<SnackId, Line[]> = {
  biscuits: [
    { ar: 'سقسقة {snack} في {drink} تمام! نفس صغير، وبعدين نكمّل بهدوء.', en: 'That {snack} dip in your {drink} is just right. A small breath, then we continue calmly.' },
    { ar: 'بالراحة في السقسقة، {snack} مش لازم يغرق كله.', en: 'Easy with the dip — no need to drown the {snack}.' },
    { ar: 'أهو {snack} اتسقسق مظبوط. استراحة صغيرة ونرجع.', en: 'The {snack} dipped perfectly. Small break, then back to it.' },
  ],
  cookies: [
    { ar: 'قضمة {snack} مقرمشة مع {drink}... كده الدنيا تمام.', en: 'A crunchy {snack} bite with your {drink} — now the world is right.' },
    { ar: 'صوت {snack} وهو مقرمش حلو. لوحّة صغيرة بس ممتعة!', en: 'That {snack} crunch is a lovely sound. A tiny, very satisfying moment!' },
    { ar: 'قرمشة {snack} تمام. نفس صغير، وبعدين نكمل بالراحة.', en: 'That {snack} crunch is perfect. A small breath, then we carry on steadily.' },
  ],
  cake: [
    { ar: 'لقمة {snack} حلوة مع {drink}... لحظة تستاهل.', en: 'A sweet {snack} bite with your {drink}. A moment worth keeping.' },
    { ar: 'قضمة {snack} صغيرة، واستراحة صغيرة، ومن غير أي ضغط.', en: 'A small {snack} bite, a small break, and absolutely no pressure.' },
    { ar: 'لقمة {snack} مظبوطة. نكمّل في الوقت اللي يناسبك.', en: 'That {snack} bite landed just right. We continue whenever it suits you.' },
  ],
  nuts: [
    { ar: 'قرمشة {snack} مع {drink}... طاقة صغيرة مريحة.', en: 'A crunchy {snack} bite with your {drink} — a gentle little boost.' },
    { ar: '{snack} مقرمشة ومش محتاجة تحضير. قضمة صغيرة واستراحة لطيفة.', en: '{snack} are crunchy and need no preparation. A small bite and a gentle rest.' },
    { ar: 'قرمشة {snack} تمام، والباقي نكمّله بهدوء.', en: 'That {snack} crunch is just right; we will finish the rest calmly.' },
  ],
  fruit: [
    { ar: 'قضمة {snack} منعشة مع {drink}... نفس عميق واستراحة لطيفة.', en: 'A fresh {snack} bite with your {drink}. A deep breath and a gentle rest.' },
    { ar: '{snack} خفيفة ولطيفة. قضمة صغيرة ومن غير أي التزام.', en: '{snack} is light and gentle. A small bite, with no obligation.' },
    { ar: 'قضمة {snack} منعشة تمام. نرجع نكمّل بهدوء.', en: 'That {snack} bite is nicely fresh. We will continue calmly.' },
  ],
};

/** Short, joke-free interaction words used when jokes are off or reduced. */
export const treatInteractionWords: Record<SnackId, { ar: string; en: string }> = {
  biscuits: { ar: 'سقسقة', en: 'a dip of the' },
  cookies: { ar: 'قرمشة', en: 'a crunchy bite of' },
  cake: { ar: 'لقمة', en: 'a bite of' },
  nuts: { ar: 'قرمشة', en: 'a crunchy bite of' },
  fruit: { ar: 'قضمة', en: 'a fresh bite of' },
};

export const collegeNicknames: Record<CollegeId, { masculine: string; feminine: string; neutral: string }> = {
  engineering: { masculine: 'يا بشمهندس', feminine: 'يا بشمهندسة', neutral: 'يا هندسة' },
  medicine: { masculine: 'يا دكتور', feminine: 'يا دكتورة', neutral: 'يا دكتور المستقبل' },
  dentistry: { masculine: 'يا دكتور الأسنان', feminine: 'يا دكتورة الأسنان', neutral: 'يا دكتور الأسنان' },
  pharmacy: { masculine: 'يا دكتور الصيدلة', feminine: 'يا دكتورة الصيدلة', neutral: 'يا دكتور الصيدلة' },
  computer_science: { masculine: 'يا مهندس الكود', feminine: 'يا مهندسة الكود', neutral: 'يا مهندس الكود' },
  science: { masculine: 'يا عالم', feminine: 'يا عالمة', neutral: 'يا عالم المستقبل' },
  commerce: { masculine: 'يا أستاذ التجارة', feminine: 'يا أستاذة التجارة', neutral: 'يا أستاذ التجارة' },
  business: { masculine: 'يا أستاذ الإدارة', feminine: 'يا أستاذة الإدارة', neutral: 'يا أستاذ الإدارة' },
  other: { masculine: 'يا صاحبي', feminine: 'يا صاحبتي', neutral: 'يا صاح' },
};

export const englishNicknames: Record<CollegeId, { masculine: string; feminine: string; neutral: string }> = {
  engineering: { masculine: 'engineer', feminine: 'engineer', neutral: 'engineer' },
  medicine: { masculine: 'future doctor', feminine: 'future doctor', neutral: 'future doctor' },
  dentistry: { masculine: 'dentist-to-be', feminine: 'dentist-to-be', neutral: 'dentist-to-be' },
  pharmacy: { masculine: 'pharmacist-to-be', feminine: 'pharmacist-to-be', neutral: 'pharmacist-to-be' },
  computer_science: { masculine: 'code engineer', feminine: 'code engineer', neutral: 'code engineer' },
  science: { masculine: 'scientist', feminine: 'scientist', neutral: 'scientist' },
  commerce: { masculine: 'trader', feminine: 'trader', neutral: 'trader' },
  business: { masculine: 'manager', feminine: 'manager', neutral: 'manager' },
  other: { masculine: 'friend', feminine: 'friend', neutral: 'friend' },
};

/** Used when the user disables college nicknames. */
export const plainNickname = { ar: 'يا صاح', en: 'friend' };

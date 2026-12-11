import type {
  AddressPreference, AddressStyle, BatteryMode, CollegeId, CompanionState, IntervalKind,
  Localized, Personality, SessionStatus, StudyMode, ThemeMode,
} from '../types';
import { L } from '../lib/utils';

export { tx } from '../lib/utils';

export const tagline = L('Your Focus. Your Buddy. Your Success.', 'مش لازم تذاكر لوحدك... صاحبك معاك!');

export const common = {
  save: L('Save changes', 'حفظ التغييرات'),
  cancel: L('Cancel', 'إلغاء'),
  close: L('Close', 'إغلاق'),
  continue: L('Continue', 'متابعة'),
  back: L('Back', 'رجوع'),
  start: L('Start', 'ابدأ'),
  stop: L('Stop', 'إيقاف'),
  skip: L('Skip', 'تخطي'),
  optional: L('Optional', 'اختياري'),
  required: L('Required', 'مطلوب'),
  yes: L('Yes', 'أيوه'),
  no: L('No', 'لا'),
  minutes: L('minutes', 'دقائق'),
  hours: L('hours', 'ساعات'),
  today: L('Today', 'النهارده'),
  thisWeek: L('This week', 'الأسبوع ده'),
  loading: L('Loading…', 'جاري التحميل…'),
  demo: L('SECURE SERVER MODE', 'وضع الخادم الآمن'),
  demoHint: L(
    'Identity and group chat are handled by the server with a 20-hour HttpOnly session. Your notes, timer and camera frames stay private on this device.',
    'الهوية ومحادثات المجموعات بيتعملوا على الخادم بجلسة آمنة مدتها 20 ساعة. ملاحظاتك ومؤقتك وصور الكاميرا بتفضل خاصة على جهازك.',
  ),
  cameraOff: L('Camera off', 'الكاميرا مطفية'),
  cameraOn: L('Camera active', 'الكاميرا شغالة'),
};

export const collegeLabels: Record<CollegeId, Localized> = {
  engineering: L('Engineering', 'الهندسة'),
  medicine: L('Medicine', 'الطب'),
  dentistry: L('Dentistry', 'طب الأسنان'),
  pharmacy: L('Pharmacy', 'الصيدلة'),
  computer_science: L('Computer Science', 'علوم الحاسب'),
  science: L('Science', 'العلوم'),
  commerce: L('Commerce', 'التجارة'),
  business: L('Business Administration', 'إدارة الأعمال'),
  other: L('Other', 'أخرى'),
};

export const addressLabels: Record<AddressPreference, Localized> = {
  masculine: L('Masculine — يا بشمهندس', 'مذكّر — يا بشمهندس'),
  feminine: L('Feminine — يا بشمهندسة', 'مؤنّث — يا بشمهندسة'),
  neutral: L('Neutral — يا هندسة', 'محايد — يا هندسة'),
};

export const addressStyleLabels: Record<AddressStyle, Localized> = {
  auto: L('Automatic from my profile', 'تلقائي من بروفايلي'),
  nickname: L('College nickname', 'لقب الكلية'),
  title: L('My preferred title', 'اللقب اللي فضّلته'),
  firstName: L('My first name only', 'اسمي الأول بس'),
  off: L('No direct addressing', 'من غير مناداة'),
};

export const personalityLabels: Record<Personality, Localized> = {
  quiet: L('Quiet — minimal interruptions', 'هادئ — مقاطعات قليلة'),
  funny: L('Funny — jokes and tea', 'ضحوك — نكت وشاي'),
  adaptive: L('Adaptive — follows your rhythm', 'متكيف — بيتابع إيقاعك'),
};

export const modeLabels: Record<StudyMode, Localized> = {
  screen: L('Screen study', 'مذاكرة على الشاشة'),
  paper: L('Paper & pen', 'ورقة وقلم'),
  mixed: L('Mixed', 'مختلط'),
};

export const modeHelp: Record<StudyMode, Localized> = {
  screen: L('Your face is expected near the screen. Looking away briefly is never a penalty.', 'متوقع إن وجهك قرب الشاشة. النظر بعيد لحظة مش عقوبة أبدًا.'),
  paper: L('Looking down at a book or writing is normal here. Face absence is not scored.', 'النظر لكتب أو الكتابة طبيعي هنا. مش بنقيّم غياب الوجه.'),
  mixed: L('You move between screen and paper. We use the longest, most forgiving thresholds.', 'بتتنقل بين الشاشة والورق. بنستخدم أطول وأرحم حدود زمنية.'),
};

export const batteryLabels: Record<BatteryMode, Localized> = {
  performance: L('Performance — fastest analysis', 'الأداء — تحليل أسرع'),
  balanced: L('Balanced — recommended', 'متوازن — المفضل'),
  battery: L('Battery saver — fewer checks', 'توفير البطارية — فحص أقل'),
};

export const themeLabels: Record<ThemeMode, Localized> = {
  light: L('Light', 'فاتح'),
  dark: L('Dark', 'داكن'),
  system: L('System', 'حسب النظام'),
};

export const intervalLabels: Record<IntervalKind, Localized> = {
  uninterrupted: L('Uninterrupted', 'متواصل'),
  possible_interruption: L('Possible interruption', 'انقطاع محتمل'),
  break: L('Break', 'استراحة'),
  unknown: L('Unknown / unclassified', 'غير معروف / غير مصنّف'),
};

export const statusLabels: Record<SessionStatus, Localized> = {
  scheduled: L('Scheduled', 'مجدول'),
  active: L('Active', 'شغالة'),
  paused: L('Paused', 'موقوفة'),
  completed: L('Completed', 'خلصت'),
  partial: L('Ended early', 'خلصت بدري'),
  abandoned: L('Abandoned', 'اتوقفت'),
};

export const companionLabels: Record<CompanionState, Localized> = {
  focus: L('Focus mode', 'وضع التركيز'),
  possible_distraction: L('Possible interruption', 'انقطاع محتمل'),
  tea_break: L('Tea break', 'استراحة شاي'),
  motivation: L('Motivation', 'تحفيز'),
  rest: L('Rest', 'راحة'),
  celebration: L('Celebration', 'احتفال'),
  silent: L('Silent', 'صامت'),
};

export const nav = {
  home: L('Home', 'الرئيسية'),
  planner: L('Plan a session', 'خطط جلسة'),
  room: L('My study room', 'غرفتي'),
  community: L("Who's studying", 'مين بيداكر'),
  progress: L('My journey', 'رحلتي'),
  profile: L('My account', 'حسابي'),
  settings: L('Study settings', 'إعدادات المذاكرة'),
  companion: L('Companion preferences', 'تفضيلات الرفيق'),
  privacy: L('Privacy', 'الخصوصية'),
  help: L('Help & FAQ', 'المساعدة'),
};

import type { Localized } from '../types';
import { L } from '../lib/utils';

export type MemeArt = 'tea' | 'books' | 'clock' | 'papers' | 'code' | 'exam' | 'bed' | 'lab' | 'phone';

export interface Meme {
  id: string;
  category: string;
  art: MemeArt;
  caption: Localized;
}

/** Original captions and original SVG art — no scenes or dialogue copied from TV. */
export const memes: Meme[] = [
  { id: 'm-tea-1', category: 'tea', art: 'tea', caption: L('Me: “one quick tea break” / Also me: 27 minutes later', 'أنا: «استراحة شاي سريعة» / أنا كمان: بعد ٢٧ دقيقة') },
  { id: 'm-tea-2', category: 'tea', art: 'tea', caption: L('The biscuit dipped itself. I take no responsibility.', 'البسكوتة غمست نفسها. أنا بريء.') },
  { id: 'm-tea-3', category: 'tea', art: 'tea', caption: L('Tea: the official study group chairman', 'الشاي: رئيس اتحاد المذاكرة الشرعي') },
  { id: 'm-uni-1', category: 'university', art: 'books', caption: L('My timetable and I are in a complicated relationship', 'الجدول وأنا في علاقة معقدة') },
  { id: 'm-uni-2', category: 'university', art: 'clock', caption: L('Lecture starts at 9. My brain logs in at 9:07.', 'المحاضرة الساعة ٩. مخي بيسجّل دخول ٩:٠٧.') },
  { id: 'm-eng-1', category: 'engineering', art: 'papers', caption: L('Mechanics sheet: “just apply the formula.” The formula: “good luck.”', '-sheet الميكانيكا: «بس طبّق القانون». القانون: «بالتوفيق».') },
  { id: 'm-eng-2', category: 'engineering', art: 'papers', caption: L('Engineering students: professionally confused since day one', 'طلبة الهندسة: مرتبكون محترفيًا من اليوم الأول') },
  { id: 'm-med-1', category: 'medicine', art: 'lab', caption: L('Anatomy flashcards: my brain has entered airplane mode', 'كروتش التشريح: مخي دخل وضع الطيران') },
  { id: 'm-med-2', category: 'medicine', art: 'books', caption: L('Future doctor, current owner of 14 highlighters', 'دكتور المستقبل، مالك حالي لـ ١٤ قلم تحديد') },
  { id: 'm-pro-1', category: 'procrastination', art: 'bed', caption: L('I opened the book. That counts as progress, right?', 'فتحت الكتاب. ده تقدّم، صح؟') },
  { id: 'm-pro-2', category: 'procrastination', art: 'clock', caption: L('Five more minutes has a suspiciously large family', '«خمس دقائق كمان» عيلتها كبيرة جدًا') },
  { id: 'm-pro-3', category: 'procrastination', art: 'phone', caption: L('My notification bar and I are not on speaking terms', 'أنا وشريط الإشعارات مش بنتكلم') },
  { id: 'm-return-1', category: 'return', art: 'books', caption: L('Back from a break: the book looks personally offended', 'رجعت من استراحة: الكتاب بياخد مني موقف شخصي') },
  { id: 'm-return-2', category: 'return', art: 'clock', caption: L('Me reopening the notes: “We meet again.”', 'أنا بفتح الملاحظات تاني: «التقينا تاني».') },
  { id: 'm-last-1', category: 'last-minute', art: 'clock', caption: L('Studying at the last minute is an extreme sport', 'المذاكرة في آخر لحظة رياضة خطرة') },
  { id: 'm-last-2', category: 'last-minute', art: 'books', caption: L('My brain: “We should have started earlier.” Me: “Not now.”', 'مخي: «كان لازم نبدأ بدري». أنا: «مش دلوقتي».') },
  { id: 'm-q-1', category: 'hard-question', art: 'exam', caption: L('Question 3 asked who I am and what my goals are', 'السؤال التالت سألني مين أنا وإيه أهدافي') },
  { id: 'm-q-2', category: 'hard-question', art: 'exam', caption: L('I read the question. The question read me.', 'قرأت السؤال. السؤال قرأني.') },
  { id: 'm-done-1', category: 'finished', art: 'papers', caption: L('Assignment submitted. I have evolved into a potato.', 'اتسّلم الواجب. تطورت لبطاطس.') },
  { id: 'm-done-2', category: 'finished', art: 'tea', caption: L('Task complete. Tea is now a legal requirement.', 'المهمة خلصت. الشاي بقى مطلب قانوني.') },
];

export const memeCategories: Record<string, Localized> = {
  tea: L('Tea & biscuits', 'شاي وبسكوت'),
  university: L('University exhaustion', 'تعب الجامعة'),
  engineering: L('Engineering exam stress', 'ضغط امتحانات الهندسة'),
  medicine: L('Medical study pressure', 'ضغط مذاكرة الطب'),
  procrastination: L('Procrastination', 'تسويف'),
  return: L('Back to work', 'الرجوع للشغل'),
  'last-minute': L('Last-minute studying', 'مذاكرة آخر لحظة'),
  'hard-question': L('Unexpected hard questions', 'أسئلة صعبة مش متوقعة'),
  finished: L('Finished the assignment', 'خلصت الواجب'),
};

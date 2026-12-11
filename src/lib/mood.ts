import type { Localized, MoodId } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });

export const moodOptions: { id: Exclude<MoodId, 'none'>; emoji: string; label: Localized; support: Localized }[] = [
  { id: 'happy', emoji: '😊', label: L('Good', 'مزاج حلو'), support: L('Love this energy. Keep it gentle and keep going.', 'الطاقة دي حلوة جدًا. الاستمرار على مهل.') },
  { id: 'okay', emoji: '😐', label: L('Okay', 'عادي'), support: L('Okay is a fine place to start. One small task is enough.', 'العادي بداية كافية. مهمة صغيرة واحدة تكفي.') },
  { id: 'sad', emoji: '😔', label: L('Low', 'مزاج منخفض'), support: L('I’m here with you. You do not have to feel great to begin.', 'أنا معاك. مش لازم تكون في أحسن حال عشان تبدأ.') },
  { id: 'tired', emoji: '😫', label: L('Tired', 'إجهاد'), support: L('Tired is information, not failure. A short reset is allowed.', 'التعب إشارة مش فشل. استراحة قصيرة مسموحة.') },
  { id: 'anxious', emoji: '😰', label: L('Anxious', 'قلق'), support: L('Let’s make the next step tiny. Breathe, then choose one line.', 'خلّي الخطوة الجاية صغيرة جدًا. نفس عميق وبعدها سطر واحد.') },
  { id: 'sleepy', emoji: '😴', label: L('Sleepy', 'نعاس'), support: L('If sleep is what you need, that is a valid choice. No pressure.', 'لو النوم هو المطلوب، ده اختيار سليم. مفيش أي ضغط.') },
  { id: 'strong', emoji: '💪', label: L('Strong', 'طاقة قوية'), support: L('Proud of you. Use that strength kindly, not harshly.', 'ده إنجاز. القوة بلطف، مش بقسوة.') },
];

export function normalizeMood(value: unknown): MoodId {
  return moodOptions.some((option) => option.id === value) ? value as MoodId : 'none';
}

export function moodSupport(mood: MoodId): Localized {
  return moodOptions.find((option) => option.id === mood)?.support
    ?? L('You can change this any time. It stays private unless you choose to share it.', 'تقدر تغيّرها في أي وقت. بتفضل خاصة إلا لو تم اختيار المشاركة.');
}

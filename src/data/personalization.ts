import type { AnimalId, DrinkId, Localized, SnackId } from '../types';
import { L } from '../lib/utils';

export interface PersonalizationOption<T extends string> {
  id: T;
  label: Localized;
  hint: Localized;
}

/** One shared source of truth for signup, onboarding and Settings. */
export const animalOptions: PersonalizationOption<AnimalId>[] = [
  { id: 'cat', label: L('Cat', 'قط'), hint: L('Curious, independent and playful.', 'فضولي ومستقل وعايز يلعب.') },
  { id: 'dog', label: L('Dog', 'كلب'), hint: L('Energetic, playful and friendly.', 'نشيط ومرح وصديق جدًا.') },
  { id: 'fox', label: L('Fox', 'ثعلب'), hint: L('Clever and active.', 'ذكي ونشيط.') },
  { id: 'rabbit', label: L('Rabbit', 'أرنب'), hint: L('Gentle and energetic.', 'لطيف ونشيط.') },
  { id: 'mouse', label: L('Mouse', 'فأر'), hint: L('Small, quick and curious.', 'صغير وسريع وفضولي.') },
  { id: 'snake', label: L('Snake', 'ثعبان'), hint: L('Calm and patient.', 'هادئ وصبور.') },
  { id: 'other', label: L('Another animal', 'حيوان تاني'), hint: L('A friendly surprise companion.', 'صاحب مفاجئ ولطيف.') },
];

export const drinkOptions: PersonalizationOption<DrinkId>[] = [
  { id: 'tea', label: L('Egyptian tea', 'شاي مصري'), hint: L('Classic, warm and familiar.', 'كلاسيكي ودافي ومألوف.') },
  { id: 'coffee', label: L('Hot coffee', 'قهوة سخنة'), hint: L('A warm, familiar cup for long sessions.', 'فنجان دافي ومألوف للجلسات الطويلة.') },
  { id: 'bubble_tea', label: L('Bubble tea with straw and boba', 'شاي فقاعات باص وكرات'), hint: L('Straw, boba and a playful sip.', 'باص وكرات وارتشافة مضحكة.') },
  { id: 'iced_coffee', label: L('Iced coffee with ice', 'قهوة مثلجة بالثلج'), hint: L('Cool cubes for a long session.', 'مكعبات ثلج للجلسة الطويلة.') },
  { id: 'hot_chocolate', label: L('Hot chocolate', 'شوكولاتة سخنة'), hint: L('Soft steam and marshmallows.', 'بخار ناعم ومارشميلو.') },
  { id: 'other', label: L('Another Egyptian drink', 'مشروب تاني'), hint: L('A cosy surprise for your break.', 'مفاجئة لطيفة لاستراحتك.') },
];

export const snackOptions: PersonalizationOption<SnackId>[] = [
  { id: 'biscuits', label: L('Biscuits', 'بسكويت'), hint: L('The original tea companion.', 'رفيق الشاي الأصلي.') },
  { id: 'cookies', label: L('Cookies', 'كوكيز'), hint: L('Sweet and crumbly.', 'حلو ومفتّت.') },
  { id: 'cake', label: L('Cake', 'كعكة'), hint: L('A soft little celebration.', 'احتفال صغير وهادي.') },
  { id: 'nuts', label: L('Nuts', 'مكسرات'), hint: L('A small crunchy boost.', 'قضمة مقرمشة صغيرة.') },
  { id: 'fruit', label: L('Fruit', 'فاكهة'), hint: L('Fresh and light.', 'خفيفة ومنعشة.') },
];

export const defaultAnimal: AnimalId = 'cat';
export const defaultDrink: DrinkId = 'tea';
export const defaultSnack: SnackId = 'biscuits';

export function normalizeAnimal(value: unknown): AnimalId {
  return animalOptions.some((o) => o.id === value) ? value as AnimalId : defaultAnimal;
}

export function normalizeDrink(value: unknown): DrinkId {
  return drinkOptions.some((o) => o.id === value) ? value as DrinkId : defaultDrink;
}

export function normalizeSnack(value: unknown): SnackId {
  return snackOptions.some((o) => o.id === value) ? value as SnackId : defaultSnack;
}

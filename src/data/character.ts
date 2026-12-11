import type { CharacterType, Localized, PixelCharacter } from '../types';
import { L } from '../lib/utils';
import { drinkOptions, snackOptions } from './personalization';

export interface CharacterOption {
  id: string;
  label: Localized;
  hint: Localized;
  /** Lifetime completed hours required. The server catalogue is authoritative. */
  hours?: number;
  /** Which explicit character type may wear it. */
  for?: CharacterType | 'all';
  /** Rare set, shown as the final reward tier. */
  rare?: boolean;
}

/** The two full-body choices shown during signup. There is no default. */
export const characterTypeOptions: { id: CharacterType; label: Localized; hint: Localized }[] = [
  {
    id: 'female',
    label: L('Female character', 'شخصية بنت'),
    hint: L('A full-body pixel character with dresses, hairstyles and accessories.', 'شخصية بكسل كاملة بهدوم وتسريحات وإكسسوارات.'),
  },
  {
    id: 'male',
    label: L('Male character', 'شخصية ولد'),
    hint: L('A full-body pixel character with outfits, hairstyles and accessories.', 'شخصية بكسل كاملة بهدوم وتسريحات وإكسسوارات.'),
  },
];

export const skinOptions: CharacterOption[] = [
  { id: 'sand', label: L('Sand', 'رملي'), hint: L('Warm neutral tone.', 'درجة دافية محايدة.'), hours: 0 },
  { id: 'olive', label: L('Olive', 'زيتوني'), hint: L('Golden olive tone.', 'درجة زيتونية دافية.'), hours: 0 },
  { id: 'rose', label: L('Rose', 'وردي'), hint: L('Soft rose tone.', 'درجة وردية ناعمة.'), hours: 0 },
  { id: 'deep', label: L('Deep', 'داكن'), hint: L('Rich deep tone.', 'درجة داكنة غنية.'), hours: 0 },
];

/** Only the first two hairstyles are starters; the rest unlock every few hours. */
export const hairOptions: CharacterOption[] = [
  { id: 'short', label: L('Short', 'قصير'), hint: L('Tidy and simple.', 'مرتب وبسيط.'), hours: 0 },
  { id: 'curly', label: L('Curly', 'مجعد'), hint: L('Bouncy curls.', 'خصلات مرحة.'), hours: 0 },
  { id: 'bun', label: L('Bun', 'كعكة'), hint: L('A neat top bun.', 'كعكة مرتبة فوق.') },
  { id: 'wave', label: L('Wave', 'موجي'), hint: L('Soft waves.', 'تموجات ناعمة.') },
  { id: 'long', label: L('Long', 'طويل'), hint: L('Long flowing hair.', 'شعر طويل منسدل.') },
  { id: 'ponytail', label: L('Ponytail', 'ذيل حصان'), hint: L('A playful ponytail.', 'ذيل حصان مرح.') },
  { id: 'braids', label: L('Braids', 'ضفائر'), hint: L('Two cheerful braids.', 'ضفيرتين مبهجتين.') },
  { id: 'pixie', label: L('Pixie', 'بيكسي'), hint: L('A short cropped cut.', 'قصّة قصيرة أنيقة.') },
  { id: 'spacebuns', label: L('Space buns', 'كعكتين'), hint: L('Two playful buns.', 'كعكتين مرحتين.') },
  { id: 'wolfcut', label: L('Wolf cut', 'قصّة وولف'), hint: L('Layered and bold.', 'طبقات جريئة.') },
];

export const hairColorOptions: CharacterOption[] = [
  { id: 'dark', label: L('Dark', 'داكن'), hint: L('Deep dark brown.', 'بني داكن.'), hours: 0 },
  { id: 'brown', label: L('Brown', 'بني'), hint: L('Warm brown.', 'بني دافي.'), hours: 0 },
  { id: 'auburn', label: L('Auburn', 'بني محمر'), hint: L('Red-brown shine.', 'لمعة بني محمر.') },
  { id: 'blonde', label: L('Blonde', 'أشقر'), hint: L('Sunny blonde.', 'أشقر مشمس.') },
  { id: 'black', label: L('Black', 'أسود'), hint: L('Glossy jet black.', 'أسود لامع.') },
  { id: 'pastelPink', label: L('Pastel pink', 'وردي باستيل'), hint: L('Soft candy pink.', 'وردي ناعم.') },
  { id: 'oceanBlue', label: L('Ocean blue', 'أزرق بحري'), hint: L('Cool ocean blue.', 'أزرق بحري هادي.') },
  { id: 'silver', label: L('Silver', 'فضي'), hint: L('Moonlight silver.', 'فضي ضوء القمر.') },
];

/**
 * Shared outfit catalog. `for: 'all'` items are safe for every character;
 * dresses and the scholar vest are explicitly typed so switching character
 * type never shows an incompatible outfit. `hours` is filled from the server
 * catalogue in the editor, because the reward schedule is owned there.
 */
export const outfitOptions: CharacterOption[] = [
  { id: 'hoodie', label: L('Hoodie', 'هودي'), hint: L('Cosy and ready to study.', 'دافي وجاهز للمذاكرة.'), hours: 0, for: 'all' },
  { id: 'tee', label: L('Simple tee', 'تيشيرت بسيط'), hint: L('A clean everyday top.', 'تيشيرت بسيط لكل يوم.'), hours: 0, for: 'all' },
  { id: 'labcoat', label: L('Lab coat', 'معطف مختبر'), hint: L('For the science sessions.', 'لجلسات العلوم.'), for: 'all' },
  { id: 'sporty', label: L('Sporty', 'رياضي'), hint: L('Light and active.', 'خفيف وحيوي.'), for: 'all' },
  { id: 'dress', label: L('Flutter dress', 'فستان'), hint: L('A bright, floaty dress.', 'فستان مبهج وخفيف.'), for: 'female' },
  { id: 'vest', label: L('Scholar vest', 'جيليه المذاكرة'), hint: L('A smart study vest.', 'جيليه أنيق للمذاكرة.'), for: 'male' },
  { id: 'sundress', label: L('Sun dress', 'فستان صيفي'), hint: L('A sunny day dress.', 'فستان صيفي مشمس.'), for: 'female' },
  { id: 'plaid', label: L('Plaid shirt', 'قميص كاروهات'), hint: L('A cosy checked shirt.', 'قميص دافي بالكاروهات.'), for: 'all' },
  { id: 'overalls', label: L('Overalls', 'أوفرول'), hint: L('Practical study overalls.', 'أوفرول عملي للمذاكرة.'), for: 'all' },
  { id: 'kimono', label: L('Kimono', 'كيمونو'), hint: L('A calm patterned robe.', 'روب بنقشة هادية.'), for: 'all' },
  { id: 'raincoat', label: L('Raincoat', 'معطف مطر'), hint: L('Ready for rainy days.', 'جاهز للأيام الممطرة.'), for: 'all' },
  { id: 'starcloak', label: L('Star cloak', 'عباءة النجوم'), hint: L('A rare reward for steady focus.', 'مكافأة نادرة للتركيز المستمر.'), for: 'all', rare: true },
  { id: 'royalRobe', label: L('Royal robe', 'روب ملكي'), hint: L('A rare royal set.', 'طقم ملكي نادر.'), for: 'male', rare: true },
  { id: 'auroraDress', label: L('Aurora dress', 'فستان الشفق'), hint: L('A rare glowing dress.', 'فستان نادر متلألئ.'), for: 'female', rare: true },
];

export const accessoryOptions: CharacterOption[] = [
  { id: 'none', label: L('None', 'بدون'), hint: L('No extra accessory.', 'من غير إكسسوار.'), hours: 0 },
  { id: 'glasses', label: L('Glasses', 'نظارات'), hint: L('Study glasses.', 'نظارة مذاكرة.') },
  { id: 'scarf', label: L('Scarf', 'وشاح'), hint: L('A warm scarf.', 'وشاح دافي.') },
  { id: 'headphones', label: L('Headphones', 'سماعات'), hint: L('For quiet focus.', 'للتركيز الهادي.') },
  { id: 'beret', label: L('Beret', 'بيريه'), hint: L('A soft study beret.', 'بيريه ناعم للمذاكرة.') },
  { id: 'flowerCrown', label: L('Flower crown', 'إكليل ورد'), hint: L('A cheerful flower crown.', 'إكليل ورد مبهج.') },
  { id: 'catEars', label: L('Cat ears', 'ودان قطة'), hint: L('Playful cat ears.', 'ودان قطة مرحة.') },
  { id: 'crown', label: L('Crown', 'تاج'), hint: L('A focus crown.', 'تاج التركيز.') },
];

export const handheldOptions: CharacterOption[] = [
  { id: 'none', label: L('Empty hands', 'إيدين فاضية'), hint: L('Nothing in hand.', 'مفيش حاجة في الإيد.'), hours: 0 },
  { id: 'book', label: L('Book', 'كتاب'), hint: L('A favourite study book.', 'كتاب مذاكرة مفضل.') },
  { id: 'pencil', label: L('Pencil', 'قلم'), hint: L('Ready to take notes.', 'جاهز يكتب ملاحظات.') },
  { id: 'mug', label: L('Mug', 'كوب'), hint: L('A warm drink in hand.', 'مشروب دافي في الإيد.') },
  { id: 'tablet', label: L('Tablet', 'تابلت'), hint: L('A small study tablet.', 'تابلت صغير للمذاكرة.') },
  { id: 'lantern', label: L('Lantern', 'فانوس'), hint: L('A cosy little lantern.', 'فانوس صغير دافي.') },
  { id: 'trophy', label: L('Trophy', 'كأس'), hint: L('A focus trophy.', 'كأس التركيز.') },
];

export const shoeOptions: CharacterOption[] = [
  { id: 'sneakers', label: L('Sneakers', 'سنيكرز'), hint: L('Everyday study shoes.', 'جزمة مذاكرة كل يوم.'), hours: 0 },
  { id: 'boots', label: L('Boots', 'بوت'), hint: L('Sturdy little boots.', 'بوت صغير متين.') },
  { id: 'sandals', label: L('Sandals', 'صندل'), hint: L('Light summer sandals.', 'صندل صيفي خفيف.') },
  { id: 'hightops', label: L('High-tops', 'سنيكرز عالي'), hint: L('Colourful high-tops.', 'سنيكرز عالي ملوّن.') },
  { id: 'heels', label: L('Heels', 'كعب'), hint: L('A smart pair of heels.', 'كعب أنيق.') },
  { id: 'slippers', label: L('Slippers', 'شبشب'), hint: L('Cosy home slippers.', 'شبشب دافي للبيت.') },
];

export const bagOptions: CharacterOption[] = [
  { id: 'none', label: L('No bag', 'بدون شنطة'), hint: L('Hands free.', 'إيدين فاضية.'), hours: 0 },
  { id: 'backpack', label: L('Backpack', 'شنطة ظهر'), hint: L('A study backpack.', 'شنطة ظهر للمذاكرة.') },
  { id: 'tote', label: L('Tote', 'توت'), hint: L('A roomy tote bag.', 'شنطة توت واسعة.') },
  { id: 'satchel', label: L('Satchel', 'شنطة جلد'), hint: L('A smart satchel.', 'شنطة جلد أنيقة.') },
  { id: 'miniBag', label: L('Mini bag', 'شنطة صغيرة'), hint: L('A tiny going-out bag.', 'شنطة صغيرة للخروج.') },
];

/** "My Little World" props. They use the same reward rows as the wardrobes. */
export const furnitureOptions: CharacterOption[] = [
  { id: 'desk', label: L('Study desk', 'مكتب مذاكرة'), hint: L('Your everyday study corner.', 'ركن المذاكرة اليومي.'), hours: 0 },
  { id: 'plant', label: L('Plant', 'نبتة'), hint: L('A little green friend.', 'صاحب أخضر صغير.'), hours: 0 },
  { id: 'bookshelf', label: L('Bookshelf', 'رف كتب'), hint: L('Room for every finished book.', 'مكان لكل كتاب خلصته.') },
  { id: 'lamp', label: L('Lamp', 'مصباح'), hint: L('A warm study light.', 'نور مذاكرة دافي.') },
];

export const decorOptions: CharacterOption[] = [
  { id: 'none', label: L('No decoration', 'بدون ديكور'), hint: L('A clean, simple wall.', 'حيطة بسيطة وهادیة.'), hours: 0 },
  { id: 'stars', label: L('Stars', 'نجوم'), hint: L('A starry wall.', 'حيطة مليانة نجوم.') },
  { id: 'moon', label: L('Moon', 'قمر'), hint: L('A calm crescent moon.', 'هلال هادي.') },
  { id: 'garden', label: L('Garden', 'حديقة'), hint: L('A long-term garden reward.', 'مكافأة حديقة طويلة المدى.') },
];

/** Pet-only wardrobe. It is stored separately from the human cosmetics. */
export const petOutfitOptions: CharacterOption[] = [
  { id: 'none', label: L('Natural fur', 'من غير هدوم'), hint: L('No extra outfit.', 'من غير هدوم زيادة.'), hours: 0 },
  { id: 'bandana', label: L('Bandana', 'باندانا'), hint: L('A cheerful neck bandana.', 'باندانا مبهجة على الرقبة.'), hours: 0 },
  { id: 'scarf', label: L('Scarf', 'وشاح'), hint: L('A cosy little scarf.', 'وشاح صغير دافي.') },
  { id: 'starCape', label: L('Star cape', 'عباءة نجوم'), hint: L('A rare starry cape.', 'عباءة نجوم نادرة.'), rare: true },
  { id: 'raincoat', label: L('Raincoat', 'معطف مطر'), hint: L('Ready for rainy walks.', 'جاهز للتمشية في المطر.') },
  { id: 'sweater', label: L('Sweater', 'سويتر'), hint: L('A soft knitted sweater.', 'سويتر تريكو ناعم.') },
  { id: 'royalCape', label: L('Royal cape', 'عباءة ملكية'), hint: L('A rare royal cape.', 'عباءة ملكية نادرة.'), rare: true },
  { id: 'overalls', label: L('Pet overalls', 'أوفرول'), hint: L('Practical little overalls.', 'أوفرول صغير عملي.') },
];

export const petAccessoryOptions: CharacterOption[] = [
  { id: 'none', label: L('Nothing', 'بدون'), hint: L('No extra accessory.', 'من غير إكسسوار.'), hours: 0 },
  { id: 'bow', label: L('Bow', 'ربطة'), hint: L('A sweet little bow.', 'ربطة صغيرة حلوة.'), hours: 0 },
  { id: 'bell', label: L('Bell', 'جرس'), hint: L('A tiny jingly bell.', 'جرس صغير.'), },
  { id: 'tinyCrown', label: L('Tiny crown', 'تاج صغير'), hint: L('A tiny crown.', 'تاج صغير.'), },
  { id: 'flower', label: L('Flower', 'وردة'), hint: L('A flower behind the ear.', 'وردة ورا الودن.'), },
  { id: 'collar', label: L('Collar', 'طوق'), hint: L('A smart little collar.', 'طوق صغير أنيق.'), },
  { id: 'winterHat', label: L('Winter hat', 'طاقية شتاء'), hint: L('A warm knitted hat.', 'طاقية تريكو دافية.'), },
  { id: 'glasses', label: L('Pet glasses', 'نظارة'), hint: L('Clever little glasses.', 'نظارة صغيرة.') },
  { id: 'pearlCollar', label: L('Pearl collar', 'طوق لؤلؤ'), hint: L('An elegant pearl collar.', 'طوق لؤلؤ أنيق.'), rare: true },
  { id: 'royalCrown', label: L('Royal crown', 'تاج ملكي'), hint: L('A rare royal crown.', 'تاج ملكي نادر.'), rare: true },
  { id: 'backpack', label: L('Pet backpack', 'شنطة صغيرة'), hint: L('A tiny adventure backpack.', 'شنطة مغامرات صغيرة.') },
];

const labelsByCategory: Record<string, CharacterOption[]> = {
  skin: skinOptions,
  hair: hairOptions,
  hairColor: hairColorOptions,
  outfit: outfitOptions,
  shoes: shoeOptions,
  bag: bagOptions,
  accessory: accessoryOptions,
  handheld: handheldOptions,
  furniture: furnitureOptions,
  decor: decorOptions,
  drink: drinkOptions.map((option) => ({ ...option })),
  snack: snackOptions.map((option) => ({ ...option })),
  petOutfit: petOutfitOptions,
  petAccessory: petAccessoryOptions,
};

/** Localized label for any reward category, including pet-only items. */
export function cosmeticLabel(category: string, id: string): Localized {
  const found = labelsByCategory[category]?.find((option) => option.id === id);
  return found?.label ?? { en: id, ar: id };
}

export function normalizeCharacterType(value: unknown): CharacterType | '' {
  return value === 'female' || value === 'male' ? value : '';
}

/** With no explicit type yet, only unisex items are offered. */
export function isCharacterTypeCompatible(
  forType: CharacterType | 'all' | undefined,
  type: CharacterType | '',
): boolean {
  if (!forType || forType === 'all') return true;
  return type !== '' && forType === type;
}

export function outfitOptionsFor(type: CharacterType | ''): CharacterOption[] {
  return outfitOptions.filter((option) => isCharacterTypeCompatible(option.for, type));
}

/** Resolve a saved outfit to something safe to show for the chosen type. */
export function outfitForType(id: string, type: CharacterType | ''): string {
  const option = outfitOptions.find((item) => item.id === id);
  return option && isCharacterTypeCompatible(option.for, type) ? id : 'hoodie';
}

/** A complete character used for the two explicit signup previews. */
export function demoCharacter(type: CharacterType): PixelCharacter {
  return {
    type,
    skin: type === 'female' ? 'rose' : 'olive',
    hair: type === 'female' ? 'long' : 'short',
    hairColor: type === 'female' ? 'dark' : 'brown',
    outfit: type === 'female' ? 'dress' : 'vest',
    accessory: 'none',
    handheld: 'book',
    shoes: type === 'female' ? 'heels' : 'boots',
    bag: 'none',
  };
}

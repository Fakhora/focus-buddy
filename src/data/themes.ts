import type { Localized, ThemePalette } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });

/** One shared source of truth for signup, onboarding and Settings. */
export const themePaletteOptions: { id: ThemePalette; label: Localized; hint: Localized; swatch: string }[] = [
  {
    id: 'freshTeal',
    label: L('Fresh teal & green', 'أخضر مزاجي منعش'),
    hint: L('Vibrant teal with warm coral accents.', 'أخضر زاهي مع لمسات مرجانية دافية.'),
    swatch: 'from-teal-500 to-emerald-500',
  },
  {
    id: 'warmPeach',
    label: L('Warm peach & coral', 'خوخي ومرجاني دافي'),
    hint: L('Cosy peach with strong readable contrast.', 'خوخي مريح مع تباين واضح ومقروء.'),
    swatch: 'from-orange-300 to-rose-400',
  },
  {
    id: 'lavenderLilac',
    label: L('Lavender & lilac', 'لافندر وليلك'),
    hint: L('Calm purple with clear focus colours.', 'بنفسجي هادى مع ألوان تركيز واضحة.'),
    swatch: 'from-violet-400 to-fuchsia-400',
  },
  {
    id: 'cozyCream',
    label: L('Cozy cream & brown', 'كريمي وبني مريح'),
    hint: L('Warm paper tones for long study sessions.', 'درجات ورق دافية للجلسات الطويلة.'),
    swatch: 'from-amber-200 to-amber-600',
  },
  {
    id: 'balancedColorful',
    label: L('Balanced colourful', 'ملوّن متوازن'),
    hint: L('A cheerful mix with a calm, readable base.', 'مزيج مرح مع أساس هادى وسهل القراءة.'),
    swatch: 'from-sky-500 via-teal-500 to-rose-400',
  },
  {
    id: 'babyBlue',
    label: L('Soft baby blue', 'أزرق سماوي هادى'),
    hint: L('Airy blue, gentle on the eyes.', 'أزرق خفيف، مريح للعين.'),
    swatch: 'from-sky-100 to-sky-300',
  },
  {
    id: 'rosePink',
    label: L('Soft rose pink', 'وردي زهري هادى'),
    hint: L('Warm rose tones with strong contrast.', 'درجات وردية دافية مع تباين واضح.'),
    swatch: 'from-rose-100 to-rose-300',
  },
  {
    id: 'neutral',
    label: L('Calm neutral', 'محايد هادى'),
    hint: L('Warm greys and clear text.', 'رمادي دافي وقراءة واضحة.'),
    swatch: 'from-stone-200 to-stone-400',
  },
];

/** New accounts get a welcoming palette; every saved legacy value stays valid. */
export const defaultThemePalette: ThemePalette = 'freshTeal';

export function normalizeThemePalette(value: unknown): ThemePalette {
  return themePaletteOptions.some((option) => option.id === value) ? value as ThemePalette : defaultThemePalette;
}

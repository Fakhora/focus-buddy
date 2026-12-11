import type { ReactNode } from 'react';
import { BuddyMascot } from '../BuddyMascot';
import { PixelCharacterArt } from '../pixel/PixelArt';
import { DrinkCup, SnackPlate } from '../tea/DrinkScene';
import { characterTypeOptions, demoCharacter } from '../../data/character';
import { animalOptions, defaultAnimal, drinkOptions, snackOptions } from '../../data/personalization';
import { themePaletteOptions } from '../../data/themes';
import { useApp } from '../../state/AppContext';
import { cn } from '../../lib/cn';
import { L } from '../../lib/utils';
import type { AnimalId, CharacterType, DrinkId, Localized, SnackId, ThemePalette } from '../../types';

function choiceClass(active: boolean, compact: boolean): string {
  return cn(
    'flex w-full flex-col items-center rounded-2xl border p-3 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
    compact ? 'gap-1.5' : 'gap-2',
    active
      ? 'border-primary bg-primary/10 text-primary shadow-soft'
      : 'border-line bg-surface-2 text-ink hover:border-primary/50',
  );
}

function SectionTitle({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-3">
      <h3 className="text-base font-black text-ink">{children}</h3>
      {hint && <p className="mt-1 text-xs leading-relaxed text-muted">{hint}</p>}
    </div>
  );
}

/**
 * The explicit character choice. An empty value is intentional: no account
 * name, email or saved preference is ever used to guess this.
 */
export function CharacterChoices({ value, onChange, compact = false }: {
  value: CharacterType | '';
  onChange: (id: CharacterType) => void;
  compact?: boolean;
}) {
  const { t } = useApp();
  return (
    <fieldset>
      <legend className="sr-only">{t(L('Choose your character', 'اختار شخصيتك'))}</legend>
      <div className={cn('grid gap-3', compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2')}>
        {characterTypeOptions.map((option) => {
          const active = value === option.id;
          return (
            <button key={option.id} type="button" aria-pressed={active} onClick={() => onChange(option.id)}
              className={cn(choiceClass(active, compact), 'text-center')}>
              <span className="grid h-40 w-full place-items-center rounded-xl bg-surface/70">
                <PixelCharacterArt character={demoCharacter(option.id)} size={compact ? 116 : 150} className="h-auto w-full max-w-[150px]" />
              </span>
              <span className="text-sm font-black leading-tight">{t(option.label)}</span>
              {!compact && <span className="text-[11px] leading-snug text-muted">{t(option.hint)}</span>}
            </button>
          );
        })}
      </div>
      {!value && (
        <p role="status" className="mt-2 rounded-xl bg-warning/10 p-2 text-[11px] font-bold text-warning">
          {t(L('Choose one full-body character to continue. We never guess from your name or email.', 'اختار شخصية كاملة عشان تكمل. إحنا عمرنا ما بنخمّن من اسمك أو إيميلك.'))}
        </p>
      )}
    </fieldset>
  );
}

export function AnimalChoices({ value, onChange, compact = false }: {
  value: AnimalId;
  onChange: (id: AnimalId) => void;
  compact?: boolean;
}) {
  const { t } = useApp();
  return (
    <fieldset>
      <legend className="sr-only">{t(L('Choose your animal companion', 'اختار صاحبك الحيوان'))}</legend>
      <div className={cn('grid gap-2', compact ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4')}>
        {animalOptions.map((option) => (
          <button key={option.id} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)}
            className={cn(choiceClass(value === option.id, compact), 'text-center')}>
            <span className="grid h-20 w-full place-items-center rounded-xl bg-surface/70">
              <BuddyMascot animal={option.id} mood="happy" size={compact ? 64 : 88} label="" className="h-auto w-full max-w-[88px]" />
            </span>
            <span className="text-sm font-black leading-tight">{t(option.label)}</span>
            {!compact && <span className="text-[11px] leading-snug text-muted">{t(option.hint)}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function DrinkChoices({ value, onChange, compact = false }: {
  value: DrinkId;
  onChange: (id: DrinkId) => void;
  compact?: boolean;
}) {
  const { t } = useApp();
  return (
    <fieldset>
      <legend className="sr-only">{t(L('Choose your break drink', 'اختار مشروب الاستراحة'))}</legend>
      <div className={cn('grid gap-2', compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5')}>
        {drinkOptions.map((option) => (
          <button key={option.id} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)}
            className={cn(choiceClass(value === option.id, compact), 'text-center')}>
            <span className="grid h-20 w-full place-items-center rounded-xl bg-surface/70">
              <span className="h-16 w-16"><DrinkCup drink={option.id} ripple={false} animate={false} /></span>
            </span>
            <span className="text-sm font-black leading-tight">{t(option.label)}</span>
            {!compact && <span className="text-[11px] leading-snug text-muted">{t(option.hint)}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function SnackChoices({ value, onChange, compact = false }: {
  value: SnackId;
  onChange: (id: SnackId) => void;
  compact?: boolean;
}) {
  const { t } = useApp();
  return (
    <fieldset>
      <legend className="sr-only">{t(L('Choose your snack', 'اختار وجبتك الخفيفة'))}</legend>
      <div className={cn('grid gap-2', compact ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5')}>
        {snackOptions.map((option) => (
          <button key={option.id} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)}
            className={cn(choiceClass(value === option.id, compact), 'text-center')}>
            <span className="grid h-20 w-full place-items-center rounded-xl bg-surface/70">
              <span className="h-14 w-20"><SnackPlate snack={option.id} /></span>
            </span>
            <span className="text-sm font-black leading-tight">{t(option.label)}</span>
            {!compact && <span className="text-[11px] leading-snug text-muted">{t(option.hint)}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** A small, non-interactive mock of the site coloured by the chosen palette. */
export function ThemePreview({ palette, className = '' }: { palette: ThemePalette; className?: string }) {
  const { t } = useApp();
  const option = themePaletteOptions.find((o) => o.id === palette) ?? themePaletteOptions[0];
  return (
    <div className={cn('rounded-2xl border border-line bg-surface-2 p-3', className)}>
      <p className="mb-2 text-[11px] font-black uppercase tracking-wider text-muted">
        {t(L('Website preview', 'معاينة الموقع'))} · {t(option.label)}
      </p>
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div aria-hidden="true" className={cn('h-2.5 w-full bg-gradient-to-r', option.swatch)} />
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
          <span className="flex items-center gap-1.5 text-[10px] font-black text-ink">
            <span aria-hidden="true" className="h-3 w-3 rounded-full bg-primary" />Focus Buddy
          </span>
          <span aria-hidden="true" className="flex gap-1">
            <i className="h-2 w-5 rounded-full bg-ink/15" /><i className="h-2 w-3 rounded-full bg-ink/10" /><i className="h-2 w-4 rounded-full bg-ink/10" />
          </span>
        </div>
        <div dir="ltr" className="flex items-center gap-3 p-3">
          <BuddyMascot animal={defaultAnimal} mood="happy" size={44} label="" className="h-auto w-11 shrink-0" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="h-2 w-3/4 rounded-full bg-ink/15" />
            <div className="h-2 w-1/2 rounded-full bg-ink/10" />
            <div className="h-4 w-20 rounded-full bg-primary" />
          </div>
        </div>
        <div aria-hidden="true" className="flex gap-2 border-t border-line p-2">
          <span className="h-6 flex-1 rounded-lg bg-surface-2" />
          <span className={cn('h-6 w-12 rounded-lg bg-gradient-to-r', option.swatch)} />
        </div>
      </div>
    </div>
  );
}

export function PaletteChoices({ value, onChange, compact = false, showPreview = true }: {
  value: ThemePalette;
  onChange: (id: ThemePalette) => void;
  compact?: boolean;
  showPreview?: boolean;
}) {
  const { t } = useApp();
  return (
    <div>
      <fieldset>
        <legend className="sr-only">{t(L('Choose a website colour palette', 'اختار لوحة ألوان للموقع'))}</legend>
        <div className={cn('grid gap-2', compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3')}>
          {themePaletteOptions.map((option) => (
            <button key={option.id} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)}
              className={cn(choiceClass(value === option.id, compact), 'text-start')}>
              <span aria-hidden="true" className={cn('block h-7 w-full rounded-lg bg-gradient-to-r', option.swatch)} />
              <span className="block w-full text-sm font-black leading-tight">{t(option.label)}</span>
              {!compact && <span className="block w-full text-[11px] leading-snug text-muted">{t(option.hint)}</span>}
            </button>
          ))}
        </div>
      </fieldset>
      {showPreview && <ThemePreview palette={value} className="mt-3" />}
    </div>
  );
}

export type PersonalizationSection = 'animal' | 'drink' | 'snack' | 'palette';

/** Shared visual choice panels: no direct writes to settings; callers own state. */
export function PersonalizationChoices({
  animal, drink, snack, palette, onAnimalChange, onDrinkChange, onSnackChange, onPaletteChange,
  sections = ['animal', 'drink', 'snack', 'palette'], compact = false,
}: {
  animal: AnimalId;
  drink: DrinkId;
  snack: SnackId;
  palette: ThemePalette;
  onAnimalChange: (id: AnimalId) => void;
  onDrinkChange: (id: DrinkId) => void;
  onSnackChange: (id: SnackId) => void;
  onPaletteChange: (id: ThemePalette) => void;
  sections?: readonly PersonalizationSection[];
  compact?: boolean;
}) {
  const { t } = useApp();
  return (
    <div className="space-y-5">
      {sections.includes('animal') && (
        <section>
          <SectionTitle hint={t(L('A full-body preview follows you through every study session.', 'معاينة كاملة للصاحب بترافقك في كل جلسة مذاكرة.'))}>
            {t(L('Who studies with you?', 'مين بيذاكر معاك؟'))}
          </SectionTitle>
          <AnimalChoices value={animal} onChange={onAnimalChange} compact={compact} />
        </section>
      )}
      {sections.includes('drink') && (
        <section>
          <SectionTitle>{t(L('Your break drink', 'شربة الاستراحة'))}</SectionTitle>
          <DrinkChoices value={drink} onChange={onDrinkChange} compact={compact} />
        </section>
      )}
      {sections.includes('snack') && (
        <section>
          <SectionTitle>{t(L('A small snack', 'وجبة صغيرة'))}</SectionTitle>
          <SnackChoices value={snack} onChange={onSnackChange} compact={compact} />
        </section>
      )}
      {sections.includes('palette') && (
        <section>
          <SectionTitle hint={t(L('A visual preference only — it says nothing about you.', 'تفضيل بصري بس — مش بيقول حاجة عنك.'))}>
            {t(L('Website appearance', 'شكل الموقع'))}
          </SectionTitle>
          <PaletteChoices value={palette} onChange={onPaletteChange} compact={compact} />
        </section>
      )}
    </div>
  );
}

export const personalizationSectionLabels: Record<PersonalizationSection, Localized> = {
  animal: L('Animal companion', 'الصاحب الحيوان'),
  drink: L('Drink', 'المشروب'),
  snack: L('Snack', 'الوجبة الخفيفة'),
  palette: L('Website theme', 'ثيم الموقع'),
};

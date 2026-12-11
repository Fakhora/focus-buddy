import { useEffect, useState } from 'react';
import { LockKeyhole, Sparkles } from 'lucide-react';
import { Card } from '../ui';
import { PixelCharacterArt } from '../pixel/PixelArt';
import { FocusModeNotice } from '../FocusModeNotice';
import { api, type WorldData } from '../../lib/api';
import { useApp } from '../../state/AppContext';
import { cn } from '../../lib/cn';
import { L } from '../../lib/utils';
import {
  accessoryOptions, bagOptions, characterTypeOptions, demoCharacter, hairColorOptions, hairOptions,
  handheldOptions, isCharacterTypeCompatible, normalizeCharacterType, outfitForType,
  outfitOptions, outfitOptionsFor, shoeOptions, skinOptions, type CharacterOption,
} from '../../data/character';
import { focusLockMessage, focusRemainingMs, isFocusModeActive } from '../../lib/focusMode';
import { formatMinutes } from '../../lib/utils';
import type { PixelCharacter, UserSettings } from '../../types';

type UnlockKey = 'hair' | 'hairColor' | 'outfit' | 'shoes' | 'bag' | 'accessory' | 'handheld';

/**
 * Full visual editor used by Settings. Every change is a key-level settings
 * patch, so switching one cosmetic never resets study history or other choices.
 */
export function CharacterPersonalization() {
  const { settings, dispatch, t, activeSession } = useApp();
  const [data, setData] = useState<WorldData | null>(null);
  const [error, setError] = useState('');
  const focusLocked = isFocusModeActive(activeSession);

  useEffect(() => {
    let active = true;
    api.world().then((result) => {
      if (!active) return;
      if (result.ok && result.data) setData(result.data);
      else setError(result.error || 'Could not load your saved character.');
    }).catch(() => {
      if (active) setError('Could not load your saved character.');
    });
    return () => { active = false; };
  }, []);

  if (!settings) return null;

  const type = normalizeCharacterType(settings.characterType);
  const base: PixelCharacter = {
    type,
    skin: settings.pixelSkin || 'sand',
    hair: settings.pixelHair || 'short',
    hairColor: settings.pixelHairColor || 'dark',
    outfit: outfitForType(settings.pixelOutfit || 'hoodie', type),
    accessory: settings.pixelAccessory || 'none',
    handheld: settings.pixelHandheld || 'none',
    shoes: settings.pixelShoes || 'sneakers',
    bag: settings.pixelBag || 'none',
  };
  const update = (patch: Partial<UserSettings>) => {
    if (focusLocked) {
      dispatch({ type: 'TOAST', message: t(focusLockMessage(focusRemainingMs(activeSession))), tone: 'info' });
      return;
    }
    dispatch({ type: 'UPDATE_SETTINGS', patch });
  };
  const unlocked = (key: UnlockKey, id: string) => {
    if (!data) return true;
    return data.unlocks[key].includes(id);
  };
  const hoursFor = (key: UnlockKey, id: string, fallback = 0) =>
    data?.catalog[key]?.find((item) => item.id === id)?.hours ?? fallback;
  const selectedType = characterTypeOptions.find((option) => option.id === type);
  const selectedOutfit = outfitOptions.find((option) => option.id === base.outfit);
  const savedOutfit = outfitOptions.find((option) => option.id === settings.pixelOutfit);
  const hiddenOutfit = savedOutfit && !isCharacterTypeCompatible(savedOutfit.for, type) ? savedOutfit : null;

  const optionButton = (
    option: CharacterOption,
    selected: boolean,
    onSelect: () => void,
    preview: PixelCharacter,
    unlockKey?: UnlockKey,
  ) => {
    const isUnlocked = unlockKey ? unlocked(unlockKey, option.id) : true;
    const hours = unlockKey ? hoursFor(unlockKey, option.id, option.hours ?? 0) : (option.hours ?? 0);
    return (
      <button key={option.id} type="button" aria-pressed={selected} aria-disabled={!isUnlocked}
        onClick={() => {
          if (!isUnlocked) {
            dispatch({
              type: 'TOAST',
              message: t(L(
                `This item unlocks after ${hours} lifetime study hours.`,
                `الحاجة دي بتتفتح بعد ${hours} ساعة مذاكرة مكتملة.`,
              )),
              tone: 'info',
            });
            return;
          }
          onSelect();
        }}
        title={!isUnlocked
          ? t(L(`Unlocks after ${hours} lifetime study hours`, `يتفتح بعد ${hours} ساعة مذاكرة مكتملة`))
          : t(option.hint)}
        className={cn(
          'flex min-w-0 flex-col items-center gap-1 rounded-2xl border p-2 text-center transition',
          selected ? 'border-primary bg-primary/10 text-primary shadow-soft'
            : isUnlocked ? 'border-line bg-surface-2 text-ink hover:border-primary/50'
              : 'border-line/70 bg-surface text-muted/60',
        )}>
        <span className="grid h-16 w-full place-items-center rounded-xl bg-surface/70">
          <PixelCharacterArt character={preview} size={54} className="h-auto w-full max-w-[54px]" />
        </span>
        <span className="flex items-center gap-1 text-[11px] font-black leading-tight">
          {t(option.label)}
          {!isUnlocked && <LockKeyhole size={11} />}
        </span>
        {!isUnlocked && <span className="text-[9px] font-bold">{hours} {t(L('h', 'س'))}</span>}
      </button>
    );
  };

  return (
    <Card className="p-6 lg:col-span-2">
      <h3 className="flex items-center gap-2 text-lg font-black text-ink">
        <Sparkles size={19} className="text-accent" />
        {t(L('A. Character, hairstyle & outfits', 'أ. الشخصية والتسريحة والهدوم'))}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        {t(L(
          'Choose one full-body character explicitly, then preview every hairstyle, outfit, accessory and handheld item before it is saved to your account. Unlocked rewards are never deleted when you switch.',
          'اختار شخصية كاملة بشكل صريح، وبعدين شوف كل تسريحة وهدوم وإكسسوار وحاجة في الإيد قبل ما تتحفظ في حسابك. المكافآت المفتوحة عمرها ما بتتمسح لما تغيّر.',
        ))}
      </p>

      {!type && (
        <p role="status" className="mt-3 rounded-2xl bg-warning/10 p-3 text-xs font-bold text-warning">
          {t(L(
            'Your character type is not chosen yet. Pick female or male below — nothing is guessed from your name, email or account.',
            'نوع شخصيتك لسه مش متختار. اختار بنت أو ولد تحت — إحنا مش بنخمّن من اسمك أو إيميلك أو حسابك.',
          ))}
        </p>
      )}
      {error && <p role="alert" className="mt-3 rounded-2xl bg-danger/12 p-3 text-xs font-bold text-danger">{t(error)}</p>}
      <FocusModeNotice className="mt-3" />
      {data?.progress && (
        <p className="mt-3 rounded-2xl bg-surface-2 p-3 text-xs font-bold leading-relaxed text-ink">
          {t(L(
            `${data.progress.lifetimeHours} lifetime hours · ${data.progress.earned} of ${data.progress.total} rewards earned.`,
            `${data.progress.lifetimeHours} ساعة مذاكرة · ${data.progress.earned} من ${data.progress.total} مكافأة اتفتحت.`,
          ))}
          {data.progress.next && (
            <span className="ms-1 text-muted">
              {t(L(
                `Next reward at ${data.progress.next.hours}h (${formatMinutes(data.progress.toNextMs, 'en')} left).`,
                `المكافأة الجاية عند ${data.progress.next.hours} ساعة (فاضل ${formatMinutes(data.progress.toNextMs, 'ar')}).`,
              ))}
            </span>
          )}
        </p>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[230px_1fr]">
        <div className="flex flex-col items-center">
          <div className="grid place-items-center rounded-3xl bg-surface-2 p-3">
            <PixelCharacterArt character={base} size={192} />
          </div>
          <p aria-live="polite" dir="auto" className="mt-3 text-xs font-black text-primary">
            {selectedType ? t(selectedType.label) : t(L('Character not chosen', 'الشخصية لسه متختارتش'))}
            {selectedOutfit ? ` · ${t(selectedOutfit.label)}` : ''}
          </p>
          <p className="mt-1 text-center text-[11px] leading-relaxed text-muted">
            {t(L('This preview follows you into My Little World, profiles and rooms.', 'المعاينة دي بترافقك في عالمي الصغير والبروفايلات والغرف.'))}
          </p>
        </div>

        <div className="space-y-4">
          <fieldset>
            <legend className="text-xs font-black uppercase tracking-wider text-muted">{t(L('Character type', 'نوع الشخصية'))}</legend>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {characterTypeOptions.map((option) => {
                const active = type === option.id;
                return (
                  <button key={option.id} type="button" aria-pressed={active} onClick={() => update({ characterType: option.id })}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-2xl border p-3 text-center transition',
                      active ? 'border-primary bg-primary/10 text-primary shadow-soft' : 'border-line bg-surface-2 text-ink hover:border-primary/50',
                    )}>
                    <PixelCharacterArt character={demoCharacter(option.id)} size={112} className="h-auto w-full max-w-[112px]" />
                    <span className="text-sm font-black">{t(option.label)}</span>
                    <span className="text-[10px] leading-snug text-muted">{t(option.hint)}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-black uppercase tracking-wider text-muted">{t(L('Skin tone', 'لون البشرة'))}</legend>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {skinOptions.map((option) => optionButton(option, base.skin === option.id,
                () => update({ pixelSkin: option.id }), { ...base, skin: option.id }))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-black uppercase tracking-wider text-muted">{t(L('Hairstyle', 'التسريحة'))}</legend>
            <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
              {hairOptions.map((option) => optionButton(option, base.hair === option.id,
                () => update({ pixelHair: option.id }), { ...base, hair: option.id }, 'hair'))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-black uppercase tracking-wider text-muted">{t(L('Hair colour', 'لون الشعر'))}</legend>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {hairColorOptions.map((option) => optionButton(option, base.hairColor === option.id,
                () => update({ pixelHairColor: option.id }), { ...base, hairColor: option.id }, 'hairColor'))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-black uppercase tracking-wider text-muted">{t(L('Outfit or dress', 'الهدوم أو الفستان'))}</legend>
            <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
              {outfitOptionsFor(type).map((option) => optionButton(option, base.outfit === option.id,
                () => update({ pixelOutfit: option.id }), { ...base, outfit: option.id }, 'outfit'))}
            </div>
            {!type && (
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                {t(L('Choose female or male to see the dress or vest as well.', 'اختار بنت أو ولد عشان تشوف الفستان أو الجيليه كمان.'))}
              </p>
            )}
            {hiddenOutfit && (
              <p className="mt-2 rounded-xl bg-surface-2 p-2 text-[11px] leading-relaxed text-muted">
                {t(L(
                  `Your saved ${hiddenOutfit.label.en} is kept safely and will come back if you switch character type.`,
                  `اختيارك السابق (${hiddenOutfit.label.ar}) محفوظ بأمان وهيرجع لو غيّرت نوع الشخصية.`,
                ))}
              </p>
            )}
          </fieldset>

          <fieldset>
            <legend className="text-xs font-black uppercase tracking-wider text-muted">{t(L('Shoes', 'الأحذية'))}</legend>
            <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
              {shoeOptions.map((option) => optionButton(option, (base.shoes ?? 'sneakers') === option.id,
                () => update({ pixelShoes: option.id }), { ...base, shoes: option.id }, 'shoes'))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-black uppercase tracking-wider text-muted">{t(L('Bag', 'الشنطة'))}</legend>
            <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-5">
              {bagOptions.map((option) => optionButton(option, (base.bag ?? 'none') === option.id,
                () => update({ pixelBag: option.id }), { ...base, bag: option.id }, 'bag'))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-black uppercase tracking-wider text-muted">{t(L('Accessory', 'الإكسسوار'))}</legend>
            <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-5">
              {accessoryOptions.map((option) => optionButton(option, base.accessory === option.id,
                () => update({ pixelAccessory: option.id }), { ...base, accessory: option.id }, 'accessory'))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-black uppercase tracking-wider text-muted">{t(L('Handheld item', 'حاجة في الإيد'))}</legend>
            <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-5">
              {handheldOptions.map((option) => optionButton(option, base.handheld === option.id,
                () => update({ pixelHandheld: option.id }), { ...base, handheld: option.id }, 'handheld'))}
            </div>
          </fieldset>
        </div>
      </div>
    </Card>
  );
}

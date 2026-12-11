import { useMemo, useState } from 'react';
import { Coffee, Gift, Home, LockKeyhole, Sparkles, X } from 'lucide-react';
import { Button, Card } from '../ui';
import { PixelCharacterArt, PixelPetArt } from '../pixel/PixelArt';
import { useApp } from '../../state/AppContext';
import {
  cosmeticLabel, isCharacterTypeCompatible, normalizeCharacterType,
  outfitForType, outfitOptions,
} from '../../data/character';
import { normalizeAnimal } from '../../data/personalization';
import { L } from '../../lib/utils';
import type { PixelCharacter, PixelPet, RewardProgress, RewardUnlock, UserSettings } from '../../types';

const SETTING_BY_CATEGORY: Record<string, keyof UserSettings> = {
  skin: 'pixelSkin', hair: 'pixelHair', hairColor: 'pixelHairColor', outfit: 'pixelOutfit',
  shoes: 'pixelShoes', bag: 'pixelBag', accessory: 'pixelAccessory', handheld: 'pixelHandheld',
  petOutfit: 'petOutfit', petAccessory: 'petAccessory',
  furniture: 'worldFurniture', decor: 'worldDecor',
  drink: 'drink', snack: 'snack',
};

const HUMAN_FIELDS = new Set(['skin', 'hair', 'hairColor', 'outfit', 'shoes', 'bag', 'accessory', 'handheld']);

function isPetReward(reward: RewardUnlock): boolean {
  return reward.pet || reward.category.startsWith('pet');
}

/**
 * One-time gift reveal shown only after the completed session has already been
 * saved. Rewards are permanent the moment the server grants them; "Equip now"
 * is only a convenience, and "Later" never takes the item away.
 */
export function RewardReveal({
  rewards, progress, onClose,
}: {
  rewards: RewardUnlock[];
  progress?: RewardProgress | null;
  onClose: () => void;
}) {
  const { settings, dispatch, t } = useApp();
  const [index, setIndex] = useState(0);
  const [opened, setOpened] = useState(false);
  const reduced = !!settings?.reducedMotion;
  const reward = rewards[index];

  const type = normalizeCharacterType(settings?.characterType);
  const human = useMemo<PixelCharacter>(() => ({
    type,
    skin: settings?.pixelSkin || 'sand',
    hair: settings?.pixelHair || 'short',
    hairColor: settings?.pixelHairColor || 'dark',
    outfit: outfitForType(settings?.pixelOutfit || 'hoodie', type),
    accessory: settings?.pixelAccessory || 'none',
    handheld: settings?.pixelHandheld || 'none',
    shoes: settings?.pixelShoes || 'sneakers',
    bag: settings?.pixelBag || 'none',
  }), [settings, type]);

  const pet = useMemo<PixelPet>(() => ({
    animal: normalizeAnimal(settings?.companionAnimal),
    outfit: settings?.petOutfit ?? 'none',
    accessory: settings?.petAccessory ?? 'none',
  }), [settings]);

  if (!reward) return null;

  const petReward = isPetReward(reward);
  const worldReward = reward.category === 'furniture' || reward.category === 'decor';
  const sipReward = reward.category === 'drink' || reward.category === 'snack';
  const humanReward = HUMAN_FIELDS.has(reward.category);
  const outfitOption = reward.category === 'outfit'
    ? outfitOptions.find((option) => option.id === reward.id)
    : undefined;
  const compatible = !outfitOption || isCharacterTypeCompatible(outfitOption.for, type);
  const previewHuman: PixelCharacter = humanReward
    ? { ...human, [reward.category]: reward.id }
    : human;
  const previewPet: PixelPet = petReward
    ? { ...pet, [reward.category === 'petOutfit' ? 'outfit' : 'accessory']: reward.id }
    : pet;
  const label = t(cosmeticLabel(reward.category, reward.id));
  const rare = !!outfitOption?.rare;
  const wardrobeLabel = petReward
    ? t(L('Pet wardrobe', 'خزانة الحيوان'))
    : worldReward
      ? t(L('My Little World', 'عالمي الصغير'))
      : sipReward
        ? t(L('Snack & Sip', 'وجبة وارتشافة'))
        : t(L('Human wardrobe', 'خزانة الإنسان'));

  const equip = () => {
    const key = SETTING_BY_CATEGORY[reward.category];
    if (!key || !compatible) return;
    dispatch({ type: 'UPDATE_SETTINGS', patch: { [key]: reward.id } });
    dispatch({
      type: 'TOAST',
      message: t(L('Reward equipped and saved to your account.', 'المكافأة اتلبست واتحفظت في حسابك.')),
      tone: 'success',
    });
    onClose();
  };

  const next = () => {
    if (index + 1 < rewards.length) {
      setIndex(index + 1);
      setOpened(false);
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] grid place-items-center bg-ink/50 p-4 backdrop-blur-sm"
      role="dialog" aria-modal="true" aria-label={t(L('New study reward', 'مكافأة مذاكرة جديدة'))}
    >
      <Card tone="accent" className="relative w-full max-w-md overflow-hidden p-6 text-center shadow-lift">
        <button
          onClick={onClose}
          aria-label={t(L('Keep reward for later', 'احتفظ بالمكافأة بعدين'))}
          title={t(L('Keep reward for later', 'احتفظ بالمكافأة بعدين'))}
          className="absolute end-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full text-ink/60 hover:bg-white/20 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X size={17} />
        </button>

        {!opened ? (
          <div className="py-4">
            <p className="flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-[.2em] text-accent">
              <Sparkles size={13} />{t(L('Lifetime reward unlocked', 'مكافأة مذاكرة اتفتحت'))}
            </p>
            <div className={reduced ? 'my-5' : 'fb-gift-wiggle my-5'} aria-hidden="true">
              <div className="fb-gift-box mx-auto grid h-28 w-28 place-items-center rounded-3xl bg-gradient-to-b from-accent/30 to-primary/25 shadow-soft">
                <Gift size={58} className="text-primary" strokeWidth={1.6} />
              </div>
            </div>
            <h2 className="text-xl font-black text-ink">
              {t(L('A new item is yours!', 'حاجة جديدة بقت بتاعتك!'))}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/75">
              {t(L(
                'Your completed session is saved. Open the gift to see it on your character, then equip it now or keep it for later.',
                'جلستك المكتملة اتسجلت. افتح الهدية عشان تشوفها على شخصيتك، وبعدين لبسها دلوقتي أو خليها بعدين.',
              ))}
            </p>
            <Button className="mt-5" onClick={() => setOpened(true)} icon={<Gift size={16} />}>
              {t(L('Open the gift', 'افتح الهدية'))}
            </Button>
            {rewards.length > 1 && (
              <p className="mt-3 text-[11px] font-bold text-muted">
                {t(L(`Reward ${index + 1} of ${rewards.length}`, `مكافأة ${index + 1} من ${rewards.length}`))}
              </p>
            )}
          </div>
        ) : (
          <div className={reduced ? '' : 'fb-reward-pop'}>
            <p className="flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-[.2em] text-accent">
              <Sparkles size={13} />{wardrobeLabel}
            </p>
            <div className="mt-3 grid place-items-center rounded-3xl bg-surface-2 p-4" aria-live="polite">
              {petReward ? (
                <PixelPetArt pet={previewPet} size={132} />
              ) : humanReward ? (
                <PixelCharacterArt character={previewHuman} size={170} />
              ) : worldReward ? (
                <Home size={72} className="text-accent" strokeWidth={1.5} />
              ) : (
                <Coffee size={72} className="text-accent" strokeWidth={1.5} />
              )}
            </div>
            <h2 className="mt-4 text-2xl font-black text-ink">{label}</h2>
            <p className="mt-1 text-xs font-bold text-muted">
              {petReward
                ? t(L('For your study companion, saved separately from your own wardrobe.', 'لصاحب المذاكرة، محفوظة لوحدها بعيد عن خزانتك.'))
                : worldReward
                  ? t(L('Saved to your little world and usable any time.', 'محفوظة في عالمك الصغير وتقدر تستخدمها في أي وقت.'))
                  : sipReward
                    ? t(L('Added to your café menu and saved permanently.', 'اتضافت لقائمة المشروبات والأكل واتحفظت بشكل دايم.'))
                    : t(L('Saved permanently to your own wardrobe.', 'محفوظة بشكل دايم في خزانتك.'))}
              {rare ? ` · ${t(L('Rare set', 'طقم نادر'))}` : ''}
            </p>
            {reward.reason && (
              <p className="mt-2 text-[10px] font-black uppercase tracking-wider text-accent">
                {reward.reason === 'legacy'
                  ? t(L('Already earned in your history', 'اتفتحت من تاريخك السابق'))
                  : reward.reason === 'achievements'
                    ? t(L('Achievement reward', 'مكافأة إنجاز'))
                    : t(L('Genuine completed study hours', 'ساعات مذاكرة حقيقية مكتملة'))}
              </p>
            )}
            {!!reward.requirement?.achievements?.length && (
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                {reward.requirement.achievements.map((achievement) => (
                  <span key={achievement.id} className="rounded-full bg-accent/12 px-2 py-0.5 text-[10px] font-bold text-accent">
                    {t(achievement.name)}
                  </span>
                ))}
              </div>
            )}
            {!compatible && (
              <p className="mt-3 flex items-start justify-center gap-2 rounded-2xl bg-warning/10 p-3 text-[11px] font-bold leading-relaxed text-warning">
                <LockKeyhole size={14} className="mt-0.5 shrink-0" />
                {t(L(
                  'This outfit belongs to the other character type. It is still yours and stays safely saved for when you switch.',
                  'الهدوم دي لنوع الشخصية التاني. هي لسه بتاعتك ومحفوظة بأمان لحد ما تغيّر النوع.',
                ))}
              </p>
            )}
            {progress && (
              <p className="mt-3 text-[11px] font-bold text-muted">
                {progress.next
                  ? t(L(
                    `${Math.max(0, progress.next.hours - progress.lifetimeHours)}h to the next reward at ${progress.next.hours}h.`,
                    `فاضل ${Math.max(0, progress.next.hours - progress.lifetimeHours)} ساعة للمكافأة الجاية عند ${progress.next.hours} ساعة.`,
                  ))
                  : t(L('You have earned every reward currently in the catalogue.', 'إنت فتحت كل المكافآت الموجودة حاليًا.'))}
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Button onClick={equip} disabled={!compatible || !SETTING_BY_CATEGORY[reward.category]}>
                {t(L('Equip now', 'لبسها دلوقتي'))}
              </Button>
              <Button variant="secondary" onClick={next}>
                {index + 1 < rewards.length
                  ? t(L('Next reward', 'المكافأة الجاية'))
                  : t(L('Keep for later', 'خليها بعدين'))}
              </Button>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-muted">
              {t(L(
                'The reward is already saved. Closing this never removes it; you can equip it any time in My Little World.',
                'المكافأة اتحفظت بالفعل. إغلاق النافذة عمره ما بيشيلها؛ تقدر تلبسها في أي وقت من عالمي الصغير.',
              ))}
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

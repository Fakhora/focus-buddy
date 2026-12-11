import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Coffee, LockKeyhole, PawPrint, Sparkles, UserRound } from 'lucide-react';
import { PixelCharacterArt, PixelPetArt, PixelWorldArt } from '../components/pixel/PixelArt';
import { ChaseAnimation } from '../components/pixel/ChaseAnimation';
import { BuddyMascot } from '../components/BuddyMascot';
import { FocusModeNotice } from '../components/FocusModeNotice';
import { Badge, Button, Card, Field, PageHeader, ProgressBar, Select } from '../components/ui';
import { useApp } from '../state/AppContext';
import { api, type CatalogItem, type WorldData } from '../lib/api';
import {
  animalOptions, defaultAnimal, drinkOptions,
  normalizeAnimal, normalizeDrink, normalizeSnack, snackOptions,
} from '../data/personalization';
import { cosmeticLabel, isCharacterTypeCompatible, normalizeCharacterType } from '../data/character';
import { focusLockMessage, focusRemainingMs, isFocusModeActive } from '../lib/focusMode';
import { formatMinutes } from '../lib/utils';
import type { AnimalId, DrinkId, Localized, PixelCharacter, PixelPet, PixelWorld, SnackId, UserSettings } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });

type HumanKey = 'skin' | 'hair' | 'hairColor' | 'outfit' | 'shoes' | 'bag' | 'accessory' | 'handheld';
type WorldKey = 'furniture' | 'decor';
type PetKey = 'petOutfit' | 'petAccessory';
type AppearanceKey = HumanKey | WorldKey | PetKey;

const humanKeys: HumanKey[] = ['skin', 'hair', 'hairColor', 'outfit', 'shoes', 'bag', 'accessory', 'handheld'];

export function WorldPage() {
  const { dispatch, settings, lang, t: translate, activeSession, chase, showChase } = useApp();
  const [data, setData] = useState<WorldData | null>(null);
  const [character, setCharacter] = useState<PixelCharacter>({
    type: normalizeCharacterType(settings?.characterType),
    skin: 'sand', hair: 'short', hairColor: 'dark', outfit: 'hoodie',
    accessory: 'none', handheld: 'none', shoes: 'sneakers', bag: 'none',
  });
  const [world, setWorld] = useState<PixelWorld>({ furniture: 'desk', decor: 'none' });
  const [pet, setPet] = useState<PixelPet>({
    animal: normalizeAnimal(settings?.companionAnimal),
    outfit: settings?.petOutfit ?? 'none',
    accessory: settings?.petAccessory ?? 'none',
  });
  const [saved, setSaved] = useState<{ character: PixelCharacter; world: PixelWorld; pet: PixelPet } | null>(null);
  const [error, setError] = useState('');
  const [sip, setSip] = useState(false);

  const focusLocked = isFocusModeActive(activeSession);
  const showFocusLock = () => {
    dispatch({ type: 'TOAST', message: translate(focusLockMessage(focusRemainingMs(activeSession))), tone: 'info' });
  };

  const load = async () => {
    const result = await api.world();
    if (!result.ok || !result.data) { setError(result.error || 'Could not load your world.'); return; }
    setError('');
    setData(result.data);
    const nextCharacter = {
      ...result.data.character,
      shoes: result.data.character.shoes ?? 'sneakers',
      bag: result.data.character.bag ?? 'none',
    };
    const nextPet = {
      ...(result.data.world.pet ?? { animal: defaultAnimal, outfit: 'none', accessory: 'none' }),
      animal: normalizeAnimal(settings?.companionAnimal),
    };
    setCharacter(nextCharacter);
    setWorld(result.data.world);
    setPet(nextPet);
    setSaved({ character: nextCharacter, world: result.data.world, pet: nextPet });
  };
  useEffect(() => { void load(); }, []);

  // My Little World is the only place the chase is shown. This read-only poll
  // never touches the timer; the server decides once per active ten minutes.
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'active') return;
    let active = true;
    const poll = async () => {
      if (document.hidden) return;
      const result = await api.activeSession();
      if (!active || !result.ok || !result.data) return;
      showChase(result.data.chase ?? null);
    };
    void poll();
    const timer = window.setInterval(() => { void poll(); }, 15_000);
    const onVisible = () => { if (!document.hidden) void poll(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [activeSession?.id, activeSession?.status, showChase]);

  const animal = normalizeAnimal(settings?.companionAnimal);
  const drink = normalizeDrink(settings?.drink);
  const snack = normalizeSnack(settings?.snack);

  useEffect(() => { setPet((prev) => ({ ...prev, animal })); }, [animal]);

  const settingKeys: Record<AppearanceKey, keyof UserSettings> = {
    skin: 'pixelSkin', hair: 'pixelHair', hairColor: 'pixelHairColor',
    outfit: 'pixelOutfit', accessory: 'pixelAccessory', handheld: 'pixelHandheld',
    shoes: 'pixelShoes', bag: 'pixelBag',
    furniture: 'worldFurniture', decor: 'worldDecor',
    petOutfit: 'petOutfit', petAccessory: 'petAccessory',
  };

  const labelFor = (category: string, id: string) => translate(cosmeticLabel(category, id));

  const choose = (key: AppearanceKey, value: string) => {
    if (focusLocked) { showFocusLock(); return; }
    if (key === 'petOutfit' || key === 'petAccessory') {
      setPet((prev) => ({ ...prev, [key === 'petOutfit' ? 'outfit' : 'accessory']: value }));
    } else if (key === 'furniture' || key === 'decor') {
      setWorld((prev) => ({ ...prev, [key]: value }));
    } else {
      setCharacter((prev) => ({ ...prev, [key]: value }));
    }
  };

  const dirty = !!saved && (
    JSON.stringify(character) !== JSON.stringify(saved.character)
    || JSON.stringify(world) !== JSON.stringify(saved.world)
    || JSON.stringify(pet) !== JSON.stringify(saved.pet)
  );

  const equipLook = () => {
    if (focusLocked) { showFocusLock(); return; }
    const patch: Partial<UserSettings> = {};
    if (saved) {
      for (const key of humanKeys) {
        if (character[key] !== saved.character[key]) (patch as Record<string, string | undefined>)[settingKeys[key]] = character[key];
      }
      if (world.furniture !== saved.world.furniture) patch.worldFurniture = world.furniture;
      if (world.decor !== saved.world.decor) patch.worldDecor = world.decor;
      if (pet.outfit !== saved.pet.outfit) patch.petOutfit = pet.outfit;
      if (pet.accessory !== saved.pet.accessory) patch.petAccessory = pet.accessory;
    }
    if (Object.keys(patch).length) {
      dispatch({ type: 'UPDATE_SETTINGS', patch });
      dispatch({ type: 'TOAST', message: translate(L('Look saved to your account.', 'الشكل اتحفظ في حسابك.')), tone: 'success' });
    }
    setSaved({ character, world, pet });
  };

  const resetPreview = () => {
    if (!saved) return;
    setCharacter(saved.character);
    setWorld(saved.world);
    setPet(saved.pet);
  };

  const previewCharacter = (key: HumanKey, id: string): PixelCharacter => ({ ...character, [key]: id });
  const previewPet = (key: PetKey, id: string): PixelPet => ({
    ...pet,
    [key === 'petOutfit' ? 'outfit' : 'accessory']: id,
  });

  const palette = (
    heading: Localized,
    category: string,
    entries: CatalogItem[],
    unlocked: string[],
    selected: string,
    key: AppearanceKey,
    kind: 'human' | 'pet' | 'world',
  ) => (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-black uppercase tracking-wider text-muted">{translate(heading)}</h3>
        <span className="text-[9px] font-black uppercase tracking-wider text-muted">
          {kind === 'human' ? translate(L('Human', 'إنسان')) : kind === 'pet' ? translate(L('Pet', 'حيوان')) : translate(L('World', 'عالم'))}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {entries.map((entry) => {
          const { id, hours = 0 } = entry;
          const isUnlocked = unlocked.includes(id);
          const active = selected === id;
          const achievementNames = (entry.achievements ?? [])
            .map((achievementId) => data?.achievements?.find((item) => item.id === achievementId)?.name)
            .filter(Boolean)
            .map((name) => translate(name!));
          return (
            <button key={id} type="button" aria-pressed={active} aria-disabled={!isUnlocked}
              onClick={() => {
                if (!isUnlocked) {
                  const parts = [
                    hours > 0
                      ? translate(L(`Unlocks after ${hours} genuine study hours.`, `بتتفتح بعد ${hours} ساعة مذاكرة حقيقية.`))
                      : '',
                    achievementNames.length
                      ? translate(L(`Needs: ${achievementNames.join(', ')}.`, `محتاجة: ${achievementNames.join('، ')}.`))
                      : '',
                  ].filter(Boolean);
                  dispatch({
                    type: 'TOAST',
                    message: parts.join(' ') || translate(L('Keep studying to unlock this item.', 'كمّل مذاكرة عشان تفتح الحاجة دي.')),
                    tone: 'info',
                  });
                  return;
                }
                choose(key, id);
              }}
              className={`relative flex min-w-0 flex-col items-center gap-1 rounded-2xl border p-2 text-center transition ${active ? 'border-primary bg-primary/10 text-primary shadow-soft' : isUnlocked ? 'border-line bg-surface-2 text-ink hover:border-primary' : 'border-line/70 bg-surface text-muted/70'}`}>
              {isUnlocked && active && <Check size={12} className="absolute end-1 top-1 text-primary" />}
              {!isUnlocked && <LockKeyhole size={11} className="absolute end-1 top-1 text-muted" />}
              <span className="grid h-14 w-full place-items-center rounded-xl bg-surface/70">
                {kind === 'human' ? (
                  <PixelCharacterArt character={previewCharacter(key as HumanKey, id)} size={48} className="h-auto w-full max-w-[48px]" />
                ) : kind === 'pet' ? (
                  <PixelPetArt pet={previewPet(key as PetKey, id)} size={48} className="h-auto w-full max-w-[48px]" />
                ) : (
                  <Sparkles size={20} className="text-accent" />
                )}
              </span>
              <span className="line-clamp-2 text-[10px] font-black leading-tight">{labelFor(category, id)}</span>
              <span className="text-[9px] font-bold">
                {isUnlocked ? translate(L('Owned', 'مفتوح')) : translate(L(`${hours}h`, `${hours} س`))}
              </span>
              {!isUnlocked && achievementNames.length > 0 && (
                <span className="text-[8px] font-bold text-accent">{translate(L('+ badge', '+ إنجاز'))}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  const progress = data?.progress;
  const nextLabel = progress?.next
    ? labelFor(progress.next.category, progress.next.id)
    : translate(L('Every reward earned', 'كل المكافآت اتفتحت'));
  const stepPercent = progress && progress.stepMs > 0
    ? Math.max(0, Math.min(100, ((progress.stepMs - progress.toNextMs) / progress.stepMs) * 100))
    : 100;

  return (
    <div>
      <PageHeader
        eyebrow={translate(L('Saved on your account', 'محفوظ في حسابك'))}
        title={translate(L('My Little World', 'عالمي الصغير'))}
        subtitle={translate(L('A full-body pixel character, a separate pet wardrobe and a small study world. One reward unlocks for every three lifetime completed hours — never earlier, never reset.', 'شخصية pixel كاملة وخزانة منفصلة للحيوان وعالم مذاكرة صغير. مكافأة واحدة بتتفتح كل ٣ ساعات مذاكرة مكتملة — مش قبل كده وعمرها ما بتتصفّر.'))}
        action={<Badge tone="primary" icon={<Sparkles size={13} />}>{data ? `${data.stats.lifetimeHours}h ${translate(L('lifetime', 'إجمالي'))}` : translate(L('Loading…', 'جاري التحميل…'))}</Badge>}
      />

      {error && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 p-3 text-sm font-semibold text-danger">{error}</p>}
      <FocusModeNotice className="mb-4" />

      <div className="mb-5 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <Card tone="accent" className="flex flex-col items-center p-6">
          <div dir="ltr" className="flex flex-wrap items-end justify-center gap-4">
            <PixelCharacterArt character={character} size={150} />
            <div className="relative">
              <PixelWorldArt world={world} animal={animal} character={character} pet={pet} chase={chase} size={230} />
              <ChaseAnimation chase={chase} paused={activeSession?.status === 'paused'} />
            </div>
          </div>
          {dirty && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-accent/40 bg-accent/10 px-3 py-2">
              <span className="text-[11px] font-bold text-ink">{translate(L('Previewing a new look', 'بتعاين شكل جديد'))}</span>
              <Button size="sm" onClick={equipLook}>{translate(L('Equip this look', 'ثبّت الشكل ده'))}</Button>
              <Button size="sm" variant="ghost" onClick={resetPreview}>{translate(L('Reset', 'رجّع'))}</Button>
            </div>
          )}
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-surface px-4 py-3">
            <BuddyMascot animal={animal} mood={sip ? 'happy' : 'focus'} size={54} label="" />
            <div>
              <p className="text-sm font-black text-ink">{translate(animalOptions.find((o) => o.id === animal)?.label ?? animalOptions[0].label)}</p>
              <p className="text-xs text-muted">{translate(L('Your study companion', 'صاحب المذاكرة بتاعك'))}</p>
            </div>
          </div>
          <p className="mt-3 text-center text-[11px] font-bold text-ink">
            {translate(L('You and your decorated companion stay together here and in saved rooms.', 'إنت وصاحبك المزيّن بيظهروا مع بعض هنا وفي الغرف المحفوظة.'))}
          </p>
          <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">
            {translate(L('The character and world only appear elsewhere if you enable Pixel Art on profiles and rooms in Study settings.', 'الشخصية والعالم بيظهروا في حتة تانية بس لو فتحت «الـ Pixel Art في البروفايلات والغرف» في إعدادات المذاكرة.'))}
          </p>
          <Link to="/settings" className="mt-3 text-xs font-bold text-primary hover:underline">#{translate(L('Visibility settings', 'إعدادات الظهور'))} →</Link>
        </Card>

        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink"><PawPrint size={19} className="text-accent" />{translate(L('Lifetime rewards', 'مكافآت المذاكرة'))}</h2>
          {progress ? (
            <>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-3xl font-black text-primary">{progress.lifetimeHours}h</p>
                  <p className="text-xs font-bold text-muted">{translate(L('completed active study time', 'وقت مذاكرة فعلي مكتمل'))}</p>
                </div>
                <Badge tone="primary">{progress.earned} / {progress.total} {translate(L('rewards', 'مكافأة'))}</Badge>
              </div>
              <div className="mt-4">
                <ProgressBar value={stepPercent} tone="accent" label={translate(L('Progress to the next reward', 'التقدّم للمكافأة الجاية'))} />
              </div>
              <div className="mt-3 rounded-2xl bg-surface-2 p-3 text-xs leading-relaxed text-ink">
                {progress.next ? (
                  <>
                    <p className="font-black">
                      {translate(L(`Next at ${progress.next.hours}h:`, `المكافأة الجاية عند ${progress.next.hours} ساعة:`))}{' '}
                      <span className="text-primary">{nextLabel}</span>
                    </p>
                    <p className="mt-1 text-muted">
                      {translate(L(
                        `${formatMinutes(progress.toNextMs, 'en')} of completed active study left. Breaks, pauses and unfinished sessions never count.`,
                        `فاضل ${formatMinutes(progress.toNextMs, 'ar')} مذاكرة فعلية مكتملة. الاستراحات والوقفات والجلسات اللي مكملتش مش بتتحسب.`,
                      ))}
                    </p>
                    <p className="mt-1 text-[10px] font-black uppercase tracking-wider text-accent">
                      {progress.next.group === 'pet'
                        ? translate(L('Pet wardrobe reward', 'مكافأة لخزانة الحيوان'))
                        : progress.next.group === 'sip'
                          ? translate(L('Snack & Sip reward', 'مكافأة وجبة وارتشافة'))
                          : progress.next.group === 'world'
                            ? translate(L('My Little World reward', 'مكافأة لعالمك الصغير'))
                            : progress.next.group === 'special'
                              ? translate(L('Special reward', 'مكافأة خاصة'))
                              : translate(L('Human wardrobe reward', 'مكافأة لخزانة الإنسان'))}
                    </p>
                  </>
                ) : (
                  <p className="font-black text-primary">{translate(L('You have earned every reward. New sets can be added later without changing your history.', 'إنت فتحت كل المكافآت. ممكن نضيف أطقم جديدة بعدين من غير ما تاريخك يتغير.'))}</p>
                )}
              </div>
            </>
          ) : <p className="mt-3 text-sm text-muted">{translate(L('Loading your reward progress…', 'جاري تحميل تقدّم المكافآت…'))}</p>}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink"><UserRound size={19} className="text-primary" />{translate(L('Human wardrobe', 'خزانة الإنسان'))}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">{translate(L('Only two hairstyles, two outfit starters and two hair colours are owned at the start. Choose an item to preview it, then equip the whole look when you are ready.', 'في البداية عندك تسريحتين وهدوم أساسية وتسريحتين شعر بس. اختار حاجة تعاينها، وبعدين ثبّت الشكل كله لما تكون جاهز.'))}</p>
          <div className="mt-4 space-y-4">
            {palette(L('Skin', 'لون البشرة'), 'skin', data?.catalog.skin ?? [], data?.unlocks.skin ?? [], character.skin, 'skin', 'human')}
            {palette(L('Hair', 'الشعر'), 'hair', data?.catalog.hair ?? [], data?.unlocks.hair ?? [], character.hair, 'hair', 'human')}
            {palette(L('Hair colour', 'لون الشعر'), 'hairColor', data?.catalog.hairColor ?? [], data?.unlocks.hairColor ?? [], character.hairColor ?? 'dark', 'hairColor', 'human')}
            {palette(L('Outfit', 'الملابس'), 'outfit', (data?.catalog.outfit ?? []).filter((item) => isCharacterTypeCompatible(item.for, character.type ?? '')), data?.unlocks.outfit ?? [], character.outfit, 'outfit', 'human')}
            {palette(L('Shoes', 'الأحذية'), 'shoes', data?.catalog.shoes ?? [], data?.unlocks.shoes ?? [], character.shoes ?? 'sneakers', 'shoes', 'human')}
            {palette(L('Bag', 'الشنطة'), 'bag', data?.catalog.bag ?? [], data?.unlocks.bag ?? [], character.bag ?? 'none', 'bag', 'human')}
            {palette(L('Accessory', 'الإكسسوار'), 'accessory', data?.catalog.accessory ?? [], data?.unlocks.accessory ?? [], character.accessory, 'accessory', 'human')}
            {palette(L('Handheld item', 'حاجة في الإيد'), 'handheld', data?.catalog.handheld ?? [], data?.unlocks.handheld ?? [], character.handheld ?? 'none', 'handheld', 'human')}
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-black text-ink"><PawPrint size={19} className="text-accent" />{translate(L('Pet wardrobe', 'خزانة الحيوان'))}</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">{translate(L('This wardrobe is completely separate from the human one. Changing your animal never deletes a pet reward; incompatible saved items stay safe and come back when the animal can wear them.', 'الخزانة دي منفصلة تمامًا عن خزانة الإنسان. تغيير الحيوان عمره ما بيمسح مكافأة؛ الاختيارات اللي مش مناسبة بتفضل محفوظة بأمان وبترجع لما الحيوان يقدر يلبسها.'))}</p>
            <div className="mt-4 space-y-4">
              {palette(L('Pet outfit', 'هدوم الحيوان'), 'petOutfit', data?.catalog.petOutfit ?? [], data?.unlocks.petOutfit ?? [], pet.outfit, 'petOutfit', 'pet')}
              {palette(L('Pet accessory', 'إكسسوار الحيوان'), 'petAccessory', data?.catalog.petAccessory ?? [], data?.unlocks.petAccessory ?? [], pet.accessory, 'petAccessory', 'pet')}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-black text-ink">{translate(L('Decorate your world', 'زيين عالمك'))}</h2>
            <div className="mt-4 space-y-4">
              {palette(L('Furniture', 'الأثاث'), 'furniture', data?.catalog.furniture ?? [], data?.unlocks.furniture ?? [], world.furniture, 'furniture', 'world')}
              {palette(L('Decoration', 'الديكور'), 'decor', data?.catalog.decor ?? [], data?.unlocks.decor ?? [], world.decor, 'decor', 'world')}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-black text-ink"><Coffee size={18} className="text-primary" />{translate(L('Snack & Sip', 'وجبة وارتشافة'))}</h2>
            <p className="mt-1 text-xs text-muted">{translate(L('The same animal, drink and snack appear in the study room, breaks, celebrations and public profile.', 'نفس الحيوان والمشروب والوجبة بيظهروا في غرفة المذاكرة والاستراحات والاحتفالات والبروفايل العام.'))}</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Field label={translate(L('Companion', 'الصاحب'))}>
                <Select value={animal} onChange={(e) => {
                  if (focusLocked) { showFocusLock(); return; }
                  dispatch({ type: 'UPDATE_SETTINGS', patch: { companionAnimal: e.target.value as AnimalId } });
                }}>
                  {animalOptions.map((o) => <option key={o.id} value={o.id}>{translate(o.label)}</option>)}
                </Select>
              </Field>
              <Field label={translate(L('Drink', 'المشروب'))}>
                <Select value={drink} onChange={(e) => {
                  if (focusLocked) { showFocusLock(); return; }
                  dispatch({ type: 'UPDATE_SETTINGS', patch: { drink: e.target.value as DrinkId } });
                  setSip(true);
                }}>
                  {drinkOptions.map((o) => {
                    const owned = (data?.unlocks.drink ?? []).includes(o.id);
                    const hours = data?.catalog.drink?.find((item) => item.id === o.id)?.hours ?? 0;
                    return <option key={o.id} value={o.id} disabled={!owned}>{translate(o.label)}{owned ? '' : ` 🔒 ${hours}h`}</option>;
                  })}
                </Select>
              </Field>
              <Field label={translate(L('Snack', 'الوجبة'))}>
                <Select value={snack} onChange={(e) => {
                  if (focusLocked) { showFocusLock(); return; }
                  dispatch({ type: 'UPDATE_SETTINGS', patch: { snack: e.target.value as SnackId } });
                }}>
                  {snackOptions.map((o) => {
                    const owned = (data?.unlocks.snack ?? []).includes(o.id);
                    const hours = data?.catalog.snack?.find((item) => item.id === o.id)?.hours ?? 0;
                    return <option key={o.id} value={o.id} disabled={!owned}>{translate(o.label)}{owned ? '' : ` 🔒 ${hours}h`}</option>;
                  })}
                </Select>
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button size="sm" variant="soft" onClick={() => setSip(true)}>{translate(L('Take a sip', 'خد ارتشافة'))}</Button>
              <span aria-live="polite" className="text-xs font-bold text-primary">
                {sip ? translate(L('Your buddy enjoys the saved drink and snack with you.', 'صاحبك بيشاركك المشروب والوجبة المحفوظين.')) : ''}
              </span>
            </div>
          </Card>
        </div>
      </div>
      <p className="mt-5 text-[11px] leading-relaxed text-muted">
        {lang === 'ar'
          ? 'الاختيارات بتتحفظ على الخادم لحسابك بس. مفيش هدوم أو أثاث بيتباع أو بيتم عرضه كإنه مملوك لحد تاني. حركة اللعب بعد كل ١٠ دقائق مذاكرة فعلية مجرد تشجيع، ومفيش منها أي مكافأة.'
          : 'Choices are saved to your account on the server. Nothing is sold, and no item is ever shown as owned by anyone else. The playful chase after every ten active minutes is just encouragement, with no reward attached.'}
      </p>
    </div>
  );
}

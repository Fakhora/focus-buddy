import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { BuddyMascot } from '../components/BuddyMascot';
import {
  AnimalChoices, CharacterChoices, DrinkChoices, PaletteChoices, SnackChoices, ThemePreview,
} from '../components/personalization/PersonalizationChoices';
import { Badge, Button, Card, Field, Input, ProgressBar, SettingRow } from '../components/ui';
import { useApp } from '../state/AppContext';
import { api } from '../lib/api';
import { addressLabels, collegeLabels, personalityLabels } from '../i18n';
import {
  animalOptions, defaultAnimal, defaultDrink, defaultSnack, drinkOptions, snackOptions,
} from '../data/personalization';
import { characterTypeOptions, normalizeCharacterType } from '../data/character';
import { normalizeThemePalette, themePaletteOptions } from '../data/themes';
import type {
  AddressPreference, AnimalId, CharacterType, CollegeId, DrinkId, Localized, Personality, SnackId, ThemePalette,
} from '../types';

const colleges: CollegeId[] = ['engineering', 'medicine', 'dentistry', 'pharmacy', 'computer_science', 'science', 'commerce', 'business', 'other'];
const L = (en: string, ar: string): Localized => ({ en, ar });

export function OnboardingPage() {
  const { t, profile, settings, lang, dispatch } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const personalizeOnly = searchParams.get('personalize') === '1';
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [realName, setRealName] = useState(profile?.optionalRealName ?? '');
  const [college, setCollege] = useState<CollegeId>(profile?.college ?? 'engineering');
  const [customCollege, setCustomCollege] = useState(profile?.customCollege ?? '');
  const [address, setAddress] = useState<AddressPreference>(profile?.address ?? 'neutral');
  const [language, setLanguage] = useState<'en' | 'ar'>(profile?.language ?? lang);
  const [personality, setPersonality] = useState<Personality>(profile?.personality ?? 'adaptive');
  const [nicknames, setNicknames] = useState(profile?.nicknamesEnabled ?? true);
  const [camera, setCamera] = useState(settings?.cameraEnabledPreference ?? false);
  const [community, setCommunity] = useState(settings?.communityVisibility ?? false);
  const [voice, setVoice] = useState(settings?.voiceEnabled ?? false);
  const [animations, setAnimations] = useState(settings?.teaAnimationsEnabled ?? true);
  const [characterType, setCharacterType] = useState<CharacterType | ''>(normalizeCharacterType(settings?.characterType));
  const [animal, setAnimal] = useState<AnimalId>(settings?.companionAnimal ?? defaultAnimal);
  const [drink, setDrink] = useState<DrinkId>(settings?.drink ?? defaultDrink);
  const [snack, setSnack] = useState<SnackId>(settings?.snack ?? defaultSnack);
  const [palette, setPalette] = useState<ThemePalette>(normalizeThemePalette(settings?.themePalette));

  if (!profile) return null;

  // Existing saved choices are preselected. Only changed choices are written.
  const savedCharacterType = normalizeCharacterType(settings?.characterType);
  const savedAnimal = settings?.companionAnimal ?? defaultAnimal;
  const savedDrink = settings?.drink ?? defaultDrink;
  const savedSnack = settings?.snack ?? defaultSnack;
  const savedPalette = normalizeThemePalette(settings?.themePalette);
  const savedCamera = settings?.cameraEnabledPreference ?? false;
  const savedCommunity = settings?.communityVisibility ?? false;
  const savedVoice = settings?.voiceEnabled ?? false;
  const savedAnimations = settings?.teaAnimationsEnabled ?? true;
  const savedVoiceLanguage = settings?.voiceLanguage ?? lang;

  const characterStepLabel = t(L('Your character', 'شخصيتك'));
  const animalStepLabel = t(L('Your animal companion', 'صاحبك الحيوان'));
  const drinkStepLabel = t(L('Your break drink', 'شربة الاستراحة'));
  const snackStepLabel = t(L('Your snack', 'وجبتك الخفيفة'));
  const themeStepLabel = t(L('Website theme', 'ثيم الموقع'));
  const personalizationSteps = [characterStepLabel, animalStepLabel, drinkStepLabel, snackStepLabel, themeStepLabel];
  const steps = personalizeOnly
    ? personalizationSteps
    : [
      t('Your name'), t('Your college'), t('How to address you'), t('Language & buddy'),
      ...personalizationSteps, t('Privacy choices'),
    ];
  const characterStep = personalizeOnly ? 0 : 4;
  const animalStep = characterStep + 1;
  const drinkStep = animalStep + 1;
  const snackStep = animalStep + 2;
  const paletteStep = animalStep + 3;
  const lastStep = steps.length - 1;

  const selectedLabels = {
    character: characterType
      ? t(characterTypeOptions.find((o) => o.id === characterType)?.label ?? characterTypeOptions[0].label)
      : t(L('Not chosen', 'لسه متختارتش')),
    animal: t(animalOptions.find((o) => o.id === animal)?.label ?? animalOptions[0].label),
    drink: t(drinkOptions.find((o) => o.id === drink)?.label ?? drinkOptions[0].label),
    snack: t(snackOptions.find((o) => o.id === snack)?.label ?? snackOptions[0].label),
    palette: t(themePaletteOptions.find((o) => o.id === palette)?.label ?? themePaletteOptions[0].label),
  };

  const finish = async () => {
    // Never overwrite a saved preference the user left untouched.
    const choices = {
      ...(characterType && characterType !== savedCharacterType ? { characterType } : {}),
      ...(animal !== savedAnimal ? { companionAnimal: animal } : {}),
      ...(drink !== savedDrink ? { drink } : {}),
      ...(snack !== savedSnack ? { snack } : {}),
      ...(palette !== savedPalette ? { themePalette: palette } : {}),
      personalizationChosen: true,
    };
    if (personalizeOnly) {
      dispatch({ type: 'UPDATE_SETTINGS', patch: choices });
      await api.onboarded();
      navigate('/planner');
      return;
    }
    dispatch({
      type: 'COMPLETE_ONBOARDING',
      profile: {
        displayName: displayName.trim() || 'Buddy', optionalRealName: realName.trim(),
        college, customCollege: college === 'other' ? customCollege.trim() : '',
        address, language, personality, nicknamesEnabled: nicknames,
      },
    });
    dispatch({ type: 'UPDATE_SETTINGS', patch: {
      ...(camera !== savedCamera ? { cameraEnabledPreference: camera } : {}),
      ...(community !== savedCommunity ? { communityVisibility: community } : {}),
      ...(voice !== savedVoice ? { voiceEnabled: voice } : {}),
      ...(language !== savedVoiceLanguage ? { voiceLanguage: language } : {}),
      ...(animations !== savedAnimations ? { teaAnimationsEnabled: animations } : {}),
      ...choices,
    } });
    await api.onboarded();
    navigate('/planner');
  };

  return (
    <div className="mx-auto max-w-3xl px-1">
      <div className="mb-6 flex items-center gap-4">
        <BuddyMascot mood="curious" size={74} animal={animal} label="" />
        <div>
          <Badge tone="primary">{t(L(personalizeOnly ? 'Five quick choices' : 'Welcome to Focus Buddy', personalizeOnly ? '٥ اختيارات سريعة' : 'أهلًا بك في فوكس بادي'))}</Badge>
          <h1 className="mt-2 text-2xl font-black text-ink">{t(personalizeOnly ? L('Make it yours', 'خلّيها على مزاجك') : 'Let’s set up your buddy')}</h1>
          <p className="text-sm text-muted">{t(L('You can change every choice later in Settings.', 'تقدر تغيّر كل الاختيارات بعدين في الإعدادات.'))}</p>
        </div>
      </div>

      <div className="mb-5"><ProgressBar value={step + 1} max={steps.length} label={`${steps[step]} · ${step + 1}/${steps.length}`} /></div>

      <Card className="p-6">
        {!personalizeOnly && step === 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-black text-ink">{t('What should your buddy call you?')}</h2>
            <Field label={t('Display name')} required hint={t('Used in your private room. You can change it for each session.')}>
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={40} placeholder={t('e.g. Zizo')} />
            </Field>
            <Field label={t('Real name (optional, private)')} hint={t('Never shown publicly. You can leave this empty.')}>
              <Input value={realName} onChange={(e) => setRealName(e.target.value)} maxLength={60} />
            </Field>
          </div>
        )}

        {!personalizeOnly && step === 1 && (
          <div>
            <h2 className="text-lg font-black text-ink">{t('Which college are you in?')}</h2>
            <p className="mt-1 text-sm text-muted">{t('This only changes the way your buddy talks to you.')}</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {colleges.map((id) => (
                <button key={id} type="button" onClick={() => setCollege(id)} className={`rounded-2xl border p-3.5 text-start text-sm font-bold transition ${college === id ? 'border-primary bg-primary/10 text-primary' : 'border-line bg-surface-2 text-ink hover:border-primary/50'}`}>
                  {t(collegeLabels[id])}
                </button>
              ))}
            </div>
            {college === 'other' && (
              <div className="mt-4"><Field label={t('Custom college name')}><Input value={customCollege} onChange={(e) => setCustomCollege(e.target.value)} placeholder={t('e.g. Architecture')} /></Field></div>
            )}
          </div>
        )}

        {!personalizeOnly && step === 2 && (
          <div>
            <h2 className="text-lg font-black text-ink">{t('How should your buddy address you?')}</h2>
            <p className="mt-1 text-sm text-muted">{t('Your choice, never guessed from the camera.')}</p>
            <div className="mt-5 grid gap-2">
              {(['masculine', 'feminine', 'neutral'] as const).map((value) => (
                <button key={value} type="button" onClick={() => setAddress(value)} className={`rounded-2xl border p-4 text-start text-sm font-bold transition ${address === value ? 'border-primary bg-primary/10 text-primary' : 'border-line bg-surface-2 text-ink hover:border-primary/50'}`}>
                  {t(addressLabels[value])}
                </button>
              ))}
            </div>
          </div>
        )}

        {!personalizeOnly && step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-black text-ink">{t('Choose your language')}</h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(['ar', 'en'] as const).map((l) => (
                  <button key={l} type="button" onClick={() => setLanguage(l)} className={`rounded-2xl border p-4 text-sm font-bold ${language === l ? 'border-primary bg-primary/10 text-primary' : 'border-line bg-surface-2'}`}>
                    {l === 'ar' ? 'Egyptian Arabic · المصرية' : 'English'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h2 className="text-lg font-black text-ink">{t('Companion personality')}</h2>
              <div className="mt-3 grid gap-2">
                {(['quiet', 'funny', 'adaptive'] as const).map((p) => (
                  <button key={p} type="button" onClick={() => setPersonality(p)} className={`rounded-2xl border p-3.5 text-start text-sm font-bold ${personality === p ? 'border-primary bg-primary/10 text-primary' : 'border-line bg-surface-2'}`}>
                    {t(personalityLabels[p])}
                  </button>
                ))}
              </div>
            </div>
            <SettingRow label={t('Allow college nicknames')} description={t('You can turn these off any time.')} checked={nicknames} onChange={setNicknames} />
          </div>
        )}

        {step === characterStep && (
          <div>
            <h2 className="text-lg font-black text-ink">{t(L('Choose your full-body character', 'اختار شخصيتك الكاملة'))}</h2>
            <p className="mt-1 text-sm text-muted">{t(L('Choose female or male explicitly. This is saved once and follows you everywhere; nothing is guessed from your name or email.', 'اختار بنت أو ولد بشكل صريح. الاختيار بيتحفظ مرة واحدة وبيتبعك في كل حتة؛ مفيش حاجة بتتخمّن من اسمك أو إيميلك.'))}</p>
            <div className="mt-4"><CharacterChoices value={characterType} onChange={setCharacterType} /></div>
          </div>
        )}

        {step === animalStep && (
          <div>
            <h2 className="text-lg font-black text-ink">{t(L('Who spends the session with you?', 'مين بيقعد معاك في الجلسة؟'))}</h2>
            <p className="mt-1 text-sm text-muted">{t(L('A full-body preview of every animal. Your choice follows you everywhere in Focus Buddy and can be changed in Settings.', 'معاينة كاملة لكل حيوان. اختيارك بيتتبعك في كل حتة في فوكس بادي وتقدر تغيّره في الإعدادات.'))}</p>
            <div className="mt-4"><AnimalChoices value={animal} onChange={setAnimal} /></div>
          </div>
        )}

        {step === drinkStep && (
          <div>
            <h2 className="text-lg font-black text-ink">{t(L('Your break drink', 'شربة الاستراحة'))}</h2>
            <p className="mt-1 text-sm text-muted">{t(L('Pick the cup you would like beside you on every break.', 'اختار الكوب اللي تحبه جنبك في كل استراحة.'))}</p>
            <div className="mt-4"><DrinkChoices value={drink} onChange={setDrink} /></div>
          </div>
        )}

        {step === snackStep && (
          <div>
            <h2 className="text-lg font-black text-ink">{t(L('A small snack', 'وجبة صغيرة'))}</h2>
            <p className="mt-1 text-sm text-muted">{t(L('A gentle treat for the break — never a reward or a judgement.', 'مكافأة لطيفة في الاستراحة — مش مكافأة ولا حكم على أحد.'))}</p>
            <div className="mt-4"><SnackChoices value={snack} onChange={setSnack} /></div>
          </div>
        )}

        {step === paletteStep && (
          <div>
            <h2 className="text-lg font-black text-ink">{t(L('Choose your website theme', 'اختار ثيم الموقع'))}</h2>
            <p className="mt-1 text-sm text-muted">{t(L('Preview the website before you confirm. This is a soft visual preference only — it says nothing about you.', 'شوف معاينة الموقع قبل ما تؤكد. ده تفضيل بصري هادى بس — مش بيقول حاجة عنك.'))}</p>
            <div className="mt-4"><PaletteChoices value={palette} onChange={setPalette} /></div>
            <p aria-live="polite" className="mt-3 rounded-2xl bg-surface-2 p-3 text-xs font-bold text-ink" dir="auto">
              {t(L('Your choices:', 'اختياراتك:'))} {selectedLabels.character} · {selectedLabels.animal} · {selectedLabels.drink} · {selectedLabels.snack} · {selectedLabels.palette}
            </p>
          </div>
        )}

        {!personalizeOnly && step === lastStep && (
          <div className="space-y-3">
            <h2 className="text-lg font-black text-ink">{t('Privacy preferences')}</h2>
            <p className="text-sm text-muted">{t('All of these can be changed later. The camera never starts without a separate, explicit permission.')}</p>
            <SettingRow label={t('Allow camera features')} description={t('Optional. Timer-only mode works perfectly without a camera.')} checked={camera} onChange={setCamera} />
            <SettingRow label={t('Appear in Who’s Studying')} description={t('Opt-in only. No real name, goals, camera or notes are shared.')} checked={community} onChange={setCommunity} />
            <SettingRow label={t('Voice on')} description={t('Uses your browser voice if available; dialogue always appears as text too.')} checked={voice} onChange={setVoice} />
            <SettingRow label={t('Tea animations')} description={t('Turn off for a quieter, simpler break.')} checked={animations} onChange={setAnimations} />
            <div className="mt-4 rounded-2xl border border-line bg-surface-2 p-3">
              <h3 className="text-sm font-black text-ink">{t(L('Your setup at a glance', 'نظرة سريعة على إعداداتك'))}</h3>
              <p className="mt-1 text-xs font-bold text-muted" dir="auto">
                {selectedLabels.character} · {selectedLabels.animal} · {selectedLabels.drink} · {selectedLabels.snack} · {selectedLabels.palette}
              </p>
              <ThemePreview palette={palette} className="mt-3" />
            </div>
          </div>
        )}

        <div className="mt-7 flex items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => (step === 0 ? navigate('/') : setStep(step - 1))} icon={<ArrowLeft size={16} />}>{t('Back')}</Button>
          {step < lastStep
            ? <Button onClick={() => setStep(step + 1)} disabled={step === characterStep && !characterType} icon={<ArrowRight size={16} />}>{t('Continue')}</Button>
            : <Button onClick={() => void finish()} disabled={!characterType && step === characterStep} icon={<Check size={16} />}>{t(personalizeOnly ? L('Save my choices', 'احفظ اختياراتي') : 'Finish setup')}</Button>}
        </div>
      </Card>

      <div className="mt-4 flex flex-wrap gap-2">
        {steps.map((label, i) => (
          <button key={`${label}-${i}`} type="button" onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}
            className={`rounded-full px-3 py-1 text-[10px] font-bold ${i === step ? 'bg-primary text-primary-ink' : 'bg-surface-2 text-muted'}`}>{label}</button>
        ))}
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { Coffee, Heart, Sparkles, Volume2 } from 'lucide-react';
import { BackButton, Badge, Card, Field, PageHeader, Select, SettingRow } from '../components/ui';
import { BuddyMascot } from '../components/BuddyMascot';
import { useApp } from '../state/AppContext';
import { animalOptions, drinkOptions, snackOptions } from '../data/personalization';
import { personalityLabels } from '../i18n';
import { moodOptions, moodSupport } from '../lib/mood';
import { arabicVoiceName, voiceAvailable } from '../lib/voice';
import type { AnimalId, DrinkId, JokeLevel, Lang, Localized, MoodId, Personality, SnackId } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });
/** Labels always come from the shared catalogs, never from local copies. */
function catalogLabel(options: readonly { id: string; label: Localized }[], id: string): Localized {
  return options.find((option) => option.id === id)?.label ?? options[0].label;
}
const jokeLabels: Record<JokeLevel, Localized> = {
  normal: L('Normal', 'عادي'),
  reduced: L('Reduced', 'مقلّل'),
  off: L('Off', 'مقفول'),
};

/** Companion, drink, voice and tone live here — never mixed into study settings. */
export function CompanionPreferencesPage() {
  const { t, profile, settings, dispatch } = useApp();
  if (!profile || !settings) return null;

  const update = (patch: Partial<typeof settings>) => dispatch({ type: 'UPDATE_SETTINGS', patch });
  const selected = settings.companionAnimal;
  const support = moodSupport(settings.currentMood);
  const arabicVoice = arabicVoiceName();

  return (
    <div>
      <BackButton className="mb-4" />
      <PageHeader
        eyebrow={t(L('Your companion, your way', 'صاحبك على مزاجك'))}
        title={t('Companion preferences')}
        subtitle={t(L('One animal follows you everywhere: the study room, breaks, encouragement and celebrations. Everything here is optional and saved to your account.', 'حيوان واحد بيرافقك في كل مكان: غرفة المذاكرة والاستراحات والتشجيع والاحتفالات. كل اختياراتك هنا اختيارية ومحفوظة في حسابك.'))}
        action={<Link to="/account"><Badge tone="primary" icon={<Heart size={13} />}>{t('My account')}</Badge></Link>}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card tone="accent" className="p-6">
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <div className="grid h-28 w-28 shrink-0 place-items-center rounded-3xl bg-surface/70">
              <BuddyMascot animal={selected} mood="happy" size={104} label="" />
            </div>
            <div>
              <h2 className="flex items-center gap-2 text-lg font-black text-ink"><Sparkles size={19} className="text-accent" />{t(L('My study companion', 'صاحب المذاكرة'))}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t(L('This is the animal you will see in your room, during a drink, in every message and leading the celebration. Other animals may join the party as guests.', 'ده الحيوان اللي هتشوفه في غرفتك، أثناء المشروب، في كل رسالة، ومقدمة الاحتفال. الحيوانات التانية ممكن تنضم كضيوف.'))}</p>
              <p aria-live="polite" dir="auto" className="mt-3 text-xs font-black text-primary">
                {t(catalogLabel(animalOptions, selected))} · {t(catalogLabel(drinkOptions, settings.drink))} · {t(catalogLabel(snackOptions, settings.snack))}
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label={t(L('Animal', 'الحيوان'))}>
              <Select value={selected} onChange={(e) => update({ companionAnimal: e.target.value as AnimalId })}>
                {animalOptions.map((option) => <option key={option.id} value={option.id}>{t(option.label)}</option>)}
              </Select>
            </Field>
            <Field label={t('Companion personality')}>
              <Select value={profile.personality} onChange={(e) => dispatch({ type: 'UPDATE_PROFILE', patch: { personality: e.target.value as Personality } })}>
                {(Object.keys(personalityLabels) as Personality[]).map((p) => <option key={p} value={p}>{t(personalityLabels[p])}</option>)}
              </Select>
            </Field>
            <Field label={t(L('Drink', 'المشروب'))}>
              <Select value={settings.drink} onChange={(e) => update({ drink: e.target.value as DrinkId })}>
                {drinkOptions.map((option) => <option key={option.id} value={option.id}>{t(option.label)}</option>)}
              </Select>
            </Field>
            <Field label={t(L('Snack', 'الوجبة الخفيفة'))}>
              <Select value={settings.snack} onChange={(e) => update({ snack: e.target.value as SnackId })}>
                {snackOptions.map((option) => <option key={option.id} value={option.id}>{t(option.label)}</option>)}
              </Select>
            </Field>
          </div>
          <div className="mt-5 space-y-2">
            <SettingRow label={t(L('Companion idle animation', 'حركة الصاحب الهادئة'))} description={t(L('A slow, gentle idle. Turn it off for a completely still companion.', 'حركة بطيئة ولطيفة. قفلها عشان الصاحب يفضل ثابت تمامًا.'))} checked={settings.companionIdleAnimationsEnabled} onChange={(v) => update({ companionIdleAnimationsEnabled: v })} />
            <SettingRow label={t(L('Ambient world animations', 'حركات العالم الهادئة'))} description={t(L('The short ten-active-minute chase in My Little World. Turning it off never affects the timer or rewards.', 'حركة اللعب القصيرة بعد ١٠ دقائق مذاكرة فعلية في عالمي الصغير. قفلها مبيأثرش على المؤقت أو المكافآت.'))} checked={settings.ambientAnimationsEnabled} onChange={(v) => update({ ambientAnimationsEnabled: v })} />
            <SettingRow label={t(L('Tea animations', 'حركات الاستراحة'))} description={t(L('Turn off for a quieter, simpler drink break.', 'قفلها عشان استراحة مشروب أبسط وأهدى.'))} checked={settings.teaAnimationsEnabled} onChange={(v) => update({ teaAnimationsEnabled: v })} />
            <SettingRow label={t(L('Quiet drink break', 'استراحة مشروب هادية'))} description={t(L('Skips the invitation animation; the break still works.', 'بتلغي حركة الدعوة؛ الاستراحة شغالة زي ما هي.'))} checked={settings.teaQuietMode} onChange={(v) => update({ teaQuietMode: v })} />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink"><Volume2 size={19} className="text-primary" />{t(L('Voice & tone', 'الصوت والأسلوب'))}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('Every spoken line also appears as text. Dialogue follows the profile you set in Personal Information.', 'كل كلمة بتتقال كمان مكتوبة. الكلام بيتبع البروفايل اللي حطّيته في الملف الشخصي.'))}</p>
          <p className="mt-2 rounded-2xl bg-surface-2 p-3 text-[11px] leading-relaxed text-muted">{voiceAvailable()
            ? t(L(`Browser voice: ${arabicVoice || 'Arabic voice not installed yet'}. Speech runs locally; nothing is sent to an external voice service.`, `صوت المتصفح: ${arabicVoice || 'لا يوجد صوت عربي مثبت بعد'}. النطق بيحصل محليًا؛ مفيش حاجة تتبعت لخدمة صوت خارجية.`))
            : t(L('This browser has no speech synthesis. All lines still appear as text.', 'المتصفح ده مش بيدعم النطق. كل الكلام هيظهر مكتوب على أي حال.'))}</p>
          <div className="mt-4 space-y-2">
            <SettingRow label={t('Voice on')} description={t('Uses your browser speech voice. Dialogue always appears as text too.')} checked={settings.voiceEnabled} onChange={(v) => update({ voiceEnabled: v })} />
            <SettingRow label={t('Quiet mode')} description={t('Stops spoken lines and keeps the companion calm.')} checked={settings.quietMode} onChange={(v) => update({ quietMode: v })} />
            <SettingRow label={t(L('Allow direct addressing', 'السماح بالمناداة'))} description={t(L('Turn off in Personal Information for no direct address at all.', 'قفلها من الملف الشخصي عشان مفيش مناداة نهائيًا.'))} checked={profile.nicknamesEnabled} onChange={(v) => dispatch({ type: 'UPDATE_PROFILE', patch: { nicknamesEnabled: v } })} />
            <SettingRow label={t('Sound effects')} description={t(L('Small interface clicks. Off by default.', 'نقرات بسيطة للواجهة. مقفولة افتراضيًا.'))} checked={settings.soundEffects} onChange={(v) => update({ soundEffects: v })} />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={t('Voice language')}>
              <Select value={settings.voiceLanguage} onChange={(e) => update({ voiceLanguage: e.target.value as Lang })}>
                <option value="ar">العربية</option><option value="en">English</option>
              </Select>
            </Field>
            <Field label={t(L('Buddy jokes', 'نكات صاحبك'))} hint={t(L('Applies to all proactive lines, including focus and breaks.', 'ينطبق على كل كلام تلقائي، بما فيه التركيز والاستراحات.'))}>
              <Select value={settings.jokeLevel} onChange={(e) => update({ jokeLevel: e.target.value as JokeLevel })}>
                {(Object.keys(jokeLabels) as JokeLevel[]).map((level) => <option key={level} value={level}>{t(jokeLabels[level])}</option>)}
              </Select>
            </Field>
            <Field label={t(L('Meme breaks', 'فواصل الميمات'))}>
              <Select value={settings.memeLevel} onChange={(e) => update({ memeLevel: e.target.value as JokeLevel })}>
                {(Object.keys(jokeLabels) as JokeLevel[]).map((level) => <option key={level} value={level}>{t(jokeLabels[level])}</option>)}
              </Select>
            </Field>
            <Field label={`${t('Volume')} · ${Math.round(settings.voiceVolume * 100)}%`}>
              <input aria-label={t('Voice volume')} type="range" min={0} max={1} step={0.05} value={settings.voiceVolume} onChange={(e) => update({ voiceVolume: Number(e.target.value) })} className="w-full accent-[rgb(var(--fb-primary))]" />
            </Field>
            <Field label={`${t('Speed')} · ${settings.voiceRate.toFixed(1)}×`}>
              <input aria-label={t('Voice speed')} type="range" min={0.6} max={1.6} step={0.1} value={settings.voiceRate} onChange={(e) => update({ voiceRate: Number(e.target.value) })} className="w-full accent-[rgb(var(--fb-primary))]" />
            </Field>
          </div>
          <p className="mt-4 flex items-center gap-2 text-[11px] text-muted"><Coffee size={15} className="shrink-0 text-primary" />{t(L('Nothing here affects the timer. You can study with every option switched off.', 'مفيش حاجة هنا بتأثّر على المؤقت. تقدر تذاكر وكل الاختيارات مقفولة.'))}</p>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink"><Heart size={19} className="text-accent" />{t(L('How are you feeling? (optional)', 'إزاي حاسس؟ (اختياري)'))}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('You choose this yourself. Focus Buddy never reads your face, camera, typing or behaviour, keeps no mood history, and never publishes it unless you explicitly share your words.', 'إنت اللي بتختار. فوكس بادي مش بيقرأ وشك أو كاميرتك أو كتابتك أو سلوكك، مش بيحفظ تاريخ للمزاج، ومش بينشره لو ما شاركتيش بكلامك بنفسك.'))}</p>
          <fieldset className="mt-4 flex flex-wrap gap-2">
            <legend className="sr-only">{t(L('Current mood', 'المزاج الحالي'))}</legend>
            {moodOptions.map((option) => (
              <button key={option.id} type="button" aria-pressed={settings.currentMood === option.id}
                onClick={() => update({ currentMood: option.id as MoodId })}
                className={`rounded-2xl border px-3 py-2 text-sm font-bold transition ${settings.currentMood === option.id ? 'border-primary bg-primary/10 text-primary' : 'border-line bg-surface-2 text-ink hover:border-primary/50'}`}>
                <span aria-hidden="true">{option.emoji}</span> <span>{t(option.label)}</span>
              </button>
            ))}
            <button type="button" aria-pressed={settings.currentMood === 'none'} onClick={() => update({ currentMood: 'none' })}
              className={`rounded-2xl border px-3 py-2 text-sm font-bold transition ${settings.currentMood === 'none' ? 'border-primary bg-primary/10 text-primary' : 'border-line bg-surface-2 text-ink hover:border-primary/50'}`}>
              {t(L('Prefer not to say', 'تفضل مكتبش'))}
            </button>
          </fieldset>
          <p className="mt-3 rounded-2xl bg-accent-soft p-3 text-sm font-semibold text-ink" aria-live="polite">{t(support)}</p>
        </Card>
      </div>
    </div>
  );
}

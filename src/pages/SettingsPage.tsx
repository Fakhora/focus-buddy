import { Link } from 'react-router-dom';
import { Battery, Bell, Camera, Download, Eye, Heart, Moon, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import { BackButton, Badge, Button, Card, Field, Input, PageHeader, Select, SettingRow } from '../components/ui';
import { AnimalChoices, DrinkChoices, PaletteChoices, SnackChoices, ThemePreview } from '../components/personalization/PersonalizationChoices';
import { CharacterPersonalization } from '../components/personalization/CharacterPersonalization';
import { FocusModeNotice } from '../components/FocusModeNotice';
import { useApp } from '../state/AppContext';
import { addressLabels, addressStyleLabels, batteryLabels, themeLabels } from '../i18n';
import { themePaletteOptions } from '../data/themes';
import { focusLockMessage, focusRemainingMs, isFocusModeActive } from '../lib/focusMode';
import type { AddressPreference, AddressStyle, BatteryMode, Localized, ThemeMode, ThemePalette } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });

/** Study settings plus permanent personalization choices, kept in one account. */
export function SettingsPage() {
  const { state, dispatch, t, profile, settings, activeSession } = useApp();
  if (!profile || !settings) return null;

  const update = (patch: Partial<typeof settings>) => dispatch({ type: 'UPDATE_SETTINGS', patch });
  // Focus Mode freezes look, comfort and personalization controls only. Privacy,
  // security, logout and every study-room session control stay fully available.
  const updateLocked = (patch: Partial<typeof settings>) => {
    if (isFocusModeActive(activeSession)) {
      dispatch({ type: 'TOAST', message: t(focusLockMessage(focusRemainingMs(activeSession))), tone: 'info' });
      return;
    }
    update(patch);
  };
  const activeCount = state.sessions.filter((s) => s.userId === profile.userId && (s.status === 'active' || s.status === 'paused')).length;

  const exportData = () => {
    const data = {
      sessions: state.sessions.filter((s) => s.userId === profile.userId),
      intervals: state.intervals.filter((i) => i.userId === profile.userId),
      teaEvents: state.teaEvents.filter((e) => e.userId === profile.userId),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'focus-buddy-study-data.json'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <BackButton className="mb-4" />
      <PageHeader
        eyebrow={t(L('How you study', 'طريقة مذاكرتك'))}
        title={t('Study settings')}
        subtitle={t(L('Timer, camera, appearance, visibility and alerts, plus your permanent personalization choices. Companion voice and tone have their own page.', 'المؤقت والكاميرا والمظهر والظهور والتنبيهات، مع اختياراتك الدائمة لتخصيص التجربة. الصوت والأسلوب ليهم صفحة مستقلة.'))}
        action={<Link to="/companion"><Badge tone="primary" icon={<Sparkles size={13} />}>{t('Companion preferences')}</Badge></Link>}
      />

      <FocusModeNotice className="mb-4" />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink"><Camera size={19} className="text-primary" />{t('Camera & performance')}</h2>
          <div className="mt-4 space-y-2">
            <SettingRow label={t('Allow camera features')} description={t('Only a preference: the camera never starts unless you press Enable in the study room.')} checked={settings.cameraEnabledPreference} onChange={(v) => update({ cameraEnabledPreference: v })} />
            <SettingRow label={t('Hand tracking for tea')} description={t('Optional, processed locally. Mouse, touch and keyboard always work.')} checked={settings.handTrackingEnabled} onChange={(v) => update({ handTrackingEnabled: v })} />
          </div>
          <div className="mt-4">
            <Field label={t('Performance mode')} hint={t('Controls how often camera frames are analysed. Battery saver checks least often.')}>
              <Select value={settings.batteryMode} onChange={(e) => update({ batteryMode: e.target.value as BatteryMode })}>
                {(Object.keys(batteryLabels) as BatteryMode[]).map((mode) => <option key={mode} value={mode}>{t(batteryLabels[mode])}</option>)}
              </Select>
            </Field>
          </div>
          <p className="mt-4 flex items-start gap-2 rounded-2xl bg-primary/8 p-3 text-[11px] leading-relaxed text-muted"><Battery size={15} className="mt-0.5 shrink-0 text-primary" />{t('Turning off the camera releases the device immediately and switches to timer-only mode.')}</p>
        </Card>

        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink"><Moon size={19} className="text-primary" />{t('Appearance & motion')}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={t('Theme')}>
              <Select value={settings.theme} onChange={(e) => updateLocked({ theme: e.target.value as ThemeMode })}>
                {(Object.keys(themeLabels) as ThemeMode[]).map((mode) => <option key={mode} value={mode}>{t(themeLabels[mode])}</option>)}
              </Select>
            </Field>
            <Field label={t(L('Calm colour palette', 'لوحة ألوان هادية'))}>
              <Select value={settings.themePalette} onChange={(e) => updateLocked({ themePalette: e.target.value as ThemePalette })}>
                {themePaletteOptions.map((option) => <option key={option.id} value={option.id}>{t(option.label)}</option>)}
              </Select>
            </Field>
            <Field label={t(L('Completion music', 'موسيقى إتمام الجلسة'))} hint={t(L('An original, short party loop. Off means silence even when a session is completed.', 'لوب حفلة أصلي وقصير. لو مقفول، مفيش صوت حتى بعد إتمام الجلسة.'))}>
              <Select value={settings.celebrationSound ? 'on' : 'off'} onChange={(e) => updateLocked({ celebrationSound: e.target.value === 'on' })}>
                <option value="on">{t(L('On', 'شغال'))}</option><option value="off">{t(L('Off', 'مقفول'))}</option>
              </Select>
            </Field>
            <Field label={t(L('Celebration volume', 'مستوى صوت الاحتفال'))} hint={`${settings.celebrationVolume ?? 55}%`}>
              <Input
                type="range" min={0} max={100} step={5}
                value={settings.celebrationVolume ?? 55}
                disabled={!settings.celebrationSound}
                aria-label={t(L('Celebration volume', 'مستوى صوت الاحتفال'))}
                onChange={(e) => updateLocked({ celebrationVolume: Number(e.target.value) })}
              />
            </Field>
          </div>
          <div className="mt-4 space-y-2">
            <SettingRow label={t('Reduced motion')} description={t(L('Minimises all animations, including celebrations and the timer.', 'بيقلّل كل الحركات، بما فيها الاحتفالات والمؤقت.'))} checked={settings.reducedMotion} onChange={(v) => update({ reducedMotion: v })} />
          </div>
          <p className="mt-4 flex items-start gap-2 text-[11px] text-muted"><Sparkles size={15} className="mt-0.5 shrink-0 text-primary" />{t(L('For companion-only idle motion, use Companion Preferences.', 'لحركة الصاحب الهادئة لوحدها، استخدم تفضيلات الرفيق.'))}</p>
        </Card>

        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink"><Eye size={19} className="text-primary" />{t('Community visibility')}</h2>
          <div className="mt-4 space-y-2">
            <Field
              label={t(L('Account visibility', 'ظهور الحساب'))}
              hint={t(L('Private shows visitors only your picture or Pixel Art, name and university. They must send a follow request; only accepted followers can see the details you share.', 'الحساب الخاص بيعرض للزوار الصورة أو الشخصية واسمك وجامعتك بس. لازم يبعث طلب متابعة، والمتابعون اللي اتوافقوا بس هيشوفوا التفاصيل اللي بتشاركها.'))}
            >
              <Select value={settings.discoverable ? 'public' : 'private'} onChange={(e) => update({ discoverable: e.target.value === 'public' })}>
                <option value="private">{t(L('Private account', 'حساب خاص'))}</option>
                <option value="public">{t(L('Public account', 'حساب عام'))}</option>
              </Select>
            </Field>
            <SettingRow label={t(L('Online presence', 'الظهور أونلاين'))} description={t(L('Opt-in, minimal presence only while a session is active. No goals, notes or camera state.', 'ظهور بسيط اختياري أثناء الجلسة النشطة فقط. من غير أهداف أو ملاحظات أو حالة كاميرا.'))} checked={settings.onlineVisible} onChange={(v) => update({ onlineVisible: v })} />
            <SettingRow label={t(L('Leaderboard entry', 'ظهور في لوحة الترتيب'))} description={t(L('Shows your display name and portrait. Turn off to stay off the all-time leaderboard.', 'بيظهر اسمك المعروض وصورتك. قفله عشان ما تظهرش في لوحة الترتيب العامة.'))} checked={settings.leaderboardVisible} onChange={(v) => update({ leaderboardVisible: v })} />
            <SettingRow label={t(L('Public study totals', 'إجمالي المذاكرة العام'))} description={t(L('Aggregated completed sessions and active minutes only. Never individual sessions or notes.', 'جلسات مكتملة ودقائق نشطة كإجمالي فقط. من غير جلسات بعينها أو ملاحظات.'))} checked={settings.profileStatsVisible} onChange={(v) => update({ profileStatsVisible: v })} />
            <SettingRow label={t(L('College on public profile', 'الكلية في البروفايل العام'))} description={t(L('Optional and off by default.', 'اختياري ومقفول افتراضيًا.'))} checked={settings.collegeVisible} onChange={(v) => update({ collegeVisible: v })} />
            <SettingRow label={t(L('Department on public profile', 'القسم في البروفايل العام'))} description={t(L('Optional and off by default.', 'اختياري ومقفول افتراضيًا.'))} checked={settings.departmentVisible} onChange={(v) => update({ departmentVisible: v })} />
            <SettingRow label={t(L('Animal avatar on public profile', 'صورة الحيوان في البروفايل العام'))} description={t(L('Your chosen animal is always safe to show. A real picture is only shown if you opt in below.', 'حيوانك المختار آمن للعرض دايمًا. الصورة الحقيقية بتظهر بس لو اختارتها هنا.'))} checked={settings.profilePictureVisible} onChange={(v) => update({ profilePictureVisible: v })} />
            <SettingRow label={t(L('Public badges', 'الشارات العامة'))} description={t(L('Simple encouraging badges from aggregated totals.', 'شارات تشجيع بسيطة من الإجماليات.'))} checked={settings.badgesVisible} onChange={(v) => update({ badgesVisible: v })} />
            <SettingRow label={t(L('Bio on public profile', 'النبذة في البروفايل العام'))} description={t(L('Only the short bio you wrote is shown.', 'النبذة القصيرة اللي كتبتها بس اللي بتظهر.'))} checked={settings.bioVisible} onChange={(v) => update({ bioVisible: v })} />
            <SettingRow label={t(L('Highlights on public profile', 'أبرز الإنجازات في البروفايل العام'))} description={t(L('Aggregates only: hours, sessions, streak and best day.', 'إجماليات بس: ساعات، جلسات، تتابع وأفضل يوم.'))} checked={settings.highlightsVisible} onChange={(v) => update({ highlightsVisible: v })} />
            <SettingRow label={t(L('Pixel Art on profiles and rooms', 'الـ Pixel Art في البروفايلات والغرف'))} description={t(L('Your saved character and world are shown. Never private notes or camera state.', 'الشخصية والعالم المحفوظين بيظهروا. مش بتظهر ملاحظاتك أو حالة الكاميرا.'))} checked={settings.cosmeticsVisible} onChange={(v) => update({ cosmeticsVisible: v })} />
            <SettingRow label={t('Show me as studying')} description={t('Opt-in only, and only while a session is active.')} checked={settings.communityVisibility} onChange={(v) => update({ communityVisibility: v })} />
            <SettingRow label={t('Share my subject')} description={t('Off by default. Goals, notes and camera are never shared.')} checked={settings.subjectVisibility} onChange={(v) => update({ subjectVisibility: v })} />
            <SettingRow label={t('Share my start time')} description={t('Off by default.')} checked={settings.startTimeVisibility} onChange={(v) => update({ startTimeVisibility: v })} />
          </div>
          <Link to="/community" className="mt-4 inline-block text-xs font-bold text-primary hover:underline">{t("Review who's studying")} →</Link>
        </Card>

        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink"><Bell size={19} className="text-primary" />{t(L('Notifications', 'الإشعارات'))}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('The server enforces these preferences and never includes private message text in a notification.', 'الخادم بينفّذ الإعدادات دي ومش بيحط نص الرسائل الخاصة في أي إشعار.'))}</p>
          <div className="mt-4 space-y-2">
            <SettingRow label={t(L('Friend requests', 'طلبات الصداقة'))} description={t(L('Requests, accepts and declines.', 'الطلبات والقبول والرفض.'))} checked={settings.notifyFriendRequests} onChange={(v) => update({ notifyFriendRequests: v })} />
            <SettingRow label={t(L('Direct messages', 'الرسائل الخاصة'))} description={t(L('Unread DM alerts. Message text stays private.', 'تنبيهات الرسائل غير المقروءة. نص الرسالة يفضل خاص.'))} checked={settings.notifyDms} onChange={(v) => update({ notifyDms: v })} />
            <SettingRow label={t(L('Study invites', 'دعوات المذاكرة'))} description={t(L('Invites you can accept or decline.', 'الدعوات اللي تقدر تقبلها أو ترفضها.'))} checked={settings.notifyInvites} onChange={(v) => update({ notifyInvites: v })} />
            <SettingRow label={t(L('Group updates', 'تحديثات المجموعات'))} description={t(L('Join request outcomes and relevant room activity.', 'نتائج طلبات الانضمام ونشاط الغرفة المهم.'))} checked={settings.notifyGroupUpdates} onChange={(v) => update({ notifyGroupUpdates: v })} />
            <SettingRow label={t(L('Follow requests', 'طلبات المتابعة'))} description={t(L('Requests from private profiles, with accept and decline.', 'طلبات من بروفايلات خاصة، مع قبول ورفض.'))} checked={settings.notifyFollowRequests} onChange={(v) => update({ notifyFollowRequests: v })} />
            <SettingRow label={t(L('25-minute encouragement run', 'جري تشجيع كل ٢٥ دقيقة'))} description={t(L('A short full-body run after every 25 active study minutes. Breaks and pauses never count. The server prevents duplicates.', 'جري قصير للصاحب بعد كل ٢٥ دقيقة مذاكرة فعلية. الاستراحات وال وقفات مش بتتحسب. الخادم بيمنع التكرار.'))} checked={settings.encouragementEnabled} onChange={(v) => update({ encouragementEnabled: v })} />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink"><UserRound size={19} className="text-primary" />{t('How to address you')}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('Optional. It only changes how the companion greets you; no gender is guessed from your name or account.', 'اختياري. بيغيّر طريقة مناداة الصاحب ليك بس؛ مفيش استنتاج للنوع من اسمك أو حسابك.'))}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={t(L('Preferred address', 'طريقة النداء المفضّلة'))} hint={t(L('Choose “No direct addressing” to remove nicknames completely.', 'اختار «من غير مناداة» عشان تشيل الألقاب خالص.'))}>
              <Select value={profile.addressStyle ?? 'auto'} onChange={(e) => dispatch({ type: 'UPDATE_PROFILE', patch: { addressStyle: e.target.value as AddressStyle } })}>
                {(Object.keys(addressStyleLabels) as AddressStyle[]).map((style) => <option key={style} value={style}>{t(addressStyleLabels[style])}</option>)}
              </Select>
            </Field>
            <Field label={t(L('Grammar form', 'الصيغة'))} hint={t(L('Used only when you choose a titled address above.', 'بتُستخدم بس لما تختار مناداة بلقب فوق.'))}>
              <Select value={profile.address ?? 'neutral'} onChange={(e) => dispatch({ type: 'UPDATE_PROFILE', patch: { address: e.target.value as AddressPreference } })}>
                {(['neutral', 'masculine', 'feminine'] as const).map((a) => <option key={a} value={a}>{t(addressLabels[a])}</option>)}
              </Select>
            </Field>
          </div>
        </Card>
      </div>

      <section className="mt-8">
        <div className="mb-4">
          <h2 className="text-xl font-black text-ink">{t(L('Personalization / تخصيص تجربتك', 'تخصيص تجربتك / Personalization'))}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {t(L('These choices follow you into the study room, breaks, celebrations and profile. They are saved to your account as you choose them.', 'الاختيارات دي بترافقك في غرفة المذاكرة والاستراحات والاحتفالات والبروفايل. بتتحفظ في حسابك أول ما تختارها.'))}
          </p>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <CharacterPersonalization />

          <Card className="p-6">
            <h3 className="flex items-center gap-2 text-lg font-black text-ink"><Heart size={19} className="text-accent" />{t(L('B. Animal companion', 'ب. الصاحب الحيوان'))}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('Change your one companion. Full-body previews show exactly who joins every session.', 'غيّر صاحبك الوحيد. المعاينات كاملة بتوريك مين اللي هيشارك في كل جلسة.'))}</p>
            <div className="mt-4"><AnimalChoices value={settings.companionAnimal} onChange={(companionAnimal) => updateLocked({ companionAnimal })} compact /></div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs font-bold text-primary">
              <Link to="/world" className="hover:underline">{t(L('Outfits & accessories in My Little World', 'الهدوم والإكسسوارات في عالمي الصغير'))} →</Link>
              <Link to="/companion" className="hover:underline">{t(L('Voice & tone in Companion Preferences', 'الصوت والأسلوب في تفضيلات الرفيق'))} →</Link>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="flex items-center gap-2 text-lg font-black text-ink"><Sparkles size={19} className="text-primary" />{t(L('C. Drinks', 'ج. المشروبات'))}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('Choose the illustrated cup shown during every break.', 'اختار الكوب المصوّر اللي بيظهر في كل استراحة.'))}</p>
            <div className="mt-4"><DrinkChoices value={settings.drink} onChange={(drink) => updateLocked({ drink })} compact /></div>
          </Card>

          <Card className="p-6">
            <h3 className="flex items-center gap-2 text-lg font-black text-ink"><Sparkles size={19} className="text-accent" />{t(L('D. Snacks', 'د. الوجبات الخفيفة'))}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('Choose the small illustrated snack beside your drink.', 'اختار الوجبة الصغيرة المصوّرة اللي جنب مشروبك.'))}</p>
            <div className="mt-4"><SnackChoices value={settings.snack} onChange={(snack) => updateLocked({ snack })} compact /></div>
          </Card>

          <Card className="p-6">
            <h3 className="flex items-center gap-2 text-lg font-black text-ink"><Moon size={19} className="text-primary" />{t(L('E. Website appearance', 'هـ. شكل الموقع'))}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('Choose light, dark or system theme, then a palette. The preview updates before you leave the page.', 'اختار فاتح أو داكن أو حسب النظام، وبعدين لوحة ألوان. المعاينة بتتحدث قبل ما تسيب الصفحة.'))}</p>
            <div className="mt-4 max-w-xs">
              <Field label={t('Theme')}>
                <Select value={settings.theme} onChange={(e) => updateLocked({ theme: e.target.value as ThemeMode })}>
                  {(Object.keys(themeLabels) as ThemeMode[]).map((mode) => <option key={mode} value={mode}>{t(themeLabels[mode])}</option>)}
                </Select>
              </Field>
            </div>
            <div className="mt-4"><PaletteChoices value={settings.themePalette} onChange={(themePalette) => updateLocked({ themePalette })} compact showPreview={false} /></div>
            <ThemePreview palette={settings.themePalette} className="mt-3" />
          </Card>
        </div>
      </section>

      <Card className="mt-5 p-6">
        <h2 className="flex items-center gap-2 text-lg font-black text-ink"><ShieldCheck size={19} className="text-primary" />{t('Your data')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t(L('Account identity, group rooms and chat are stored securely on the server. Study notes, camera frames and timer details stay in this browser.', 'الهوية وغرف المجموعات والشات محفوظة بأمان على الخادم. ملاحظات المذاكرة وصور الكاميرا وتفاصيل المؤقت في المتصفح ده.'))}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" icon={<Download size={16} />} onClick={exportData}>{t(L('Export study data', 'صدّر بيانات المذاكرة'))}</Button>
          <Link to="/account"><Button variant="secondary">{t('My account')}</Button></Link>
          <Link to="/companion"><Button variant="secondary">{t('Companion preferences')}</Button></Link>
          <Link to="/world"><Button variant="secondary">{t(L('My Little World', 'عالمي الصغير'))}</Button></Link>
          <Link to="/privacy"><Button variant="ghost">{t('Read the privacy policy')}</Button></Link>
        </div>
        {activeCount > 0 && <p className="mt-4 text-[11px] font-bold text-warning">{t('You have a session in progress. Leaving this page will not stop that session timer.')}</p>}
        <p className="mt-4 text-[10px] leading-relaxed text-muted">{t('Your remembered sign-in expires automatically after 20 hours. Logging out ends it immediately.')}</p>
      </Card>
    </div>
  );
}

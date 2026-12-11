import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Check, Play, Sparkles, UsersRound } from 'lucide-react';
import { BuddyMascot } from '../components/BuddyMascot';
import { Badge, Button, Card, Field, Input, Select, Textarea } from '../components/ui';
import { useApp } from '../state/AppContext';
import { collegeLabels, common, modeHelp, modeLabels } from '../i18n';
import { companionLine, profileLineArgs } from '../lib/companion';
import { api } from '../lib/api';
import { fromLocalInput, toLocalInput, uid } from '../lib/utils';
import { DURATION_PRESETS, isValidDurationMinutes } from '../lib/duration';
import type { CollegeId, Personality, StudyMode } from '../types';

const collegeIds = Object.keys(collegeLabels) as CollegeId[];
const L = (en: string, ar: string) => ({ en, ar });

export function PlannerPage() {
  const { state, t, profile, settings, lang, dispatch } = useApp();
  const navigate = useNavigate();
  const [subject, setSubject] = useState('');
  const [goal, setGoal] = useState('');
  const [start, setStart] = useState(toLocalInput(Date.now()));
  const [end, setEnd] = useState(toLocalInput(Date.now() + 90 * 60_000));
  const [mode, setMode] = useState<StudyMode>('screen');
  const [place, setPlace] = useState<'private' | 'group'>('private');
  const [customDuration, setCustomDuration] = useState('25');
  const [durationChoice, setDurationChoice] = useState('90');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!profile) return null;
  const startMs = fromLocalInput(start);
  const endMs = fromLocalInput(end);
  const preview = companionLine({ ...profileLineArgs(profile, lang), state: 'focus', recent: [] });
  const recentSubjects = [...new Set(state.sessions.filter((s) => s.userId === profile.userId && s.subject.trim()).map((s) => s.subject))].slice(0, 6);

  const durationMinutes = Math.round((endMs - startMs) / 60_000);
  const setDuration = (minutes: number) => setEnd(toLocalInput(fromLocalInput(start) + minutes * 60_000));
  const applyCustomDuration = (value: string) => {
    setCustomDuration(value);
    const minutes = Number(value);
    if (!isValidDurationMinutes(minutes)) {
      if (value !== '') setError(t(L('Choose a custom duration between 5 and 120 minutes.', 'اختار مدة مخصصة بين 5 و120 دقيقة.')));
      return false;
    }
    setError('');
    setDuration(minutes);
    return true;
  };
  const chooseDuration = (value: string) => {
    setDurationChoice(value);
    if (value === 'custom') { applyCustomDuration(customDuration); return; }
    setError('');
    setDuration(Number(value));
  };
  const create = async (immediate: boolean) => {
    setError('');
    if (!subject.trim() || !goal.trim()) {
      setError(t(L('Please add a subject and study goal.', 'ضيف المادة والهدف من المذاكرة.')));
      return;
    }
    if (endMs <= startMs) {
      setError(t(L('The planned end must be after the start.', 'لازم نهاية الجلسة تكون بعد بدايتها.')));
      return;
    }
    if (!isValidDurationMinutes(durationMinutes) || Math.abs((endMs - startMs) - durationMinutes * 60_000) > 1000) {
      setError(t(L('Sessions must be between 5 and 120 whole minutes.', 'الجلسات لازم تكون بين 5 و120 دقيقة كاملة.')));
      return;
    }
    if (place === 'group') {
      navigate(`/groups?subject=${encodeURIComponent(subject.trim().slice(0, 80))}`);
      return;
    }

    setBusy(true);
    const now = Date.now();
    const plannedStart = immediate ? now : startMs;
    const plannedEnd = immediate ? now + Math.max(60_000, endMs - startMs) : endMs;
    const sessionData = {
      subject: subject.trim().slice(0, 80),
      goal: goal.trim().slice(0, 240),
      plannedStart, plannedEnd,
      studyMode: mode,
    };
    const localId = uid('session');
    const server = immediate
      ? await api.startSession({ ...sessionData, localId, actualStart: now })
      : null;
    if (immediate && (!server?.ok || !server.data)) {
      setError(server?.error || t(L('Could not start the session. Check the server and try again.', 'مقدرناش نبدأ الجلسة. تأكد من الخادم وجرب تاني.')));
      setBusy(false);
      return;
    }
    const session = {
      id: server?.data?.session.id ?? localId,
      userId: profile.userId,
      displayName: profile.displayName,
      college: profile.college as CollegeId,
      customCollege: profile.customCollege,
      subject: sessionData.subject,
      goal: sessionData.goal,
      plannedStart,
      plannedEnd,
      actualStart: immediate ? (server?.data?.session.actual_start ?? now) : undefined,
      studyMode: mode,
      personality: profile.personality as Personality,
      voicePreference: settings?.voiceEnabled ?? false,
      cameraPreference: settings?.cameraEnabledPreference ?? false,
      communityVisibility: settings?.communityVisibility ?? false,
      status: (immediate ? 'active' : 'scheduled') as 'active' | 'scheduled',
      extensionMinutes: 0,
      notes: '',
      createdAt: now,
    };
    dispatch({ type: 'CREATE_SESSION', session });
    if (immediate && server?.data) {
      dispatch({ type: 'SYNC_SERVER_SESSION', userId: profile.userId, session: server.data.session });
      dispatch({ type: 'START_SESSION', sessionId: session.id, at: now });
    } else {
      dispatch({ type: 'TOAST', message: t(L('Session scheduled. Start it from your room when you are ready.', 'الجلسة اتجدولت. ابدأها من غرفتك لما تكون جاهز.')), tone: 'success' });
    }
    setBusy(false);
    navigate('/room');
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[.2em] text-accent">{t(L('Step 1 of 2', 'الخطوة 1 من 2'))}</p>
          <h1 className="mt-1 text-3xl font-black text-ink">{t('New Study Session')}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">{t(L('Choose private study or a group room. Set a clear goal — your buddy respects the plan and warns you before time is up.', 'اختار مذاكرة خاصة أو مجموعة. حط هدف واضح — صاحبك بيحترم الخطة وبيحذّرك قبل ما الوقت يخلص.'))}</p>
        </div>
        <Badge tone="primary" icon={<Sparkles size={13} />}>{t(L('You can change anything later', 'تقدر تغيّر أي حاجة بعدين'))}</Badge>
      </div>

      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={t(L('Study setting', 'نوع المذاكرة'))}>
        {([
          { id: 'private', label: t(L('Private Study', 'مذاكرة خاصة')), icon: Check },
          { id: 'group', label: t(L('Group Study', 'مذاكرة جماعية')), icon: UsersRound },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button
            key={id} type="button" aria-pressed={place === id}
            onClick={() => setPlace(id)}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-black transition ${place === id ? 'border-primary bg-primary text-primary-ink' : 'border-line bg-surface text-muted hover:text-ink'}`}
          >
            <Icon size={15} />{label}
          </button>
        ))}
      </div>
      {place === 'group' && (
        <p className="mb-5 rounded-2xl bg-accent-soft p-3 text-xs font-bold text-accent">
          {t(L('Group rooms have shared chat and individual timers. Your notes, camera and private sessions stay yours.', 'غرف المجموعة فيها شات مشترك ومؤقتات فردية. ملاحظاتك وكاميرتك وجلساتك الخاصة تفضل لك لوحدك.'))}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <Card className="p-6">
            <h2 className="text-lg font-black text-ink">{t(L('The basics', 'الأساسيات'))}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label={t(L('Display name', 'الاسم المعروض'))} hint={t(L('Taken from your profile. Your real name is never required.', 'من بروفايلك. اسمك الحقيقي مش مطلوب أبدًا.'))}>
                <Input value={profile.displayName} readOnly aria-label={t(L('Display name', 'الاسم المعروض'))} />
              </Field>
              <Field label={t('College')} required>
                <Select value={profile.college} disabled>
                  {collegeIds.map((id) => <option key={id} value={id}>{t(collegeLabels[id])}</option>)}
                </Select>
              </Field>
              <Field label={t('Subject')} required hint={t(L('Type the subject you are studying right now. Past subjects are only suggestions.', 'اكتب المادة اللي بتذاكرها دلوقتي. المواد القديمة مجرد اقتراحات.'))}>
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={80} placeholder={t(L('e.g. Biology', 'مثال: أحياء'))} list="planner-subjects" />
                <datalist id="planner-subjects">{recentSubjects.map((s) => <option key={s} value={s} />)}</datalist>
              </Field>
              <Field label={t('Study mode')} required hint={t(modeHelp[mode])}>
                <Select value={mode} onChange={(e) => setMode(e.target.value as StudyMode)}>
                  {(Object.keys(modeLabels) as StudyMode[]).map((m) => <option key={m} value={m}>{t(modeLabels[m])}</option>)}
                </Select>
              </Field>
            </div>
            {recentSubjects.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-muted">{t(L('Previously studied (optional):', 'ذاكرتها قبل كده (اختياري):'))}</span>
                {recentSubjects.map((s) => <button key={s} onClick={() => setSubject(s)} className="rounded-full border border-line bg-surface-2 px-3 py-1 text-[11px] font-bold text-ink hover:border-primary">{s}</button>)}
              </div>
            )}
            <div className="mt-4">
              <Field label={t('Study goal')} required hint={t(L('Example: Read chapter 2 and write five summary points.', 'مثال: اقرأ الفصل التاني واكتب خمس نقاط تلخيص.'))}>
                <Textarea value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={240} placeholder={t(L('Read chapter 2 and write five summary points.', 'اقرأ الفصل التاني واكتب خمس نقاط تلخيص.'))} />
              </Field>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-black text-ink"><CalendarClock size={19} className="text-accent" />{t(L('Timing', 'الوقت'))}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label={t('Planned start')}><Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
              <Field label={t('Planned end')}><Input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:items-end">
              <Field label={t(L('Duration', 'المدة'))} hint={t(L('Pick a preset or write your own (5–120 minutes).', 'اختار مدة جاهزة أو اكتب مدة من 5 لـ 120 دقيقة.'))}>
                <Select value={(DURATION_PRESETS as readonly number[]).includes(durationMinutes) ? String(durationMinutes) : 'custom'} onChange={(e) => chooseDuration(e.target.value)} aria-label={t(L('Session duration', 'مدة الجلسة'))}>
                  {DURATION_PRESETS.map((d) => <option key={d} value={String(d)}>{d} {t('min')}</option>)}
                  <option value="custom">{t(L('Custom…', 'مخصصة…'))}</option>
                </Select>
              </Field>
              {durationChoice === 'custom' && (
                <Field label={t(L('Custom minutes', 'دقائق مخصصة'))}>
                  <Input type="number" min={5} max={120} step={1} value={customDuration} onChange={(e) => applyCustomDuration(e.target.value)} className="w-full" aria-label={t(L('Custom duration in minutes', 'المدة المخصصة بالدقائق'))} />
                </Field>
              )}
            </div>
            <p className="mt-3 text-[11px] text-muted">
              {t(L('Current plan', 'الخطة الحالية'))}: {isValidDurationMinutes(durationMinutes) ? `${durationMinutes} ${t('min')}` : t(L('outside range', 'خارج النطاق'))}
            </p>
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-black text-ink">{t(L('Study tools', 'أدوات المذاكرة'))}</h2>
            <p className="text-xs leading-relaxed text-muted">
              {t(L('Camera and visibility are in', 'الكاميرا والظهور في'))}{' '}
              <button type="button" className="font-black text-primary underline" onClick={() => navigate('/settings')}>{t('Study settings')}</button>
              {t(L(', while voice and companion are in', '، والصوت والصاحب في'))}{' '}
              <button type="button" className="font-black text-primary underline" onClick={() => navigate('/companion')}>{t('Companion preferences')}</button>.
            </p>
          </Card>

          {error && <p role="alert" className="rounded-2xl bg-danger/12 p-4 text-sm font-semibold text-danger">{error}</p>}

          <div className="flex flex-wrap gap-3">
            <Button size="lg" icon={place === 'group' ? <UsersRound size={18} /> : <Play size={18} />} disabled={busy} onClick={() => void create(true)}>
              {place === 'group' ? t(L('Find a group room', 'دور على مجموعة')) : t('Start now')}
            </Button>
            {place === 'private' && (
              <Button size="lg" variant="secondary" icon={<CalendarClock size={18} />} disabled={busy} onClick={() => void create(false)}>{t('Schedule session')}</Button>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <Card tone="accent" className="p-6">
            <div className="flex items-center gap-3">
              <BuddyMascot mood="happy" size={82} animal={settings?.companionAnimal} />
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-accent">{t(L('Your buddy says', 'صاحبك بيقول'))}</p>
                <p className="mt-1 text-sm font-black leading-relaxed text-ink">“{preview}”</p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted">{t(L('You will never be shamed for looking away, writing notes or taking a break.', 'مش هيتوبّخك أبدًا لو بصّيت بعيد أو كتبت ملاحظات أو خدت استراحة.'))}</p>
          </Card>

          <Card className="p-6">
            <h3 className="text-base font-black text-ink">{t(L('Your plan at a glance', 'خطتك في لمحة'))}</h3>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                [t('Subject'), subject || '—'],
                [t('Goal'), goal || '—'],
                [t(L('Setting', 'النوع')), place === 'group' ? t(L('Group Study', 'مذاكرة جماعية')) : t(L('Private Study', 'مذاكرة خاصة'))],
                [t('Mode'), t(modeLabels[mode])],
                [t('Duration'), `${Math.max(0, Math.round((endMs - startMs) / 60000))} ${t('min')}`],
              ].map(([label, value]) => (
                <div key={label} className="flex gap-3 border-b border-line/70 pb-3 last:border-0">
                  <dt className="w-20 shrink-0 text-xs font-bold text-muted">{label}</dt>
                  <dd className="min-w-0 flex-1 break-words font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card tone="soft" className="p-5">
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted"><Check size={15} className="mt-0.5 shrink-0 text-primary" />{t(common.demoHint)}</p>
          </Card>
        </div>
      </div>
    </div>
  );
}

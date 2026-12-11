import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BellRing, BookOpen, CheckCircle2, Clock3, Pause, Play,
  RotateCcw, Square, StickyNote, Trash2,
} from 'lucide-react';
import { BuddyMascot } from '../components/BuddyMascot';
import { ChaseAnimation } from '../components/pixel/ChaseAnimation';
import { Celebration } from '../components/celebration/Celebration';
import { RewardReveal } from '../components/rewards/RewardReveal';
import { CameraPanel } from '../components/camera/CameraPanel';
import { useCameraTracking, type HandPointer } from '../components/camera/useCameraTracking';
import { CompanionPanel } from '../components/companion/CompanionPanel';
import { MemeCard } from '../components/MemeCard';
import { TeaExperience } from '../components/tea/TeaExperience';
import type { TeaController } from '../components/tea/useTeaController';
import { Badge, Button, Card, Dialog, EmptyState, PageHeader, ProgressBar, Select, Textarea } from '../components/ui';
import { useApp } from '../state/AppContext';
import { api, type Encouragement } from '../lib/api';
import { playClick } from '../lib/sound';
import { collegeLabels, common, intervalLabels, modeLabels, statusLabels } from '../i18n';
import { classifyObservation, initialFocusAccumulator, type FocusAccumulator } from '../lib/fairFocus';
import { companionLine, proactiveLine, profileLineArgs } from '../lib/companion';
import { formatClock, formatDuration, formatMinutes, pick } from '../lib/utils';
import { isValidDurationMinutes } from '../lib/duration';
import { memes, type Meme } from '../data/memes';
import type { CompanionState, IntervalKind, RewardProgress, RewardUnlock, ServerSession } from '../types';

const FAIR_FOCUS_KEY = 'focus-buddy-fair-focus-explained';
const L = (en: string, ar: string) => ({ en, ar });

export function StudyRoomPage() {
  const { state, dispatch, t, lang, profile, settings, activeSession, chase, showChase } = useApp();
  const navigate = useNavigate();
  const [now, setNow] = useState(Date.now());
  const [dialogue, setDialogue] = useState('');
  const [mood, setMood] = useState<CompanionState>('focus');
  const [recentLines, setRecentLines] = useState<string[]>([]);
  const [meme, setMeme] = useState<Meme | null>(null);
  const [busy, setBusy] = useState('');
  const [explanationOpen, setExplanationOpen] = useState(() => {
    try { return window.localStorage.getItem(FAIR_FOCUS_KEY) !== 'yes'; } catch { return true; }
  });
  const [notes, setNotes] = useState(activeSession?.notes ?? '');
  const [celebrate, setCelebrate] = useState(false);
  const [celebrationMinutes, setCelebrationMinutes] = useState(0);
  const [newRewards, setNewRewards] = useState<RewardUnlock[]>([]);
  const [rewardProgress, setRewardProgress] = useState<RewardProgress | null>(null);
  const [encouragement, setEncouragement] = useState<(Encouragement & { sessionId: string }) | null>(null);
  const [activeBreakMs, setActiveBreakMs] = useState(0);
  const encouragementMilestone = useRef<Record<string, number>>({});
  const encouragementTimer = useRef<number | null>(null);
  const autoCompletedRef = useRef<string | null>(null);
  const accumulator = useRef<FocusAccumulator>({ ...initialFocusAccumulator });
  const absenceStart = useRef<number | null>(null);
  const teaSuggested = useRef(false);
  const lastKind = useRef<IntervalKind | null>(null);
  const teaControllerRef = useRef<TeaController | null>(null);

  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  useEffect(() => { setNotes(activeSession?.notes ?? ''); }, [activeSession?.id, activeSession?.notes]);

  const session = activeSession;
  const mode = session?.studyMode ?? 'screen';
  const jokeLevel = settings?.jokeLevel ?? 'normal';

  // Dialogue always follows the saved profile, never the camera or the session
  // snapshot. A missing profile produces neutral, address-free language.
  const lineArgs = useMemo(() => profile
    ? { ...profileLineArgs(profile, lang), college: session?.college ?? profile.college }
    : {
      college: 'other' as const,
      address: 'neutral' as const,
      lang,
      nicknamesEnabled: false,
      addressStyle: 'off' as const,
    }, [profile, lang, session?.college]);

  const pushLine = useCallback((nextState: CompanionState, text: string) => {
    setMood(nextState);
    setDialogue(text);
    setRecentLines((prev) => [...prev, text].slice(-8));
  }, []);

  const syncServerSession = useCallback((row: ServerSession | null) => {
    if (profile && settings) dispatch({ type: 'SYNC_SERVER_SESSION', userId: profile.userId, session: row });
  }, [dispatch, profile, settings]);

  // The server owns the milestone counter. A refresh or an extra poll can never
  // replay the same run because a lower/equal milestone is ignored here too.
  const showEncouragement = useCallback((incoming: Encouragement | null) => {
    if (!incoming || !session) return;
    const previous = encouragementMilestone.current[session.id] ?? 0;
    if (incoming.milestone <= previous) return;
    encouragementMilestone.current[session.id] = incoming.milestone;
    setEncouragement({ ...incoming, sessionId: session.id });
    setMood('motivation');
    setDialogue(incoming.phrase);
    if (encouragementTimer.current !== null) window.clearTimeout(encouragementTimer.current);
    encouragementTimer.current = window.setTimeout(() => {
      setEncouragement(null);
      encouragementTimer.current = null;
      setMood('focus');
    }, 6500);
  }, [session?.id]);

  useEffect(() => {
    if (!session || session.status !== 'active') return;
    let active = true;
    const poll = async () => {
      const result = await api.activeSession();
      if (!active || !result.ok || !result.data) return;
      if (result.data.session?.id === session.id) {
        syncServerSession(result.data.session);
        setActiveBreakMs(result.data.session.break_ms ?? 0);
      }
      showEncouragement(result.data.encouragement ?? null);
      showChase(result.data.chase ?? null);
    };
    void poll();
    const timer = window.setInterval(() => { void poll(); }, 15_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [session?.id, session?.status, syncServerSession, showEncouragement, showChase]);

  useEffect(() => () => {
    if (encouragementTimer.current !== null) window.clearTimeout(encouragementTimer.current);
  }, []);

  const serverAction = useCallback(async (
    action: 'extend' | 'complete' | 'abandon' | 'celebration' | 'pause' | 'resume',
    body: Record<string, unknown> = {},
  ) => {
    if (!session) return null;
    const result = await api.sessionAction(session.id, action, body);
    if (!result.ok) {
      dispatch({ type: 'TOAST', message: result.error || t(L('That did not work. Please try again.', 'حصلت مشكلة. جرب تاني.')), tone: 'error' });
      return null;
    }
    if (result.data?.session) syncServerSession(result.data.session);
    showEncouragement(result.data?.encouragement ?? null);
    showChase(result.data?.chase ?? null);
    return result.data;
  }, [session, dispatch, t, syncServerSession, showEncouragement, showChase]);

  const triggerCelebration = useCallback(async (id: string, allowed: boolean | undefined, minutes: number) => {
    if (!allowed) return;
    const result = await api.sessionAction(id, 'celebration', {});
    if (result.ok && !result.data?.alreadyShown) {
      setCelebrationMinutes(Math.max(1, minutes));
      setCelebrate(true);
    }
  }, []);

  const onFace = useCallback((observation: { faceVisible: boolean; trackingAvailable: boolean; yawProxy?: number }) => {
    if (!session || !observation.trackingAvailable) return;
    const at = Date.now();
    const result = classifyObservation(accumulator.current, observation, session.studyMode, at);
    accumulator.current = result.accumulator;
    if (result.kind !== lastKind.current) {
      lastKind.current = result.kind;
      dispatch({ type: 'RECORD_OBSERVATION', sessionId: session.id, userId: session.userId, at, kind: result.kind, source: 'camera', reason: result.reason });
    }
    if (!observation.faceVisible) {
      if (absenceStart.current === null) absenceStart.current = at;
      const absentFor = at - absenceStart.current;
      const inviteDelay = jokeLevel === 'reduced' ? 90_000 : 25_000;
      if (jokeLevel !== 'off' && absentFor >= inviteDelay && !teaSuggested.current && (settings?.teaCooldownUntil ?? 0) < at && session.personality !== 'quiet' && !settings?.quietMode) {
        teaSuggested.current = true;
        const text = proactiveLine({ ...lineArgs, state: 'tea_break', recent: recentLines, jokeLevel });
        pushLine('tea_break', text);
        dispatch({ type: 'TOAST', message: t(L('Your buddy suggests a short break. Totally optional.', 'صاحبك بيقترح استراحة قصيرة. اختيارية تمامًا.')), tone: 'info' });
      }
    } else {
      absenceStart.current = null;
      teaSuggested.current = false;
    }
  }, [session, dispatch, settings, lineArgs, recentLines, pushLine, t, jokeLevel]);

  const camera = useCameraTracking({ batteryMode: settings?.batteryMode ?? 'balanced', wantHandTracking: settings?.handTrackingEnabled ?? false, onFace });
  const hand = camera.hand as HandPointer | null;

  const classification: IntervalKind = useMemo(() => {
    if (!camera.trackingAvailable) return 'unknown';
    return accumulator.current.lastClassification;
  }, [camera.trackingAvailable, now]);

  // Pauses and breaks never count as study time, in the UI or the milestone.
  const openBreak = session?.status === 'paused' && session.pauseStartedAt ? Math.max(0, now - session.pauseStartedAt) : 0;
  const totalBreak = session ? Math.max(activeBreakMs, session.breakMs ?? 0) + openBreak : 0;
  const elapsed = session?.actualStart ? Math.max(0, now - session.actualStart - totalBreak) : 0;
  const plannedRemaining = session ? session.plannedEnd - now : 0;
  const plannedTotal = session ? session.plannedEnd - (session.actualStart ?? session.plannedStart) : 1;
  const progress = Math.max(0, Math.min(100, (elapsed / Math.max(1, plannedTotal)) * 100));
  const canExtend = plannedTotal < 120 * 60_000;

  // The server decides completion; the client only asks once at planned end.
  useEffect(() => {
    if (!session || session.status !== 'active') return;
    const shouldPrompt = now >= session.plannedEnd && !session.endPromptedAt;
    if (!shouldPrompt) return;
    dispatch({ type: 'PROMPT_END', sessionId: session.id, at: now });
    const text = proactiveLine({ ...lineArgs, state: 'rest', recent: recentLines, jokeLevel });
    pushLine('rest', text);
  }, [now, session, dispatch, lineArgs, recentLines, pushLine, jokeLevel]);

  // When the planned clock reaches zero, save the completed session first and
  // only then show the one-time party. No timer/navigation continues on its own.
  useEffect(() => {
    if (!session || session.status !== 'active' || now < session.plannedEnd) return;
    if (autoCompletedRef.current === session.id) return;
    autoCompletedRef.current = session.id;
    const plannedMinutes = Math.round((session.plannedEnd - (session.actualStart ?? session.plannedStart)) / 60_000);
    void (async () => {
      const at = session.plannedEnd;
      const result = await api.sessionAction(session.id, 'complete', {
        at,
        breakMs: 0,
      });
      if (!result.ok || !result.data?.session) {
        autoCompletedRef.current = null;
        dispatch({ type: 'TOAST', message: result.error || t(L('Could not save the completed session.', 'مقدرناش نحفظ الجلسة المكتملة.')), tone: 'error' });
        return;
      }
      const row = result.data.session;
      showEncouragement(result.data.encouragement ?? null);
      showChase(result.data.chase ?? null);
      setNewRewards(result.data.rewards ?? []);
      setRewardProgress(result.data.progress ?? null);
      dispatch({
        type: 'FINISH_SESSION', sessionId: session.id, at, status: 'completed',
        plannedEnd: row.planned_end, extensionMinutes: row.extension_minutes,
      });
      camera.stop();
      await triggerCelebration(session.id, result.data.celebrationAllowed, plannedMinutes);
      pushLine('celebration', proactiveLine({ ...lineArgs, state: 'celebration', recent: recentLines, jokeLevel }));
      dispatch({
        type: 'TOAST',
        message: t(L('Session completed and saved to your progress.', 'الجلسة خلصت واتحفظت في تقدّمك.')),
        tone: 'success',
      });
    })();
  }, [now, session, dispatch, t, camera, triggerCelebration, pushLine, lineArgs, recentLines, jokeLevel, showChase]);

  useEffect(() => {
    if (!session || dialogue) return;
    const text = proactiveLine({ ...lineArgs, state: 'focus', recent: recentLines, jokeLevel });
    setDialogue(text);
    setRecentLines((prev) => [...prev, text].slice(-8));
  }, [session, dialogue, lineArgs, recentLines, jokeLevel]);

  const intervals = state.intervals.filter((i) => i.sessionId === session?.id).slice(-8).reverse();
  const scheduled = state.sessions.filter((s) => s.userId === profile?.userId && s.status === 'scheduled').slice(0, 5);
  const completed = state.sessions.filter((s) => s.userId === profile?.userId && (s.status === 'completed' || s.status === 'partial')).slice(-3).reverse();

  const startScheduled = async (target: typeof scheduled[number]) => {
    if (!profile) return;
    setBusy(target.id);
    const duration = Math.max(60_000, target.plannedEnd - target.plannedStart);
    if (!isValidDurationMinutes(Math.round(duration / 60_000))) {
      dispatch({ type: 'TOAST', message: t(L('Scheduled sessions must be between 5 and 120 minutes.', 'الجلسات المجدولة لازم تكون بين 5 و120 دقيقة.')), tone: 'error' });
      return;
    }
    const startedAt = Date.now();
    const result = await api.startSession({
      localId: profile ? target.id : undefined,
      subject: target.subject, goal: target.goal, plannedStart: startedAt,
      plannedEnd: startedAt + duration, actualStart: startedAt, studyMode: target.studyMode,
      tasks: (target.tasks ?? []).map((task) => ({ title: task.title })),
    });
    if (!result.ok || !result.data) {
      dispatch({ type: 'TOAST', message: result.error || t(L('Could not start the session.', 'مقدرناش نبدأ الجلسة.')), tone: 'error' });
      setBusy('');
      return;
    }
    dispatch({ type: 'LINK_SESSION_ID', oldId: target.id, newId: result.data.session.id });
    syncServerSession(result.data.session);
    setBusy('');
  };

  const endSession = async () => {
    if (!session) return;
    setBusy('finish');
    const at = Date.now();
    const result = await serverAction('complete', {
      at,
      breakMs: 0,
    });
    if (result) {
      const row = result.session;
      setNewRewards(result.rewards ?? []);
      setRewardProgress(result.progress ?? null);
      dispatch({
        type: 'FINISH_SESSION', sessionId: session.id, at,
        status: (row?.status === 'completed' ? 'completed' : row?.status === 'abandoned' ? 'abandoned' : 'partial') as 'completed' | 'partial' | 'abandoned',
        plannedEnd: row?.planned_end, extensionMinutes: row?.extension_minutes,
      });
      camera.stop();
      if (settings?.soundEffects) playClick();
      if (result.fullyCompleted && result.celebrationAllowed) {
        await triggerCelebration(
          session.id, result.celebrationAllowed,
          Math.round(((row?.planned_end ?? session.plannedEnd) - (session.actualStart ?? session.plannedStart)) / 60_000),
        );
      }
      const text = result.fullyCompleted
        ? proactiveLine({ ...lineArgs, state: 'celebration', recent: recentLines, jokeLevel })
        : proactiveLine({ ...lineArgs, state: 'rest', recent: recentLines, jokeLevel });
      pushLine(result.fullyCompleted ? 'celebration' : 'rest', text);
      dispatch({
        type: 'TOAST',
        message: t(result.fullyCompleted
          ? L('Session saved to your progress. Well done!', 'اتحفظت الجلسة في تقدّمك. أحسنت!')
          : L('Session ended early and saved as unfinished. No celebration was triggered.', 'الجلسة خلصت بدري واتحفظت كغير مكتملة. مفيش احتفال.')),
        tone: 'success',
      });
    }
    setBusy('');
  };

  const abandonSession = async () => {
    if (!session) return;
    setBusy('abandon');
    const at = Date.now();
    const result = await serverAction('abandon', { at });
    if (result) {
      dispatch({ type: 'FINISH_SESSION', sessionId: session.id, at, status: 'abandoned' });
      camera.stop();
      dispatch({ type: 'TOAST', message: t(L('Session abandoned. It will not count as completed.', 'الجلسة اعتُبرت ملغاة. مش هتتحسب مكتملة.')), tone: 'info' });
    }
    setBusy('');
  };

  const startBreak = async () => {
    if (!session) return;
    const result = await serverAction('pause', { at: Date.now() });
    if (!result) return;
    setActiveBreakMs(result.session?.break_ms ?? session.breakMs ?? 0);
    dispatch({ type: 'PAUSE_SESSION', sessionId: session.id, at: Date.now() });
    pushLine('rest', proactiveLine({ ...lineArgs, state: 'rest', recent: recentLines, jokeLevel }));
  };

  const resumeSession = async () => {
    if (!session) return;
    const result = await serverAction('resume', { at: Date.now() });
    if (!result) return;
    setActiveBreakMs(result.breakMs ?? result.session?.break_ms ?? session.breakMs ?? 0);
    dispatch({ type: 'RESUME_SESSION', sessionId: session.id, at: Date.now() });
  };

  const extendSession = async () => {
    if (!session) return;
    const result = await serverAction('extend', { minutes: 15, at: Date.now() });
    if (!result?.session) return;
    dispatch({ type: 'EXTEND_SESSION', sessionId: session.id, minutes: 15, plannedEnd: result.session.planned_end });
    dispatch({ type: 'TOAST', message: t(L('Extended by 15 minutes. Same session, same history.', 'اتمدّت 15 دقيقة. نفس الجلسة ونفس التاريخ.')), tone: 'success' });
  };

  const showMeme = () => {
    if (!profile || !settings) return;
    if (jokeLevel === 'off' || settings.memeLevel === 'off') {
      dispatch({ type: 'TOAST', message: t(L('Meme breaks are off in your settings.', 'فواصل الميمات مقفولة في الإعدادات.')), tone: 'info' });
      return;
    }
    if (Date.now() < settings.memeCooldownUntil) {
      dispatch({ type: 'TOAST', message: t(L('Give the last meme a few minutes — try again soon.', 'خلّي الميم السابق ياخد دقائق — جرب بعدين.')), tone: 'info' });
      return;
    }
    const recentIds = state.seenMemes.filter((m) => m.userId === profile.userId).slice(-6).map((m) => m.memeId);
    const pool = memes.filter((m) => !recentIds.includes(m.id));
    const next = pick(pool.length ? pool : memes);
    setMeme(next);
    dispatch({ type: 'SEE_MEME', userId: profile.userId, memeId: next.id, at: Date.now() });
    dispatch({ type: 'UPDATE_SETTINGS', patch: { memeCooldownUntil: Date.now() + 5 * 60_000 } });
  };

  const dismissExplanation = () => {
    try { window.localStorage.setItem(FAIR_FOCUS_KEY, 'yes'); } catch { /* ignore */ }
    setExplanationOpen(false);
  };

  return (
    <div>
      <ChaseAnimation chase={chase} paused={session?.status === 'paused'} placement="room" />
      {celebrate && (
        <Celebration
          minutes={celebrationMinutes}
          onClose={() => setCelebrate(false)}
          onNewSession={() => { setCelebrate(false); navigate('/planner'); }}
        />
      )}
      {!celebrate && newRewards.length > 0 && (
        <RewardReveal
          rewards={newRewards}
          progress={rewardProgress}
          onClose={() => setNewRewards([])}
        />
      )}
      <PageHeader
        eyebrow={t('Your private room')}
        title={t('My study room')}
        subtitle={t('Only you can see this room. No shared camera, no screen sharing, no other users.')}
        action={<Link to="/planner"><Button variant="secondary" icon={<BookOpen size={16} />}>{t('New Study Session')}</Button></Link>}
      />

      <Dialog
        open={explanationOpen && !!session}
        onClose={dismissExplanation}
        title={t('How Fair Focus works')}
        subtitle={t('Please read this before the first tracked session.')}
        footer={<Button onClick={dismissExplanation}>{t('Got it')}</Button>}
      >
        <div className="space-y-3 text-sm leading-relaxed text-muted">
          <p>{t('This system can only observe whether a face is visible in your camera. It may also use rough head position only to give you more grace time — never to judge you.')}</p>
          <p>{t('It cannot measure mental concentration, intelligence, emotion, gender, identity or thoughts. Looking at a book, writing, thinking, looking away briefly, switching off the camera or having technical problems are never treated as distraction. If evidence is weak, the period is labelled Unknown.')}</p>
          <p className="rounded-2xl bg-primary/10 p-3 font-bold text-primary">{t('No Evidence = No Judgment. You can correct every classification below.')}</p>
        </div>
      </Dialog>

      <Dialog
        open={!!meme} onClose={() => setMeme(null)}
        title={t(L('Meme Break', 'فاصل ميم'))}
        subtitle={t(L('Original study humour. Skip any time.', 'فكاهة أصلي عن المذاكرة. تقدر تتخطاه في أي وقت.'))}
        footer={<Button variant="secondary" onClick={() => setMeme(null)}>{t('Skip')}</Button>}
      >
        {meme && <MemeCard meme={meme} />}
      </Dialog>

      {!session ? (
        <div className="space-y-5">
          <EmptyState
            title={t('No session is running')}
            body={t('Plan a session or start a scheduled one. Your buddy is ready.')}
            action={<Link to="/planner"><Button icon={<Play size={16} />}>{t('New Study Session')}</Button></Link>}
          />
          {scheduled.length > 0 && (
            <Card className="p-5">
              <h2 className="text-base font-black text-ink">{t('Scheduled sessions')}</h2>
              <div className="mt-4 space-y-2">
                {scheduled.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3">
                    <div>
                      <p className="text-sm font-black text-ink">{s.subject}</p>
                      <p className="text-xs text-muted">{formatClock(s.plannedStart, lang)} · {formatMinutes(s.plannedEnd - s.plannedStart, lang)}</p>
                    </div>
                    <Button size="sm" disabled={!!busy} onClick={() => void startScheduled(s)}>{t('Start now')}</Button>
                  </div>
                ))}
              </div>
            </Card>
          )}
          {completed.length > 0 && (
            <Card className="p-5">
              <h2 className="text-base font-black text-ink">{t('Recent sessions')}</h2>
              <div className="mt-3 space-y-2">
                {completed.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3 text-sm">
                    <span className="font-bold text-ink">{s.subject}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted"><CheckCircle2 size={14} className="text-success" />{formatMinutes((s.actualEnd ?? s.plannedEnd) - (s.actualStart ?? s.plannedStart), lang)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
          <div className="space-y-5">
            <Card tone="primary" className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[.2em] text-primary-ink/70">{t(statusLabels[session.status])}</p>
                  <h2 className="mt-1 text-2xl font-black">{session.subject}</h2>
                  <p className="mt-1 max-w-lg text-sm text-primary-ink/80">{session.goal}</p>
                </div>
                <Badge tone="info" className="bg-white/15 text-white">{t(modeLabels[session.studyMode])}</Badge>
              </div>
              <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-5xl font-black tabular-nums sm:text-6xl">{formatDuration(elapsed)}</p>
                  <p className="mt-1 text-xs text-primary-ink/75">
                    {plannedRemaining >= 0 ? `${t('Planned time left')}: ${formatDuration(plannedRemaining)}` : `${t('Over planned time by')}: ${formatDuration(-plannedRemaining)}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {session.status === 'paused' ? (
                    <Button variant="secondary" icon={<Play size={16} />} disabled={!!busy} onClick={() => void resumeSession()}>{t('Resume')}</Button>
                  ) : (
                    <Button variant="secondary" icon={<Pause size={16} />} disabled={!!busy} onClick={() => void startBreak()}>{t('Take a break')}</Button>
                  )}
                  <Button variant="secondary" icon={<RotateCcw size={16} />} disabled={!!busy || !canExtend} title={canExtend ? undefined : t(L('A session cannot grow beyond 120 minutes.', 'الجلسة ماتقدرش تزيد عن 120 دقيقة.'))} onClick={() => void extendSession()}>{t('+15 min')}</Button>
                  <Button variant="danger" icon={<Square size={15} />} disabled={!!busy} onClick={() => void endSession()}>{t('Finish session')}</Button>
                  <Button variant="ghost" icon={<Trash2 size={14} />} disabled={!!busy} onClick={() => void abandonSession()}>{t(L('Give up', 'استسلم'))}</Button>
                </div>
              </div>
              <div className="mt-5"><ProgressBar value={progress} tone="accent" label={t('Session progress')} /></div>
            </Card>

            <CompanionPanel
              line={dialogue}
              mood={mood === 'tea_break' ? 'tea_break' : mood === 'celebration' ? 'celebration' : mood === 'rest' ? 'sleepy' : mood === 'possible_distraction' ? 'curious' : mood === 'silent' ? 'rest' : 'focus'}
              state={mood}
              onTea={() => teaControllerRef.current?.offer()}
              onMeme={showMeme}
              onMotivate={() => pushLine('motivation', companionLine({ ...lineArgs, state: 'motivation', recent: recentLines }))}
              onToggleVoice={() => dispatch({ type: 'UPDATE_SETTINGS', patch: { voiceEnabled: !settings?.voiceEnabled } })}
              onToggleQuiet={() => dispatch({ type: 'UPDATE_SETTINGS', patch: { quietMode: !settings?.quietMode } })}
            />

            <TeaExperience sessionId={session.id} hand={hand} cameraActive={camera.status === 'active'} controllerRef={teaControllerRef} />

            <Card className="p-5">
              <h2 className="flex items-center gap-2 text-base font-black text-ink"><StickyNote size={18} className="text-primary" />{t('Session notes')}</h2>
              <p className="mt-1 text-xs text-muted">{t('Private to you. Never shown in the community.')}</p>
              <Textarea className="mt-3" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => dispatch({ type: 'SET_NOTES', sessionId: session.id, notes })} placeholder={t('Quick notes, questions to revisit, next steps…')} />
            </Card>

            <Card className="p-5">
              <h2 className="flex items-center gap-2 text-base font-black text-ink"><Clock3 size={18} className="text-accent" />{t('Activity timeline')}</h2>
              <p className="mt-1 text-xs text-muted">{t('Observable labels only. Correct anything that looks wrong.')}</p>
              <div className="mt-4 space-y-2">
                {intervals.length === 0 ? <p className="rounded-2xl bg-surface-2 p-3 text-xs text-muted">{t('No intervals recorded yet.')}</p> : intervals.map((interval) => (
                  <div key={interval.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-ink">{formatClock(interval.start, lang)} – {interval.end ? formatClock(interval.end, lang) : t('now')}</p>
                      <p className="text-[10px] text-muted">{t(interval.source === 'camera' ? 'Camera observation' : interval.source === 'manual' ? 'Manual' : 'Timer')}{interval.userCorrected ? ` · ${t('corrected by you')}` : ''}</p>
                    </div>
                    <Select
                      aria-label={t('Correct classification')}
                      value={interval.kind}
                      onChange={(e) => dispatch({ type: 'CORRECT_INTERVAL', intervalId: interval.id, kind: e.target.value as IntervalKind })}
                      className="w-auto min-w-[142px] py-1.5 text-xs"
                    >
                      {(Object.keys(intervalLabels) as IntervalKind[]).map((kind) => <option key={kind} value={kind}>{t(intervalLabels[kind])}</option>)}
                    </Select>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="space-y-5">
            <CameraPanel camera={camera} classification={classification} mode={mode} hand={hand} />
            <Card className="p-5">
              <h2 className="text-base font-black text-ink">{t('Session details')}</h2>
              <dl className="mt-3 space-y-2 text-xs">
                {[
                  [t('Display name'), session.displayName],
                  [t('College'), session.college === 'other' ? session.customCollege || t('Other') : t(collegeLabels[session.college])],
                  [t('Goal'), session.goal],
                  [t('Companion'), session.personality],
                  [t('Community'), session.communityVisibility ? t('Visible (opt-in)') : t('Private')],
                ].map(([label, value]) => (
                  <div key={label} className="flex gap-2 border-b border-line/60 pb-2 last:border-0">
                    <dt className="w-24 shrink-0 font-bold text-muted">{label}</dt>
                    <dd className="min-w-0 flex-1 break-words font-semibold text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card tone="soft" className="p-5">
              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted"><BellRing size={15} className="mt-0.5 shrink-0 text-accent" />{t('When planned time ends, your buddy gently asks once: finish, extend 15 minutes, or take a break. Sessions never end without warning.')}</p>
              {t(common.demo) && <p className="mt-3 text-[10px] text-muted">{t(common.demoHint)}</p>}
            </Card>
            {encouragement?.sessionId === session.id && (
              <Card tone="accent" className="p-5" aria-live="polite">
                <div className="flex items-center gap-3">
                  <BuddyMascot animal={settings?.companionAnimal} mood="motivation" running size={78} label="" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[.16em] text-accent">{t(L('Active-minute cheer', 'تشجيع الدقائق الفعلية'))}</p>
                    <p className="mt-1 text-sm font-black leading-relaxed text-ink">{encouragement.phrase}</p>
                    <p className="mt-1 text-[11px] text-muted">{t(L(`${encouragement.milestone * 25} active minutes — breaks never count.`, `${encouragement.milestone * 25} دقيقة مذاكرة فعلية — الاستراحات مش بتتحسب.`))}</p>
                  </div>
                </div>
              </Card>
            )}
            <div className="flex justify-center">
              <BuddyMascot
                mood={encouragement?.sessionId === session.id ? 'motivation' : 'happy'}
                running={encouragement?.sessionId === session.id}
                size={130} label="" animal={settings?.companionAnimal}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

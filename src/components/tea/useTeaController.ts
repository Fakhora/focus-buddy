import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../state/AppContext';
import {
  dipReactionLine, feedReactionLine, profileLineArgs, teaInviteLine, treatLineArgs, treatLocalizedLabels,
} from '../../lib/companion';
import { speak } from '../../lib/voice';
import type { HandPointer } from '../camera/useCameraTracking';

export type TeaPhase = 'closed' | 'offering' | 'ready' | 'dipping' | 'feeding' | 'enjoying';
export type TeaAction = 'dip' | 'feed' | null;

export interface TeaController {
  phase: TeaPhase;
  selected: number | null;
  dipped: number[];
  fed: number[];
  bites: number[];
  action: TeaAction;
  position: { x: number; y: number };
  ripple: boolean;
  reaction: string;
  invitation: string;
  interactionMethod: 'pointer' | 'hand' | 'keyboard';
  cooldownMs: number;
  handMode: boolean;
  offer: () => void;
  begin: () => void;
  open: () => void;
  close: () => void;
  skip: () => void;
  select: (index: number, from?: 'pointer' | 'hand' | 'keyboard') => void;
  move: (x: number, y: number) => void;
  release: () => void;
  dip: () => void;
  feed: () => void;
  setHandMode: (on: boolean) => void;
  applyHand: (hand: HandPointer | null) => void;
}

/** Resting spots for the three selectable treats, kept clear of both targets. */
const snackHome = [
  { x: 66, y: 55 },
  { x: 74, y: 64 },
  { x: 82, y: 50 },
];
/**
 * The cup and companion have separate, non-overlapping drop zones. A snack can
 * only trigger one action, so a dip can never be read as a feed (or vice versa).
 */
const cupCenter = { x: 25, y: 40 };
const animalCenter = { x: 16, y: 80 };
const cupRadius = 13;
const animalRadius = 13;

export function useTeaController(sessionId: string | null, hand: HandPointer | null): TeaController {
  const { dispatch, profile, settings, lang, t } = useApp();
  const [phase, setPhase] = useState<TeaPhase>('closed');
  const [selected, setSelected] = useState<number | null>(null);
  const [dipped, setDipped] = useState<number[]>([]);
  const [fed, setFed] = useState<number[]>([]);
  const [bites, setBites] = useState<number[]>([0, 0, 0]);
  const [action, setAction] = useState<TeaAction>(null);
  const [position, setPosition] = useState(snackHome[0]);
  const [ripple, setRipple] = useState(false);
  const [reaction, setReaction] = useState('');
  const [invitation, setInvitation] = useState('');
  const [interactionMethod, setInteractionMethod] = useState<TeaController['interactionMethod']>('pointer');
  const [handMode, setHandMode] = useState(false);
  const [now, setNow] = useState(Date.now());
  const timers = useRef<number[]>([]);
  const spoken = useRef<string[]>([]);
  // Pointer-up can arrive in the same tick as pointer-move, and two hands can
  // fire twice before React re-renders. Refs make those guards synchronous.
  const phaseRef = useRef<TeaPhase>('closed');
  const selectedRef = useRef<number | null>(null);
  const positionRef = useRef(snackHome[0]);

  const assignPhase = useCallback((next: TeaPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);
  const assignSelected = useCallback((next: number | null) => {
    selectedRef.current = next;
    setSelected(next);
  }, []);
  const assignPosition = useCallback((next: { x: number; y: number }) => {
    positionRef.current = next;
    setPosition(next);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const clearTimers = useCallback(() => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const jokeLevel = settings?.jokeLevel ?? 'normal';
  const lineArgs = useMemo(() => settings && profile
    ? treatLineArgs(profile, settings, lang)
    : profile
      ? profileLineArgs(profile, lang)
      : {
        college: 'other' as const,
        address: 'neutral' as const,
        lang,
        nicknamesEnabled: false,
        addressStyle: 'off' as const,
      }, [profile, settings, lang]);

  const savedLabels = useMemo(
    () => treatLocalizedLabels(settings?.drink, settings?.snack),
    [settings?.drink, settings?.snack],
  );

  const speakLine = useCallback((text: string) => {
    // Speech only follows a deliberate treat interaction, never autoplay.
    if (!settings || !settings.voiceEnabled || settings.quietMode || settings.teaQuietMode) return;
    speak(text, settings, settings.voiceLanguage);
  }, [settings]);

  const reset = useCallback(() => {
    clearTimers();
    assignSelected(null); setDipped([]); setFed([]); setBites([0, 0, 0]); setAction(null);
    setRipple(false); setReaction(''); assignPosition(snackHome[0]);
  }, [clearTimers, assignSelected, assignPosition]);

  const open = useCallback(() => {
    if (!profile) return;
    // The cooldown applies to every entry path, including manual opens.
    const cooldown = (settings?.teaCooldownUntil ?? 0) - Date.now();
    if (cooldown > 0) {
      dispatch({ type: 'TOAST', message: t(`Break is resting for another ${Math.ceil(cooldown / 60000)} min. It is still available manually after that.`), tone: 'info' });
      return;
    }
    const text = teaInviteLine({ ...lineArgs, jokeLevel, recent: spoken.current });
    spoken.current = [...spoken.current, text].slice(-8);
    setInvitation(text);
    assignPhase(settings?.teaQuietMode ? 'ready' : 'offering');
    speakLine(text);
  }, [profile, settings, dispatch, t, speakLine, lineArgs, jokeLevel, assignPhase]);

  const begin = useCallback(() => {
    if (phaseRef.current === 'offering') assignPhase('ready');
  }, [assignPhase]);

  const offer = useCallback(() => {
    if (!settings) return;
    const cooldown = settings.teaCooldownUntil - Date.now();
    if (cooldown > 0) {
      dispatch({ type: 'TOAST', message: t({
        en: `Your ${savedLabels.drink.en} break is resting for another ${Math.ceil(cooldown / 60000)} min. Your buddy will ask again later.`,
        ar: `استراحة ${savedLabels.drink.ar} هترتاح ${Math.ceil(cooldown / 60000)} دقائق تانية. صاحبك هيسأل تاني بعدين.`,
      }), tone: 'info' });
      return;
    }
    reset();
    open();
  }, [settings, dispatch, t, reset, open, savedLabels]);

  const close = useCallback(() => {
    clearTimers();
    assignPhase('closed'); reset();
  }, [clearTimers, reset, assignPhase]);

  const skip = useCallback(() => {
    close();
    dispatch({ type: 'TOAST', message: t({
      en: `${savedLabels.drink.en} break skipped. No pressure — back to your goal whenever you are ready.`,
      ar: `اتخطّت استراحة ${savedLabels.drink.ar}. مفيش ضغط — ارجع لهدفك لما تكون جاهز.`,
    }), tone: 'info' });
  }, [close, dispatch, t, savedLabels]);

  const select = useCallback((index: number, from: 'pointer' | 'hand' | 'keyboard' = 'pointer') => {
    if (phaseRef.current !== 'ready' || index < 0 || index >= snackHome.length) return;
    setInteractionMethod(from);
    assignSelected(index);
    setAction(null);
    assignPosition(snackHome[index]);
  }, [assignSelected, assignPosition]);

  const move = useCallback((x: number, y: number) => {
    if (selectedRef.current === null || phaseRef.current !== 'ready') return;
    assignPosition({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  }, [assignPosition]);

  const dip = useCallback(() => {
    // The phase changes synchronously from the UI's point of view, so a second
    // click or pointer-up cannot start a second animation.
    if (selectedRef.current === null || phaseRef.current !== 'ready') return;
    const index = selectedRef.current;
    assignPhase('dipping');
    setAction('dip');
    timers.current.push(window.setTimeout(() => {
      const text = dipReactionLine({ ...lineArgs, jokeLevel, recent: spoken.current });
      spoken.current = [...spoken.current, text].slice(-8);
      setReaction(text);
      setDipped((prev) => prev.includes(index) ? prev : [...prev, index]);
      setRipple(true);
      assignPhase('enjoying');
      assignPosition(snackHome[index]);
      speakLine(text);
      timers.current.push(window.setTimeout(() => setRipple(false), 1200));
      if (sessionId && profile) {
        dispatch({ type: 'ADD_TEA_EVENT', sessionId, userId: profile.userId, dipped: true, expressionKey: text, at: Date.now() });
      }
    }, 850));
  }, [lineArgs, jokeLevel, speakLine, sessionId, profile, dispatch, assignPhase, assignPosition]);

  const feed = useCallback(() => {
    if (selectedRef.current === null || phaseRef.current !== 'ready') return;
    const index = selectedRef.current;
    assignPhase('feeding');
    setAction('feed');
    timers.current.push(window.setTimeout(() => {
      const text = feedReactionLine({ ...lineArgs, jokeLevel, recent: spoken.current });
      spoken.current = [...spoken.current, text].slice(-8);
      setReaction(text);
      setFed((prev) => prev.includes(index) ? prev : [...prev, index]);
      setBites((prev) => prev.map((count, i) => i === index ? Math.min(2, count + 1) : count));
      assignPhase('enjoying');
      assignPosition(snackHome[index]);
      speakLine(text);
      if (sessionId && profile) {
        dispatch({ type: 'ADD_TEA_EVENT', sessionId, userId: profile.userId, dipped: false, expressionKey: text, at: Date.now() });
      }
    }, 720));
  }, [lineArgs, jokeLevel, speakLine, sessionId, profile, dispatch, assignPhase, assignPosition]);

  const release = useCallback(() => {
    if (selectedRef.current === null || phaseRef.current !== 'ready') return;
    const current = positionRef.current;
    const cupDistance = Math.hypot(current.x - cupCenter.x, current.y - cupCenter.y);
    const animalDistance = Math.hypot(current.x - animalCenter.x, current.y - animalCenter.y);
    // Strict priority with disjoint radii keeps the two gestures unambiguous.
    if (cupDistance <= cupRadius) dip();
    else if (animalDistance <= animalRadius) feed();
    else assignPosition(snackHome[selectedRef.current]);
  }, [dip, feed, assignPosition]);

  const applyHand = useCallback((pointer: HandPointer | null) => {
    if (!handMode || !pointer || phaseRef.current !== 'ready') return;
    setInteractionMethod('hand');
    if (pointer.pinch && selectedRef.current === null) {
      const index = snackHome.findIndex((b) => Math.hypot(b.x - pointer.x, b.y - pointer.y) < 9);
      if (index >= 0) select(index, 'hand');
    } else if (pointer.pinch && selectedRef.current !== null) {
      move(pointer.x, pointer.y);
    } else if (!pointer.pinch && selectedRef.current !== null) {
      release();
    }
  }, [handMode, select, move, release]);

  useEffect(() => { applyHand(hand); }, [hand, applyHand]);

  const cooldownMs = Math.max(0, (settings?.teaCooldownUntil ?? 0) - now);

  return {
    phase, selected, dipped, fed, bites, action, position, ripple, reaction, invitation, interactionMethod,
    cooldownMs, handMode, offer, begin, open, close, skip, select, move, release, dip, feed,
    setHandMode, applyHand,
  };
}

/** `biscuitHome` is kept as a compatibility alias for older tea surfaces. */
export const teaLayout = {
  snackHome, biscuitHome: snackHome, cupCenter, animalCenter, cupRadius, animalRadius,
};

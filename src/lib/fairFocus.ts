import type { IntervalKind, StudyMode } from '../types';

/**
 * Fair Focus engine. It classifies only observable camera signals and never
 * claims to measure mental concentration. "No Evidence = No Judgment".
 */
export interface FaceObservation {
  faceVisible: boolean;
  trackingAvailable: boolean;
  /** Normalised -1..1 yaw proxy. Used only to widen the grace window. */
  yawProxy?: number;
}

export interface FocusAccumulator {
  absenceStartedAt: number | null;
  lastClassification: IntervalKind;
  lastReason: string;
}

export const initialFocusAccumulator: FocusAccumulator = {
  absenceStartedAt: null,
  lastClassification: 'unknown',
  lastReason: 'waiting',
};

export const thresholds: Record<StudyMode, { interruption: number }> = {
  screen: { interruption: 8_000 },
  paper: { interruption: Number.POSITIVE_INFINITY },
  mixed: { interruption: 15_000 },
};

export interface ClassificationResult {
  accumulator: FocusAccumulator;
  kind: IntervalKind;
  reason: string;
}

export function classifyObservation(
  previous: FocusAccumulator,
  observation: FaceObservation,
  mode: StudyMode,
  now: number,
): ClassificationResult {
  if (!observation.trackingAvailable) {
    return {
      accumulator: { absenceStartedAt: null, lastClassification: 'unknown', lastReason: 'tracking-unavailable' },
      kind: 'unknown',
      reason: 'tracking-unavailable',
    };
  }

  // A visible face is always "uninterrupted" — head angle is not a judgement.
  if (observation.faceVisible) {
    return {
      accumulator: { absenceStartedAt: null, lastClassification: 'uninterrupted', lastReason: 'face-visible' },
      kind: 'uninterrupted',
      reason: 'face-visible',
    };
  }

  // In paper mode, looking down at a notebook is expected and never penalised.
  if (mode === 'paper') {
    return {
      accumulator: { absenceStartedAt: null, lastClassification: 'unknown', lastReason: 'paper-mode' },
      kind: 'unknown',
      reason: 'paper-mode',
    };
  }

  const absenceStartedAt = previous.absenceStartedAt ?? now;
  const elapsed = now - absenceStartedAt;
  const limit = thresholds[mode].interruption;
  const kind: IntervalKind = elapsed >= limit ? 'possible_interruption' : 'unknown';
  const reason = kind === 'possible_interruption' ? 'sustained-absence' : 'brief-absence';

  return {
    accumulator: { ...previous, absenceStartedAt, lastClassification: kind, lastReason: reason },
    kind,
    reason,
  };
}

export const classificationExplanation = {
  title: 'Fair Focus: what this can and cannot tell',
  body: 'This feature observes only whether a face is visible in your camera. A turning head, a notebook, writing, thinking or a disabled camera are never treated as proof of distraction. It cannot measure mental concentration, intelligence, emotion, gender or identity. Uncertain periods are labelled Unknown.',
  arTitle: 'التركيز العادل: إيه بيقدر يعرفه وإيه مش بيقدر',
  arBody: 'الميزة دي بتلاحظ بس هل فيه وجه ظاهر في الكاميرا ولا لا. ميلان الراس، الورقة، الكتابة، التفكير أو إغلاق الكاميرا مش دليل على التشتت. مش قادرة تقيس التركيز الذهني أو الذكاء أو المشاعر أو النوع أو الهوية. الفترات غير الأكيدة بتتسجّل كـ «غير معروف».',
};

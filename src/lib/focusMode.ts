import type { Localized, ServerSession, StudySession } from '../types';
import { formatDuration, L } from './utils';

type FocusSession = Pick<StudySession | ServerSession, 'status'> & {
  plannedEnd?: number;
  planned_end?: number;
};

/** Focus Mode is on for the whole saved run, including an intentional break. */
export function isFocusModeActive(session: FocusSession | null | undefined): boolean {
  return !!session && (session.status === 'active' || session.status === 'paused');
}

/** The same planned end the study-room timer shows, so the message is accurate. */
export function focusRemainingMs(session: FocusSession | null | undefined, now = Date.now()): number {
  if (!session) return 0;
  const endsAt = session.plannedEnd ?? session.planned_end ?? 0;
  return Math.max(0, endsAt - now);
}

/**
 * Friendly, non-blocking copy shown when a locked personalization control is
 * opened during a live session. The Arabic line keeps the requested wording.
 */
export function focusLockMessage(remainingMs: number): Localized {
  const remaining = formatDuration(remainingMs);
  return L(
    `Oops! 🐾 You still have ${remaining} left in your session. Finish what you are doing, then adjust your settings!`,
    `أوبس! 🐾 فاضلك ${remaining} على نهاية جلستك، خلّص اللي وراك وبعدين ظبّط إعداداتك!`,
  );
}

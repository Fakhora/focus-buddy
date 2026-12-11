import type { AnimalId, ChaseEvent, UserSettings } from '../types';

/** Exact line shown during the harmless ten-active-minute world chase. */
export const CHASE_MESSAGE = 'يلا ركّز في مذاكرتك! 🐾';

export interface ChasePair {
  chaser: AnimalId;
  friend: AnimalId;
  label: string;
}

/** Playful pairs only: nobody gets hurt and no pair reads as a threat. */
export const CHASE_PAIRS: Record<ChaseEvent['variant'], ChasePair> = {
  dart: { chaser: 'cat', friend: 'dog', label: 'قط بيطارد كلب بلعب' },
  hop: { chaser: 'rabbit', friend: 'mouse', label: 'أرنب وفأرة بيلعبوا' },
  orbit: { chaser: 'dog', friend: 'fox', label: 'كلب وثعلب بيتلاحقوا' },
  tag: { chaser: 'fox', friend: 'cat', label: 'ثعلب وقط بيلعبوا' },
};

/** Unknown or older events still get a safe, cute pair. */
export function chasePairFor(variant: string): ChasePair {
  return CHASE_PAIRS[variant as ChaseEvent['variant']] ?? CHASE_PAIRS.dart;
}

/**
 * One client-side guard on top of the server's SQL counter. A refresh, a second
 * poll or another tab can never replay the same milestone on this device.
 */
export function shouldShowChase(
  event: ChaseEvent | null,
  seenMilestone: number,
  settings: UserSettings | null | undefined,
  hidden: boolean,
): boolean {
  if (!event || !event.sessionId) return false;
  if (event.milestone <= seenMilestone) return false;
  if (hidden) return false;
  if (!settings) return true;
  if (settings.reducedMotion === true) return false;
  if (settings.ambientAnimationsEnabled === false) return false;
  if (settings.companionIdleAnimationsEnabled === false) return false;
  return true;
}

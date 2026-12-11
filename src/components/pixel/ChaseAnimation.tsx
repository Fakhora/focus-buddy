import type { ChaseEvent } from '../../types';
import { CHASE_MESSAGE, chasePairFor } from '../../lib/chase';
import { ChasePairArt } from './PixelArt';

/**
 * A small, non-interactive corner vignette for the harmless ten-active-minute
 * chase. In the world it sits beside the saved pets; in the study room it is
 * pinned to a bottom corner, away from the timer, notes and controls.
 */
export function ChaseAnimation({
  chase,
  paused = false,
  placement = 'world',
}: {
  chase: ChaseEvent | null;
  paused?: boolean;
  placement?: 'world' | 'room';
}) {
  if (!chase || paused) return null;
  const pair = chasePairFor(chase.variant);
  const position = placement === 'room'
    ? 'fixed bottom-4 end-4 z-30 max-w-[min(19rem,78vw)]'
    : 'absolute bottom-2 end-2 z-10 max-w-[min(17rem,90%)]';
  return (
    <div
      role="status"
      aria-live="polite"
      data-chase-variant={chase.variant}
      data-chase-pair={`${pair.chaser}-${pair.friend}`}
      className={`fb-chase-banner pointer-events-none flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-black text-primary ${position}`}
    >
      <ChasePairArt variant={chase.variant} size={34} />
      <span>{chase.message || CHASE_MESSAGE}</span>
    </div>
  );
}

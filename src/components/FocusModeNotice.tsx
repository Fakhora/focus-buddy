import { useEffect, useState } from 'react';
import { PawPrint } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { focusLockMessage, focusRemainingMs, isFocusModeActive } from '../lib/focusMode';
import { cn } from '../lib/cn';

/**
 * Visible Focus Mode banner. The countdown only ever mirrors the saved planned
 * end time; it does not touch the session or the study-room timer.
 */
export function FocusModeNotice({ className }: { className?: string }) {
  const { activeSession, t } = useApp();
  const [now, setNow] = useState(() => Date.now());
  const active = isFocusModeActive(activeSession);

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active, activeSession?.id]);

  if (!active || !activeSession) return null;
  return (
    <p
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-start gap-2 rounded-2xl border border-accent/35 bg-accent/10 p-3 text-xs font-bold leading-relaxed text-ink',
        className,
      )}
    >
      <PawPrint size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
      <span>{t(focusLockMessage(focusRemainingMs(activeSession, now)))}</span>
    </p>
  );
}

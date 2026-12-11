import { cn } from '../../lib/cn';

export function Biscuit({ dipped, selected, dimmed }: { dipped: boolean; selected: boolean; dimmed: boolean }) {
  return (
    <svg viewBox="0 0 60 60" className={cn('h-full w-full transition', selected && 'drop-shadow-[0_8px_10px_rgba(80,40,10,.35)]', dimmed && 'opacity-35')} aria-hidden="true">
      <circle cx="30" cy="30" r="25" fill={dipped ? '#C79358' : '#ECC888'} stroke="#A8703F" strokeWidth="2.5" />
      <circle cx="22" cy="24" r="2.4" fill="#9C663A" /><circle cx="37" cy="22" r="2.4" fill="#9C663A" />
      <circle cx="30" cy="36" r="2.4" fill="#9C663A" /><circle cx="19" cy="38" r="1.8" fill="#9C663A" />
      <circle cx="41" cy="36" r="1.8" fill="#9C663A" />
      <path d="M20 31 q10 6 20 -1" stroke="#B37C46" strokeWidth="1.8" fill="none" />
    </svg>
  );
}

export function BiscuitPlate() {
  return (
    <svg viewBox="0 0 200 130" className="h-full w-full drop-shadow-[0_8px_12px_rgba(80,40,10,.2)]" aria-hidden="true">
      <ellipse cx="100" cy="65" rx="88" ry="52" fill="#FFFDF7" stroke="#DFD2BE" strokeWidth="5" />
      <ellipse cx="100" cy="65" rx="68" ry="38" fill="#F6EFE3" stroke="#EADCC6" strokeWidth="2" />
    </svg>
  );
}

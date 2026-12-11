import { Steam } from './Steam';

export function TeaCup({ ripple, animate = true }: { ripple: boolean; animate?: boolean }) {
  return (
    <div className={`relative h-full w-full ${ripple ? 'tea-sway' : animate ? 'animate-float' : ''}`}>
      <Steam disabled={!animate} />
      <svg viewBox="0 0 140 130" className="h-full w-full drop-shadow-[0_10px_14px_rgba(80,40,10,.25)]" aria-label="Glass of Egyptian tea" role="img">
        <ellipse cx="70" cy="119" rx="42" ry="6" fill="#000" opacity=".13" />
        <path d="M24 26 h82 v58 a25 25 0 0 1 -25 25 H49 a25 25 0 0 1 -25 -25 Z" fill="#FFFDF6" opacity=".66" stroke="#E4CFA8" strokeWidth="3" />
        <path d="M28 40 q40 10 74 0 v42 a22 22 0 0 1 -22 22 H50 a22 22 0 0 1 -22 -22 Z" fill="#B96C2B" opacity=".82" />
        <ellipse cx="65" cy="42" rx="36" ry="7" fill="#D08B40" />
        {ripple && <ellipse className="tea-ripple" cx="65" cy="42" rx="10" ry="3" fill="none" stroke="#FFE7BE" strokeWidth="2.5" />}
        <path d="M106 42 q17 2 14 14 q-3 11 -15 10" fill="none" stroke="#E4CFA8" strokeWidth="5" />
        <path d="M34 52 v38" stroke="#fff" strokeWidth="4" opacity=".5" strokeLinecap="round" />
        <path d="M29 27 h72" stroke="#E4CFA8" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

import type { AnimalId, CompanionState } from '../types';
import { cn } from '../lib/cn';
import { AnimalMascot } from './companion/AnimalMascot';

export type BuddyMood = CompanionState | 'sipping' | 'curious' | 'happy' | 'sleepy';

interface Props {
  mood?: BuddyMood;
  size?: number;
  className?: string;
  label?: string;
  animal?: AnimalId;
  /** Short, temporary full-body run for active-minute encouragement. */
  running?: boolean;
}

const ink = '#243A3C';

/** Original, soft full-body SVG companions. No external or copyrighted art. */
export function BuddyMascot({ mood = 'focus', size = 132, className = '', label = 'Focus Buddy, a friendly study cat', animal = 'cat', running = false }: Props) {
  if (animal !== 'cat') {
    return <AnimalMascot animal={animal} mood={mood} size={size} className={className} label={label === 'Focus Buddy, a friendly study cat' ? undefined : label} running={running} />;
  }

  const asleep = mood === 'sleepy' || mood === 'rest' || mood === 'silent';
  const joyful = mood === 'celebration' || mood === 'happy' || mood === 'motivation';
  const curious = mood === 'curious' || mood === 'possible_distraction';

  const eyes = asleep ? (
    <g className="fb-mascot-eyes">
      <path d="M59 74 q7 6 14 0" stroke={ink} strokeWidth="3.6" fill="none" strokeLinecap="round" />
      <path d="M87 74 q7 6 14 0" stroke={ink} strokeWidth="3.6" fill="none" strokeLinecap="round" />
    </g>
  ) : joyful ? (
    <g className="fb-mascot-eyes">
      <path d="M58 75 q7 -9 15 0" stroke={ink} strokeWidth="3.6" fill="none" strokeLinecap="round" />
      <path d="M87 75 q7 -9 15 0" stroke={ink} strokeWidth="3.6" fill="none" strokeLinecap="round" />
    </g>
  ) : (
    <g className="fb-mascot-eyes fb-blink">
      <ellipse cx="66" cy="74" rx="5.2" ry={curious ? 6.6 : 6} fill={ink} />
      <ellipse cx="94" cy="74" rx="5.2" ry={curious ? 6.6 : 6} fill={ink} />
      <circle cx="68" cy="71.5" r="1.9" fill="#fff" /><circle cx="96" cy="71.5" r="1.9" fill="#fff" />
    </g>
  );

  const mouth = mood === 'celebration' || mood === 'sipping' ? (
    <ellipse cx="80" cy="90" rx="4.5" ry={mood === 'celebration' ? 5 : 3.2} fill={ink} />
  ) : asleep ? (
    <path d="M75 91 q5 3 10 0" stroke={ink} strokeWidth="2.6" fill="none" strokeLinecap="round" />
  ) : mood === 'possible_distraction' ? (
    <path d="M74 91 q6 -4 12 0" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
  ) : (
    <path d="M74 89 q6 6 12 0" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
  );

  return (
    <svg
      width={size} height={size} viewBox="0 0 160 160" role="img" aria-label={label}
      className={cn('fb-mascot fb-mascot-idle fb-cat-idle drop-shadow-[0_10px_16px_rgba(14,45,45,.18)]', joyful && 'fb-mascot-playful', running && 'fb-encouragement-run', className)}
    >
      <ellipse cx="80" cy="150" rx="41" ry="5.5" fill="#0E5B5A" opacity=".12" />
      <g className="fb-mascot-tail">
        <path d="M110 119 q30 -8 24 -38 q-2 -10 -12 -5" stroke="#D9A05B" strokeWidth="11" fill="none" strokeLinecap="round" />
        <path d="M134 81 q5 -7 1 -12" stroke="#F1C98D" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".8" />
      </g>
      <g className="fb-mascot-legs">
        <rect x="57" y="126" width="15" height="20" rx="7.5" fill="#E6B16E" stroke={ink} strokeWidth="2.6" />
        <rect x="88" y="126" width="15" height="20" rx="7.5" fill="#E6B16E" stroke={ink} strokeWidth="2.6" />
        <ellipse cx="64" cy="145" rx="9" ry="5" fill="#F4CE9A" stroke={ink} strokeWidth="2.4" className="fb-mascot-foot" />
        <ellipse cx="96" cy="145" rx="9" ry="5" fill="#F4CE9A" stroke={ink} strokeWidth="2.4" className="fb-mascot-foot fb-foot-alt" />
      </g>
      <g className="fb-mascot-body">
        <path d="M80 85 C105 85 117 103 114 124 C112 139 98 145 80 145 C62 145 48 139 46 124 C43 103 55 85 80 85 Z" fill="#E6B16E" stroke={ink} strokeWidth="3" />
        <path d="M65 108 q15 -9 30 0 q-3 22 -15 24 q-12 -2 -15 -24 Z" fill="#F7D8AC" opacity=".85" />
        <path d="M55 101 q5 -5 10 -1 M95 100 q5 -4 10 1" stroke="#C98A45" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M56 122 q24 11 48 0 l-3 10 q-21 8 -42 0 Z" fill="#0E5B5A" stroke="#0A4443" strokeWidth="2" />
      </g>
      <g className="fb-mascot-head">
        <path d="M51 50 L43 21 Q42 16 48 19 L68 38 Z" fill="#D9A05B" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M109 50 L117 21 Q118 16 112 19 L92 38 Z" fill="#D9A05B" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M52 46 L47 30 L60 41 Z" fill="#E9A9A2" /><path d="M108 46 L113 30 L100 41 Z" fill="#E9A9A2" />
        <path d="M80 38 C107 38 123 55 123 76 C123 98 105 110 80 110 C55 110 37 98 37 76 C37 55 53 38 80 38 Z" fill="#E9B978" stroke={ink} strokeWidth="3" />
        <ellipse cx="51" cy="86" rx="7" ry="4" fill="#E88D86" opacity=".45" /><ellipse cx="109" cy="86" rx="7" ry="4" fill="#E88D86" opacity=".45" />
        <ellipse cx="80" cy="86" rx="14" ry="10" fill="#F8DDB3" />
        {eyes}
        <path d="M80 84 l-4 3 h8 Z" fill="#B46A5F" />
        {mouth}
        <path d="M65 88 l-14 -3 M65 92 l-13 3 M95 88 l14 -3 M95 92 l13 3" stroke={ink} strokeWidth="1.4" opacity=".5" strokeLinecap="round" />
      </g>
      {(mood === 'celebration' || mood === 'motivation') && (
        <g fill="#D97A2B" className="fb-mascot-sparkle">
          <path d="M18 48 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" />
          <path d="M141 68 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2 Z" />
        </g>
      )}
      {(mood === 'sipping' || mood === 'tea_break') && (
        <g className="fb-mascot-cup">
          <rect x="104" y="104" width="30" height="24" rx="6" fill="#FFF7E9" stroke={ink} strokeWidth="2.5" />
          <path d="M134 109 q9 1 7 8 q-2 6 -8 5" stroke={ink} strokeWidth="2.5" fill="none" />
          <path d="M107 110 q12 5 24 0" stroke="#B66A2C" strokeWidth="5" fill="none" />
        </g>
      )}
      {asleep && <text x="126" y="43" fontSize="18" fill="#1C5D75" fontWeight="800">z</text>}
    </svg>
  );
}

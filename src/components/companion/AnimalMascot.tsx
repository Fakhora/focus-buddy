import type { AnimalId, CompanionState } from '../../types';
import { cn } from '../../lib/cn';

export type MascotMood = CompanionState | 'sipping' | 'curious' | 'happy' | 'sleepy';

interface Props {
  animal: Exclude<AnimalId, 'cat'>;
  mood?: MascotMood;
  size?: number;
  className?: string;
  label?: string;
  running?: boolean;
}

const ink = '#243A3C';
const characterClass: Record<Exclude<AnimalId, 'cat'>, string> = {
  dog: 'fb-mascot-idle fb-dog-idle',
  fox: 'fb-mascot-idle fb-fox-idle',
  rabbit: 'fb-mascot-idle fb-rabbit-idle',
  mouse: 'fb-mascot-idle fb-mouse-idle',
  snake: 'fb-mascot-idle fb-snake-idle',
  other: 'fb-mascot-idle fb-other-idle',
};

/** Original soft full-body SVG companions. No external or copyrighted art. */
export function AnimalMascot({ animal, mood = 'focus', size = 132, className = '', label, running = false }: Props) {
  const asleep = mood === 'sleepy' || mood === 'rest' || mood === 'silent';
  const joyful = mood === 'celebration' || mood === 'happy' || mood === 'motivation';
  const curious = mood === 'curious' || mood === 'possible_distraction';

  const face = (cx: number, cy: number, gap: number) => asleep ? (
    <g>
      <path d={`M${cx - gap} ${cy} q6 5 12 0`} stroke={ink} strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <path d={`M${cx + gap - 12} ${cy} q6 5 12 0`} stroke={ink} strokeWidth="3.2" fill="none" strokeLinecap="round" />
    </g>
  ) : joyful ? (
    <g>
      <path d={`M${cx - gap} ${cy + 2} q6 -8 12 0`} stroke={ink} strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <path d={`M${cx + gap - 12} ${cy + 2} q6 -8 12 0`} stroke={ink} strokeWidth="3.2" fill="none" strokeLinecap="round" />
    </g>
  ) : (
    <g className="fb-blink">
      <ellipse cx={cx - gap / 2} cy={cy} rx={curious ? 5.8 : 5.1} ry={curious ? 6.5 : 5.8} fill={ink} />
      <ellipse cx={cx + gap / 2} cy={cy} rx={curious ? 5.8 : 5.1} ry={curious ? 6.5 : 5.8} fill={ink} />
      <circle cx={cx - gap / 2 + 1.7} cy={cy - 2} r="1.8" fill="#fff" />
      <circle cx={cx + gap / 2 + 1.7} cy={cy - 2} r="1.8" fill="#fff" />
    </g>
  );

  const smile = (cy: number) => asleep
    ? <path d={`M74 ${cy} q6 3 12 0`} stroke={ink} strokeWidth="2.6" fill="none" strokeLinecap="round" />
    : joyful
      ? <path d={`M71 ${cy - 1} q9 11 18 0 q-9 4 -18 0`} fill={ink} />
      : <path d={`M74 ${cy} q6 5 12 0`} stroke={ink} strokeWidth="2.8" fill="none" strokeLinecap="round" />;

  const legs = (color: string, y = 128) => (
    <g className={cn('fb-mascot-legs', running && 'fb-run-legs')}>
      <rect x="57" y={y} width="15" height="20" rx="7.5" fill={color} stroke={ink} strokeWidth="2.5" />
      <rect x="88" y={y} width="15" height="20" rx="7.5" fill={color} stroke={ink} strokeWidth="2.5" />
      <ellipse cx="64" cy={y + 18} rx="9" ry="5" fill="#F6D5B0" stroke={ink} strokeWidth="2.3" className="fb-mascot-foot" />
      <ellipse cx="96" cy={y + 18} rx="9" ry="5" fill="#F6D5B0" stroke={ink} strokeWidth="2.3" className="fb-mascot-foot fb-foot-alt" />
    </g>
  );

  const body = animal === 'dog' ? (
    <>
      <g className="fb-mascot-tail">
        <path d="M115 118 q27 -4 22 -25" stroke="#B98052" strokeWidth="11" fill="none" strokeLinecap="round" />
        <path d="M137 94 q4 -7 -1 -11" stroke="#E9B27B" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
      {legs('#C9915F')}
      <g className={cn('fb-mascot-body', running && 'fb-run-body')}>
        <path d="M45 48 Q27 28 35 17 Q49 18 58 39 Z" fill="#B98052" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M115 48 Q133 28 125 17 Q111 18 102 39 Z" fill="#B98052" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M52 46 L46 31 L60 42 Z" fill="#E9A9A2" /><path d="M108 46 L114 31 L100 42 Z" fill="#E9A9A2" />
        <path d="M80 84 C107 84 119 102 116 123 C114 138 99 145 80 145 C61 145 46 138 44 123 C41 102 53 84 80 84 Z" fill="#D8A878" stroke={ink} strokeWidth="3" />
        <path d="M64 107 q16 -10 32 0 q-5 22 -16 24 q-11 -2 -16 -24 Z" fill="#F3DCC0" opacity=".9" />
        <path d="M56 122 q24 10 48 0 l-3 10 q-21 8 -42 0 Z" fill="#0E5B5A" stroke="#0A4443" strokeWidth="2" />
        <g className="fb-mascot-head">
          <path d="M80 38 C108 38 124 55 124 76 C124 97 106 109 80 109 C54 109 36 97 36 76 C36 55 52 38 80 38 Z" fill="#D8A878" stroke={ink} strokeWidth="3" />
          <path d="M55 57 Q80 46 105 57 Q99 73 80 73 Q61 73 55 57 Z" fill="#F3DCC0" />
          <ellipse cx="80" cy="85" rx="13" ry="10" fill="#F3DCC0" />
          <ellipse cx="80" cy="81" rx="5" ry="4" fill={ink} />
          <circle cx="52" cy="86" r="7" fill="#D98F85" opacity=".4" /><circle cx="108" cy="86" r="7" fill="#D98F85" opacity=".4" />
          {face(80, 70, 31)}
          {smile(94)}
        </g>
      </g>
    </>
  ) : animal === 'fox' ? (
    <>
      <g className="fb-mascot-tail">
        <path d="M49 120 Q17 108 22 81 Q43 85 54 112 Z" fill="#D97A2B" stroke={ink} strokeWidth="3" />
        <path d="M26 87 Q36 96 45 110" stroke="#FFF2DC" strokeWidth="7" fill="none" strokeLinecap="round" />
      </g>
      {legs('#C96F2F')}
      <g className={cn('fb-mascot-body', running && 'fb-run-body')}>
        <path d="M80 84 C108 84 120 102 117 123 C115 138 100 145 80 145 C60 145 45 138 43 123 C40 102 52 84 80 84 Z" fill="#E78A3C" stroke={ink} strokeWidth="3" />
        <path d="M53 121 q27 11 54 0 l-3 10 q-24 8 -48 0 Z" fill="#0E5B5A" stroke="#0A4443" strokeWidth="2" />
        <g className="fb-mascot-head">
          <path d="M47 55 L34 17 L70 42 Z" fill="#D97A2B" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
          <path d="M113 55 L126 17 L90 42 Z" fill="#D97A2B" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
          <path d="M49 49 L43 30 L59 42 Z" fill="#F5C7A8" /><path d="M111 49 L117 30 L101 42 Z" fill="#F5C7A8" />
          <path d="M80 38 C109 38 125 55 125 76 C125 98 107 110 80 110 C53 110 35 98 35 76 C35 55 51 38 80 38 Z" fill="#E78A3C" stroke={ink} strokeWidth="3" />
          <path d="M51 88 Q80 78 109 88 Q100 111 80 116 Q60 111 51 88 Z" fill="#FFF2DC" />
          {face(80, 73, 31)}
          <path d="M80 92 l-5 4 h10 Z" fill={ink} />
          {smile(103)}
        </g>
      </g>
    </>
  ) : animal === 'rabbit' ? (
    <>
      <g className="fb-mascot-tail">
        <circle cx="132" cy="121" r="12" fill="#F4EEFF" stroke={ink} strokeWidth="2.6" />
      </g>
      {legs('#D8C3D8')}
      <g className={cn('fb-mascot-body', running && 'fb-run-body')}>
        <path d="M64 38 Q58 6 68 4 Q78 10 78 40 Z" fill="#E4D4E4" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M96 38 Q102 6 92 4 Q82 10 82 40 Z" fill="#E4D4E4" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M67 30 Q64 13 69 12 Q74 17 74 32 Z" fill="#E9A9A2" />
        <path d="M93 30 Q96 13 91 12 Q86 17 86 32 Z" fill="#E9A9A2" />
        <path d="M80 84 C108 84 120 102 117 123 C115 138 100 145 80 145 C60 145 45 138 43 123 C40 102 52 84 80 84 Z" fill="#E4D4E4" stroke={ink} strokeWidth="3" />
        <ellipse cx="80" cy="108" rx="24" ry="20" fill="#F7F1F7" />
        <path d="M56 122 q24 10 48 0 l-3 10 q-21 8 -42 0 Z" fill="#0E5B5A" stroke="#0A4443" strokeWidth="2" />
        <g className="fb-mascot-head">
          <path d="M80 38 C108 38 124 55 124 76 C124 97 106 109 80 109 C54 109 36 97 36 76 C36 55 52 38 80 38 Z" fill="#E4D4E4" stroke={ink} strokeWidth="3" />
          {face(80, 72, 31)}
          <ellipse cx="80" cy="84" rx="4" ry="3" fill="#E9A9A2" />
          {smile(96)}
        </g>
      </g>
    </>
  ) : animal === 'mouse' ? (
    <>
      <g className="fb-mascot-tail">
        <path d="M118 130 Q148 136 140 113" stroke="#9E9AA0" strokeWidth="5" fill="none" strokeLinecap="round" />
      </g>
      {legs('#A9A6A0')}
      <g className={cn('fb-mascot-body', running && 'fb-run-body')}>
        <circle cx="52" cy="52" r="18" fill="#BCB8BD" stroke={ink} strokeWidth="3" />
        <circle cx="108" cy="52" r="18" fill="#BCB8BD" stroke={ink} strokeWidth="3" />
        <circle cx="52" cy="52" r="10" fill="#E9A9A2" />
        <circle cx="108" cy="52" r="10" fill="#E9A9A2" />
        <path d="M80 84 C108 84 120 102 117 123 C115 138 100 145 80 145 C60 145 45 138 43 123 C40 102 52 84 80 84 Z" fill="#A9A6A0" stroke={ink} strokeWidth="3" />
        <ellipse cx="80" cy="108" rx="24" ry="20" fill="#D9D5D9" />
        <path d="M56 122 q24 10 48 0 l-3 10 q-21 8 -42 0 Z" fill="#0E5B5A" stroke="#0A4443" strokeWidth="2" />
        <g className="fb-mascot-head">
          <path d="M80 38 C108 38 124 55 124 76 C124 97 106 109 80 109 C54 109 36 97 36 76 C36 55 52 38 80 38 Z" fill="#A9A6A0" stroke={ink} strokeWidth="3" />
          {face(80, 72, 31)}
          <ellipse cx="80" cy="84" rx="4" ry="3" fill="#C97D86" />
          {smile(96)}
        </g>
      </g>
    </>
  ) : animal === 'snake' ? (
    <>
      <g className="fb-mascot-tail">
        <path d="M123 132 Q151 119 136 92 Q128 78 112 83" stroke="#5C9C6A" strokeWidth="17" fill="none" strokeLinecap="round" />
        <path d="M129 131 Q143 119 132 99" stroke="#79BC86" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".7" />
      </g>
      <g className={cn('fb-mascot-body', running && 'fb-run-body')}>
        <path d="M39 137 Q24 121 38 108 Q52 117 61 136 Z" fill="#5C9C6A" stroke={ink} strokeWidth="2.7" />
        <path d="M121 137 Q136 121 122 108 Q108 117 99 136 Z" fill="#5C9C6A" stroke={ink} strokeWidth="2.7" />
        <path d="M80 94 C111 94 126 111 122 130 C119 143 101 149 80 149 C59 149 41 143 38 130 C34 111 49 94 80 94 Z" fill="#6DB47B" stroke={ink} strokeWidth="3" />
        <path d="M55 128 q25 9 50 0 l-4 10 q-21 7 -42 0 Z" fill="#0E5B5A" stroke="#0A4443" strokeWidth="2" />
        <g className="fb-mascot-head">
          <path d="M80 33 C110 33 127 50 127 70 C127 92 108 104 80 104 C52 104 33 92 33 70 C33 50 50 33 80 33 Z" fill="#7CC48A" stroke={ink} strokeWidth="3" />
          <ellipse cx="80" cy="83" rx="22" ry="18" fill="#BFE4C2" />
          <circle cx="59" cy="66" r="10" fill="#fff" opacity=".82" /><circle cx="101" cy="66" r="10" fill="#fff" opacity=".82" />
          <circle cx="59" cy="66" r="8.5" fill="none" stroke={ink} strokeWidth="2.4" /><circle cx="101" cy="66" r="8.5" fill="none" stroke={ink} strokeWidth="2.4" />
          {face(80, 66, 42)}
          <path d="M80 83 l-4 3 h8 Z" fill="#B46A5F" />
          {smile(94)}
        </g>
      </g>
    </>
  ) : (
    <>
      <g className="fb-mascot-tail">
        <circle cx="130" cy="112" r="13" fill="#F4EEFF" stroke={ink} strokeWidth="2.6" />
      </g>
      {legs('#A996CC')}
      <g className={cn('fb-mascot-body', running && 'fb-run-body')}>
        <path d="M46 52 L38 26 Q37 21 43 24 L64 41 Z" fill="#9A8BC4" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M114 52 L122 26 Q123 21 117 24 L96 41 Z" fill="#9A8BC4" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M80 84 C108 84 120 102 117 123 C115 138 100 145 80 145 C60 145 45 138 43 123 C40 102 52 84 80 84 Z" fill="#B4A6D8" stroke={ink} strokeWidth="3" />
        <ellipse cx="80" cy="108" rx="25" ry="21" fill="#E8E2F6" />
        <path d="M56 122 q24 10 48 0 l-3 10 q-21 8 -42 0 Z" fill="#0E5B5A" stroke="#0A4443" strokeWidth="2" />
        <g className="fb-mascot-head">
          <path d="M80 38 C108 38 124 55 124 76 C124 97 106 109 80 109 C54 109 36 97 36 76 C36 55 52 38 80 38 Z" fill="#B4A6D8" stroke={ink} strokeWidth="3" />
          {face(80, 72, 31)}
          <path d="M80 84 l-4 3 h8 Z" fill="#B46A5F" />
          {smile(95)}
        </g>
      </g>
    </>
  );

  return (
    <svg
      width={size} height={size} viewBox="0 0 160 160" role="img"
      aria-label={label || `${animal} study companion`}
      className={cn(
        'drop-shadow-[0_10px_16px_rgba(14,45,45,.18)]',
        characterClass[animal],
        joyful && 'fb-mascot-playful',
        running && 'fb-encouragement-run',
        className,
      )}
    >
      <ellipse cx="80" cy="151" rx="42" ry="5.5" fill="#0E5B5A" opacity=".12" />
      {body}
      {(mood === 'celebration' || mood === 'motivation' || joyful) && (
        <g fill="#D97A2B" className="fb-mascot-sparkle">
          <path d="M18 48 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" />
          <path d="M141 68 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2 Z" />
        </g>
      )}
      {(mood === 'sipping' || mood === 'tea_break') && (
        <g className="fb-mascot-cup">
          <rect x="105" y="105" width="29" height="23" rx="6" fill="#FFF7E9" stroke={ink} strokeWidth="2.5" />
          <path d="M134 110 q9 1 7 8 q-2 6 -8 5" stroke={ink} strokeWidth="2.5" fill="none" />
          <path d="M108 111 q12 5 23 0" stroke="#B66A2C" strokeWidth="5" fill="none" />
        </g>
      )}
      {asleep && <text x="126" y="43" fontSize="18" fill="#1C5D75" fontWeight="800">z</text>}
    </svg>
  );
}

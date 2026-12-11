import { Card } from './ui';
import type { Meme, MemeArt } from '../data/memes';
import { memeCategories } from '../data/memes';
import { useApp } from '../state/AppContext';
import { tx } from '../i18n';

function Art({ kind }: { kind: MemeArt }) {
  const common = { fill: 'none', stroke: '#B66A2C', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 160 110" className="h-full w-full" aria-hidden="true">
      <rect x="1" y="1" width="158" height="108" rx="16" fill="rgb(var(--fb-surface-2))" stroke="rgb(var(--fb-line))" strokeWidth="2" />
      {kind === 'tea' && (
        <g>
          <path d="M45 38 h60 v34 a16 16 0 0 1 -16 16 H61 a16 16 0 0 1 -16 -16 Z" fill="#FFF8E9" stroke="#B66A2C" strokeWidth="3" />
          <path d="M47 45 q28 8 56 0" stroke="#B66A2C" strokeWidth="6" />
          <path d="M105 47 q12 1 9 9 q-3 7 -10 6" {...common} />
          <path d="M62 30 q-5 -7 0 -13 M78 30 q-5 -7 0 -13" {...common} opacity=".6" />
        </g>
      )}
      {kind === 'books' && (
        <g>
          <rect x="36" y="48" width="88" height="36" rx="5" fill="#1C5D75" />
          <rect x="42" y="40" width="80" height="34" rx="5" fill="#E6B16E" stroke="#243A3C" strokeWidth="2.5" />
          <path d="M52 51 h58 M52 60 h44" stroke="#FFF4DD" strokeWidth="3" />
          <circle cx="120" cy="28" r="10" fill="#D97A2B" opacity=".75" />
        </g>
      )}
      {kind === 'clock' && (
        <g>
          <circle cx="80" cy="60" r="34" fill="#FFF8E9" stroke="#1C5D75" strokeWidth="4" />
          <path d="M80 60 V39 M80 60 l18 12" {...common} stroke="#1C5D75" />
          <path d="M22 60 h18 M120 60 h18 M80 12 v12" {...common} stroke="#D97A2B" />
        </g>
      )}
      {kind === 'papers' && (
        <g>
          <rect x="43" y="29" width="70" height="62" rx="5" transform="rotate(-6 78 60)" fill="#FFFDF5" stroke="#1C5D75" strokeWidth="2.5" />
          <rect x="49" y="25" width="70" height="62" rx="5" transform="rotate(5 84 56)" fill="#FFFDF5" stroke="#B66A2C" strokeWidth="2.5" />
          <path d="M60 45 h46 M60 56 h38 M60 67 h44" stroke="#B66A2C" strokeWidth="2.5" />
        </g>
      )}
      {kind === 'code' && (
        <g>
          <rect x="30" y="28" width="100" height="62" rx="8" fill="#10362B" stroke="#1C5D75" strokeWidth="3" />
          <path d="M50 48 l-9 9 9 9 M74 66 h18 M85 48 h-11" {...common} stroke="#8FE3C0" strokeWidth="4" />
        </g>
      )}
      {kind === 'exam' && (
        <g>
          <rect x="39" y="23" width="82" height="72" rx="6" fill="#FFFDF5" stroke="#1C5D75" strokeWidth="3" />
          <path d="M52 40 h30 M52 55 h56 M52 70 h42" stroke="#B66A2C" strokeWidth="3" />
          <path d="M107 30 l12 12 M119 30 l-12 12" stroke="#D9534F" strokeWidth="5" />
        </g>
      )}
      {kind === 'bed' && (
        <g>
          <path d="M25 82 v-20 q0 -9 9 -9 h76 q9 0 9 9 v20" fill="#E6B16E" stroke="#243A3C" strokeWidth="3" />
          <rect x="25" y="70" width="110" height="14" rx="6" fill="#FFF8E9" stroke="#243A3C" strokeWidth="3" />
          <circle cx="48" cy="65" r="9" fill="#FFFDF5" stroke="#243A3C" strokeWidth="2.5" />
        </g>
      )}
      {kind === 'lab' && (
        <g>
          <path d="M67 25 h26 v20 l18 39 q4 9 -5 9 H54 q-9 0 -5 -9 l18 -39 Z" fill="#FFF8E9" stroke="#1C5D75" strokeWidth="3" />
          <path d="M57 68 h46" stroke="#36B37E" strokeWidth="7" opacity=".8" />
          <circle cx="70" cy="78" r="3" fill="#1C5D75" /><circle cx="86" cy="84" r="4" fill="#1C5D75" />
        </g>
      )}
      {kind === 'phone' && (
        <g>
          <rect x="59" y="17" width="42" height="78" rx="9" fill="#10362B" stroke="#1C5D75" strokeWidth="3" />
          <rect x="65" y="28" width="30" height="55" rx="4" fill="#FFF8E9" />
          <circle cx="78" cy="90" r="3" fill="#8FE3C0" />
          <circle cx="112" cy="36" r="7" fill="#D97A2B" />
        </g>
      )}
    </svg>
  );
}

export function MemeCard({ meme }: { meme: Meme }) {
  const { lang } = useApp();
  return (
    <Card className="overflow-hidden p-0">
      <div className="aspect-[16/10] p-3"><Art kind={meme.art} /></div>
      <div className="border-t border-line px-4 py-3">
        <p className="text-[10px] font-black uppercase tracking-wider text-accent">{tx(lang, memeCategories[meme.category] ?? { en: meme.category, ar: meme.category })}</p>
        <p className="mt-1 text-sm font-bold leading-relaxed text-ink">{tx(lang, meme.caption)}</p>
      </div>
    </Card>
  );
}

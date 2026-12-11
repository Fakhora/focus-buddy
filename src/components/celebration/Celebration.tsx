import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { Button, Card } from '../ui';
import { useApp } from '../../state/AppContext';
import { nicknameFor, profileLineArgs } from '../../lib/companion';
import { tx } from '../../i18n';
import { startPartyMusic, type PartyMusic } from '../../lib/sound';
import { BuddyMascot } from '../BuddyMascot';
import type { AnimalId, Localized } from '../../types';

const L = (en: string, ar: string) => ({ en, ar });

const animalLines: Record<AnimalId, Localized[]> = {
  cat: [
    { ar: 'القط رفع السمكة فرحة! كملت الجلسة زي ما خططت! 🐱🐟', en: 'The cat is waving the fish! You finished exactly as planned! 🐱🐟' },
    { ar: 'يا سلام، كملت الوقت اللي خططت له! دي ربحة حقيقية!', en: 'You completed the time you planned — that is a real win!' },
    { ar: 'القط بيقول: أنا فخور! والسمكة كمان!', en: 'The cat says: I am proud of you! And the fish agrees!' },
  ],
  dog: [
    { ar: 'الكلب جاب العظمة ورقص！ أنت كملت الجلسة! 🐶', en: 'The dog brought a bone and started dancing! You did it! 🐶' },
    { ar: 'الجلسة خلصت بالتمام والكلب فرحان قوي!', en: 'Well done — the session is complete and the dog is delighted!' },
    { ar: 'الكلب بيهزّ ديله احتفال معاك. أحسنت!', en: 'The dog is wagging its tail in celebration. Brilliant work!' },
  ],
  fox: [
    { ar: 'الثعلب عمل دورة احتفال ورفع الكتاب! كملت الجلسة! 🦊', en: 'The fox did a celebratory spin with its book! Session complete! 🦊' },
    { ar: 'خطّيت النهاية اللي خططت لها. الثعلب صفّق لك!', en: 'You reached the finish you planned. The fox is applauding!' },
    { ar: 'الثعلب بيقول: دي مذاكرة بحق، تستاهل فرحة!', en: 'The fox says: that was real studying, and you deserve this!' },
  ],
  rabbit: [
    { ar: 'الأرنب قفز فرحان وهو شايل جزرة! كملت الجلسة! 🐰', en: 'The rabbit hopped in joy with a carrot! Session complete! 🐰' },
    { ar: 'هدوءك ونشاطك وصّلك للنهاية. الأرنب صفّق لك!', en: 'Your gentle energy carried you to the finish. The rabbit applauded!' },
    { ar: 'الأرنب بيقول: مذاكرة بحق، وفرحة تستاهل!', en: 'The rabbit says: that was real studying, and you deserve the celebration!' },
  ],
  mouse: [
    { ar: 'الفأر الصغير جري لفّة سريعة حول الكتاب! خلصت! 🐭', en: 'The little mouse did a quick lap around the book! You did it! 🐭' },
    { ar: 'بسرعة وفضول وصلت للنهاية. الفأر فرح جدًا!', en: 'Quick and curious work reached the end. The mouse is thrilled!' },
    { ar: 'الفأر بيقول: خطوة صغيرة، إنجاز كبير. أحسنت!', en: 'The mouse says: small steps, big win. Well done!' },
  ],
  snake: [
    { ar: 'الثعبان رقص رقصة حلزونية… وكملت الجلسة! 🐍', en: 'The snake did a spirited spiral dance… and you finished! 🐍' },
    { ar: 'هدوءك وصبرك وصلو للنهاية. الثعبان رفع نظارته لك!', en: 'Your calm and patience reached the end. The snake raised its glasses to you!' },
    { ar: 'الجلسة خلصت، والثعبان احتفل بطريقته الهادئة. أحسنت!', en: 'The session is done, and the snake celebrated in its own calm way. Well done!' },
  ],
  other: [
    { ar: 'صاحبك المفاجئ قفز فرحان! كملت الجلسة زي ما خططت!', en: 'Your surprise buddy jumped for joy! You finished exactly as planned!' },
    { ar: 'وصلت للنهاية وصاحبك احتفل معاك!', en: 'Well done — you reached the end and your buddy celebrated with you!' },
    { ar: 'الجلسة خلصت بجد. خد نفس واستمتع بالفرحة!', en: 'The session is really done. Take a breath and enjoy the win!' },
  ],
};

const guests: { animal: AnimalId; dance: string }[] = [
  { animal: 'cat', dance: 'fb-party-hop' },
  { animal: 'dog', dance: 'fb-party-wag' },
  { animal: 'fox', dance: 'fb-party-spin' },
  { animal: 'rabbit', dance: 'fb-party-hop' },
  { animal: 'mouse', dance: 'fb-party-sway' },
  { animal: 'snake', dance: 'fb-party-sway' },
  { animal: 'other', dance: 'fb-party-hop' },
];

interface CelebrationProps {
  minutes: number;
  onClose: () => void;
  onNewSession: () => void;
}

export function Celebration({ minutes, onClose, onNewSession }: CelebrationProps) {
  const { lang, t, profile, settings, dispatch } = useApp();
  const selected = settings?.companionAnimal ?? 'cat';
  const lines = animalLines[selected];
  const [index, setIndex] = useState(() => Math.floor(Math.random() * lines.length));
  const reduced = !!settings?.reducedMotion;
  const soundOn = settings?.celebrationSound === true;
  const volume = settings?.celebrationVolume ?? 55;
  const music = useRef<PartyMusic | null>(null);
  const partyGuests = useMemo(() => [
    ...guests.filter((guest) => guest.animal === selected),
    ...guests.filter((guest) => guest.animal !== selected),
  ], [selected]);
  const confetti = useMemo(() => Array.from({ length: 26 }, (_, i) => ({
    id: i,
    left: `${(i * 37) % 100}%`,
    delay: `${(i % 9) * 0.09}s`,
    duration: `${1.8 + (i % 5) * 0.24}s`,
    color: ['#0E5B5A', '#B66A2C', '#D7A86E', '#7DB7C4', '#C56B62'][i % 5],
    rotate: `${(i * 47) % 360}deg`,
  })), []);

  // Music starts once, only from a saved opt-in, and never on a re-render.
  useEffect(() => {
    if (soundOn) music.current = startPartyMusic(volume / 100, false);
    return () => { music.current?.stop(); music.current = null; };
    // Mount-only by design: volume/mute changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { music.current?.setMuted(!soundOn); }, [soundOn]);
  useEffect(() => { music.current?.setVolume(volume / 100); }, [volume]);
  useEffect(() => {
    // Lines rotate gently, but the celebration itself never auto-closes.
    const change = window.setInterval(() => setIndex((i) => (i + 1) % lines.length), 1300);
    return () => window.clearInterval(change);
  }, [lines.length]);

  const stopMusic = () => {
    music.current?.stop();
    music.current = null;
  };
  const closeCelebration = () => { stopMusic(); onClose(); };
  const startNewSession = () => { stopMusic(); onNewSession(); };
  const toggleMusic = () => {
    const next = !soundOn;
    dispatch({ type: 'UPDATE_SETTINGS', patch: { celebrationSound: next } });
    if (next) {
      if (!music.current) music.current = startPartyMusic(volume / 100, false);
      else { music.current.setMuted(false); void music.current.resume(); }
    } else {
      music.current?.setMuted(true);
    }
  };

  const raw = tx(lang, lines[index]);
  const args = profile ? profileLineArgs(profile, lang) : undefined;
  const nick = args ? nicknameFor(args.college, args.address, args.lang, args.nicknamesEnabled, args) : '';
  const text = nick
    ? raw.replace(/يا \{nick\}/g, '{nick}').split('{nick}').join(nick)
    : raw.replace(/يا \{nick\}،?\s*/g, '').split('{nick}').join(lang === 'ar' ? '' : 'friend').trim();
  const headline = t(L(`Bravo! You completed your ${minutes} minutes!`, `برافو! خلصت الـ ${minutes} دقيقة!`));

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center bg-ink/45 p-4 backdrop-blur-sm"
      role="dialog" aria-modal="true" aria-label={t('Session complete')}
      onPointerDown={() => { if (soundOn && music.current?.isSuspended()) void music.current.resume(); }}
    >
      {!reduced && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {confetti.map((piece) => (
            <span key={piece.id} className="fb-confetti" style={{ left: piece.left, background: piece.color, animationDelay: piece.delay, animationDuration: piece.duration, transform: `rotate(${piece.rotate})` }} />
          ))}
        </div>
      )}
      <Card tone="accent" className="relative w-full max-w-lg p-7 text-center shadow-lift">
        <button onClick={closeCelebration} aria-label={t(L('Close celebration', 'اقفل الاحتفال'))} title={t(L('Close celebration', 'اقفل الاحتفال'))} className="absolute end-3 top-3 grid h-8 w-8 place-items-center rounded-full text-ink/60 hover:bg-white/20 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          <X size={17} />
        </button>
        <div className="flex flex-wrap items-end justify-center gap-1" aria-label={t(L('The animal party is celebrating with you', 'الحفلة الحيوانية بتحتفل معاك'))}>
          {partyGuests.map((guest, index) => (
            <div
              key={guest.animal}
              className={`${guest.dance} ${guest.animal === selected ? 'fb-party-main' : 'fb-party-guest'}`}
              style={{ animationDelay: `${(index % 4) * 0.14}s` }}
            >
              <BuddyMascot animal={guest.animal} mood="celebration" size={guest.animal === selected ? 106 : 64} label="" />
            </div>
          ))}
        </div>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-[.2em] text-accent"><Sparkles size={13} />{t('Planned session complete')}</p>
        <h2 className="mt-3 text-2xl font-black leading-relaxed text-ink">{headline}</h2>
        <p aria-live="polite" className="mt-2 min-h-[3.5rem] text-sm font-bold leading-relaxed text-ink/80">{text}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={closeCelebration} variant="secondary">{t(L('Close celebration', 'اقفل الاحتفال'))}</Button>
          <Button onClick={startNewSession} icon={<Sparkles size={15} />}>{t(L('Start a new session', 'ابدأ جلسة جديدة'))}</Button>
        </div>
        <div className="mx-auto mt-4 flex max-w-sm flex-wrap items-center gap-3 rounded-2xl bg-surface/70 px-4 py-3">
          <button
            type="button"
            onClick={toggleMusic}
            aria-label={soundOn ? t(L('Mute celebration music', 'اسكت موسيقى الاحتفال')) : t(L('Unmute celebration music', 'شغّل موسيقى الاحتفال'))}
            aria-pressed={!soundOn}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/12 text-primary transition hover:bg-primary/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <input
            type="range" min={0} max={100} step={5}
            value={volume}
            aria-label={t(L('Celebration music volume', 'مستوى موسيقى الاحتفال'))}
            onChange={(event) => dispatch({ type: 'UPDATE_SETTINGS', patch: { celebrationVolume: Number(event.target.value) } })}
            className="min-w-[7rem] flex-1 accent-primary"
          />
          <span className="w-9 text-left text-[11px] font-black text-muted">{volume}%</span>
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-muted">{t(L('Original party music, made in the browser. The session is already saved; closing this does not delete it.', 'موسيقى حفلة أصلية متولدة في المتصفح. الجلسة اتسجّلت بالفعل؛ إغلاق الاحتفال مش هيشيلها.'))}</p>
      </Card>
    </div>
  );
}

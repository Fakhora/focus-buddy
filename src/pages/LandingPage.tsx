import { Link } from 'react-router-dom';
import {
  ArrowRight, BookOpenCheck, Camera, Coffee, Heart, Languages, Moon, ShieldCheck, Sparkles, Timer,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { BuddyMascot } from '../components/BuddyMascot';
import { Badge, Button, Card } from '../components/ui';
import { common, tagline } from '../i18n';
import { cn } from '../lib/cn';

export function LandingPage() {
  const { t, lang } = useApp();
  const features = [
    { icon: Timer, title: t('Sessions that respect your plan'), body: t('Plan a goal, start when you are ready, and get a gentle warning before time ends.') },
    { icon: Coffee, title: t('Egyptian tea time'), body: t('A real interactive tea-and-biscuit break with a playful companion.') },
    { icon: Camera, title: t('Fair, optional camera tracking'), body: t('Observes face visibility only. Looking at a book or writing is never a distraction.') },
    { icon: ShieldCheck, title: t('Private by design'), body: t('Your room is yours. No camera sharing, no screen sharing. Any leaderboard shows only completed plans.') },
    { icon: Languages, title: t('Egyptian Arabic or English'), body: t('College-specific nicknames you can customise or switch off entirely.') },
    { icon: Moon, title: t('Light, dark and battery modes'), body: t('Comfortable for late-night revisions and gentle on your device.') },
  ];

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full bg-accent/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 top-40 h-80 w-80 rounded-full bg-primary/12 blur-3xl" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-10 pt-12 sm:px-6 lg:grid-cols-2 lg:pb-20 lg:pt-20">
          <div className="relative z-10">
            <Badge tone="primary" icon={<Sparkles size={13} />}>{t('A study companion with Egyptian personality')}</Badge>
            <h1 className="mt-5 text-balance text-4xl font-black leading-[1.08] tracking-tight text-ink sm:text-6xl">
              {t(tagline)}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              {lang === 'ar'
                ? 'خطّط جلستك، اذاكر مع رفيق بيشجّعك بذكاء، وخد استراحة شاي وبسكوت حقيقية لما تحتاجها. ما بيحكمش عليك، ومش بيتدخل في خصوصيتك.'
                : 'Plan your session, study with a companion who cheers you on without judging, and enjoy a proper tea-and-biscuit break when you need one. No surveillance, no pressure.'}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup"><Button size="lg" icon={<ArrowRight size={18} />}>{t('Start studying free')}</Button></Link>
              <Link to="/login"><Button size="lg" variant="secondary">{t('I already have an account')}</Button></Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-muted">
              <span className="flex items-center gap-1.5"><ShieldCheck size={15} className="text-primary" />{t('Camera optional')}</span>
              <span className="flex items-center gap-1.5"><Heart size={15} className="text-accent" />{t('Fair, friendly leaderboard')}</span>
              <span className="flex items-center gap-1.5"><BookOpenCheck size={15} className="text-primary" />{t('Works without a camera')}</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-lg">
            <div className="hero-blob absolute inset-6 bg-accent-soft" aria-hidden="true" />
            <div className="relative rounded-4xl border border-line bg-surface/80 p-6 shadow-lift backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[.2em] text-accent">{t('Your private room')}</p>
                  <p className="mt-1 text-lg font-black text-ink">{t('New Study Session')}</p>
                </div>
                <Badge tone="success">{t('Ready when you are')}</Badge>
              </div>
              <div className="my-6 flex items-center justify-center gap-4">
                <BuddyMascot mood="tea_break" size={150} />
                <div className="relative">
                  <div className="absolute -top-8 left-1/2 h-14 w-10 -translate-x-1/2 rounded-full border-2 border-dashed border-accent/45" />
                  <svg width="120" height="110" viewBox="0 0 120 110" aria-hidden="true">
                    <ellipse cx="60" cy="99" rx="34" ry="6" fill="rgb(var(--fb-primary) / .12)" />
                    <path d="M26 35 h58 v38 a20 20 0 0 1 -20 20 h-18 a20 20 0 0 1 -20 -20 Z" fill="#FFF7E7" stroke="#243A3C" strokeWidth="3" />
                    <path d="M29 42 q25 8 52 0" stroke="#B66A2C" strokeWidth="7" fill="none" />
                    <path d="M84 44 q14 2 11 12 q-3 9 -12 8" stroke="#243A3C" strokeWidth="3" fill="none" />
                    <ellipse cx="55" cy="43" rx="25" ry="5" fill="#C57A34" opacity=".75" />
                  </svg>
                </div>
              </div>
              <div className="rounded-2xl bg-surface-2 p-4">
                <p className="text-sm font-bold text-ink">{lang === 'ar' ? '«الشاي وصل يا فندم، والبسكوت كمان على حسابنا!»' : '“Tea is served — and the biscuits are on the house!”'}</p>
                <p className="mt-2 text-xs text-muted">{t('A friendly invitation, never an interruption you cannot skip.')}</p>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  { label: t('Session'), value: '—' },
                  { label: t('Breaks'), value: '0' },
                  { label: t('Mood'), value: lang === 'ar' ? 'مرتاح' : 'Good' },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-line p-2">
                    <p className="text-lg font-black text-primary">{item.value}</p>
                    <p className="text-[10px] font-bold text-muted">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-8 max-w-2xl">
          <p className="text-[11px] font-black uppercase tracking-[.2em] text-accent">{t('Built for real students')}</p>
          <h2 className="mt-2 text-3xl font-black text-ink">{t('Everything you need, nothing that judges you')}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, body }) => (
            <Card key={title} className="p-5">
              <span className={cn('grid h-11 w-11 place-items-center rounded-2xl bg-primary/12 text-primary')}><Icon size={20} /></span>
              <h3 className="mt-4 text-base font-black text-ink">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <Card tone="primary" className="flex flex-col items-start gap-6 p-7 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <p className="text-sm font-black text-primary-ink/80">{lang === 'ar' ? 'جاهز تبدأ؟' : 'Ready when you are.'}</p>
            <h2 className="mt-1 text-2xl font-black sm:text-3xl">{t('Your buddy is waiting with tea.')}</h2>
            <p className="mt-2 max-w-xl text-sm text-primary-ink/80">{t(common.demoHint)}</p>
          </div>
          <Link to="/signup"><Button size="lg" variant="secondary" className="shrink-0">{t('Create my account')}</Button></Link>
        </Card>
      </section>
    </div>
  );
}

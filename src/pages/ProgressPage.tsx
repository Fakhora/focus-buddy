import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Award, BookOpenCheck, ChartNoAxesCombined, Clock3, Coffee, Flame, Gift, Home, LockKeyhole,
  PawPrint, Sparkles, Target, Trophy, UserRound,
} from 'lucide-react';
import { Badge, Card, EmptyState, PageHeader, ProgressBar } from '../components/ui';
import { useApp } from '../state/AppContext';
import { api, type JourneyData, type WorldData } from '../lib/api';
import { common, intervalLabels, modeLabels, statusLabels } from '../i18n';
import { cosmeticLabel } from '../data/character';
import { dayKey, formatDate, formatMinutes } from '../lib/utils';
import type { AchievementDetail, IntervalKind, JourneyItem, Localized, RewardRequirement } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });
const kindColors: Record<IntervalKind, string> = {
  uninterrupted: '#1C7868',
  possible_interruption: '#D97A2B',
  break: '#1C5D75',
  unknown: '#9AA7A5',
};

const groupMeta: Record<string, { label: Localized; icon: typeof UserRound; tone: string }> = {
  human: { label: L('Human wardrobe', 'خزانة الإنسان'), icon: UserRound, tone: 'text-primary' },
  pet: { label: L('Pet companion', 'صاحب المذاكرة'), icon: PawPrint, tone: 'text-accent' },
  sip: { label: L('Snack & Sip', 'وجبة وارتشافة'), icon: Coffee, tone: 'text-warning' },
  world: { label: L('My Little World', 'عالمي الصغير'), icon: Home, tone: 'text-primary' },
  special: { label: L('Special reward', 'مكافأة خاصة'), icon: Sparkles, tone: 'text-accent' },
};

function tierLabel(tier: string): Localized {
  switch (tier) {
    case 'early': return L('Early reward', 'مكافأة بداية');
    case 'mid': return L('Mid journey', 'نص الرحلة');
    case 'advanced': return L('Advanced', 'متقدمة');
    case 'longterm': return L('Long-term', 'طويلة المدى');
    case 'special': return L('Special', 'خاصة');
    default: return L('Starter', 'بداية');
  }
}

function requirementText(requirement: RewardRequirement | undefined, t: (value: Localized | string) => string): string {
  if (!requirement) return '';
  const parts: string[] = [];
  if (requirement.hours > 0) parts.push(t(L(`${requirement.hours} genuine hours`, `${requirement.hours} ساعة حقيقية`)));
  for (const achievement of requirement.achievements) parts.push(t(achievement.name));
  return parts.join(' + ');
}

/** Progress toward each achievement, derived from the server's genuine stats. */
function achievementPercent(id: string, stats: WorldData['stats']): number {
  const sessions = stats.sessions;
  switch (id) {
    case 'first': return Math.min(100, sessions * 100);
    case 'regular': return Math.min(100, (sessions / 5) * 100);
    case 'star': return Math.min(100, (sessions / 10) * 100);
    case 'ten-hours': return Math.min(100, (stats.minutes / 600) * 100);
    case 'three-days': return Math.min(100, ((stats.longestStreak ?? stats.streak) / 3) * 100);
    case 'twenty-five': return Math.min(100, (sessions / 25) * 100);
    default: return 0;
  }
}

export function ProgressPage() {
  const { state, t, lang, profile } = useApp();
  const [journey, setJourney] = useState<JourneyData | null>(null);

  useEffect(() => {
    let active = true;
    void api.progress().then((result) => {
      if (active && result.ok && result.data) setJourney(result.data);
    });
    return () => { active = false; };
  }, []);

  const sessions = useMemo(() => state.sessions.filter((s) => s.userId === profile?.userId), [state.sessions, profile?.userId]);
  const intervals = useMemo(() => state.intervals.filter((i) => i.userId === profile?.userId), [state.intervals, profile?.userId]);
  const completed = useMemo(() => sessions.filter((s) => s.status === 'completed'), [sessions]);

  const stats = useMemo(() => {
    const totalMs = completed.reduce((sum, s) => sum + Math.max(0, (s.actualEnd ?? s.plannedEnd ?? s.plannedStart) - (s.actualStart ?? s.plannedStart)), 0);
    const avgMs = completed.length ? totalMs / completed.length : 0;
    const activeDays = new Set(completed.map((s) => dayKey(s.actualStart ?? s.plannedStart)));

    const daily = Array.from({ length: 7 }).map((_, index) => {
      const day = new Date();
      day.setHours(12, 0, 0, 0);
      day.setDate(day.getDate() - (6 - index));
      const key = dayKey(day.getTime());
      const minutes = completed
        .filter((s) => dayKey(s.actualStart ?? s.plannedStart) === key)
        .reduce((sum, s) => sum + Math.max(0, (s.actualEnd ?? s.plannedEnd ?? s.plannedStart) - (s.actualStart ?? s.plannedStart)), 0) / 60000;
      return { label: lang === 'ar' ? day.toLocaleDateString('ar-EG', { weekday: 'short' }) : day.toLocaleDateString('en-GB', { weekday: 'short' }), minutes: Math.round(minutes) };
    });

    const kinds = (Object.keys(intervalLabels) as IntervalKind[]).map((kind) => ({
      name: t(intervalLabels[kind]),
      value: intervals.filter((i) => i.kind === kind).length,
      color: kindColors[kind],
    })).filter((item) => item.value > 0);

    const modes = (Object.keys(modeLabels) as Array<keyof typeof modeLabels>).map((mode) => ({
      name: t(modeLabels[mode]),
      minutes: Math.round(completed.filter((s) => s.studyMode === mode).reduce((sum, s) => sum + Math.max(0, (s.actualEnd ?? s.plannedEnd ?? s.plannedStart) - (s.actualStart ?? s.plannedStart)), 0) / 60000),
    })).filter((item) => item.minutes > 0);

    return { totalMs, avgMs, daily, kinds, modes, activeDays: activeDays.size };
  }, [completed, intervals, lang, t]);

  const recent = [...completed].sort((a, b) => (b.actualStart ?? b.plannedStart) - (a.actualStart ?? a.plannedStart)).slice(0, 8);
  const maxDaily = Math.max(30, ...stats.daily.map((d) => d.minutes));

  const authoritative = journey?.stats ?? null;
  const achievements = journey?.achievements ?? [];
  const earnedCount = achievements.filter((item) => item.earned).length;
  const progress = journey?.progress ?? null;
  const items = journey?.journey ?? [];
  const upcoming = items
    .filter((item) => !item.unlocked && item.hours > 0)
    .sort((a, b) => a.hours - b.hours)
    .slice(0, 8);
  const lockedSpecial = items.find((item) => !item.unlocked && item.hours === 0) ?? null;
  const recentUnlocks = journey?.recentUnlocks ?? [];

  const next = progress?.next ?? null;
  const nextLabel = next ? t(cosmeticLabel(next.category, next.id)) : t(L('Every reward earned', 'كل المكافآت اتفتحت'));
  const stepPercent = progress && progress.stepMs > 0
    ? Math.max(0, Math.min(100, ((progress.stepMs - progress.toNextMs) / progress.stepMs) * 100))
    : 100;

  const itemCard = (item: JourneyItem) => {
    const meta = groupMeta[item.group] ?? groupMeta.human;
    const Icon = meta.icon;
    const label = t(cosmeticLabel(item.category, item.id));
    const requirement = requirementText(item.requirement, t);
    return (
      <div key={item.key} className="rounded-2xl border border-line bg-surface-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface">
              <Icon size={18} className={meta.tone} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-ink">{label}</p>
              <p className="text-[10px] font-bold text-muted">{t(meta.label)} · {t(tierLabel(item.tier))}</p>
            </div>
          </div>
          {item.unlocked
            ? <Badge tone="success" icon={<Gift size={11} />}>{t(L('Owned', 'مفتوح'))}</Badge>
            : <Badge tone="neutral" icon={<LockKeyhole size={11} />}>{t(L('Locked', 'مقفول'))}</Badge>}
        </div>
        <p className="mt-2 text-[11px] font-bold text-muted">{requirement}</p>
        <div className="mt-2">
          <ProgressBar value={item.progress.percent} tone={item.unlocked ? 'success' : 'accent'} label={`${item.progress.percent}%`} />
        </div>
        {!item.unlocked && (
          <p className="mt-1 text-[10px] text-muted">
            {item.progress.hoursMet
              ? t(L('Hours done — the badge below is still missing.', 'الساعات خلصت — فاضل الإنجاز اللي تحت.'))
              : t(L(`${formatMinutes(item.progress.remainingMs, lang)} of genuine study left.`, `فاضل ${formatMinutes(item.progress.remainingMs, lang)} مذاكرة حقيقية.`))}
          </p>
        )}
      </div>
    );
  };

  const achievementCard = (achievement: AchievementDetail) => {
    const percent = authoritative ? Math.round(achievementPercent(achievement.id, authoritative)) : 0;
    return (
      <div key={achievement.id} className={`rounded-2xl border p-3 ${achievement.earned ? 'border-primary/40 bg-primary/8' : 'border-line bg-surface-2'}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface">
              {achievement.earned ? <Trophy size={18} className="text-warning" /> : <LockKeyhole size={16} className="text-muted" />}
            </span>
            <p className="truncate text-sm font-black text-ink">{t(achievement.name)}</p>
          </div>
          {achievement.earned && <Badge tone="success">{t(L('Earned', 'اتحققت'))}</Badge>}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">{t(achievement.description)}</p>
        {!achievement.earned && (
          <div className="mt-2">
            <ProgressBar value={percent} tone="accent" label={`${percent}%`} />
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <PageHeader
        eyebrow={t(L('My journey', 'رحلتي'))}
        title={t(L('My achievements & rewards', 'إنجازاتي ومكافآتي'))}
        subtitle={t(L(
          'Real progress from completed study sessions only. Rewards unlock through genuine hours and earned achievements — never site opens, idle timers or unfinished sessions.',
          'تقدّم حقيقي من جلسات المذاكرة المكتملة بس. المكافآت بتتفتح بساعات حقيقية وإنجازات فعلية — عمرها ما بتتفتح بمجرد فتح الموقع أو مؤقت فاضي أو جلسة مكملتش.',
        ))}
        action={<Link to="/world"><Badge tone="primary" icon={<Sparkles size={13} />}>{t(L('Open My Little World', 'افتح عالمي الصغير'))}</Badge></Link>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Clock3, label: t(L('Genuine study hours', 'ساعات مذاكرة حقيقية')), value: `${authoritative?.lifetimeHours ?? 0}h`, tone: 'text-accent' },
          { icon: BookOpenCheck, label: t(L('Completed sessions', 'جلسات مكتملة')), value: String(authoritative?.sessions ?? completed.length), tone: 'text-primary' },
          { icon: Award, label: t(L('Achievements earned', 'إنجازات اتحققت')), value: `${earnedCount} / ${achievements.length || 6}`, tone: 'text-warning' },
          { icon: Flame, label: t(L('Longest streak', 'أطول سلسلة أيام')), value: `${authoritative?.longestStreak ?? authoritative?.streak ?? 0} ${t(L('days', 'أيام'))}`, tone: 'text-primary' },
        ].map(({ icon: Icon, label, value, tone }) => (
          <Card key={label} className="p-4">
            <Icon size={19} className={tone} />
            <p className="mt-3 text-2xl font-black text-ink">{value}</p>
            <p className="text-xs font-bold text-muted">{label}</p>
          </Card>
        ))}
      </div>

      <Card tone="accent" className="mt-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.18em] text-accent">{t(L('Next reward', 'المكافأة الجاية'))}</p>
            <h2 className="mt-1 text-xl font-black text-ink">{nextLabel}</h2>
            {next ? (
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {t(L(
                  `${formatMinutes(next.remainingMs, 'en')} of genuine study left for the ${next.hours}h milestone.`,
                  `فاضل ${formatMinutes(next.remainingMs, 'ar')} مذاكرة حقيقية لمكافأة ${next.hours} ساعة.`,
                ))}
              </p>
            ) : (
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {t(L('You have earned every reward currently in the catalogue. New sets can be added later without changing your history.', 'إنت فتحت كل المكافآت الموجودة حاليًا. ممكن نضيف أطقم جديدة بعدين من غير ما تاريخك يتغير.'))}
              </p>
            )}
          </div>
          <Badge tone="primary" icon={<Gift size={12} />}>{progress ? `${progress.earned} / ${progress.total}` : '—'}</Badge>
        </div>
        <div className="mt-4">
          <ProgressBar value={stepPercent} tone="accent" label={t(L('Progress to the next reward', 'التقدّم للمكافأة الجاية'))} />
        </div>
        {next && !!next.requirement?.achievements.length && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {next.requirement.achievements.map((achievement) => (
              <span key={achievement.id} className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${achievement.met ? 'bg-success/12 text-success' : 'bg-warning/12 text-warning'}`}>
                {t(achievement.name)}
              </span>
            ))}
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-base font-black text-ink"><Trophy size={18} className="text-warning" />{t(L('Achievements', 'الإنجازات'))}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('Badges are saved permanently once earned. A missed day never removes one.', 'الإنجازات بتتحفظ بشكل دايم بعد ما تتحقق. اليوم اللي بيفوت عمره ما بيشيلها.'))}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {achievements.length ? achievements.map(achievementCard) : <p className="text-sm text-muted">{t(L('Loading achievements…', 'جاري تحميل الإنجازات…'))}</p>}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-base font-black text-ink"><Gift size={18} className="text-accent" />{t(L('Recently unlocked', 'اتفتح قريب'))}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('Saved to your account. Closing a celebration never removes an item.', 'محفوظة في حسابك. إغلاق الاحتفال عمره ما بيشيل حاجة.'))}</p>
          <div className="mt-4 space-y-2">
            {recentUnlocks.length ? recentUnlocks.map((item) => {
              const meta = groupMeta[item.group] ?? groupMeta.human;
              const Icon = meta.icon;
              return (
                <div key={item.key} className="flex items-center justify-between gap-2 rounded-2xl bg-surface-2 p-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface"><Icon size={15} className={meta.tone} /></span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-black text-ink">{t(cosmeticLabel(item.category, item.id))}</p>
                      <p className="text-[10px] text-muted">{t(meta.label)}</p>
                    </div>
                  </div>
                  <Badge tone={item.hours > 0 ? 'primary' : 'warning'}>{item.hours > 0 ? `${item.hours}h` : t(L('Special', 'خاصة'))}</Badge>
                </div>
              );
            }) : <p className="text-sm text-muted">{t(L('Your first reward is waiting after three genuine hours.', 'أول مكافأة مستنياك بعد ٣ ساعات مذاكرة حقيقية.'))}</p>}
          </div>
        </Card>
      </div>

      <Card className="mt-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-black text-ink"><Sparkles size={18} className="text-accent" />{t(L('Upcoming unlocks', 'المكافآت القادمة'))}</h2>
          <Badge tone="neutral">{t(L('Preview · lock · progress', 'معاينة · قفل · تقدّم'))}</Badge>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('Every item shows its exact requirement and your live progress. Locked items are previews only; owned items stay yours forever.', 'كل حاجة بتوضح شرطها بالظبط وتقدّمك الحالي. المقفول معاينة بس؛ والمفتوح بيفضل بتاعك للأبد.'))}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {upcoming.length ? upcoming.map(itemCard) : <p className="text-sm text-muted">{t(L('No timed rewards left to unlock.', 'مفيش مكافآت بالساعات فاضلة.'))}</p>}
        </div>
        {lockedSpecial && (
          <div className="mt-4">
            <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-accent">{t(L('Special achievement reward', 'مكافأة إنجاز خاصة'))}</p>
            {itemCard(lockedSpecial)}
          </div>
        )}
      </Card>

      {authoritative && (
        <p className="mt-2 text-[10px] leading-relaxed text-muted">
          {t(L('Server totals count completed sessions only — never cancelled, duplicate or invalid timers.', 'إجماليات الخادم بتحسب الجلسات المكتملة بس — مش المؤقتات الملغية أو المكررة أو غير الصحيحة.'))}
        </p>
      )}

      {completed.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title={t(L('Your journey starts with one session', 'رحلتك بتبدأ بجلسة واحدة'))}
            body={t(L('Finish a real session and your first reward, achievements and charts will begin here. Nothing is invented or simulated.', 'خلّص جلسة حقيقية وأول مكافأة وإنجازات ورسوم بيانية هتبدأ تظهر هنا. مفيش حاجة بتتخترع أو بتتحاكى.'))}
            action={<Link to="/planner"><Badge tone="primary">{t(L('Plan a session', 'خطط لجلسة'))}</Badge></Link>}
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-black text-ink"><ChartNoAxesCombined size={18} className="text-primary" />{t(L('Study minutes this week', 'دقائق المذاكرة الأسبوع ده'))}</h2>
            <div className="mt-4 h-64 w-full" role="img" aria-label={t(L('Bar chart of study minutes over the last seven days', 'رسم بياني لدقائق المذاكرة آخر ٧ أيام'))}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.daily} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--fb-line))" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'rgb(var(--fb-muted))' }} />
                  <YAxis domain={[0, maxDaily]} tick={{ fontSize: 11, fill: 'rgb(var(--fb-muted))' }} />
                  <Tooltip cursor={{ fill: 'rgb(var(--fb-primary) / .08)' }} contentStyle={{ borderRadius: 14, border: '1px solid rgb(var(--fb-line))', background: 'rgb(var(--fb-surface))' }} />
                  <Bar dataKey="minutes" name={t(L('Minutes', 'دقائق'))} fill="rgb(var(--fb-primary))" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-black text-ink"><Target size={18} className="text-accent" />{t(L('Activity labels', 'تصنيف النشاط'))}</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">{t(L('Only observable labels. Unknown means we had no clear evidence — never a negative judgement.', 'تصنيفات ملحوظة بس. «مش معروف» معناها مفيش دليل واضح — مش حكم سلبي.'))}</p>
            <div className="mt-3 h-56 w-full" role="img" aria-label={t(L('Pie chart of activity classifications', 'رسم دائري لتصنيفات النشاط'))}>
              {stats.kinds.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={stats.kinds} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3} label>
                      {stats.kinds.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid rgb(var(--fb-line))', background: 'rgb(var(--fb-surface))' }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="text-sm text-muted">{t(L('No activity labels yet.', 'مفيش تصنيفات نشاط لسه.'))}</p>}
            </div>
          </Card>

          {stats.modes.length > 0 && (
            <Card className="p-5 lg:col-span-2">
              <h2 className="text-base font-black text-ink">{t(L('Time by study mode', 'الوقت حسب نوع المذاكرة'))}</h2>
              <div className="mt-4 space-y-3">
                {stats.modes.map((mode) => (
                  <div key={mode.name}>
                    <ProgressBar value={mode.minutes} max={Math.max(1, stats.totalMs / 60000)} label={`${mode.name} · ${mode.minutes} ${t(L('min', 'دقيقة'))}`} />
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {recent.length > 0 && (
        <Card className="mt-6 p-5">
          <h2 className="text-base font-black text-ink">{t(L('Recent sessions', 'آخر الجلسات'))}</h2>
          <div className="mt-4 space-y-2">
            {recent.map((session) => {
              const minutes = Math.max(0, (session.actualEnd ?? session.plannedEnd ?? session.plannedStart) - (session.actualStart ?? session.plannedStart)) / 60000;
              return (
                <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-ink">{session.subject}</p>
                    <p className="text-[11px] text-muted">{formatDate(session.actualStart ?? session.plannedStart, lang)} · {t(modeLabels[session.studyMode])} · {t(statusLabels[session.status])}{session.extensionMinutes > 0 ? ` · +${session.extensionMinutes} ${t(L('min', 'دقيقة'))}` : ''}</p>
                  </div>
                  <Badge tone="primary">{Math.round(minutes)} {t(L('min', 'دقيقة'))}</Badge>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-[10px] leading-relaxed text-muted">{t(common.demoHint)}</p>
        </Card>
      )}
    </div>
  );
}

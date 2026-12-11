import { useCallback, useEffect, useState } from 'react';
import { Activity, Check, Clock3, Gift, PackageCheck, ShieldCheck, UsersRound, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader } from '../components/ui';
import { useApp } from '../state/AppContext';
import { api, type AdminOverview, type RewardAction, type RewardSuggestion } from '../lib/api';
import { formatClock } from '../lib/utils';
import type { Localized } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });

const rewardStatus: Record<RewardAction['status'], Localized> = {
  pending: L('Pending', 'معلّق'),
  approved: L('Approved', 'موافق عليه'),
  rejected: L('Rejected', 'مرفوض'),
  postponed: L('Postponed', 'مؤجّل'),
  delivered: L('Delivered', 'اتسلّم'),
};

export function AdminPage() {
  const { t, lang, role, authReady } = useApp();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [suggestions, setSuggestions] = useState<RewardSuggestion[]>([]);
  const [history, setHistory] = useState<RewardAction[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [overviewResult, rewardsResult] = await Promise.all([api.adminOverview(), api.adminRewards()]);
    if (!overviewResult.ok) { setError(overviewResult.error ?? 'Could not load the dashboard.'); return; }
    setOverview(overviewResult.data ?? null);
    if (rewardsResult.ok && rewardsResult.data) {
      setSuggestions(rewardsResult.data.suggestions);
      setHistory(rewardsResult.data.history);
    }
  }, []);

  useEffect(() => { if (role === 'admin') void load(); }, [role, load]);

  const decide = async (userId: string, status: 'approved' | 'rejected' | 'postponed') => {
    // Suggestions are generated from the last three months of legitimate data;
    // every decision is recorded by the server.
    let id = history.find((h) => h.user_id === userId && h.status === 'pending')?.id;
    if (!id) {
      const created = await api.createRewardSuggestion(userId);
      if (!created.ok) { setError(created.error ?? 'Could not create the suggestion.'); return; }
      const rewards = await api.adminRewards();
      id = rewards.data?.history.find((h) => h.user_id === userId && h.status === 'pending')?.id;
    }
    if (!id) { setError('Could not find a pending suggestion to decide.'); return; }
    const result = await api.decideReward(id, status);
    if (!result.ok) { setError(result.error ?? 'Could not record that decision.'); return; }
    await load();
  };

  const deliver = async (row: RewardAction) => {
    // Delivery is a real administrative action, never automatic and never a promise.
    const note = window.prompt(t(L('Delivery note (optional):', 'ملاحظة التسليم (اختياري):')), row.delivery_note || '') ?? '';
    const result = await api.deliverReward(row.id, note.trim());
    if (!result.ok) { setError(result.error ?? t(L('Could not record delivery.', 'مقدرناش نسجّل التسليم.'))); return; }
    await load();
  };

  if (!authReady) {
    return <div className="grid min-h-[50vh] place-items-center text-sm font-bold text-muted">{t('Checking your permissions…')}</div>;
  }

  if (role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <ShieldCheck size={44} className="mx-auto text-danger" />
        <h1 className="mt-4 text-2xl font-black text-ink">{t('Administrator access required')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t('This area is restricted by the server. Your role is checked on every request, not by hiding this page.')}</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow={t('Server-verified administration')}
        title={t('Admin dashboard')}
        subtitle={t('Platform activity and reward suggestions from real completed sessions. No camera feeds, notes or private messages are shown.')}
        action={<Badge tone="primary" icon={<ShieldCheck size={13} />}>{t('Verified admin')}</Badge>}
      />
      {error && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 p-3 text-sm font-semibold text-danger">{error}</p>}

      {!overview ? (
        <EmptyState title={t('Loading dashboard…')} body={t('Fetching server-side activity.')} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              [t('Accounts'), overview.stats.users, UsersRound],
              [t('Active rooms'), overview.stats.activeRooms, Activity],
              [t('People in rooms'), overview.stats.activeUsers, UsersRound],
              [t('Completed plans'), overview.stats.completedSessions, Check],
              [t('Flagged messages'), overview.stats.flaggedMessages, ShieldCheck],
            ].map(([label, value, Icon]) => {
              const C = Icon as typeof UsersRound;
              return (
                <Card key={String(label)} className="p-4">
                  <C size={18} className="text-primary" />
                  <p className="mt-3 text-2xl font-black text-ink">{String(value)}</p>
                  <p className="text-[11px] font-bold text-muted">{String(label)}</p>
                </Card>
              );
            })}
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="flex items-center gap-2 text-base font-black text-ink"><Activity size={18} className="text-primary" />{t('Active rooms')}</h2>
              {overview.activeRooms.length === 0 ? <p className="mt-3 text-sm text-muted">{t('No rooms are open right now.')}</p> : (
                <div className="mt-3 space-y-2">
                  {overview.activeRooms.map((room) => (
                    <div key={room.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3 text-sm">
                      <span className="font-bold text-ink">{room.subject}</span>
                      <span className="text-xs text-muted">{room.participants}/{room.capacity} · {formatClock(room.created_at, lang)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="flex items-center gap-2 text-base font-black text-ink"><Clock3 size={18} className="text-accent" />{t('Recent joins & leaves')}</h2>
              {overview.events.length === 0 ? <p className="mt-3 text-sm text-muted">{t('No room activity yet.')}</p> : (
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                  {overview.events.map((event, index) => (
                    <div key={`${event.at}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-2.5 text-xs">
                      <span className="font-bold text-ink">{event.display_name} · {event.type === 'join' ? t('joined') : t('left')}</span>
                      <span className="text-muted">{formatClock(event.at, lang)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card className="mt-5 p-5">
            <h2 className="flex items-center gap-2 text-base font-black text-ink"><Gift size={18} className="text-accent" />{t('Reward suggestions · last 3 months')}</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">{t('Suggestions come from completed planned sessions, consistency and realistic goals. The buddy never promises or grants rewards — only you decide.')}</p>
            {suggestions.length === 0 ? <p className="mt-4 text-sm text-muted">{t('No one meets the suggestion threshold yet.')}</p> : (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {suggestions.map((s) => (
                  <div key={s.userId} className="rounded-2xl border border-line bg-surface-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-black text-ink">{s.displayName}</p>
                      <Badge tone="info">{s.reward}</Badge>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{s.reason}</p>
                    <p className="mt-2 text-[11px] font-bold text-primary">{s.completed} {t('completed plans')} · {s.activeDays} {t('active days')} · {s.score} {t('points')}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" icon={<Check size={14} />} onClick={() => void decide(s.userId, 'approved')}>{t('Approve')}</Button>
                      <Button size="sm" variant="secondary" icon={<Clock3 size={14} />} onClick={() => void decide(s.userId, 'postponed')}>{t('Postpone')}</Button>
                      <Button size="sm" variant="ghost" icon={<X size={14} />} onClick={() => void decide(s.userId, 'rejected')}>{t('Reject')}</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {history.length > 0 && (
            <Card className="mt-5 p-5">
              <h2 className="text-base font-black text-ink">{t(L('Decision & delivery history', 'سجل القرارات والتسليم'))}</h2>
              <div className="mt-3 space-y-2">
                {history.slice(0, 30).map((h) => (
                  <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-2 p-3 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-ink">{h.display_name} · {h.reward}</span>
                      <p className="mt-0.5 text-[10px] text-muted">
                        {t(rewardStatus[h.status])} · {h.decided_at ? formatClock(h.decided_at, lang) : '—'}
                        {h.delivered_at ? ` · ${t(L('delivered', 'اتسلّم'))} ${formatClock(h.delivered_at, lang)}` : ''}
                      </p>
                      {h.delivery_note && <p className="mt-1 break-words text-[10px] text-ink/70">{h.delivery_note}</p>}
                    </div>
                    {h.status === 'approved' && (
                      <Button size="sm" variant="soft" icon={<PackageCheck size={14} />} onClick={() => void deliver(h)}>{t(L('Delivered', 'اتسلّم'))}</Button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

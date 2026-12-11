import { useEffect, useState } from 'react';
import { Clock3, Sparkles, Timer, Trophy } from 'lucide-react';
import { Badge, Card, EmptyState, PageHeader } from '../components/ui';
import { BuddyMascot } from '../components/BuddyMascot';
import { PixelCharacterArt } from '../components/pixel/PixelArt';
import { useApp } from '../state/AppContext';
import { api, type LeaderboardEntry } from '../lib/api';
import { normalizeAnimal } from '../data/personalization';
import type { Localized } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });

function durationLabel(minutes: number): Localized {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  if (hours === 0) return L(`${rest} min`, `${rest} د`);
  return L(`${hours}h ${String(rest).padStart(2, '0')}m`, `${hours} س ${String(rest).padStart(2, '0')} د`);
}

/** Picture first, then the owner's Pixel Art character, then their companion. */
function Portrait({ entry }: { entry: LeaderboardEntry }) {
  if (entry.picture) {
    return <img src={entry.picture} alt="" className="h-12 w-12 shrink-0 rounded-2xl object-cover" />;
  }
  if (entry.character) {
    return (
      <div dir="ltr" className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-primary/10">
        <PixelCharacterArt character={entry.character} size={48} />
      </div>
    );
  }
  return <BuddyMascot animal={normalizeAnimal(entry.animal)} mood="happy" size={48} label="" />;
}

export function LeaderboardPage() {
  const { t } = useApp();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void api.leaderboard().then((result) => {
      if (!active) return;
      setEntries(result.ok && result.data ? result.data.entries : []);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow={t(L('Real study, real people', 'مذاكرة حقيقية وأشخاص حقيقيين'))}
        title={t(L('Study leaderboard', 'لوحة ترتيب المذاكرة'))}
        subtitle={t(L('Ranked by total completed study hours. Only genuinely completed sessions count — breaks, abandoned plans and duplicate retries are excluded. Ties go to the longest single session, then the display name.', 'الترتيب بإجمالي ساعات المذاكرة المكتملة. الجلسات المكتملة بجد بس اللي بتتحسب — الراحات والخطط المتروكة والتكرار مش بيتحسبوا. لو اتساوى وقتين، الأطول في جلسة واحدة يتقدّم، وبعدها الاسم.'))}
        action={<Badge tone="primary" icon={<Sparkles size={13} />}>{t(L('No private details', 'من غير تفاصيل خاصة'))}</Badge>}
      />

      <div className="grid gap-5 lg:grid-cols-[1.5fr_0.8fr]">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-base font-black text-ink">
            <Trophy size={18} className="text-primary" />{t(L('People', 'الأشخاص'))}
          </h2>
          {loading ? (
            <p className="mt-6 text-center text-sm text-muted">{t(L('Loading leaderboard…', 'جاري تحميل الترتيب…'))}</p>
          ) : entries.length === 0 ? (
            <EmptyState
              title={t(L('No completed study yet', 'لسه مفيش مذاكرة مكتملة'))}
              body={t(L('Finish a planned session and you will appear here. Rest days are always fine.', 'خلّص جلسة مخططة وهتظهر هنا. أيام الراحة عادية جدًا.'))}
            />
          ) : (
            <div className="mt-4 space-y-2">
              {entries.map((entry) => (
                <div
                  key={entry.userId}
                  className={`flex flex-wrap items-center gap-3 rounded-2xl p-3 ${entry.rank === 1 ? 'bg-primary/12' : 'bg-surface-2'}`}
                >
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black ${entry.rank === 1 ? 'bg-primary text-primary-ink' : 'bg-surface text-ink'}`}>
                    {entry.rank}
                  </span>
                  <Portrait entry={entry} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-black text-ink">{entry.displayName}</p>
                    <p className="text-[11px] text-muted">{t(L('Completed study time', 'وقت مذاكرة مكتمل'))}</p>
                  </div>
                  <div className="text-end">
                    <p className="flex items-center justify-end gap-1 text-base font-black text-ink">
                      <Clock3 size={15} className="text-primary" />{t(durationLabel(entry.totalMinutes))}
                    </p>
                    <p className="text-[11px] text-muted">{t(L('total hours', 'إجمالي الساعات'))}</p>
                  </div>
                  <div className="rounded-xl bg-surface px-3 py-1.5 text-end">
                    <p className="flex items-center justify-end gap-1 text-xs font-black text-ink">
                      <Timer size={14} className="text-accent" />{t(durationLabel(entry.longestMinutes))}
                    </p>
                    <p className="text-[10px] text-muted">{t(L('longest session', 'أطول جلسة'))}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card tone="accent" className="p-5">
            <h3 className="text-base font-black text-ink">{t(L('What counts', 'إيه اللي بيتحسب'))}</h3>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
              <li>• {t(L('Only sessions the server marked fully completed.', 'الجلسات اللي الخادم اعتبرها مكتملة بالكامل بس.'))}</li>
              <li>• {t(L('Breaks are removed from study time.', 'فترات الراحة بتتشال من وقت المذاكرة.'))}</li>
              <li>• {t(L('Abandoned, cancelled and partial sessions never count.', 'الجلسات المتروكة أو الملغية أو الناقصة مبتتحسبش أبدًا.'))}</li>
              <li>• {t(L('A repeated session is counted once.', 'الجلسة المكررة بتتحسب مرة واحدة.'))}</li>
            </ul>
          </Card>
          <Card tone="soft" className="p-5">
            <h3 className="text-base font-black text-ink">{t(L('Tie-break', 'كسر التعادل'))}</h3>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              {t(L('Same completed hours? The longer single completed session ranks first. If both match, the display name decides.', 'نفس الساعات المكتملة؟ صاحب أطول جلسة مكتملة يتقدّم. ولو الاتنين اتساووا، الاسم المعروض هو اللي يحدد.'))}
            </p>
          </Card>
          <Card tone="soft" className="p-5">
            <p className="text-xs leading-relaxed text-muted">
              {t(L('Private accounts only appear to themselves or accepted followers. Blocked accounts never appear. No bio, subject, notes, email or session details are shown.', 'الحسابات الخاصة بتظهر لصاحبها أو للمتابعين المقبولين بس. الحسابات المحظورة ما بتظهرش أبدًا. مفيش نبذة أو مادة أو ملاحظات أو إيميل أو تفاصيل جلسات.'))}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

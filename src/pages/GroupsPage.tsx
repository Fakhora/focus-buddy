import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, UserPlus, UsersRound } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select } from '../components/ui';
import { useApp } from '../state/AppContext';
import { api, type RoomSummary } from '../lib/api';
import { formatClock } from '../lib/utils';
import type { Localized } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });

/** Room list only. The actual room is a dedicated page at /groups/:roomId. */
export function GroupsPage() {
  const { state, t, lang, profile, activeSession } = useApp();
  const navigate = useNavigate();
  const [subject, setSubject] = useState(() => new URLSearchParams(window.location.search).get('subject') ?? activeSession?.subject ?? '');
  const [capacity, setCapacity] = useState(50);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [joinedId, setJoinedId] = useState<string | null>(() => profile?.userId ? window.sessionStorage.getItem(`fb_joined_room:${profile.userId}`) : null);

  const suggestions = useMemo(() => {
    const seen = new Set<string>();
    return state.sessions
      .filter((s) => s.userId === profile?.userId && s.subject.trim())
      .map((s) => s.subject)
      .filter((s) => { if (seen.has(s)) return false; seen.add(s); return true; })
      .slice(0, 6);
  }, [state.sessions, profile?.userId]);

  const loadRooms = useCallback(async () => {
    if (!subject.trim()) { setRooms([]); return; }
    const result = await api.rooms(subject.trim());
    if (result.ok) setRooms(result.data?.rooms ?? []);
    else setError(result.error ?? t(L('Could not load rooms.', 'مقدرناش نحمل الغرف.')));
  }, [subject, t]);

  useEffect(() => { void loadRooms(); }, [loadRooms]);

  const rememberAndOpen = (id: string, message: Localized) => {
    if (profile?.userId) window.sessionStorage.setItem(`fb_joined_room:${profile.userId}`, id);
    setJoinedId(id);
    setNotice(t(message));
    navigate(`/groups/${id}`);
  };

  const requestJoin = async (id: string) => {
    setBusy(true); setError('');
    const chosen = subject.trim();
    if (!chosen) { setError(t(L('Choose the subject you are studying first.', 'اختار المادة اللي بتذاكرها الأول.'))); setBusy(false); return; }
    await api.setStudySubject(chosen);
    const result = await api.requestRoomJoin(id, chosen);
    setBusy(false);
    if (!result.ok) { setError(result.error ?? t(L('Could not send your request.', 'مقدرناش نبعت طلبك.'))); return; }
    setNotice(t(L('Request sent. The room owner will approve or decline it.', 'اتبعت الطلب. صاحب الغرفة هيوافق أو يرفض.')));
  };

  const enterRoom = async (id: string) => {
    setBusy(true); setError('');
    const chosen = subject.trim();
    if (!chosen) { setError(t(L('Choose the subject you are studying first.', 'اختار المادة اللي بتذاكرها الأول.'))); setBusy(false); return; }
    await api.setStudySubject(chosen);
    const result = await api.joinRoom(id, chosen);
    setBusy(false);
    if (!result.ok) { setError(result.error ?? t(L('Could not join the room.', 'مقدرناش ندخل الغرفة.'))); return; }
    rememberAndOpen(id, L('You joined the room. Your timer and notes stayed exactly where they were.', 'دخلت الغرفة. المؤقت والملاحظات بتاعتك فضلوا زي ما كانوا.'));
  };

  const createRoom = async () => {
    setBusy(true); setError('');
    const chosen = subject.trim();
    if (!chosen) { setError(t(L('Choose a subject for the room.', 'اختار مادة للغرفة.'))); setBusy(false); return; }
    await api.setStudySubject(chosen);
    const result = await api.createRoom(chosen, capacity, visibility);
    setBusy(false);
    if (!result.ok || !result.data) { setError(result.error ?? t(L('Could not create the room.', 'مقدرناش نعمل الغرفة.'))); return; }
    rememberAndOpen(result.data.room.id, L('Room created. You are the room owner.', 'الغرفة اتعملت. إنت صاحب الغرفة.'));
  };

  return (
    <div>
      <PageHeader
        eyebrow={t(L('Study with people on the same topic', 'ذاكر مع ناس بتدرس نفس المادة'))}
        title={t('Group study rooms')}
        subtitle={t(L('Rooms are only visible for your chosen subject. Chat and individual timers stay private; screen sharing is optional, group-only and never recorded.', 'الغرف بتظهر لمادة اختيارك بس. الشات والمؤقتات الفردية خاصة؛ مشاركة الشاشة اختيارية وداخل المجموعة بس ومش بتتسجل.'))}
        action={<Badge tone="primary" icon={<UsersRound size={13} />}>{t('Rooms up to 200 people')}</Badge>}
      />

      <Card className="mb-5 p-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
          <Field label={t('Your subject right now')} hint={t('You can only enter rooms for this subject. Change it any time.')}>
            <Input list="subject-suggestions" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t('e.g. Organic Chemistry')} maxLength={80} />
            <datalist id="subject-suggestions">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label={t('Room size')}>
            <Select value={capacity} onChange={(e) => setCapacity(Number(e.target.value))}>
              {[10, 25, 50, 100, 200].map((n) => <option key={n} value={n}>{n} {t('people')}</option>)}
            </Select>
          </Field>
          <Field label={t(L('Visibility', 'الظهور'))} hint={t(L('Private rooms cannot be found by ID or subject; only invited members can enter.', 'الغرف الخاصة مفيش حد يلاقيها بالـ ID أو المادة؛ المدعوين بس اللي بيدخلوا.'))}>
            <Select value={visibility} onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}>
              <option value="public">{t(L('Public', 'عامة'))}</option>
              <option value="private">{t(L('Private · invite only', 'خاصة · بالدعوة بس'))}</option>
            </Select>
          </Field>
          <Button onClick={() => void createRoom()} disabled={busy} icon={<Plus size={16} />}>{t('Create room')}</Button>
        </div>
        {suggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-muted">{t(L('Previously studied (optional):', 'ذاكرتها قبل كده (اختياري):'))}</span>
            {suggestions.map((s) => <button key={s} onClick={() => setSubject(s)} className="rounded-full border border-line bg-surface-2 px-3 py-1 text-[11px] font-bold text-ink hover:border-primary">{s}</button>)}
          </div>
        )}
      </Card>

      {error && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 p-3 text-sm font-semibold text-danger">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-2xl bg-primary/10 p-3 text-sm font-semibold text-primary">{notice}</p>}

      <Card className="p-5">
        <h2 className="flex items-center gap-2 text-base font-black text-ink"><UsersRound size={18} className="text-primary" />{subject ? `${t('Rooms for')} ${subject}` : t('Choose a subject to see rooms')}</h2>
        {!subject.trim() ? (
          <p className="mt-4 text-sm text-muted">{t('Nothing is shown until you choose a subject. Your private study room is unaffected.')}</p>
        ) : rooms.length === 0 ? (
          <div className="mt-4"><EmptyState title={t(L('لسه مفيش رومات متاحة، ابدأ روم جديد!', 'لسه مفيش رومات متاحة، ابدأ روم جديد!'))} body={t(L('Your own room will appear here for this subject.', 'هتظهر هنا غرفتك لهذه المادة.'))} /></div>
        ) : (
          <div className="mt-4 space-y-2">
            {rooms.map((room) => (
              <div key={room.id} className={`rounded-2xl p-3 ${joinedId === room.id ? 'bg-primary/12' : 'bg-surface-2'}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-ink">{room.subject} {room.visibility === 'private' && <Badge tone="info">{t(L('Private', 'خاصة'))}</Badge>}</p>
                    <p className="text-[11px] text-muted">{t('Started')} {formatClock(room.created_at, lang)} · {room.participants}/{room.capacity} {t('people')}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-1.5">
                    {joinedId === room.id ? (
                      <Button size="sm" icon={<ArrowRight size={13} />} onClick={() => navigate(`/groups/${room.id}`)}>{t(L('Open room', 'افتح الغرفة'))}</Button>
                    ) : (
                      <>
                        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void requestJoin(room.id)} icon={<UserPlus size={13} />}>{t(L('Request', 'اطلب'))}</Button>
                        <Button size="sm" disabled={busy} onClick={() => void enterRoom(room.id)}>{t('Join')}</Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Ban, Bell, BellOff, Check, Eye, LogOut, MonitorUp, Send, ShieldAlert, Square,
  UserPlus, UsersRound, Volume2, VolumeX, X,
} from 'lucide-react';
import { Badge, Button, Card, Dialog, EmptyState, Input, PageHeader } from '../components/ui';
import { BuddyMascot } from '../components/BuddyMascot';
import { PixelCharacterArt, PixelWorldArt } from '../components/pixel/PixelArt';
import { useScreenShare } from '../components/screen/useScreenShare';
import { useApp } from '../state/AppContext';
import {
  api, subscribeToRoom, type ChatMessage, type RoomDetails, type RoomJoinRequest,
} from '../lib/api';
import { formatClock, uid } from '../lib/utils';
import type { Localized } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });
const joinedKey = (userId?: string) => `fb_joined_room:${userId ?? 'guest'}`;

/** Dedicated group room: title, members, animal avatars, chat, sharing and leave. */
export function GroupRoomPage() {
  const { roomId = '' } = useParams();
  const navigate = useNavigate();
  const { t, lang, profile } = useApp();
  const [details, setDetails] = useState<RoomDetails | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [quiet, setQuiet] = useState(false);
  const quietRef = useRef(false);
  const [muted, setMuted] = useState<string[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [joinRequests, setJoinRequests] = useState<RoomJoinRequest[]>([]);
  const [deciding, setDeciding] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const screen = useScreenShare(roomId || null, profile?.userId);
  // These callbacks are stable; depending on the whole screen object retriggers
  // room loading on every share-state change and can strand the room UI.
  const { restoreShare, handleScreenEvent, handleSignal } = screen;

  const loadRoom = useCallback(async () => {
    const [d, m, b, mu, s] = await Promise.all([
      api.roomDetails(roomId), api.messages(roomId), api.blocks(), api.roomMutes(roomId), api.screenShare(roomId),
    ]);
    if (d.ok && d.data) {
      setDetails(d.data);
      if (profile?.userId) window.sessionStorage.setItem(joinedKey(profile.userId), roomId);
      if (s.ok && s.data?.share) void restoreShare();
      if (d.data.room.host_id === profile?.userId) {
        const requests = await api.roomJoinRequests(roomId);
        if (requests.ok && requests.data) setJoinRequests(requests.data.requests);
      } else setJoinRequests([]);
    } else {
      setDetails(null);
      setError(d.error || t(L('You are not a member of this room.', 'إنت مش عضو في الغرفة دي.')));
    }
    if (m.ok && m.data) setMessages(m.data.messages);
    if (b.ok && b.data) setBlocked(b.data.blocked);
    if (mu.ok && mu.data) setMuted(mu.data.muted);
    setLoading(false);
  }, [roomId, profile?.userId, t, restoreShare]);

  useEffect(() => { setLoading(true); void loadRoom(); }, [loadRoom]);

  // Presence is a real heartbeat, never a count derived from all historical
  // members. Refresh it when the tab returns and while the room stays open.
  const refreshPresence = useCallback(async () => {
    const result = await api.roomPresence(roomId);
    if (!result.ok || !result.data) return;
    setDetails((prev) => prev ? { ...prev, present: result.data!.present } : prev);
  }, [roomId]);

  useEffect(() => {
    if (!roomId || !details) return;
    void api.pingPresence(roomId);
    const timer = window.setInterval(() => { void api.pingPresence(roomId); void refreshPresence(); }, 45_000);
    const onVisible = () => { if (!document.hidden) { void api.pingPresence(roomId); void refreshPresence(); } };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [roomId, details?.room.id, refreshPresence]);

  useEffect(() => {
    if (!roomId) return;
    const unsubscribe = subscribeToRoom(
      roomId,
      (message) => setMessages((prev) => prev.some((m) => m.id === message.id) ? prev : [...prev, message]),
      (event) => {
        void api.roomDetails(roomId).then((res) => { if (res.ok && res.data) setDetails(res.data); });
        void refreshPresence();
        if (!quietRef.current && (event.type === 'join' || event.type === 'leave')) {
          setNotice(t(L(`${event.displayName} ${event.type === 'join' ? 'joined' : 'left'} the room.`, `${event.displayName} ${event.type === 'join' ? 'انضم لـ' : 'غادر'} الغرفة.`)));
        }
      },
      (event) => {
        handleScreenEvent(event);
        if (!quietRef.current) setNotice(event.type === 'start'
          ? t(L(`${event.displayName} started sharing their screen.`, `${event.displayName} بدأ مشاركة شاشته.`))
          : t(L('Screen sharing stopped.', 'مشاركة الشاشة وقفت.')));
      },
      (signal) => { void handleSignal(signal); },
    );
    return unsubscribe;
  }, [roomId, t, handleScreenEvent, handleSignal, refreshPresence]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);

  const isOwner = details?.room.host_id === profile?.userId;
  const participants = details?.participants ?? [];
  const present = details?.present ?? [];
  const pendingRequests = joinRequests.filter((r) => r.status === 'pending');

  const decideRequest = async (requestId: number, decision: 'approve' | 'decline') => {
    setDeciding(requestId);
    const result = await api.decideRoomJoin(roomId, requestId, decision);
    if (!result.ok) setError(result.error ?? t(L('Could not record that decision.', 'مقدرناش نسجّل القرار.')));
    else setNotice(t(L(`Request ${decision === 'approve' ? 'approved' : 'declined'}.`, `اتّخذ القرار: ${decision === 'approve' ? 'موافقة' : 'رفض'}.`)));
    const requests = await api.roomJoinRequests(roomId);
    if (requests.ok && requests.data) setJoinRequests(requests.data.requests);
    setDeciding(null);
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const body = draft.trim();
    const clientMessageId = uid('msg');
    setDraft('');
    const result = await api.sendMessage(roomId, body, clientMessageId);
    if (!result.ok) { setError(result.error ?? t(L('Message was not sent.', 'الرسالة اتبعتتش.'))); return; }
    // The SSE feed and this response can race; de-duplicate by server message id.
    if (result.data?.message) {
      setMessages((prev) => prev.some((m) => m.id === result.data!.message.id)
        ? prev : [...prev, result.data!.message]);
    }
  };

  const reloadMessages = useCallback(async () => {
    const result = await api.messages(roomId);
    if (result.ok && result.data) setMessages(result.data.messages);
  }, [roomId]);

  const report = async (message: ChatMessage) => {
    const reason = window.prompt(t(L('Why are you reporting this message?', 'ليه بتبلّغ عن الرسالة دي؟')), t(L('Unkind or spam', 'رسالة غير لطيفة أو سبام'))) || t(L('Inappropriate', 'غير لائق'));
    const result = await api.reportMessage(message.id, reason);
    setNotice(result.ok
      ? t(L('Thanks — the report was sent to the administrator.', 'شكرًا — البلاغ اتبعت للمدير.'))
      : t(L('Could not send the report.', 'مقدرناش نبعت البلاغ.')));
  };
  const block = async (message: ChatMessage) => {
    const result = await api.blockUser(message.user_id);
    if (result.ok) {
      setBlocked((prev) => [...new Set([...prev, message.user_id])]);
      setNotice(t(L('That person’s messages are now hidden for you.', 'رسائل الشخص ده مخفية عنك دلوقتي.')));
    }
  };
  const mute = async (message: ChatMessage) => {
    const result = await api.muteUser(roomId, message.user_id);
    if (result.ok) {
      setMuted((prev) => [...new Set([...prev, message.user_id])]);
      setNotice(t(L('Muted in this room only. You can unmute at any time.', 'اتكتم في الغرفة دي بس. تقدر تفك الكتم في أي وقت.')));
    }
  };
  const unmuteAll = async () => {
    await Promise.all(muted.map((id) => api.unmuteUser(roomId, id)));
    setMuted([]);
    await reloadMessages();
  };
  const unblock = async (id: string) => {
    const result = await api.unblockUser(id);
    if (result.ok) {
      setBlocked((prev) => prev.filter((item) => item !== id));
      await reloadMessages();
    }
  };

  const leave = async () => {
    await screen.stopSharing();
    await api.leaveRoom(roomId);
    if (profile?.userId) window.sessionStorage.removeItem(joinedKey(profile.userId));
    navigate('/groups');
  };

  const visibleMessages = useMemo(() => messages.filter((m) => !blocked.includes(m.user_id) && !muted.includes(m.user_id)), [messages, blocked, muted]);
  const localizedScreenError = (() => {
    switch (screen.error) {
      case 'Screen sharing is not available in this browser.': return t(L('Screen sharing is not available in this browser.', 'مشاركة الشاشة مش متاحة في المتصفح ده.'));
      case 'Screen sharing was cancelled or permission was denied.': return t(L('Screen sharing was cancelled or permission was denied.', 'مشاركة الشاشة اتلغت أو الإذن اترفض.'));
      case 'Could not start screen sharing.': return t(L('Could not start screen sharing.', 'مقدرناش نبدأ مشاركة الشاشة.'));
      case 'Could not deliver a signaling message.': return t(L('Could not deliver a signaling message.', 'مقدرناش نبعت إشارة المشاركة.'));
      case 'Could not view the shared screen.': return t(L('Could not view the shared screen.', 'مقدرناش نشوف الشاشة المشتركة.'));
      default: return screen.error;
    }
  })();

  if (loading) return <p className="py-16 text-center text-sm font-bold text-muted">{t(L('Opening room…', 'جاري فتح الغرفة…'))}</p>;

  if (!details) {
    return (
      <div>
        <PageHeader eyebrow={t('Study groups')} title={t(L('Room unavailable', 'الغرفة مش متاحة'))} />
        <Card className="p-6">
          <p role="alert" className="text-sm font-semibold text-danger">{error || t(L('You are not a member of this room.', 'إنت مش عضو في الغرفة دي.'))}</p>
          <p className="mt-3 text-sm leading-relaxed text-muted">{t(L('Join from the room list first. Your study timer is unaffected.', 'انضم من قائمة الغرف الأول. المؤقت بتاعك مش هيتأثر.'))}</p>
          <Button className="mt-4" onClick={() => navigate('/groups')}>{t(L('Back to rooms', 'ارجع للغرف'))}</Button>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow={t(L('Group study room', 'غرفة مذاكرة جماعية'))}
        title={details.room.subject}
        subtitle={t(L('Shared chat and optional screen share. Your timer, notes, camera and profile details stay private.', 'شات مشترك ومشاركة شاشة اختيارية. المؤقت والملاحظات والكاميرا وتفاصيل بروفايلك بتفضل خاصة.'))}
        action={<div className="flex flex-wrap gap-2">
          <Badge tone="success" icon={<UsersRound size={13} />}>{present.length} {t('here now')}</Badge>
          <Badge tone={isOwner ? 'primary' : 'neutral'}>{isOwner ? t(L('Room owner', 'صاحب الغرفة')) : t(L('Member', 'عضو'))}</Badge>
        </div>}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-4 py-3">
        <p className="text-xs font-bold text-muted">
          {t('Started')}: {formatClock(details.room.created_at, lang)} · {t(L('Status: connected to the room. Leaving keeps you signed in.', 'الحالة: متصل بالغرفة. الخروج مش بيخليك تخرج من حسابك.'))}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" icon={quiet ? <Bell size={14} /> : <BellOff size={14} />} aria-pressed={quiet} onClick={() => {
            const next = !quiet; quietRef.current = next; setQuiet(next);
            setNotice(next ? t(L('Join and leave updates are now quiet.', 'تنبيهات الدخول والخروج اتكتمت.')) : t(L('Join and leave updates are back on.', 'تنبيهات الدخول والخروج رجعت.')));
          }}>{quiet ? t('Show join updates') : t('Quiet')}</Button>
          <Button size="sm" variant="danger" icon={<LogOut size={14} />} onClick={() => void leave()}>{t('Leave room')}</Button>
        </div>
      </div>

      {error && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 p-3 text-sm font-semibold text-danger">{error}</p>}
      {notice && <p role="status" aria-live="polite" className="mb-4 rounded-2xl bg-primary/10 p-3 text-sm font-semibold text-primary">{notice}</p>}
      {localizedScreenError && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 p-3 text-sm font-semibold text-danger">{localizedScreenError}</p>}

      <div className="grid gap-5 lg:grid-cols-[0.85fr_1.5fr]">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-black text-ink"><UsersRound size={18} className="text-primary" />{t(L('People in this room', 'الأشخاص في الغرفة'))}</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {participants.map((p) => (
                <div key={p.user_id} className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface-2 p-3 text-center">
                  <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-full border-2 border-surface bg-primary/10 shadow-soft">
                    {p.character
                      ? <PixelCharacterArt character={p.character} size={46} />
                      : <BuddyMascot animal={p.animal} mood="happy" size={46} label="" />}
                  </span>
                  {p.world && <div dir="ltr" className="w-full overflow-hidden rounded-lg bg-surface"><PixelWorldArt world={p.world} animal={p.animal} size={90} /></div>}
                  <span className="max-w-full truncate text-[11px] font-black text-ink">{p.display_name}</span>
                  {present.some((u) => u.user_id === p.user_id) && <span className="text-[10px] font-bold text-success">{t(L('here now', 'موجود دلوقتي'))}</span>}
                  {p.user_id === profile?.userId && <span className="text-[10px] font-bold text-primary">{t(L('you', 'إنت'))}</span>}
                  {p.user_id === details.room.host_id && <span className="text-[10px] font-bold text-accent">{t(L('owner', 'صاحب الغرفة'))}</span>}
                </div>
              ))}
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-muted">{t(L('Only opted-in display details are shared: name, animal and, if enabled, saved Pixel Art. Private profile fields, notes and camera state are never sent.', 'اللي بيتبعت بس التفاصيل اللي الشخص وافق عليها: الاسم والحيوان والـ Pixel Art المحفوظ لو مفعّل. بيانات البروفايل والملاحظات وحالة الكاميرا مش بتتبعت أبدًا.'))}</p>
          </Card>

          {isOwner && (
            <Card className="p-5">
              <h2 className="flex items-center gap-2 text-base font-black text-ink"><UserPlus size={18} className="text-accent" />{t(L('Join requests', 'طلبات الانضمام'))}</h2>
              {pendingRequests.length === 0 ? (
                <p className="mt-3 text-xs text-muted">{t(L('No pending requests. Only people studying this subject can request to join.', 'مفيش طلبات معلّقة. اللي بيدرس نفس المادة بس هو اللي يقدر يطلب.'))}</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {pendingRequests.map((request) => (
                    <div key={request.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-2 p-3 text-xs">
                      <span className="font-bold text-ink">{request.display_name} · {formatClock(request.created_at, lang)}</span>
                      <div className="flex gap-1.5">
                        <Button size="sm" icon={<Check size={13} />} disabled={deciding === request.id} onClick={() => void decideRequest(request.id, 'approve')}>{t(L('Approve', 'وافق'))}</Button>
                        <Button size="sm" variant="ghost" icon={<X size={13} />} disabled={deciding === request.id} onClick={() => void decideRequest(request.id, 'decline')}>{t(L('Decline', 'ارفض'))}</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-base font-black text-ink"><MonitorUp size={18} className="text-primary" />{t(L('Screen sharing', 'مشاركة الشاشة'))}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {screen.sharing ? (
                <Button size="sm" variant="danger" icon={<Square size={14} />} onClick={() => void screen.stopSharing()}>{t(L('Stop Sharing', 'إيقاف المشاركة'))}</Button>
              ) : (
                <Button size="sm" variant="secondary" icon={<MonitorUp size={14} />} onClick={screen.openWarning} disabled={!!screen.share && screen.share.ownerId !== profile?.userId}>
                  {t(L('Share Screen', 'مشاركة الشاشة'))}
                </Button>
              )}
              {screen.share && !screen.sharing && (
                screen.viewing
                  ? <Button size="sm" variant="ghost" onClick={screen.dismissView}>{t(L('Stop viewing', 'وقف المشاهدة'))}</Button>
                  : <Button size="sm" icon={<Eye size={14} />} onClick={() => void screen.viewShare()}>{t(L('View screen', 'شوف الشاشة'))}</Button>
              )}
            </div>
            {screen.share && (
              <div className="mt-3 overflow-hidden rounded-2xl border border-primary/30 bg-ink/5">
                <div className="flex items-center gap-2 bg-primary/10 px-3 py-2 text-xs font-black text-primary">
                  <Eye size={14} />
                  {screen.sharing
                    ? t(L('You are sharing your screen', 'إنت بتشارك شاشتك'))
                    : t(L(`${screen.share.displayName} is sharing their screen`, `${screen.share.displayName} بيشارك شاشته`))}
                </div>
                {screen.viewing && screen.remoteStream && (
                  <video autoPlay playsInline muted
                    ref={(el) => { if (el && el.srcObject !== screen.remoteStream) el.srcObject = screen.remoteStream; }}
                    className="block max-h-[320px] w-full bg-black object-contain"
                    aria-label={t(L('Shared screen', 'الشاشة المشتركة'))}
                  />
                )}
              </div>
            )}
            <p className="mt-3 text-[10px] leading-relaxed text-muted">{t(L('Group members only, off by default, never recorded or stored. Ends when you press Stop Sharing, leave the room or the browser ends capture.', 'لأعضاء الغرفة بس، مقفولة افتراضيًا، ومش بتتسجل أو تتخزّن. بتوقف لما تضغط إيقاف المشاركة أو تخرج من الغرفة أو المتصفح يوقف الالتقاط.'))}</p>
          </Card>
        </div>

        <Card className="flex min-h-[520px] flex-col p-5">
          <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
            <div>
              <h2 className="text-base font-black text-ink">{t(L('Room chat', 'شات الغرفة'))}</h2>
              <p className="text-[11px] text-muted">{t(L('Visible to current members only. Kept kind and on topic.', 'بيشوفه الأعضاء الحاليين بس. يفضي لطيف ومرتبط بالمادة.'))}</p>
            </div>
            <Badge tone="neutral">{visibleMessages.length}</Badge>
          </div>

          <div className="my-3 flex-1 space-y-2 overflow-y-auto" style={{ maxHeight: 480 }}>
            {visibleMessages.length === 0
              ? <EmptyState title={t(L('No messages yet', 'مفيش رسائل لسه'))} body={t('Say a friendly hello!')} />
              : visibleMessages.map((m) => (
                <div key={m.id} className="rounded-2xl bg-surface-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-black text-primary">{m.display_name}</p>
                    <p className="text-[10px] text-muted">{formatClock(m.at, lang)}</p>
                  </div>
                  <p className="mt-1 break-words text-sm text-ink">{m.body}</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-bold text-muted">
                    <button onClick={() => void report(m)} className="hover:text-danger"><ShieldAlert size={12} className="me-1 inline" />{t('Report')}</button>
                    <button onClick={() => void block(m)} className="hover:text-danger"><Ban size={12} className="me-1 inline" />{t('Block')}</button>
                    <button onClick={() => void mute(m)} className="hover:text-primary"><VolumeX size={12} className="me-1 inline" />{t('Mute')}</button>
                  </div>
                </div>
              ))}
            {muted.length > 0 && (
              <button onClick={() => void unmuteAll()} className="text-[11px] font-bold text-primary hover:underline"><Volume2 size={12} className="me-1 inline" />{t('Unmute everyone')}</button>
            )}
            {blocked.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
                <span>{t(L('Blocked:', 'محظورين:'))}</span>
                {blocked.map((id) => <button key={id} onClick={() => void unblock(id)} className="rounded-full bg-surface px-2 py-0.5 font-bold text-primary hover:underline">{t(L('unblock', 'إلغاء الحظر'))}</button>)}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={send} className="mt-auto flex gap-2">
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} placeholder={t('Write a kind, short message…')} aria-label={t('Message')} />
            <Button type="submit" disabled={!draft.trim()} icon={<Send size={16} />}>{t('Send')}</Button>
          </form>
          <p className="mt-2 text-[10px] leading-relaxed text-muted">{t('Keep it kind and relevant. Basic filtering, spam limits, reporting, blocking and muting are active. Personal notes are never shared.')}</p>
        </Card>
      </div>

      <Dialog
        open={screen.warningOpen}
        onClose={screen.closeWarning}
        title={t(L('Before you share your screen', 'قبل ما تشارك شاشتك'))}
        subtitle={t(L('Your browser will ask which screen, window or tab to share.', 'المتصفح هيسألك أي شاشة أو نافذة أو تبويب تشارك.'))}
        footer={<div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={screen.closeWarning}>{t(L('Not now', 'مش دلوقتي'))}</Button>
          <Button icon={<MonitorUp size={16} />} onClick={() => void screen.startSharing()}>{t(L('Choose screen and share', 'اختار الشاشة وابدأ'))}</Button>
        </div>}
      >
        <div className="space-y-3 text-sm leading-relaxed text-muted">
          <p className="rounded-2xl bg-warning/12 p-3 font-bold text-warning">{t(L('Close passwords, private messages, banking and any unrelated personal window before sharing.', 'اقفل كلمات المرور والرسائل الخاصة والبنوك وأي نافذة شخصية مش متعلقة قبل المشاركة.'))}</p>
          <p>{t(L('Only current members of this room can watch. Focus Buddy never records, stores or uploads the video, and nobody can control your mouse or keyboard.', 'أعضاء الغرفة الحاليين بس اللي يقدروا يشوفوا. فوكس بادي مش بيسجّل أو بيخزّن أو بيرفع الفيديو، وحدش يقدر يتحكم في الماوس أو الكيبورد.'))}</p>
          <p>{t(L('You must press Stop Sharing, switch tabs away, or close the picker to end it. Leaving the room stops it immediately.', 'لازم تضغط «إيقاف المشاركة» أو تبدّل التبويب أو تغلق اختيار الشاشة عشان توقفها. الخروج من الغرفة بيوقفها فورًا.'))}</p>
        </div>
      </Dialog>
    </div>
  );
}

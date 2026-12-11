import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Ban, Bell, Check, Eye, EyeOff, Search, Send, ShieldAlert,
  UserPlus, X,
} from 'lucide-react';
import {
  Badge, Button, Card, EmptyState, Field, Input, PageHeader, SettingRow,
} from '../components/ui';
import { api, type DirectMessage, type DmThread, type FriendRequest, type StudyInvite } from '../lib/api';
import { useApp } from '../state/AppContext';
import { common } from '../i18n';
import { formatClock } from '../lib/utils';
import type { AppNotification, SocialUser } from '../types';

type Tab = 'people' | 'friends' | 'dm' | 'invites' | 'notifications';
const L = (en: string, ar: string) => ({ en, ar });

export function CommunityPage() {
  const { t, lang, profile, settings, activeSession, dispatch } = useApp();
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab');
  const tab: Tab = ['people', 'friends', 'dm', 'invites', 'notifications'].includes(rawTab || '') ? rawTab as Tab : 'people';
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SocialUser[]>([]);
  const [friends, setFriends] = useState<SocialUser[]>([]);
  const [requests, setRequests] = useState<{ incoming: FriendRequest[]; outgoing: FriendRequest[] }>({ incoming: [], outgoing: [] });
  const [followRequests, setFollowRequests] = useState<{ incoming: FriendRequest[]; outgoing: FriendRequest[] }>({ incoming: [], outgoing: [] });
  const [threads, setThreads] = useState<DmThread[]>([]);
  const [peer, setPeer] = useState<string>(params.get('with') || '');
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [invites, setInvites] = useState<StudyInvite[]>([]);
  const [notes, setNotes] = useState<AppNotification[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setError('');
    const [friendData, followData, threadData, inviteData, noteData, blockData] = await Promise.all([
      api.friends(), api.followRequests(), api.dmThreads(), api.studyInvites(), api.notifications(), api.blocks(),
    ]);
    if (friendData.ok) setFriends(friendData.data!.friends);
    if (followData.ok) setFollowRequests(followData.data!);
    if (threadData.ok) setThreads(threadData.data!.threads);
    if (inviteData.ok) setInvites(inviteData.data!.invites);
    if (noteData.ok) setNotes(noteData.data!.notifications);
    if (blockData.ok) setBlocked(blockData.data!.blocked);
    const requestData = await api.friendRequests();
    if (requestData.ok) setRequests(requestData.data!);
    if (peer) {
      const dm = await api.directMessages(peer);
      if (dm.ok) setMessages(dm.data!.messages);
    }
  }, [peer]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const timer = window.setTimeout(async () => {
      const res = await api.searchUsers(query);
      if (res.ok) setResults(res.data!.users);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Minimal, opt-in presence. No notes, goals, camera state or session IDs leave the device.
  useEffect(() => {
    if (!profile || !settings?.onlineVisible || !activeSession || activeSession.status !== 'active') {
      void api.clearPresence();
      return;
    }
    const subject = settings.subjectVisibility ? activeSession.subject : '';
    const startedAt = settings.startTimeVisibility ? activeSession.actualStart ?? activeSession.plannedStart : 0;
    const publish = () => void api.setPresence(true, subject, startedAt);
    publish();
    const timer = window.setInterval(publish, 60_000);
    return () => { window.clearInterval(timer); void api.clearPresence(); };
  }, [profile?.userId, settings?.onlineVisible, settings?.subjectVisibility, settings?.startTimeVisibility, activeSession?.id, activeSession?.status]);

  const act = async (key: string, action: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(key);
    const result = await action();
    if (!result.ok) setError(result.error || t(L('That did not work. Please try again.', 'حصلت مشكلة. جرب تاني.')));
    setBusy('');
    void refresh();
  };

  const openDm = async (userId: string) => {
    setPeer(userId);
    setParams({ tab: 'dm', with: userId });
    const res = await api.directMessages(userId);
    if (res.ok) setMessages(res.data!.messages);
    else setError(res.error || '');
  };

  const toggleBlock = async (block: boolean) => {
    if (!peer) return;
    setBusy('block-peer');
    const res = block ? await api.blockUser(peer) : await api.unblockUser(peer);
    if (!res.ok) setError(res.error || t(L('That did not work. Please try again.', 'حصلت مشكلة. جرب تاني.')));
    else setBlocked((prev) => block ? [...new Set([...prev, peer])] : prev.filter((id) => id !== peer));
    setBusy('');
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'people', label: t(L('Discover', 'اكتشف')) },
    { id: 'friends', label: t(L('Friends', 'الأصدقاء')) },
    { id: 'dm', label: t(L('Messages', 'الرسائل')) },
    { id: 'invites', label: t(L('Study invites', 'دعوات المذاكرة')) },
    { id: 'notifications', label: t(L('Notifications', 'الإشعارات')) },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={t(L('Opt-in, always', 'باختيارك دايمًا'))}
        title={t(L('Your study circle', 'دائرة المذاكرة بتاعتك'))}
        subtitle={t(L('Find people on your subject, send friend requests, message accepted friends and study together. Nobody can read your notes, sessions, camera or private timer.', 'لاقي ناس بيتذكروا نفس المادة، ابعت طلب صداقة، كلّم أصحابك وذاكروا مع بعض. مفيش حد يقدر يشوف ملاحظاتك أو جلساتك أو الكاميرا.'))}
        action={<Link to="/groups"><Button variant="secondary">{t(L('Open study groups', 'افتح مجموعات المذاكرة'))}</Button></Link>}
      />

      {error && <Card tone="accent" className="mb-4 p-4 text-sm font-bold text-accent">{error}</Card>}

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label={t(L('Social sections', 'أقسام التواصل'))}>
        {tabs.map((item) => (
          <button
            key={item.id} role="tab" aria-selected={tab === item.id}
            onClick={() => setParams({ tab: item.id })}
            className={`rounded-full border px-4 py-2 text-xs font-black transition ${tab === item.id ? 'border-primary bg-primary text-primary-ink' : 'border-line bg-surface text-muted hover:text-ink'}`}
          >{item.label}</button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-4">
          {tab === 'people' && (
            <Card className="p-5">
              <h2 className="text-base font-black text-ink">{t(L('Find a study buddy', 'دور على صاحب مذاكرة'))}</h2>
              <p className="mt-1 text-xs text-muted">{t(L('Search by @handle, display name or subject. Only opted-in accounts appear.', 'دور بالـ @ أو الاسم أو المادة. الحسابات اللي اختارت الظهور بس هتظهر.'))}</p>
              <div className="mt-4 flex gap-2">
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t(L('@handle, name or subject…', '@ أو اسم أو مادة…'))} aria-label={t(L('Search people', 'ابحث عن أشخاص'))} />
                <Button variant="secondary" icon={<Search size={16} />} onClick={() => setQuery(query.trim() || ' ')}>{t(L('Search', 'ابحث'))}</Button>
              </div>
              <div className="mt-4 space-y-2">
                {results.length === 0 && <p className="text-xs text-muted">{t(L('No matching accounts yet.', 'مفيش حسابات مطابقة دلوقتي.'))}</p>}
                {results.map((person) => (
                  <div key={person.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3.5">
                    <div className="min-w-0">
                      <Link to={`/users/${person.id}`} className="text-sm font-black text-ink hover:text-primary hover:underline">{person.displayName}</Link>
                      {person.username && <p dir="ltr" className="text-[11px] font-bold text-primary">@{person.username}</p>}
                      <p className="text-[11px] text-muted">{person.subject || t(L('No subject shared', 'مفيش مادة معلنة'))}{person.online ? ` · ${t(L('online', 'متصل'))}` : ''}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!person.isFriend && <Button size="sm" disabled={!!busy} onClick={() => void act(person.id, () => api.sendFriendRequest(person.id))}>{t(L('Add friend', 'ضيف صديق'))}</Button>}
                      {person.isFriend && <Button size="sm" variant="soft" onClick={() => void openDm(person.id)}>{t(L('Message', 'راسله'))}</Button>}
                      {person.isFollowing
                        ? <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void act(`unfollow-${person.id}`, () => api.unfollow(person.id))}>{t(L('Unfollow', 'إلغاء المتابعة'))}</Button>
                        : <Button size="sm" variant="ghost" disabled={!!busy || person.followRequested} onClick={() => void act(`follow-${person.id}`, () => api.follow(person.id))}>{person.followRequested ? t(L('Requested', 'اتبعت الطلب')) : person.followsYou ? t(L('Follow back', 'تابعهم كمان')) : t(L('Follow', 'تابع'))}</Button>}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {tab === 'friends' && (
            <>
              <Card className="p-5">
                <h2 className="text-base font-black text-ink">{t(L('Follow requests', 'طلبات المتابعة'))}</h2>
                <p className="mt-1 text-xs text-muted">{t(L('Private profiles ask before following. You decide who follows you.', 'البروفايلات الخاصة بتطلب الإذن قبل المتابعة. إنت اللي بتقرر مين يتابعك.'))}</p>
                <div className="mt-4 space-y-2">
                  {followRequests.incoming.length === 0 && followRequests.outgoing.length === 0 && <p className="text-xs text-muted">{t(L('No follow requests.', 'مفيش طلبات متابعة.'))}</p>}
                  {followRequests.incoming.map((request) => (
                    <div key={request.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3.5">
                      <Link to={`/users/${request.userId}`} className="text-sm font-bold text-ink hover:underline">{request.displayName}</Link>
                      <div className="flex gap-2">
                        <Button size="sm" icon={<Check size={14} />} disabled={!!busy} onClick={() => void act(`follow-accept-${request.id}`, async () => {
                          const res = await api.decideFollowRequest(request.id, 'accept');
                          return { ok: res.ok, error: res.error };
                        })}>{t(L('Accept', 'وافق'))}</Button>
                        <Button size="sm" variant="ghost" icon={<X size={14} />} disabled={!!busy} onClick={() => void act(`follow-decline-${request.id}`, async () => {
                          const res = await api.decideFollowRequest(request.id, 'decline');
                          return { ok: res.ok, error: res.error };
                        })}>{t(L('Decline', 'ارفض'))}</Button>
                      </div>
                    </div>
                  ))}
                  {followRequests.outgoing.map((request) => (
                    <div key={request.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3.5">
                      <p className="text-xs text-muted">{t(L('Waiting for', 'في انتظار'))} {request.displayName}…</p>
                      <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void act(`follow-cancel-${request.id}`, async () => {
                        const res = await api.decideFollowRequest(request.id, 'cancel');
                        return { ok: res.ok, error: res.error };
                      })}>{t(L('Cancel', 'الغي'))}</Button>
                    </div>
                  ))}
                </div>
              </Card>
              <Card className="p-5">
                <h2 className="text-base font-black text-ink">{t(L('Friend requests', 'طلبات الصداقة'))}</h2>
                <div className="mt-4 space-y-2">
                  {requests.incoming.length === 0 && <p className="text-xs text-muted">{t(L('No incoming requests.', 'مفيش طلبات واردة.'))}</p>}
                  {requests.incoming.map((request) => (
                    <div key={request.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3.5">
                      <p className="text-sm font-bold text-ink">{request.displayName}</p>
                      <div className="flex gap-2">
                        <Button size="sm" icon={<Check size={14} />} disabled={!!busy} onClick={() => void act(`accept-${request.id}`, async () => {
                          const res = await api.decideFriendRequest(request.id, 'accept');
                          return { ok: res.ok, error: res.error };
                        })}>{t(L('Accept', 'وافق'))}</Button>
                        <Button size="sm" variant="ghost" icon={<X size={14} />} disabled={!!busy} onClick={() => void act(`decline-${request.id}`, async () => {
                          const res = await api.decideFriendRequest(request.id, 'decline');
                          return { ok: res.ok, error: res.error };
                        })}>{t(L('Decline', 'ارفض'))}</Button>
                      </div>
                    </div>
                  ))}
                  {requests.outgoing.map((request) => (
                    <p key={request.id} className="text-xs text-muted">{t(L('Waiting for', 'في انتظار'))} {request.displayName}…</p>
                  ))}
                </div>
              </Card>
              <Card className="p-5">
                <h2 className="text-base font-black text-ink">{t(L('Accepted friends', 'أصحابك'))}</h2>
                <div className="mt-4 space-y-2">
                  {friends.length === 0 && <p className="text-xs text-muted">{t(L('No friends yet. Requests only become friends after acceptance.', 'مفيش أصحاب لسه. الطلب بيبقى صداقة بعد الموافقة.'))}</p>}
                  {friends.map((friend) => (
                    <div key={friend.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3.5">
                      <div>
                        <p className="text-sm font-black text-ink">{friend.displayName}</p>
                        <p className="text-[11px] text-muted">{friend.subject || t(L('No subject shared', 'مفيش مادة معلنة'))}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="soft" onClick={() => void openDm(friend.id)}>{t(L('Message', 'راسله'))}</Button>
                        <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void act(`unfriend-${friend.id}`, () => api.unfriend(friend.id))}>{t(L('Remove', 'شيل'))}</Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}

          {tab === 'dm' && (
            <Card className="p-5">
              <h2 className="text-base font-black text-ink">{t(L('Direct messages', 'رسائل خاصة'))}</h2>
              <p className="mt-1 text-xs text-muted">{t(L('Only the two accepted friends can read these messages; the server stores them normally. They are not end-to-end encrypted and are never shown to the admin.', 'الصديقين اللي وافقوا بس يقدروا يقرّوا الرسائل؛ الخادم بيحفظها بشكل عادي. مش مشفّرة من طرف لطرف ومش بتظهر للأدمن.'))}</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_1.5fr]">
                <div className="space-y-1.5">
                  {threads.length === 0 && <p className="text-xs text-muted">{t(L('No conversations yet.', 'مفيش محادثات لسه.'))}</p>}
                  {threads.map((thread) => (
                    <button key={thread.otherId} onClick={() => void openDm(thread.otherId)} className={`w-full rounded-2xl p-3 text-start text-xs font-bold transition ${peer === thread.otherId ? 'bg-primary text-primary-ink' : 'bg-surface-2 text-ink hover:bg-primary/10'}`}>
                      <span className="flex items-center justify-between gap-2"><span className="truncate">{thread.displayName}</span>{thread.unread > 0 && <Badge tone="primary">{thread.unread}</Badge>}</span>
                      <span className="mt-1 block truncate text-[10px] opacity-70"><bdi dir="auto">{thread.lastBody}</bdi></span>
                    </button>
                  ))}
                </div>
                <div>
                  {peer ? (
                    <>
                      <div className="max-h-72 space-y-2 overflow-y-auto rounded-2xl bg-surface-2 p-3" aria-live="polite">
                        {messages.length === 0 && <p className="text-xs text-muted">{t(L('Say hello 👋', 'قول أهلًا 👋'))}</p>}
                        {messages.map((message) => (
                          <div key={message.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs ${message.sender_id === profile?.userId ? 'mr-auto bg-primary text-primary-ink' : 'ms-auto bg-surface text-ink'}`}>
                            <p className="break-words" dir="auto"><bdi>{message.body}</bdi></p>
                            <p className="mt-1 text-[9px] opacity-60">{formatClock(message.at, lang)}{message.sender_id === profile?.userId && message.read_at ? ` · ${t(L('read', 'مقروء'))}` : ''}</p>
                          </div>
                        ))}
                      </div>
                      <form className="mt-3 flex gap-2" onSubmit={async (e) => {
                        e.preventDefault();
                        if (!draft.trim()) return;
                        const res = await api.sendDirectMessage(peer, draft.trim());
                        if (res.ok) { setDraft(''); void refresh(); } else setError(res.error || '');
                      }}>
                        <Input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} placeholder={t(L('Write a message…', 'اكتب رسالة…'))} aria-label={t(L('Message text', 'نص الرسالة'))} />
                        <Button type="submit" icon={<Send size={15} />}>{t(L('Send', 'ابعت'))}</Button>
                      </form>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button size="sm" variant="ghost" icon={<ShieldAlert size={14} />} disabled={!!busy} onClick={() => void act('report-peer', () => api.reportUser(peer, 'Inappropriate direct message', 'dm'))}>{t(L('Report', 'ابلّغ'))}</Button>
                        {blocked.includes(peer)
                          ? <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void toggleBlock(false)}>{t(L('Unblock', 'إلغاء الحظر'))}</Button>
                          : <Button size="sm" variant="ghost" icon={<Ban size={14} />} disabled={!!busy} onClick={() => void toggleBlock(true)}>{t(L('Block', 'حظر'))}</Button>}
                      </div>
                    </>
                  ) : <p className="text-xs text-muted">{t(L('Choose a conversation.', 'اختار محادثة.'))}</p>}
                </div>
              </div>
            </Card>
          )}

          {tab === 'invites' && (
            <Card className="p-5">
              <h2 className="text-base font-black text-ink">{t(L('Study invitations', 'دعوات المذاكرة'))}</h2>
              <div className="mt-4 space-y-2">
                {invites.length === 0 && <p className="text-xs text-muted">{t(L('No invitations yet.', 'مفيش دعوات لسه.'))}</p>}
                {invites.map((invite) => (
                  <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3.5">
                    <div><p className="text-sm font-bold text-ink">{invite.senderName} · {invite.subject}</p><p className="text-[11px] text-muted">{formatClock(invite.created_at, lang)}</p></div>
                    {invite.status === 'pending' ? (
                      <div className="flex gap-2">
                        <Button size="sm" disabled={!!busy} onClick={() => void act(`invite-${invite.id}`, async () => {
                          const res = await api.decideStudyInvite(invite.id, 'accept');
                          if (res.ok && res.data?.roomId) window.location.assign(`/groups/${encodeURIComponent(res.data.roomId)}`);
                          return { ok: res.ok, error: res.error };
                        })}>{t(L('Accept', 'وافق'))}</Button>
                        <Button size="sm" variant="ghost" onClick={() => void act(`invite-no-${invite.id}`, async () => {
                          const res = await api.decideStudyInvite(invite.id, 'decline');
                          return { ok: res.ok, error: res.error };
                        })}>{t(L('Decline', 'ارفض'))}</Button>
                      </div>
                    ) : <Badge tone="info">{t(invite.status === 'accepted' ? L('Accepted', 'مقبولة') : L('Declined', 'مرفوضة'))}</Badge>}
                  </div>
                ))}
              </div>
              <form className="mt-5 space-y-3 border-t border-line pt-5" onSubmit={async (e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const id = String(form.get('friend') || '');
                const subject = String(form.get('subject') || '').trim();
                if (!id || !subject) return;
                const res = await api.sendStudyInvite(id, subject);
                if (res.ok) { e.currentTarget.reset(); void refresh(); } else setError(res.error || '');
              }}>
                <h3 className="text-sm font-black text-ink">{t(L('Invite a friend to study', 'ادعو صديق يتذاكر معاك'))}</h3>
                <Field label={t(L('Friend ID', 'رقم الصديق'))}>
                  <Input name="friend" required placeholder={t(L('Paste their account ID', 'الصق رقم حسابه'))} />
                </Field>
                <Field label={t(L('Subject', 'المادة'))}>
                  <Input name="subject" required maxLength={80} placeholder={t(L('e.g. Physics', 'مثال: فيزياء'))} />
                </Field>
                <Button type="submit" size="sm" icon={<UserPlus size={14} />}>{t(L('Send invitation', 'ابعت الدعوة'))}</Button>
              </form>
            </Card>
          )}

          {tab === 'notifications' && (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-black text-ink">{t(L('Notifications', 'الإشعارات'))}</h2>
                <Button size="sm" variant="ghost" onClick={() => void act('read-all', async () => {
                  const res = await api.readAllNotifications();
                  return { ok: res.ok, error: res.error };
                })}>{t(L('Mark all read', 'قرأت الكل'))}</Button>
              </div>
              <div className="mt-4 space-y-2">
                {notes.length === 0 && <p className="text-xs text-muted">{t(L('Nothing new. Friend requests, messages, invites and room updates appear here.', 'مفيش جديد. طلبات الصداقة والرسائل والدعوات وتحديثات المجموعات هتظهر هنا.'))}</p>}
                {notes.map((note) => (
                  <div key={note.id} className={`flex items-start justify-between gap-3 rounded-2xl p-3.5 ${note.read_at ? 'bg-surface-2' : 'bg-primary/10'}`}>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-ink">{note.title}</p>
                      <p className="text-xs text-muted">{note.body}</p>
                      <p className="mt-1 text-[10px] text-muted">{formatClock(note.at, lang)}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Link to={note.href}><Button size="sm" variant="soft">{t(L('Open', 'افتح'))}</Button></Link>
                      {!note.read_at && <Button size="sm" variant="ghost" onClick={() => void act(`note-${note.id}`, async () => {
                        const res = await api.readNotification(note.id);
                        return { ok: res.ok, error: res.error };
                      })}>{t(L('Read', 'قرأت'))}</Button>}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-base font-black text-ink">{t(L('Your visibility', 'ظهورك'))}</h2>
            <div className="mt-4 space-y-2">
              <SettingRow label={t(L('Show me as online', 'اظهر متصل'))} description={t(L('Only while you have an active session, and only if you opt in.', 'طول ما عندك جلسة شغالة وبس، وباختيارك.'))} checked={settings?.onlineVisible ?? false} onChange={(value) => dispatch({ type: 'UPDATE_SETTINGS', patch: { onlineVisible: value } })} />
              <SettingRow label={t(L('Show my subject', 'اظهر مادتي'))} checked={settings?.subjectVisibility ?? false} onChange={(value) => dispatch({ type: 'UPDATE_SETTINGS', patch: { subjectVisibility: value } })} />
              <SettingRow label={t(L('Show my start time', 'اظهر وقت البداية'))} checked={settings?.startTimeVisibility ?? false} onChange={(value) => dispatch({ type: 'UPDATE_SETTINGS', patch: { startTimeVisibility: value } })} />
              <SettingRow label={t(L('Let people find me', 'خلّي الناس تلاقيني'))} checked={settings?.discoverable ?? false} onChange={(value) => dispatch({ type: 'UPDATE_SETTINGS', patch: { discoverable: value } })} />
            </div>
          </Card>

          <Card tone="soft" className="p-5">
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
              {settings?.onlineVisible ? <Eye size={15} className="mt-0.5 shrink-0 text-primary" /> : <EyeOff size={15} className="mt-0.5 shrink-0 text-primary" />}
              {t(L('You can leave at any time by switching visibility off. Presence older than two minutes is removed automatically.', 'تقدر توقف الظهور في أي وقت. الحضور الأقدم من دقيقتين بيتمسح تلقائيًا.'))}
            </p>
            <p className="mt-3 flex items-center gap-2 text-[10px] leading-relaxed text-muted"><Bell size={14} />{t(common.demoHint)}</p>
          </Card>

          {tab === 'dm' && peer && <EmptyState mood="sleepy" title={t(L('Need help?', 'محتاجين مساعدة؟'))} body={t(L('Report or block anyone who makes you uncomfortable. Reports go to the server, never into group chat.', 'ابلّغ أو احجب أي حد بيضايقك. البلاغات بتروح للخادم مش للمحادثة.'))} action={<Link to="/help"><Button variant="soft" size="sm">{t(L('Safety help', 'مساعدة الأمان'))}</Button></Link>} />}
        </div>
      </div>
    </div>
  );
}

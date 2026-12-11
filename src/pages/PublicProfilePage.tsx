import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Ban, Heart, Sparkles, UserPlus } from 'lucide-react';
import { Badge, Button, Card, Dialog, PageHeader } from '../components/ui';
import { BuddyMascot } from '../components/BuddyMascot';
import { PixelCharacterArt, PixelWorldArt } from '../components/pixel/PixelArt';
import { useApp } from '../state/AppContext';
import { api } from '../lib/api';
import { normalizeAnimal } from '../data/personalization';
import type { Localized, PublicProfile } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });

/** A deliberately small, privacy-respecting public profile. */
export function PublicProfilePage() {
  const { userId } = useParams();
  const { t, activeSession, dispatch, profile: me } = useApp();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [confirmBlockOpen, setConfirmBlockOpen] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const result = await api.publicProfile(userId);
    if (!result.ok || !result.data) { setError(result.error || 'This profile is not available.'); setProfile(null); return; }
    setError('');
    setProfile(result.data.profile);
  }, [userId]);

  useEffect(() => {
    setShowMore(false);
    if (userId && userId !== me?.userId) void load();
  }, [load, userId, me?.userId]);

  const notify = (message: string, tone: 'success' | 'error' | 'info') => {
    dispatch({ type: 'TOAST', message, tone });
  };

  const follow = async () => {
    if (!profile) return;
    setBusy('follow');
    const result = await api.follow(profile.id);
    setBusy('');
    if (!result.ok) {
      notify(result.error || t(L('Could not update who you follow.', 'مقدرناش نحدّث المتابعة.')), 'error');
      await load();
      return;
    }
    notify(result.data?.requested
      ? t(L('Follow request sent. Nothing is followed until they accept.', 'اتبعت طلب المتابعة. مفيش متابعة قبل ما يوافق.'))
      : t(L('Following updated.', 'تم تحديث المتابعة.')), 'success');
    // The server owns the new state; reload so the button can never drift.
    await load();
  };

  const unfollow = async () => {
    if (!profile) return;
    setBusy('unfollow');
    const result = await api.unfollow(profile.id);
    setBusy('');
    if (!result.ok) {
      notify(result.error || t(L('Could not unfollow. Please try again.', 'مقدرناش نلغي المتابعة. جرّب تاني.')), 'error');
      await load();
      return;
    }
    notify(t(L('Unfollowed. This also cancels a pending request.', 'اتلغت المتابعة. كمان بأي طلب متابعة معلّق.')), 'success');
    await load();
  };

  const block = async () => {
    if (!profile) return;
    setBusy('block');
    const result = await api.blockUser(profile.id);
    setBusy('');
    if (!result.ok) {
      notify(result.error || t(L('Could not block this person.', 'مقدرناش نحظر الشخص ده.')), 'error');
      return;
    }
    setConfirmBlockOpen(false);
    // A blocked profile instantly becomes hidden on the server, so showing the
    // old public fields after success would be misleading.
    setProfile((prev) => prev ? {
      ...prev, isBlockedByMe: true, isFollowing: false, followRequested: false,
    } : prev);
    notify(t(L('Blocked. Your profile and interactions are now hidden in both directions.', 'اتحظر. بروفايلك وتفاعلاتك مخفيين في الاتجاهين.')), 'success');
  };

  const unblock = async () => {
    if (!profile) return;
    setBusy('unblock');
    const result = await api.unblockUser(profile.id);
    setBusy('');
    if (!result.ok) {
      notify(result.error || t(L('Could not unblock. Please try again.', 'مقدرناش نفك الحظر. جرّب تاني.')), 'error');
      return;
    }
    notify(t(L('Unblocked. Nothing was followed automatically.', 'اتفك الحظر. مفيش متابعة حصلت تلقائيًا.')), 'success');
    // Unblock only removes this caller's row. Normal privacy and follow-request
    // rules return, and the reload proves no follow was silently re-created.
    await load();
  };

  const invite = async () => {
    if (!profile) return;
    const subject = activeSession?.subject || profile.subject;
    if (!subject) { notify(t(L('Choose a study subject first.', 'اختار مادة مذاكرة أولًا.')), 'error'); return; }
    setBusy('invite');
    const result = await api.sendStudyInvite(profile.id, subject);
    setBusy('');
    notify(result.ok
      ? t(L('يلا نذاكر مع بعض — invitation sent.', 'يلا نذاكر مع بعض — الدعوة اتبعتت.'))
      : (result.error || t(L('Could not send the invitation.', 'الدعوة ما اتبعتتش.'))), result.ok ? 'success' : 'error');
  };

  if (userId && me?.userId === userId) {
    return (
      <Card className="p-6 text-center">
        <h1 className="text-xl font-black text-ink">{t(L('This is your account', 'ده حسابك'))}</h1>
        <p className="mt-2 text-sm text-muted">{t(L('Your own account is managed in My account, not in the public profile view.', 'حسابك بتاعك بتتعمل في حسابي، مش في البروفايل العام.'))}</p>
        <Link to="/account" className="mt-4 inline-flex"><Button>{t(L('Open My account', 'افتح حسابي'))}</Button></Link>
      </Card>
    );
  }
  if (error) return <Card className="p-6"><PageHeader title={t(L('Private profile', 'بروفايل خاص'))} subtitle={error} /><Link to="/community?tab=people" className="text-sm font-bold text-primary hover:underline">← {t(L('Back to people', 'رجوع للأشخاص'))}</Link></Card>;
  if (!profile) return <Card className="p-6 text-sm text-muted">{t(L('Loading profile…', 'جاري تحميل البروفايل…'))}</Card>;

  if (profile.isBlockedByMe || profile.blockedMe) {
    return (
      <div>
        <PageHeader
          eyebrow={t(L('Public profile', 'البروفايل العام'))}
          title={profile.isBlockedByMe
            ? t(L('Blocked person', 'شخص محظور'))
            : t(L('Unavailable profile', 'بروفايل مش متاح'))}
          subtitle={t(L('Only the block state is shown. Private fields stay hidden.', 'حالة الحظر بس اللي ظاهرة. التفاصيل الخاصة لسه مخفية.'))}
        />
        <Card tone="soft" className="mx-auto max-w-xl p-6 text-center">
          <Ban size={28} className="mx-auto text-danger" />
          <h2 className="mt-3 text-lg font-black text-ink">
            {profile.isBlockedByMe
              ? t(L('You blocked this person', 'انت حظرت الشخص ده'))
              : t(L('This profile is unavailable', 'البروفايل ده مش متاح'))}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {profile.isBlockedByMe
              ? t(L('Their profile, messages and invites are hidden. Unblocking restores the normal privacy rules; it never follows them again.', 'بروفايلهم ورسائلهم ودعواتهم مخفيين. فك الحظر يرجّع قواعد الخصوصية العادية من غير ما يتابعهم تلقائيًا.'))
              : t(L('There is nothing to show while a block is in place.', 'مفيش حاجة تتعرض في وجود حظر.'))}
          </p>
          {profile.isBlockedByMe && (
            <div className="mt-5 flex justify-center">
              <Button variant="secondary" disabled={!!busy} onClick={() => void unblock()}>
                {busy === 'unblock' ? t(L('Unblocking…', 'جاري فك الحظر…')) : t(L('Unblock', 'فك الحظر'))}
              </Button>
            </div>
          )}
        </Card>
      </div>
    );
  }

  const header = (
    <PageHeader
      eyebrow={t(L('Public profile', 'البروفايل العام'))}
      title={profile.displayName}
      subtitle={t(L('Start with the small preview. Open “More Information” only for details this person shares.', 'ابدأ بالمعاينة الصغيرة. افتح «معلومات أكتر» بس للتفاصيل اللي الشخص بيشاركها.'))}
    />
  );

  const isFollowing = !!profile.isFollowing;
  const canUnfollow = isFollowing || !!profile.followRequested;
  const followLabel = profile.followRequested
    ? t(L('Request sent', 'الطلب اتبعت'))
    : profile.followsYou
      ? t(L('Follow back', 'تابعهم كمان'))
      : t(L('Follow', 'تابع'));

  return (
    <div>
      {header}
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <Card tone="accent" className="flex flex-col items-center p-6 text-center">
          {profile.picture
            ? <img src={profile.picture} alt="" className="h-32 w-32 rounded-3xl object-cover" />
            : <BuddyMascot animal={normalizeAnimal(profile.animal)} mood="happy" size={128} label="" />}
          {profile.character && <div dir="ltr" className="mt-3"><PixelCharacterArt character={profile.character} size={116} /></div>}
          {profile.world && <div dir="ltr" className="mt-2 w-full"><PixelWorldArt world={profile.world} animal={normalizeAnimal(profile.animal)} size={220} /></div>}
          <h2 className="mt-4 text-xl font-black text-ink">{profile.displayName}</h2>
          <p className="mt-1 text-sm font-bold text-muted">{t('University')}: {profile.university || '—'}</p>
          <Button
            type="button"
            variant="soft"
            className="mt-5"
            aria-expanded={showMore}
            onClick={() => setShowMore((value) => !value)}
          >
            {showMore ? t(L('Less information', 'معلومات أقل')) : t(L('More Information', 'معلومات أكتر'))}
          </Button>
        </Card>

        <div className="space-y-5">
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-black text-ink">{t(L('Connect', 'تواصل'))}</h2>
              <Badge tone="primary" icon={<Sparkles size={13} />}>{profile.online ? t(L('Around now', 'موجود دلوقتي')) : t(L('Offline', 'مش أونلاين'))}</Badge>
            </div>
            <div className="mt-4 grid gap-2">
              {profile.isFriend && <Button icon={<Sparkles size={15} />} disabled={!!busy} onClick={() => void invite()}>{t(L('يلا نذاكر مع بعض', 'يلا نذاكر مع بعض'))}</Button>}
              {!profile.isFriend && <p className="text-[11px] text-muted">{t(L('Add them as a friend first to study together.', 'ضيفهم صديق أولًا عشان تذاكروا مع بعض.'))}</p>}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="primary"
                  icon={<UserPlus size={15} />}
                  disabled={!!busy || isFollowing || !!profile.followRequested || !!profile.blockedMe}
                  onClick={() => void follow()}
                >
                  {followLabel}
                </Button>
                <Button
                  variant="secondary"
                  disabled={!!busy || !canUnfollow}
                  onClick={() => void unfollow()}
                >
                  {profile.followRequested ? t(L('Cancel request', 'الغي الطلب')) : t(L('Unfollow', 'إلغاء المتابعة'))}
                </Button>
              </div>
              <Button
                variant="danger"
                icon={<Ban size={15} />}
                disabled={!!busy}
                onClick={() => setConfirmBlockOpen(true)}
              >
                {t(L('Block', 'حظر'))}
              </Button>
            </div>
            {profile.isPrivate && !profile.detailsUnlocked && <p className="mt-3 text-[11px] leading-relaxed text-muted">{t(L('This account is private. Send a follow request and wait for acceptance to see more.', 'الحساب ده خاص. ابعت طلب متابعة واستنى الموافقة عشان تشوف أكتر.'))}</p>}
          </Card>

          {showMore && !profile.detailsUnlocked && (
            <Card tone="soft" className="p-6">
              <h2 className="text-lg font-black text-ink">{t(L('Details are private', 'التفاصيل خاصة'))}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {profile.followRequested
                  ? t(L('Your follow request is pending. Nothing else is revealed until it is accepted.', 'طلب المتابعة لسه معلّق. مش هيتعرض أي حاجة تانية قبل الموافقة.'))
                  : t(L('Only an accepted follower can see the information this person shares. The picture, name and university are all that visitors can see.', 'المتابع اللي اتحس أتقبل بس هو اللي يقدر يشوف المعلومات اللي الشخص بيشاركها. الزوار يشوفوا الصورة والاسم والجامعة بس.'))}
              </p>
            </Card>
          )}

          {showMore && profile.detailsUnlocked && (
            <Card className="p-6">
              <h2 className="text-lg font-black text-ink">{t(L('At a glance', 'نظرة سريعة'))}</h2>
              {profile.username && <p dir="ltr" className="mt-3 font-mono text-xs font-bold text-primary">@{profile.username}</p>}
              {profile.bio && <p className="mt-3 text-sm leading-relaxed text-ink">{profile.bio}</p>}
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-xs text-muted">{t(L('Study subject', 'مادة المذاكرة'))}</dt><dd className="mt-1 font-black text-ink">{profile.subject || t(L('Not shared', 'مش متشارك'))}</dd></div>
                {profile.college && <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-xs text-muted">{t(L('College', 'الكلية'))}</dt><dd className="mt-1 font-black text-ink">{profile.college}</dd></div>}
                {profile.department && <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-xs text-muted">{t(L('Department', 'القسم'))}</dt><dd className="mt-1 font-black text-ink">{profile.department}</dd></div>}
                {profile.stats && <>
                  <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-xs text-muted">{t(L('Completed sessions', 'جلسات مكتملة'))}</dt><dd className="mt-1 font-black text-ink">{profile.stats.sessions}</dd></div>
                  <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-xs text-muted">{t(L('Active study minutes', 'دقائق مذاكرة فعلية'))}</dt><dd className="mt-1 font-black text-ink">{profile.stats.minutes}</dd></div>
                  <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-xs text-muted">{t(L('Active days', 'أيام نشطة'))}</dt><dd className="mt-1 font-black text-ink">{profile.stats.activeDays}</dd></div>
                  <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-xs text-muted">{t(L('Day streak', 'تتابع الأيام'))}</dt><dd className="mt-1 font-black text-ink">{profile.stats.streak}</dd></div>
                </>}
              </dl>
              {(profile.achievements.length > 0 || profile.badges.length > 0) && (
                <div className="mt-5">
                  <h3 className="text-sm font-black text-ink">{t(L('Achievements', 'الإنجازات'))}</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(profile.achievements.length ? profile.achievements : profile.badges).map((badge) => <Badge key={badge} tone="success">{badge}</Badge>)}
                  </div>
                </div>
              )}
              {profile.highlights.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-black text-ink">{t(L('Highlights', 'أبرز الإنجازات'))}</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {profile.highlights.map((item) => <Badge key={item.id} tone="info">{item.label} · {item.caption}</Badge>)}
                  </div>
                </div>
              )}
              {!profile.stats && <p className="mt-4 flex items-center gap-2 text-xs text-muted"><Heart size={14} />{t(L('This person keeps their study totals private.', 'الشخص ده بيفضل إجمالي مذاكرته خاص.'))}</p>}
              {(profile.followers > 0 || profile.following > 0) && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {profile.followers > 0 && <Badge>{t(L(`${profile.followers} followers`, `${profile.followers} متابع`))}</Badge>}
                  {profile.following > 0 && <Badge>{t(L(`Following ${profile.following}`, `بيتابع ${profile.following}`))}</Badge>}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>

      <Dialog
        open={confirmBlockOpen}
        onClose={() => setConfirmBlockOpen(false)}
        title={t(L('Block this person?', 'حظر الشخص ده؟'))}
        subtitle={t(L('This cannot be undone by accident.', 'مش ممكن يترجّع بالغلط.'))}
        footer={<>
          <Button type="button" variant="ghost" disabled={!!busy} onClick={() => setConfirmBlockOpen(false)}>{t(L('Cancel', 'إلغاء'))}</Button>
          <Button type="button" variant="danger" disabled={!!busy} onClick={() => void block()}>{busy === 'block' ? t(L('Blocking…', 'جاري الحظر…')) : t(L('Yes, block', 'ايوه، احظر'))}</Button>
        </>}
      >
        <p className="text-sm leading-relaxed text-muted">
          {t(L('Blocking hides profiles, follows, messages and invitations in both directions until you unblock them from this page.', 'الحظر بيخفي البروفايلات والمتابعة والرسائل والدعوات في الاتجاهين لحد ما تفك الحظر من هنا.'))}
        </p>
      </Dialog>
    </div>
  );
}

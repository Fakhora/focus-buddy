import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, KeyRound, Pencil, Trash2, UserRound } from 'lucide-react';
import { BackButton, Badge, Button, Card, Dialog, Field, Input, PageHeader, PasswordInput, Select, Textarea } from '../components/ui';
import { PixelCharacterArt } from '../components/pixel/PixelArt';
import { useApp } from '../state/AppContext';
import { api } from '../lib/api';
import { translateApiError } from '../i18n/strings';
import { addressLabels, addressStyleLabels, collegeLabels, common } from '../i18n';
import { normalizeCharacterType, outfitForType } from '../data/character';
import type { AccountOverview, AddressPreference, AddressStyle, CollegeId, Lang, Localized, PixelCharacter, Profile } from '../types';

const colleges = Object.keys(collegeLabels) as CollegeId[];
const L = (en: string, ar: string): Localized => ({ en, ar });
const RESERVED_HANDLES = new Set(['admin', 'root', 'support', 'moderator', 'focusbuddy', 'focus_buddy']);

type ProfileFields = Pick<Profile,
  'displayName' | 'username' | 'bio' | 'fullName' | 'optionalRealName' | 'university' | 'department' |
  'academicYear' | 'profilePicture' | 'preferredTitle' | 'college' | 'customCollege' |
  'address' | 'addressStyle' | 'language'
>;

function fieldsOf(profile: Partial<Profile>): ProfileFields {
  return {
    displayName: profile.displayName ?? '',
    username: profile.username ?? '',
    bio: profile.bio ?? '',
    fullName: profile.fullName ?? '',
    optionalRealName: profile.optionalRealName ?? '',
    university: profile.university ?? '',
    department: profile.department ?? '',
    academicYear: profile.academicYear ?? '',
    profilePicture: profile.profilePicture ?? '',
    preferredTitle: profile.preferredTitle ?? '',
    college: profile.college ?? 'other',
    customCollege: profile.customCollege ?? '',
    address: profile.address ?? 'neutral',
    addressStyle: profile.addressStyle ?? 'auto',
    language: profile.language ?? 'ar',
  };
}

/** The browser applies the same handle rules as the server before sending. */
function normalizeHandle(value: string): string | null {
  const candidate = value.trim().replace(/^@/, '').toLowerCase()
    .replace(/[^a-z0-9._]/g, '').replace(/^[._]+/, '').replace(/[._]+$/, '')
    .replace(/\.{2,}/g, '.').slice(0, 24);
  if (candidate.length < 3 || RESERVED_HANDLES.has(candidate)) return null;
  return candidate;
}

const clean = (value: string, max: number) => value.trim().slice(0, max);

function changedPatch(before: ProfileFields, after: ProfileFields): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const key of Object.keys(after) as (keyof ProfileFields)[]) {
    if (after[key] !== before[key]) patch[key] = after[key];
  }
  return patch;
}

/** Resize locally and stay under the server's small data-URL limit. */
async function resizePicture(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Could not read that image.'));
      image.src = url;
    });
    const crop = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available.');
    let last = '';
    for (const size of [192, 160, 128]) {
      canvas.width = size;
      canvas.height = size;
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(image, (image.width - crop) / 2, (image.height - crop) / 2, crop, crop, 0, 0, size, size);
      for (const quality of [0.72, 0.6, 0.48, 0.36]) {
        last = canvas.toDataURL('image/jpeg', quality);
        if (last.length <= 23_500) return last;
      }
    }
    return last;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Avatar({ picture, name, className = 'h-20 w-20' }: { picture: string; name: string; className?: string }) {
  return (
    <div className={`grid shrink-0 place-items-center overflow-hidden rounded-3xl bg-primary/12 text-xl font-black text-primary ${className}`}>
      {picture
        ? <img src={picture} alt="Profile picture" className="h-full w-full object-cover" />
        : (name.trim().slice(0, 2) || 'FB').toUpperCase()}
    </div>
  );
}

/** Dedicated "حسابي" page: owner-only data, with an explicit edit mode. */
export function ProfilePage() {
  const { state, dispatch, t: translate, lang, profile, settings, role, savePreferencePatch } = useApp();
  const navigate = useNavigate();
  const [account, setAccount] = useState<AccountOverview | null>(null);
  const [draft, setDraft] = useState<ProfileFields>(() => fieldsOf(profile ?? {}));
  const [editing, setEditing] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadAccount = useCallback(async () => {
    const result = await api.account();
    if (result.ok && result.data) {
      setAccount(result.data.account);
      return result.data.account;
    }
    return null;
  }, []);

  useEffect(() => { void loadAccount(); }, [loadAccount, profile?.userId]);
  useEffect(() => {
    if (!editing) setDraft(fieldsOf(account ?? profile ?? {}));
  }, [editing, account, profile]);

  if (!profile) return null;

  const mine = state.sessions.filter((s) => s.userId === profile.userId);
  const view: Partial<Profile> = account ?? profile;
  const characterType = normalizeCharacterType(settings?.characterType);
  const character: PixelCharacter = {
    type: characterType,
    skin: settings?.pixelSkin || 'sand',
    hair: settings?.pixelHair || 'short',
    hairColor: settings?.pixelHairColor || 'dark',
    outfit: outfitForType(settings?.pixelOutfit || 'hoodie', characterType),
    accessory: settings?.pixelAccessory || 'none',
    handheld: settings?.pixelHandheld || 'none',
  };
  const stats = account?.stats;
  const achievements = account?.achievements ?? [];
  const original = fieldsOf(account ?? profile);

  const set = <K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const beginEdit = () => {
    setDraft(fieldsOf(account ?? profile));
    setError(''); setSaved(false); setEditing(true);
  };

  const cancelEdit = () => {
    setDraft(fieldsOf(account ?? profile));
    setError(''); setSaved(false); setEditing(false);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setSaved(false);
    const displayName = clean(draft.displayName, 40);
    if (!displayName) {
      setError(translate(L('Please add a preferred display name.', 'ضيف الاسم اللي تحب يتعرض بيه.')));
      return;
    }
    let username: string | null = null;
    if (draft.username.trim()) {
      username = normalizeHandle(draft.username);
      if (!username) {
        setError(translate(L('Choose a handle of 3–24 letters, numbers, dots or underscores. Avoid reserved names.', 'اختار اسم مستخدم من 3 لـ 24 حرف أو رقم أو نقطة أو شرطة سفلية. الأسماء المحجوزة ممنوعة.')));
        return;
      }
    } else if (draft.username !== original.username) {
      setError(translate(L('Choose a handle of 3–24 letters, numbers, dots or underscores.', 'اختار اسم مستخدم من 3 لـ 24 حرف أو رقم أو نقطة أو شرطة سفلية.')));
      return;
    }

    const next: ProfileFields = {
      displayName,
      username: username ?? original.username,
      bio: clean(draft.bio, 200),
      fullName: clean(draft.fullName, 60),
      optionalRealName: clean(draft.optionalRealName, 60),
      university: clean(draft.university, 60),
      department: clean(draft.department, 60),
      academicYear: clean(draft.academicYear, 60),
      profilePicture: draft.profilePicture,
      preferredTitle: clean(draft.preferredTitle, 60),
      college: draft.college,
      customCollege: clean(draft.customCollege, 60),
      address: draft.address,
      addressStyle: draft.addressStyle,
      language: draft.language,
    };
    const patch = changedPatch(original, next);
    if (!Object.keys(patch).length) { setEditing(false); return; }

    setBusy(true);
    // Only changed, whitelisted profile keys go to the server. Study settings,
    // sessions, rooms and every other account's data are never in this patch.
    const result = await savePreferencePatch(patch);
    if (!result.ok) {
      setBusy(false);
      setError(translateApiError(lang, result.error) || result.error || translate(L('Could not save your account. Please try again.', 'مقدرناش نحفظ حسابك. جرّب تاني.')));
      return;
    }
    const fresh = await loadAccount();
    const finalFields = fresh ? fieldsOf(fresh) : next;
    dispatch({ type: 'UPDATE_PROFILE', patch: finalFields });
    setDraft(finalFields);
    setBusy(false);
    setSaved(true);
    setEditing(false);
    dispatch({ type: 'TOAST', message: translate(L('Account saved.', 'الحساب اتسجّل.')), tone: 'success' });
  };

  const onPicture = async (file?: File) => {
    if (!file) return;
    setError('');
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024) {
      setError(translate(L('Choose a JPEG, PNG or WebP image under 5 MB.', 'اختار صورة JPEG أو PNG أو WebP أصغر من ٥ ميجابايت.')));
      return;
    }
    try {
      set('profilePicture', await resizePicture(file));
    } catch {
      setError(translate(L('Could not read that image. Try another one.', 'مقدرناش نقرأ الصورة. جرّب واحدة تانية.')));
    }
  };

  const exportData = () => {
    const data = {
      profile: account ?? profile, settings,
      sessions: mine, intervals: state.intervals.filter((i) => i.userId === profile.userId),
      teaEvents: state.teaEvents.filter((e) => e.userId === profile.userId),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'focus-buddy-my-data.json'; a.click();
    URL.revokeObjectURL(url);
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    const result = await api.changePassword(currentPassword, newPassword);
    setBusy(false);
    if (!result.ok) { setError(translateApiError(lang, result.error) || result.error || 'Could not change the password.'); return; }
    setPasswordOpen(false);
    setCurrentPassword(''); setNewPassword('');
    dispatch({ type: 'SIGN_OUT' });
    navigate('/login');
  };

  const deleteAccount = async () => {
    setBusy(true);
    const result = await api.deleteAccount();
    setBusy(false);
    if (!result.ok) { setError(translateApiError(lang, result.error) || result.error || 'Could not delete the account.'); return; }
    dispatch({ type: 'DELETE_ACCOUNT', userId: profile.userId });
    navigate('/');
  };

  const accountActions = (
    <Card className="p-6">
      <h2 className="flex items-center gap-2 text-lg font-black text-ink"><KeyRound size={18} className="text-primary" />{translate('Account actions')}</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="secondary" icon={<Download size={16} />} onClick={exportData}>{translate('Export my data')}</Button>
        <Button type="button" variant="secondary" icon={<KeyRound size={16} />} onClick={() => { setError(''); setPasswordOpen(true); }}>{translate('Change password')}</Button>
        <Button type="button" variant="danger" icon={<Trash2 size={16} />} onClick={() => { setError(''); setDeleteOpen(true); }}>{translate('Delete account')}</Button>
      </div>
      <p className="mt-4 text-[11px] leading-relaxed text-muted">{translate('Identity, passwords and group messages live on the server. Study notes and camera frames stay on this device. Deleting your account removes all server data.')}</p>
    </Card>
  );

  return (
    <div>
      <BackButton className="mb-4" />
      <PageHeader
        eyebrow={translate('Private by default')}
        title={translate(L('My account', 'حسابي'))}
        subtitle={translate(L('Your identity and study record, in one place. Other students only ever see the fields you choose to share.', 'بياناتك وتقدّمك في مكان واحد. باقي الطلبة بيشوفوا بس الحقول اللي اختارتشاركها.'))}
        action={editing
          ? <Badge tone="warning">{translate(L('Editing', 'جاري التعديل'))}</Badge>
          : <Button icon={<Pencil size={15} />} onClick={beginEdit}>{translate(L('Edit Profile', 'تعديل الحساب'))}</Button>}
      />

      {error && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 p-4 text-sm font-semibold text-danger">{error}</p>}

      {editing ? (
        <form onSubmit={(e) => void save(e)} className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-5">
            <Card className="p-6">
              <h2 className="flex items-center gap-2 text-lg font-black text-ink"><UserRound size={18} className="text-primary" />{translate(L('About me', 'عنّي'))}</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label={translate(L('Preferred display name', 'الاسم المعروض المفضّل'))} hint={translate(L('This is the name other students see.', 'ده الاسم اللي بيراه باقي الطلبة.'))} required>
                  <Input value={draft.displayName} maxLength={40} onChange={(e) => set('displayName', e.target.value)} />
                </Field>
                <Field label={translate(L('Public @handle', '@ عام'))} hint={translate(L('Unique. People can find you with or without the @. Reserved names are not allowed.', 'فريد. الناس تقدر تلاقيك بالـ @ أو من غيره. الأسماء المحجوزة ممنوعة.'))}>
                  <Input value={draft.username} maxLength={25} pattern="@?[A-Za-z0-9._]{3,24}" onChange={(e) => set('username', e.target.value)} placeholder="@study.buddy" dir="ltr" />
                </Field>
                <Field label={translate(L('Full name (optional, private)', 'الاسم الكامل (اختياري، خاص)'))}>
                  <Input value={draft.fullName} maxLength={60} onChange={(e) => set('fullName', e.target.value)} placeholder="—" />
                </Field>
                <Field label={translate(L('University / college name', 'اسم الجامعة / الكلية'))}>
                  <Input value={draft.university} maxLength={60} onChange={(e) => set('university', e.target.value)} placeholder="—" />
                </Field>
                <Field label={translate(L('Department / major', 'القسم / التخصص'))}>
                  <Input value={draft.department} maxLength={60} onChange={(e) => set('department', e.target.value)} placeholder="—" />
                </Field>
                <Field label={translate(L('Academic year', 'السنة الدراسية'))}>
                  <Input value={draft.academicYear} maxLength={60} onChange={(e) => set('academicYear', e.target.value)} placeholder="—" />
                </Field>
                <Field label={translate(L('Preferred title (optional)', 'اللقب المفضّل (اختياري)'))}>
                  <Input value={draft.preferredTitle} maxLength={60} onChange={(e) => set('preferredTitle', e.target.value)} placeholder="—" />
                </Field>
                <Field label={translate('College')}>
                  <Select value={draft.college} onChange={(e) => set('college', e.target.value as CollegeId)}>
                    {colleges.map((id) => <option key={id} value={id}>{translate(collegeLabels[id])}</option>)}
                  </Select>
                </Field>
                {draft.college === 'other' && (
                  <Field label={translate('Custom college name')}>
                    <Input value={draft.customCollege} onChange={(e) => set('customCollege', e.target.value)} maxLength={60} />
                  </Field>
                )}
                <div className="sm:col-span-2">
                  <Field label={translate(L('Short bio (optional)', 'نبذة قصيرة (اختياري)'))} hint={translate(L('Only shown if you turn on “Bio on public profile” in Study settings.', 'بتظهر بس لو فتحت «نبذة في البروفايل العام» في إعدادات المذاكرة.'))}>
                    <Textarea value={draft.bio} maxLength={200} onChange={(e) => set('bio', e.target.value)} placeholder={translate(L('A quiet study buddy who loves early mornings.', 'صاحب مذاكرة هادي بيحب الصبح بكير.'))} />
                  </Field>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-lg font-black text-ink">{translate(L('Profile picture', 'صورة البروفايل'))}</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">{translate(L('Optional. The image is resized on your device and stored only in your private account data.', 'اختياري. الصورة بتتصغّر على جهازك وبتتخزّن بس في بيانات حسابك الخاصة.'))}</p>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <Avatar picture={draft.profilePicture} name={draft.displayName} className="h-20 w-20" />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" onClick={() => document.getElementById('profile-picture-input')?.click()}>
                    {draft.profilePicture ? translate(L('Change picture', 'غيّر الصورة')) : translate(L('Choose a picture', 'اختار صورة'))}
                  </Button>
                  {draft.profilePicture && (
                    <Button type="button" variant="ghost" onClick={() => set('profilePicture', '')}>{translate(L('Remove picture', 'شيل الصورة'))}</Button>
                  )}
                </div>
                <input
                  id="profile-picture-input" type="file" accept="image/jpeg,image/png,image/webp"
                  className="sr-only" aria-label={translate(L('Choose a profile picture', 'اختار صورة للبروفايل'))}
                  onChange={(e) => { void onPicture(e.target.files?.[0]); e.target.value = ''; }}
                />
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-lg font-black text-ink">{translate(L('How my companion addresses me', 'طريقة مناداة صاحبي ليّا'))}</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label={translate(L('Addressing style', 'طريقة المناداة'))}>
                  <Select value={draft.addressStyle} onChange={(e) => set('addressStyle', e.target.value as AddressStyle)}>
                    {(Object.keys(addressStyleLabels) as AddressStyle[]).map((style) => <option key={style} value={style}>{translate(addressStyleLabels[style])}</option>)}
                  </Select>
                </Field>
                <Field label={translate(L('Grammar form', 'الصيغة'))}>
                  <Select value={draft.address} onChange={(e) => set('address', e.target.value as AddressPreference)}>
                    {(['masculine', 'feminine', 'neutral'] as const).map((a) => <option key={a} value={a}>{translate(addressLabels[a])}</option>)}
                  </Select>
                </Field>
                <Field label={translate('Preferred language')}>
                  <Select value={draft.language} onChange={(e) => set('language', e.target.value as Lang)}>
                    <option value="ar">{translate(L('Egyptian Arabic', 'مصرية'))}</option><option value="en">English</option>
                  </Select>
                </Field>
              </div>
            </Card>
          </div>

          <div className="space-y-5">
            <Card tone="soft" className="p-6">
              <p className="text-[10px] font-black uppercase tracking-widest text-accent">{translate(L('Preview before saving', 'معاينة قبل الحفظ'))}</p>
              <div className="mt-4 flex flex-col items-center text-center">
                <Avatar picture={draft.profilePicture} name={draft.displayName} className="h-24 w-24" />
                <h3 className="mt-3 text-lg font-black text-ink">{draft.displayName.trim() || '—'}</h3>
                {draft.username.trim() && <p dir="ltr" className="font-mono text-xs text-primary">@{normalizeHandle(draft.username) ?? '…'}</p>}
                {draft.bio.trim() && <p className="mt-2 text-xs leading-relaxed text-muted">{draft.bio.trim()}</p>}
                <dl className="mt-4 w-full space-y-2 text-xs">
                  {[
                    [translate('University'), draft.university.trim() || '—'],
                    [translate('Department'), draft.department.trim() || '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3 border-t border-line/60 pt-2">
                      <dt className="text-muted">{label}</dt><dd className="min-w-0 break-words text-end font-bold text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Card>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="lg" disabled={busy}>{busy ? translate(L('Saving…', 'جاري الحفظ…')) : translate(common.save)}</Button>
              <Button type="button" variant="secondary" disabled={busy} onClick={cancelEdit}>{translate('Cancel')}</Button>
              {saved && <span role="status" className="text-sm font-bold text-success">{translate(L('Saved.', 'اتحفظ.'))}</span>}
            </div>
            <p className="text-[11px] leading-relaxed text-muted">{translate(L('Changes are saved to your secure account, not just this browser. Your study history is never touched.', 'التغييرات بتتحفظ في حسابك الآمن، مش في المتصفح بس. تاريخ مذاكرتك ما بيتغيرش.'))}</p>
          </div>
        </form>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-5">
            <Card className="p-6">
              <div className="flex flex-wrap items-center gap-5">
                {view.profilePicture
                  ? <Avatar picture={view.profilePicture} name={view.displayName ?? ''} className="h-24 w-24" />
                  : <div className="grid h-28 w-24 shrink-0 place-items-center overflow-hidden rounded-3xl bg-primary/8"><PixelCharacterArt character={character} size={104} /></div>}
                <div>
                  <h2 className="text-xl font-black text-ink">{view.displayName}</h2>
                  <p className="mt-1 text-sm font-bold text-muted">{translate('University')}: {view.university || '—'}</p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="soft"
                  aria-expanded={showMore}
                  onClick={() => setShowMore((value) => !value)}
                >
                  {showMore ? translate(L('Less information', 'معلومات أقل')) : translate(L('More Information', 'معلومات أكتر'))}
                </Button>
                {showMore && <Badge tone={role === 'admin' ? 'primary' : 'success'}>{role === 'admin' ? translate('Administrator') : translate(L('Secure account', 'حساب آمن'))}</Badge>}
              </div>
            </Card>

            {showMore && (
              <>
                <Card className="p-6">
                  <h2 className="text-lg font-black text-ink">{translate(L('Profile details', 'تفاصيل الحساب'))}</h2>
                  <p dir="ltr" className="mt-3 font-mono text-xs font-bold text-primary">@{view.username || '—'}</p>
                  {view.bio && <p className="mt-4 text-sm leading-relaxed text-ink">{view.bio}</p>}
                  <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                    {[
                      [translate('University'), view.university || '—'],
                      [translate('Department'), view.department || '—'],
                      [translate(L('Academic year', 'السنة الدراسية')), view.academicYear || '—'],
                      [translate('College'), view.college || '—'],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-2xl bg-surface-2 p-3">
                        <dt className="text-[11px] text-muted">{label}</dt><dd className="mt-1 break-words text-sm font-black text-ink">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>

                <Card className="p-6">
                  <h2 className="text-lg font-black text-ink">{translate(L('Study statistics', 'إحصائيات المذاكرة'))}</h2>
                  <p className="mt-1 text-xs text-muted">{translate(L('Calculated on the server from completed sessions. Breaks are never counted as study time.', 'بتتحسب على الخادم من الجلسات المكتملة. فترات الراحة مبتتحسبش وقت مذاكرة.'))}</p>
                  <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                    {[
                      [translate(L('Completed sessions', 'جلسات مكتملة')), stats?.sessions ?? '—'],
                      [translate(L('Active study minutes', 'دقائق مذاكرة فعلية')), stats?.minutes ?? '—'],
                      [translate(L('Active days', 'أيام نشطة')), stats?.activeDays ?? '—'],
                      [translate(L('Day streak', 'تتابع الأيام')), stats?.streak ?? '—'],
                      [translate(L('Sessions this week', 'جلسات هذا الأسبوع')), stats?.weekSessions ?? '—'],
                      [translate(L('Minutes this week', 'دقائق هذا الأسبوع')), stats?.weekMinutes ?? '—'],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-2xl bg-surface-2 p-3">
                        <dt className="text-[11px] text-muted">{label}</dt><dd className="mt-1 text-lg font-black text-ink">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>

                <Card className="p-6">
                  <h2 className="text-lg font-black text-ink">{translate(L('Achievements', 'الإنجازات'))}</h2>
                  {achievements.length
                    ? <div className="mt-4 flex flex-wrap gap-2">{achievements.map((badge) => <Badge key={badge} tone="success">{badge}</Badge>)}</div>
                    : <p className="mt-3 text-xs text-muted">{translate(L('Complete a real session to earn your first badge.', 'اكمل جلسة حقيقية عشان تكسب أول شارة.'))}</p>}
                </Card>

                {accountActions}
              </>
            )}
          </div>

          {showMore && (
            <div className="space-y-5">
              <Card tone="soft" className="p-5">
                <h3 className="text-base font-black text-ink">{translate(L('Privacy', 'الخصوصية'))}</h3>
                <p className="mt-3 text-[11px] leading-relaxed text-muted">{translate(L('Your university is always part of the small preview. Department, picture, bio, totals and badges are only shared if you switch them on in Study settings. Private notes, email and individual sessions are never published.', 'جامعتك بتظهر دايمًا في المعاينة الصغيرة. القسم والصورة والنبذة والإجماليات والشارات بتتشارك بس لو فتحتهم في إعدادات المذاكرة. الملاحظات الخاصة والإيميل والجلسات بالتفصيل ما بتتنشرش أبدًا.'))}</p>
              </Card>
              <Card tone="soft" className="p-5">
                <p className="text-[11px] leading-relaxed text-muted">{translate('This device is remembered for 20 hours. Logging out ends the session immediately on every page.')}</p>
              </Card>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        title={translate('Change password')}
        subtitle={translate('You will be signed out everywhere after this change.')}
        footer={<Button type="submit" form="change-password-form" disabled={busy}>{busy ? translate(L('Saving…', 'جاري الحفظ…')) : translate('Change password')}</Button>}
      >
        <form id="change-password-form" onSubmit={changePassword} className="space-y-4">
          <Field label={translate('Current password')} required>
            <PasswordInput value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" required />
          </Field>
          <Field label={translate('New password')} required hint={translate('At least 8 characters.')}>
            <PasswordInput value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
          </Field>
        </form>
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={() => { setDeleteOpen(false); setConfirmText(''); }}
        title={translate('Delete my account?')}
        subtitle={translate('Type DELETE to confirm. Server account data and this browser’s study cache will be removed.')}
        footer={<>
          <Button type="button" variant="ghost" onClick={() => setDeleteOpen(false)}>{translate('Cancel')}</Button>
          <Button type="button" variant="danger" disabled={confirmText !== 'DELETE' || busy} onClick={() => void deleteAccount()}>{busy ? translate(L('Deleting…', 'جاري الحذف…')) : translate('Delete everything')}</Button>
        </>}
      >
        <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
      </Dialog>
    </div>
  );
}

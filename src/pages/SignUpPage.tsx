import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Copy, TriangleAlert } from 'lucide-react';
import { AuthShell } from '../components/AuthShell';
import { CharacterChoices, PersonalizationChoices } from '../components/personalization/PersonalizationChoices';
import { Button, Field, PasswordInput } from '../components/ui';
import { useApp } from '../state/AppContext';
import { api } from '../lib/api';
import { common } from '../i18n';
import { defaultAnimal, defaultDrink, defaultSnack } from '../data/personalization';
import { defaultThemePalette, normalizeThemePalette } from '../data/themes';
import type { AnimalId, CharacterType, DrinkId, Localized, SnackId, ThemePalette } from '../types';

const L = (en: string, ar: string): Localized => ({ en, ar });

type Stage = 'account' | 'personalize' | 'done';

export function SignUpPage() {
  const { adoptAccount, t } = useApp();
  const navigate = useNavigate();
  const [stage, setStage] = useState<Stage>('account');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [characterType, setCharacterType] = useState<CharacterType | ''>('');
  const [animal, setAnimal] = useState<AnimalId>(defaultAnimal);
  const [drink, setDrink] = useState<DrinkId>(defaultDrink);
  const [snack, setSnack] = useState<SnackId>(defaultSnack);
  const [palette, setPalette] = useState<ThemePalette>(defaultThemePalette);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const submitAccount = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setStage('personalize');
  };

  const createAccount = async () => {
    if (!characterType) {
      setError(t(L('Choose female or male before creating the account.', 'اختار بنت أو ولد قبل ما تعمل الحساب.')));
      return;
    }
    setBusy(true); setError('');
    const result = await api.signup(email, displayName, password, {
      username: username.trim() || undefined,
      characterType,
      companionAnimal: animal, drink, snack, themePalette: normalizeThemePalette(palette),
    });
    setBusy(false);
    if (!result.ok || !result.data) { setError(result.error || 'Could not create the account.'); return; }
    await adoptAccount(result.data.user);
    setCode(result.data.recoveryCode);
    setStage('done');
  };

  if (stage === 'done' && code) {
    return (
      <AuthShell title={t('Create your Focus Buddy account')} subtitle={t('Passwords are hashed on the server. Only a secure cookie keeps you signed in.')}>
        <p className="text-sm font-bold text-success">{t('Account created. Save this recovery code — it is shown once and cannot be used twice.')}</p>
        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-line bg-surface-2 p-3">
          <code className="flex-1 break-all text-sm font-black text-primary">{code}</code>
          <Button size="sm" variant="soft" icon={copied ? <Check size={15} /> : <Copy size={15} />} onClick={() => { void navigator.clipboard?.writeText(code); setCopied(true); }}>
            {copied ? t('Copied') : t('Copy')}
          </Button>
        </div>
        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted"><TriangleAlert size={15} className="mt-0.5 shrink-0 text-warning" />{t('Keep this code somewhere safe. It is the only way to reset your password without email.')}</p>
        <Button full className="mt-6" onClick={() => navigate('/onboarding')}>{t('Set up my buddy')}</Button>
      </AuthShell>
    );
  }

  if (stage === 'personalize') {
    return (
      <AuthShell title={t(L('Pick your character and buddy', 'اختار شخصيتك وصاحبك'))} subtitle={t(L('Step 2 of 2 · Saved to your account, not asked again at login.', 'الخطوة 2 من 2 · بتتحفظ في حسابك ومش بنسأل عليها كل مرة تدخل.'))}>
        <div className="space-y-5">
          <section>
            <h2 className="text-base font-black text-ink">{t(L('Choose your full-body character', 'اختار شخصيتك الكاملة'))}</h2>
            <p className="mb-3 mt-1 text-xs leading-relaxed text-muted">{t(L('This is your explicit choice. Focus Buddy never guesses it from your name or email.', 'ده اختيارك الصريح. فوكس بادي عمره ما بيخمّنه من اسمك أو إيميلك.'))}</p>
            <CharacterChoices value={characterType} onChange={setCharacterType} compact />
          </section>
          <PersonalizationChoices
            animal={animal}
            drink={drink}
            snack={snack}
            palette={palette}
            onAnimalChange={setAnimal}
            onDrinkChange={setDrink}
            onSnackChange={setSnack}
            onPaletteChange={setPalette}
            compact
          />
          {error && <p role="alert" className="rounded-2xl bg-danger/12 p-3 text-sm font-semibold text-danger">{error}</p>}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setStage('account')} disabled={busy}>{t(common.back)}</Button>
            <Button full onClick={() => void createAccount()} disabled={busy || !characterType}>{busy ? t(common.loading) : t(L('Create account', 'اعمل حساب'))}</Button>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('Create your Focus Buddy account')} subtitle={t('Passwords are hashed on the server. Only a secure cookie keeps you signed in.')}>
      <form onSubmit={submitAccount} className="space-y-4">
        <p className="text-[11px] font-black uppercase tracking-widest text-accent">{t(L('Step 1 of 2', 'الخطوة 1 من 2'))}</p>
        <Field label={t('Email')} required>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required
            className="w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
        </Field>
        <Field label={t('Display name')} required hint={t('Real name is optional and always private. You can change this per session.')}>
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="nickname" placeholder={t('e.g. Zizo')} required maxLength={40}
            className="w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
        </Field>
        <Field label={t(L('Public @handle (optional)', '@ عام اختياري'))} hint={t(L('3–24 letters, numbers, dots or underscores. Unique across Focus Buddy; a friendly one is generated if you leave it empty.', '٣–٢٤ حرف أو رقم أو نقطة أو شرطة سفلية. فريد على فوكس بادي؛ لو فاضية هنولّد واحد مناسب.'))}>
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="@study.buddy" maxLength={25} pattern="@?[A-Za-z0-9._]{3,24}"
            className="w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
        </Field>
        <Field label={t('Password')} required hint={t('At least 8 characters. Hashed with scrypt on the server, never stored in your browser.')}>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
        </Field>
        {error && <p role="alert" className="rounded-2xl bg-danger/12 p-3 text-sm font-semibold text-danger">{error}</p>}
        <Button type="submit" full size="lg">{t(L('Continue to buddy choices', 'متابعة لاختيار الصاحب'))}</Button>
        <p className="text-center text-xs text-muted">{t('Already have one?')} <Link to="/login" className="font-bold text-primary hover:underline">{t('Log in')}</Link></p>
      </form>
    </AuthShell>
  );
}

import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell } from '../components/AuthShell';
import { Button, Field, PasswordInput } from '../components/ui';
import { useApp } from '../state/AppContext';
import { api } from '../lib/api';
import { common } from '../i18n';

export function LoginPage() {
  const { adoptAccount, t } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    const result = await api.login(email, password);
    setBusy(false);
    if (!result.ok || !result.data) { setError(result.error || 'Could not log in.'); return; }
    const user = result.data.user;
    await adoptAccount(user);
    navigate(user.onboarded ? '/planner' : '/onboarding');
  };

  return (
    <AuthShell title={t('Welcome back')} subtitle={t('Log in to your study space. Sessions stay private, and this device is remembered for 20 hours.')}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t('Email')} required>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required
            className="w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
        </Field>
        <Field label={t('Password')} required>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
        {error && <p role="alert" className="rounded-2xl bg-danger/12 p-3 text-sm font-semibold text-danger">{error}</p>}
        <Button type="submit" full size="lg" disabled={busy}>{busy ? t(common.loading) : t('Log in')}</Button>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <Link to="/reset" className="font-bold text-primary hover:underline">{t('Forgot password?')}</Link>
          <Link to="/signup" className="font-bold text-primary hover:underline">{t('Create an account')}</Link>
        </div>
      </form>
    </AuthShell>
  );
}

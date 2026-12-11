import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell } from '../components/AuthShell';
import { Button, Field, PasswordInput } from '../components/ui';
import { api } from '../lib/api';
import { useApp } from '../state/AppContext';
import { common } from '../i18n';

export function ResetPasswordPage() {
  const { t } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    const result = await api.reset(email, code, password);
    setBusy(false);
    if (!result.ok) { setError(result.error || 'Could not reset the password.'); return; }
    navigate('/login');
  };

  return (
    <AuthShell title={t('Reset your password')} subtitle={t('Use the one-time recovery code from sign-up. There is no email service in this self-hosted build.')}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t('Email')} required>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
            className="w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
        </Field>
        <Field label={t('Recovery code')} required hint={t('Looks like FB-ABCD-EFGH-IJKL')}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="FB-....-....-...." required
            className="w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
        </Field>
        <Field label={t('New password')} required>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required autoComplete="new-password" />
        </Field>
        {error && <p role="alert" className="rounded-2xl bg-danger/12 p-3 text-sm font-semibold text-danger">{error}</p>}
        <Button type="submit" full size="lg" disabled={busy}>{busy ? t(common.loading) : t('Reset password')}</Button>
        <p className="text-center text-xs text-muted"><Link to="/login" className="font-bold text-primary hover:underline">{t('Back to login')}</Link></p>
      </form>
    </AuthShell>
  );
}

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Info, TriangleAlert, X } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { cn } from '../lib/cn';

export { cn };

type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'accent';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  full?: boolean;
}

export function Button({ variant = 'primary', size = 'md', icon, full, className = '', children, ...rest }: ButtonProps) {
  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-primary text-primary-ink hover:brightness-110 shadow-soft',
    secondary: 'bg-surface text-ink border border-line hover:border-primary/60',
    soft: 'bg-primary/10 text-primary hover:bg-primary/18',
    ghost: 'bg-transparent text-muted hover:bg-ink/5 hover:text-ink',
    danger: 'bg-danger text-accent-ink hover:brightness-110',
    accent: 'bg-accent text-accent-ink hover:brightness-110 shadow-glow',
  };
  const sizes: Record<ButtonSize, string> = {
    sm: 'px-3.5 py-2 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3.5 text-base',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-bold transition duration-200 active:scale-[.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant], sizes[size], full && 'w-full', className,
      )}
      {...rest}
    >
      {icon}{children}
    </button>
  );
}

export function IconButton({ label, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button aria-label={label} title={label} className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition hover:border-primary/50 hover:text-primary', className)} {...rest}>
      {children}
    </button>
  );
}

type CardTone = 'surface' | 'soft' | 'accent' | 'primary' | 'outline';

export function Card({ children, className = '', as: Tag = 'div', tone = 'surface' }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'article'; tone?: CardTone }) {
  const tones: Record<CardTone, string> = {
    surface: 'bg-surface border-line shadow-soft',
    soft: 'bg-surface-2 border-line/70',
    accent: 'bg-accent-soft border-accent/30',
    primary: 'bg-primary text-primary-ink border-transparent shadow-lift',
    outline: 'bg-transparent border-line border-dashed',
  };
  return <Tag className={cn('rounded-3xl border', tones[tone], className)}>{children}</Tag>;
}

export function BackButton({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  const { t } = useApp();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
      className={cn('inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs font-bold text-muted transition-colors hover:border-primary hover:text-primary', className)}
    >
      <ArrowLeft size={15} />{t('Back')}
    </button>
  );
}

export function Badge({ children, tone = 'neutral', className = '', icon }: { children: ReactNode; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary'; className?: string; icon?: ReactNode }) {
  const tones = {
    neutral: 'bg-ink/8 text-muted',
    success: 'bg-success/15 text-success',
    warning: 'bg-warning/18 text-warning',
    danger: 'bg-danger/15 text-danger',
    info: 'bg-lapis/12 text-lapis dark:text-sky-300',
    primary: 'bg-primary/12 text-primary dark:text-teal-200',
  };
  return <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold', tones[tone], className)}>{icon}{children}</span>;
}

export function Field({ label, hint, children, required }: { label: ReactNode; hint?: ReactNode; children: ReactNode; required?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-extrabold text-muted">{label}{required && <span className="text-danger"> *</span>}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[11px] leading-relaxed text-muted/80">{hint}</span>}
    </label>
  );
}

export const inputClass = 'w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted/50 focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

/** Password input with an accessible show/hide control. */
export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  const { t } = useApp();
  const toggleLabel = t({ en: visible ? 'Hide password' : 'Show password', ar: visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور' });
  return (
    <div className="relative">
      <input {...props} type={visible ? 'text' : 'password'} className={cn(inputClass, 'pr-12')} />
      <button
        type="button"
        aria-label={toggleLabel}
        aria-pressed={visible}
        title={toggleLabel}
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-1 end-1 grid w-10 place-items-center rounded-xl text-muted transition hover:bg-primary/10 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(inputClass, 'min-h-24 resize-y', props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputClass, 'cursor-pointer', props.className)} />;
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative h-6 w-11 shrink-0 rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40', checked ? 'bg-primary' : 'bg-ink/20')}
    >
      <span className={cn('absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all', checked ? 'left-6' : 'left-1')} />
    </button>
  );
}

export function SettingRow({ label, description, checked, onChange, disabled }: { label: ReactNode; description?: ReactNode; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl bg-surface-2 px-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-bold text-ink">{label}</p>
        {description && <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>}
      </div>
      <Toggle checked={checked} onChange={onChange} label={typeof label === 'string' ? label : 'Toggle setting'} disabled={disabled} />
    </div>
  );
}

export function Dialog({ open, onClose, title, subtitle, children, footer, wide, ariaLabel }: {
  open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean; ariaLabel?: string;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const { t } = useApp();
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseRef.current(); };
    document.addEventListener('keydown', handler);
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', handler); document.body.style.overflow = previous; };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={ariaLabel ?? (typeof title === 'string' ? title : undefined)} className={cn('max-h-[92vh] w-full overflow-y-auto rounded-t-4xl border border-line bg-surface p-5 shadow-lift animate-pop-in sm:rounded-4xl sm:p-7', wide ? 'max-w-3xl' : 'max-w-lg')}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-ink sm:text-2xl">{title}</h2>
            {subtitle && <p className="mt-1 text-sm leading-relaxed text-muted">{subtitle}</p>}
          </div>
          <button ref={closeRef} onClick={onClose} aria-label={t('Close')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition hover:border-primary/50 hover:text-primary">
            <X size={19} />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-3">{footer}</div>}
      </div>
    </div>
  );
}

export function ProgressBar({ value, max = 100, label, tone = 'primary' }: { value: number; max?: number; label?: ReactNode; tone?: 'primary' | 'accent' | 'success' }) {
  const percent = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const fill = { primary: 'bg-primary', accent: 'bg-accent', success: 'bg-success' }[tone];
  return (
    <div className="w-full">
      {label && <div className="mb-2 flex justify-between text-xs font-bold text-muted"><span>{label}</span><span>{Math.round(percent)}%</span></div>}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max}>
        <div className={cn('h-full rounded-full transition-[width] duration-700 ease-out', fill)} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, action }: { eyebrow?: ReactNode; title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="mb-1 text-[11px] font-black uppercase tracking-[.18em] text-accent">{eyebrow}</p>}
        <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export function EmptyState({ title, body, action, mood = 'buddy' }: { title: ReactNode; body?: ReactNode; action?: ReactNode; mood?: 'buddy' | 'sleepy' | 'happy' | 'celebrate' }) {
  return (
    <Card tone="outline" className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 text-5xl" aria-hidden="true">{mood === 'sleepy' ? '😴' : mood === 'celebrate' ? '🎉' : mood === 'happy' ? '🙌' : '🫖'}</div>
      <h3 className="text-lg font-black text-ink">{title}</h3>
      {body && <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </Card>
  );
}

export function ToastHost() {
  const { state, dispatch, t } = useApp();
  useEffect(() => {
    if (!state.toasts.length) return;
    const timers = state.toasts.map((toast) => window.setTimeout(() => dispatch({ type: 'DISMISS_TOAST', id: toast.id }), 4800));
    return () => timers.forEach(window.clearTimeout);
  }, [state.toasts, dispatch]);
  if (!state.toasts.length) return null;
  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-[120] flex w-[min(92vw,380px)] flex-col gap-2 sm:bottom-6" role="status" aria-live="polite">
      {state.toasts.map((toast) => (
        <div key={toast.id} className={cn('pointer-events-auto flex items-start gap-3 rounded-2xl border bg-surface px-4 py-3 shadow-lift', toast.tone === 'error' ? 'border-danger/40' : toast.tone === 'success' ? 'border-success/40' : 'border-line')}>
          {toast.tone === 'error' ? <TriangleAlert size={18} className="mt-0.5 shrink-0 text-danger" /> : toast.tone === 'success' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" /> : <Info size={18} className="mt-0.5 shrink-0 text-primary" />}
          <p className="flex-1 text-sm font-semibold text-ink">{toast.message}</p>
          <button onClick={() => dispatch({ type: 'DISMISS_TOAST', id: toast.id })} className="text-muted hover:text-ink" aria-label={t('Close')}> <X size={16} /></button>
        </div>
      ))}
    </div>
  );
}

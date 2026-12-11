import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Award, Bell, BookOpen, ChartNoAxesCombined, CircleHelp, Coffee, LogOut, Menu, Moon,
  Plus, Settings, ShieldCheck, Sun, UserRound, UsersRound, X,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { common, nav } from '../i18n';
import { BuddyMascot } from './BuddyMascot';
import { Badge, IconButton } from './ui';
import { formatDuration } from '../lib/utils';
import { nicknameFor, profileLineArgs } from '../lib/companion';
import { stopPartyMusic } from '../lib/sound';
import type { Profile } from '../types';

const links = [
  { to: '/planner', label: nav.planner, icon: Plus },
  { to: '/room', label: nav.room, icon: BookOpen },
  { to: '/community', label: nav.community, icon: UsersRound },
  { to: '/groups', label: { en: 'Study groups', ar: 'مجموعات المذاكرة' }, icon: UsersRound },
  { to: '/leaderboard', label: { en: 'Leaderboard', ar: 'لوحة الترتيب' }, icon: Award },
  { to: '/progress', label: nav.progress, icon: ChartNoAxesCombined },
  { to: '/account', label: nav.profile, icon: UserRound },
  { to: '/settings', label: nav.settings, icon: Settings },
  { to: '/companion', label: nav.companion, icon: Coffee },
  { to: '/privacy', label: nav.privacy, icon: ShieldCheck },
  { to: '/help', label: nav.help, icon: CircleHelp },
];

const mobileLinks = [
  { to: '/planner', label: nav.planner, icon: Plus },
  { to: '/room', label: nav.room, icon: BookOpen },
  { to: '/community', label: nav.community, icon: UsersRound },
  { to: '/groups', label: { en: 'Study groups', ar: 'مجموعات المذاكرة' }, icon: UsersRound },
  { to: '/leaderboard', label: { en: 'Leaderboard', ar: 'لوحة الترتيب' }, icon: Award },
  { to: '/progress', label: nav.progress, icon: ChartNoAxesCombined },
  { to: '/account', label: nav.profile, icon: UserRound },
];

export function Logo({ compact = false }: { compact?: boolean }) {
  const { t } = useApp();
  return (
    <Link to="/" className="flex items-center gap-2.5 no-underline">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary text-primary-ink shadow-soft"><Coffee size={22} /></span>
      {!compact && (
        <span>
          <span className="block text-lg font-black leading-tight tracking-tight text-ink">Focus Buddy</span>
          <span className="block text-[10px] font-bold text-accent">{t('Your Focus. Your Buddy. Your Success.')}</span>
        </span>
      )}
    </Link>
  );
}

function ThemeSwitch() {
  const { settings, state, dispatch, t } = useApp();
  const theme = settings?.theme ?? state.publicTheme;
  const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light';
  const themeNames = { light: { en: 'Light', ar: 'فاتح' }, dark: { en: 'Dark', ar: 'داكن' }, system: { en: 'System', ar: 'النظام' } } as const;
  return (
    <IconButton
      label={t({ en: `Theme: ${themeNames[theme].en}`, ar: `المظهر: ${themeNames[theme].ar}` })}
      onClick={() => dispatch(settings ? { type: 'UPDATE_SETTINGS', patch: { theme: next } } : { type: 'SET_PUBLIC_THEME', theme: next })}
      title={t({ en: `Theme: ${themeNames[theme].en}`, ar: `المظهر: ${themeNames[theme].ar}` })}
    >
      {theme === 'dark' ? <Moon size={18} /> : theme === 'system' ? <Settings size={18} /> : <Sun size={18} />}
    </IconButton>
  );
}

function LanguageSwitch() {
  const { dispatch, profile, lang } = useApp();
  return (
    <div className="flex items-center rounded-full border border-line bg-surface p-1" role="group" aria-label={lang === 'ar' ? 'اللغة' : 'Language'}>
      {(['en', 'ar'] as const).map((l) => (
        <button
          key={l}
          onClick={() => dispatch(profile ? { type: 'UPDATE_PROFILE', patch: { language: l } } : { type: 'SET_PUBLIC_LANG', lang: l })}
          aria-pressed={lang === l}
          className={cn('rounded-full px-2.5 py-1 text-[11px] font-black transition', lang === l ? 'bg-primary text-primary-ink' : 'text-muted hover:text-ink')}
        >
          {l === 'en' ? 'EN' : 'ع'}
        </button>
      ))}
      {!profile && null}
    </div>
  );
}

function NotificationBell() {
  const { t } = useApp();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let active = true;
    const load = async () => {
      const res = await api.notifications();
      if (active && res.ok) setUnread(res.data!.unread);
    };
    void load();
    const timer = window.setInterval(load, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const label = t({ en: `Notifications${unread ? ` (${unread} unread)` : ''}`, ar: `الإشعارات${unread ? ` (${unread} غير مقروء)` : ''}` });
  return (
    <span className="relative">
      <IconButton label={label} onClick={() => navigate('/community?tab=notifications')}><Bell size={18} /></IconButton>
      {unread > 0 && <span className="pointer-events-none absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-black text-accent-ink" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
    </span>
  );
}

export function AppShell() {
  const { state, dispatch, t, profile, settings, activeSession, lang, authReady, role } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  if (!authReady) return <div className="grid min-h-screen place-items-center bg-bg text-sm font-bold text-muted">{t('Restoring your session…')}</div>;
  if (!state.currentUserId || !profile) return <Navigate to="/login" replace />;
  if (!profile.onboarded && location.pathname !== '/onboarding') return <Navigate to="/onboarding" replace />;

  const elapsed = activeSession?.actualStart ? Date.now() - activeSession.actualStart : 0;

  const signOut = async () => {
    stopPartyMusic();
    await api.logout();
    dispatch({ type: 'SIGN_OUT' });
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-bg text-ink">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-line bg-surface px-4 py-5 lg:flex">
        <div className="px-2"><Logo /></div>
        <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label={t('Main navigation')}>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to} to={to}
              className={({ isActive }) => cn(
                'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-bold transition',
                isActive ? 'bg-primary text-primary-ink shadow-soft' : 'text-muted hover:bg-primary/8 hover:text-ink',
              )}
            >
              <Icon size={18} />{t(label)}
            </NavLink>
          ))}
          {role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => cn(
              'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-bold transition',
              isActive ? 'bg-accent text-accent-ink' : 'text-accent hover:bg-accent/12',
            )}>
              <ShieldCheck size={18} />{t('Admin dashboard')}
            </NavLink>
          )}
        </nav>
        <div className="space-y-3">
          {activeSession && (
            <button onClick={() => navigate('/room')} className="w-full rounded-2xl border border-accent/30 bg-accent-soft p-3 text-start">
              <span className="block text-[10px] font-black uppercase tracking-widest text-accent">{t('Live session')}</span>
              <span className="mt-1 block text-lg font-black text-ink">{formatDuration(elapsed)}</span>
              <span className="block truncate text-xs text-muted">{activeSession.subject}</span>
            </button>
          )}
          <div className="rounded-2xl bg-primary/8 p-3">
            <Badge tone="primary">{t(common.demo)}</Badge>
            <p className="mt-2 text-[10px] leading-relaxed text-muted">{t(common.demoHint)}</p>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <IconButton label={t('Open menu')} className="lg:hidden" onClick={() => setMenuOpen(true)}><Menu size={19} /></IconButton>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-black text-ink">{t(lang === 'ar' ? 'مساحتك الخاصة' : 'Your study space')}</p>
            <p className="truncate text-[11px] text-muted">{taglineLocal(profile, lang)}</p>
          </div>
          {activeSession && <Badge tone="success" className="hidden sm:inline-flex">{t('Session in progress')}</Badge>}
          <NotificationBell />
          <LanguageSwitch />
          <ThemeSwitch />
          <IconButton label={t('Log out')} onClick={signOut}><LogOut size={18} /></IconButton>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-line bg-surface/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden" aria-label={t('Mobile navigation')}>
        {mobileLinks.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => cn('flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-[9px] font-black', isActive ? 'text-primary' : 'text-muted')}>
            <Icon size={19} /><span className="truncate">{t(label)}</span>
          </NavLink>
        ))}
      </nav>

      {menuOpen && (
        <div className="fixed inset-0 z-[80] flex bg-ink/50 lg:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) setMenuOpen(false); }}>
          <div className="h-full w-[82%] max-w-xs overflow-y-auto border-r border-line bg-surface p-5">
            <div className="flex items-center justify-between"><Logo /><IconButton label={t('Close')} onClick={() => setMenuOpen(false)}><X size={18} /></IconButton></div>
            <nav className="mt-7 flex flex-col gap-1">
              {links.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={() => setMenuOpen(false)} className={({ isActive }) => cn('flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-bold', isActive ? 'bg-primary text-primary-ink' : 'text-muted')}>
                  <Icon size={18} />{t(label)}
                </NavLink>
              ))}
            </nav>
            <div className="mt-6 flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
              <BuddyMascot animal={settings?.companionAnimal} mood="happy" size={48} label="" />
              <div className="min-w-0"><p className="truncate text-sm font-bold">{profile.displayName}</p><p className="truncate text-xs text-muted">{t(common.demo)}</p></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Egyptian address appears only when the profile supports it. */
function taglineLocal(profile: Profile, lang: 'en' | 'ar') {
  const args = profileLineArgs(profile, lang);
  const nick = nicknameFor(args.college, args.address, args.lang, args.nicknamesEnabled, args);
  if (nick) return lang === 'ar' ? `يلا ${nick}، إحنا معاك!` : `Ready when you are, ${nick}.`;
  return lang === 'ar' ? 'يلا، إحنا معاك!' : 'Ready when you are.';
}

export function PublicLayout() {
  const { t, lang } = useApp();
  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <LanguageSwitch />
          <ThemeSwitch />
          <Link to="/login" className="hidden rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink sm:inline-block">{t('Log in')}</Link>
          <Link to="/signup" className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-ink">{t('Sign up')}</Link>
        </div>
      </header>
      <main><Outlet /></main>
      <footer className="mx-auto mt-16 max-w-6xl border-t border-line px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">© {new Date().getFullYear()} Focus Buddy — {t('Your Focus. Your Buddy. Your Success.')}</p>
          <div className="flex flex-wrap gap-4 text-xs font-bold text-muted">
            <Link to="/privacy" className="hover:text-primary">{t(nav.privacy)}</Link>
            <Link to="/help" className="hover:text-primary">{t(nav.help)}</Link>
            <Link to="/planner" className="hover:text-primary">{t(nav.planner)}</Link>
          </div>
        </div>
        <p className="mt-4 rounded-2xl bg-primary/8 p-3 text-[11px] leading-relaxed text-muted">
          {lang === 'ar' ? 'الهوية والمحادثات على الخادم، وملاحظاتك وكاميراك على جهازك. الكاميرا لا تُفعّل إلا بإذنك.' : 'Identity and chat are server-backed; notes and camera stay on your device. Camera only starts with your permission.'}
        </p>
      </footer>
    </div>
  );
}


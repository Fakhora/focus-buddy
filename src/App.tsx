import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { AppShell, PublicLayout } from './components/layout';
import { ToastHost } from './components/ui';
import { AppProvider, useApp } from './state/AppContext';
import { LandingPage } from './pages/LandingPage';
import { SignUpPage } from './pages/SignUpPage';
import { LoginPage } from './pages/LoginPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PlannerPage } from './pages/PlannerPage';
import { StudyRoomPage } from './pages/StudyRoomPage';
import { CommunityPage } from './pages/CommunityPage';
import { ProfilePage } from './pages/ProfilePage';
import { PublicProfilePage } from './pages/PublicProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { WorldPage } from './pages/WorldPage';
import { CompanionPreferencesPage } from './pages/CompanionPreferencesPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { HelpPage } from './pages/HelpPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { GroupsPage } from './pages/GroupsPage';
import { GroupRoomPage } from './pages/GroupRoomPage';

// Charts and the admin dashboard are not needed on the first load.
const ProgressPage = lazy(() => import('./pages/ProgressPage').then((m) => ({ default: m.ProgressPage })));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

function LoadingFallback() {
  const { t } = useApp();
  return <div className="grid min-h-screen place-items-center text-sm font-bold text-muted">{t('Loading…')}</div>;
}

function ScrollRestoration() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const key = `${location.pathname}${location.search}${location.hash}`;

  useEffect(() => {
    if (navigationType === 'POP') {
      const saved = Number(window.sessionStorage.getItem(`fb_scroll:${key}`) || 0);
      const restore = () => window.scrollTo({ top: saved, behavior: 'auto' });
      const frame = window.requestAnimationFrame(restore);
      // Lazy pages can grow after the first paint; restore again once they settle.
      const timer = window.setTimeout(restore, 150);
      return () => {
        window.cancelAnimationFrame(frame);
        window.clearTimeout(timer);
      };
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    return undefined;
  }, [key, navigationType]);

  useEffect(() => {
    const save = () => window.sessionStorage.setItem(`fb_scroll:${key}`, String(window.scrollY));
    window.addEventListener('scroll', save, { passive: true });
    return () => {
      save();
      window.removeEventListener('scroll', save);
    };
  }, [key]);

  return null;
}

/** Existing accounts with no saved animal/drink choice get one prompt, once. */
function PersonalizationGate() {
  const { authReady, profile, settings } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authReady || !profile || !settings) return;
    if (!profile.onboarded || settings.personalizationChosen) return;
    if (location.pathname === '/onboarding') return;
    navigate('/onboarding?personalize=1', { replace: true });
  }, [authReady, profile, settings, location.pathname, navigate]);

  return null;
}

function ThemeSync({ children }: { children: ReactNode }) {
  const { state, settings, profile, lang } = useApp();
  const theme = settings?.theme ?? state.publicTheme;
  const palette = settings?.themePalette ?? state.publicPalette;
  const reduce = settings?.reducedMotion ?? false;
  const calmCompanion = reduce || !(settings?.companionIdleAnimationsEnabled ?? true);
  const noAmbient = calmCompanion || !(settings?.ambientAnimationsEnabled ?? true);

  useEffect(() => {
    const root = document.documentElement;
    const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.classList.toggle('dark', dark);
    root.classList.toggle('theme-baby-blue', palette === 'babyBlue');
    root.classList.toggle('theme-rose-pink', palette === 'rosePink');
    root.classList.toggle('theme-neutral', palette === 'neutral');
    root.classList.toggle('theme-fresh-teal', palette === 'freshTeal');
    root.classList.toggle('theme-warm-peach', palette === 'warmPeach');
    root.classList.toggle('theme-lavender-lilac', palette === 'lavenderLilac');
    root.classList.toggle('theme-cozy-cream', palette === 'cozyCream');
    root.classList.toggle('theme-balanced-colorful', palette === 'balancedColorful');
    root.classList.toggle('reduce-motion', reduce);
    root.classList.toggle('no-companion-motion', calmCompanion);
    root.classList.toggle('no-ambient-motion', noAmbient);
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = lang === 'ar'
      ? 'فوكس بادي — تركيزك، صاحبك، نجاحك'
      : 'Focus Buddy — Your Focus. Your Buddy. Your Success.';
  }, [theme, palette, lang, reduce, calmCompanion, noAmbient, profile?.userId]);

  return <>{children}</>;
}

export default function App() {
  return (
    <AppProvider>
      <ThemeSync>
        <BrowserRouter>
          <ScrollRestoration />
          <PersonalizationGate />
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route index element={<LandingPage />} />
                <Route path="signup" element={<SignUpPage />} />
                <Route path="login" element={<LoginPage />} />
                <Route path="reset" element={<ResetPasswordPage />} />
                <Route path="privacy" element={<PrivacyPage />} />
                <Route path="help" element={<HelpPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
              <Route element={<AppShell />}>
                <Route path="onboarding" element={<OnboardingPage />} />
                <Route path="planner" element={<PlannerPage />} />
                <Route path="room" element={<StudyRoomPage />} />
                <Route path="community" element={<CommunityPage />} />
                <Route path="groups" element={<GroupsPage />} />
                <Route path="groups/:roomId" element={<GroupRoomPage />} />
                <Route path="leaderboard" element={<LeaderboardPage />} />
                <Route path="account" element={<ProfilePage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="world" element={<WorldPage />} />
                <Route path="users/:userId" element={<PublicProfilePage />} />
                <Route path="progress" element={<ProgressPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="companion" element={<CompanionPreferencesPage />} />
                <Route path="admin" element={<AdminPage />} />
              </Route>
            </Routes>
          </Suspense>
          <ToastHost />
        </BrowserRouter>
      </ThemeSync>
    </AppProvider>
  );
}

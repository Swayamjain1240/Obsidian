import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';

import { DeferredCrystal } from './components/DeferredCrystal';
import { useAuthSession, type AuthSessionState } from './hooks/useAuthSession';
import { HomePage } from './pages/HomePage';
import { WelcomePage } from './pages/WelcomePage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { summary } from './components/PagedText';

// Review steps load on first visit, so the first paint carries only the shell.
const RepositoryPage = lazy(() => import('./pages/RepositoryPage').then((module) => ({ default: module.RepositoryPage })));
const DetectionPage = lazy(() => import('./pages/DetectionPage').then((module) => ({ default: module.DetectionPage })));
const ConfirmationPage = lazy(() => import('./pages/ConfirmationPage').then((module) => ({ default: module.ConfirmationPage })));
const CompletenessPage = lazy(() => import('./pages/CompletenessPage').then((module) => ({ default: module.CompletenessPage })));
const BaselinePage = lazy(() => import('./pages/BaselinePage').then((module) => ({ default: module.BaselinePage })));
const WorkflowPage = lazy(() => import('./pages/WorkflowPage').then((module) => ({ default: module.WorkflowPage })));
const HealthPage = lazy(() => import('./pages/HealthPage').then((module) => ({ default: module.HealthPage })));

const phases = [
  { path: '/home', label: 'Home', step: '•' },
  { path: '/project/select', label: 'Repository', step: '1' },
  { path: '/project/detect', label: 'Detection', step: '2' },
  { path: '/project/confirm', label: 'Confirmation', step: '3' },
  { path: '/project/completeness', label: 'Completeness', step: '4' },
  { path: '/project/baseline', label: 'Baseline', step: '5' },
  { path: '/project/repair', label: 'Repair review', step: '6' },
  { path: '/project/enhance', label: 'Enhancements', step: '7' },
  { path: '/project/delivery', label: 'Version 2', step: '8' },
  { path: '/health', label: 'Health · future', step: '+' },
];

function PageFallback() {
  return (
    <section className="page-layout loading-page" aria-live="polite">
      <span className="eyebrow">Loading</span>
      <h1>Opening this step…</h1>
    </section>
  );
}

function ProtectedRoute({ session, children }: { session: AuthSessionState; children: ReactNode }) {
  if (session.status === 'loading') {
    return (
      <section className="page-layout loading-page" aria-live="polite">
        <span className="eyebrow">Secure workspace</span>
        <h1>Checking your session…</h1>
        <p className="muted">Protected project data is available only after GitHub authorization.</p>
      </section>
    );
  }

  if (session.status !== 'authenticated') return <Navigate replace to="/login" />;
  return <>{children}</>;
}

/**
 * One navigation rendered for every viewport: a labelled sidebar when there is
 * room, and the same links as a horizontally scrollable step rail when there is
 * not. Both keep every phase reachable in one tap, so nothing hides behind a
 * menu or a dropdown.
 */
function PhaseNavigation({ session, onSignOut }: { session: AuthSessionState; onSignOut: () => void }) {
  const location = useLocation();
  const activePath = phases.find((phase) => location.pathname === phase.path)?.path ?? '/home';

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <NavLink className="sidebar-brand" to="/home" aria-label="Obsidian home">
          <span className="brand-mark" aria-hidden="true">O</span>
          <span className="sidebar-brand-text">Obsidian</span>
        </NavLink>
      </div>
      <nav className="sidebar-nav" aria-label="Project phases">
        <span className="nav-caption">Navigation</span>
        {phases.map((phase) => {
          const isActivePath = phase.path === activePath;
          return (
            <NavLink
              aria-current={isActivePath ? 'page' : undefined}
              className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}
              key={phase.path}
              to={phase.path}
            >
              <span className="sidebar-link-icon" aria-hidden="true">{phase.step}</span>
              <span className="sidebar-link-text">{phase.label}</span>
            </NavLink>
          );
        })}
      </nav>
      <div className="sidebar-footer">
        <span className="safety-label"><span className="safety-dot" aria-hidden="true" />Original project stays safe</span>
        {session.status === 'authenticated' ? (
          <button className="sidebar-signout" type="button" onClick={onSignOut}>Sign out</button>
        ) : null}
      </div>
    </aside>
  );
}

function AppShell({ session, onSignOut }: { session: AuthSessionState; onSignOut: () => void }) {
  return (
    <div className="app-shell new-layout">
      <DeferredCrystal />
      <PhaseNavigation session={session} onSignOut={onSignOut} />
      <main className="main-content">
        {session.status === 'authenticated' && session.user ? (
          <div className="user-info-bar">
            <span className="topbar-user">{summary(session.user.login, 25)}</span>
          </div>
        ) : null}
        <div className="content-area">
          <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/home" element={<HomePage session={session} onSignOut={onSignOut} />} />
            <Route path="/project/select" element={<ProtectedRoute session={session}><RepositoryPage /></ProtectedRoute>} />
            <Route path="/project/detect" element={<ProtectedRoute session={session}><DetectionPage /></ProtectedRoute>} />
            <Route path="/project/confirm" element={<ProtectedRoute session={session}><ConfirmationPage /></ProtectedRoute>} />
            <Route path="/project/completeness" element={<ProtectedRoute session={session}><CompletenessPage /></ProtectedRoute>} />
            <Route path="/project/baseline" element={<ProtectedRoute session={session}><BaselinePage /></ProtectedRoute>} />
            <Route path="/project/repair" element={<ProtectedRoute session={session}><WorkflowPage /></ProtectedRoute>} />
            <Route path="/project/enhance" element={<ProtectedRoute session={session}><WorkflowPage /></ProtectedRoute>} />
            <Route path="/project/delivery" element={<ProtectedRoute session={session}><WorkflowPage /></ProtectedRoute>} />
            <Route path="/health" element={<ProtectedRoute session={session}><HealthPage /></ProtectedRoute>} />
            <Route path="*" element={<Navigate replace to="/welcome" />} />
          </Routes>
          </Suspense>
        </div>
      </main>
    </div>
  );
}

function AuthRoutes() {
  return (
    <Routes>
      <Route path="/welcome" element={<WelcomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="*" element={<Navigate replace to="/welcome" />} />
    </Routes>
  );
}

export function App() {
  const { session, signOut } = useAuthSession();
  const location = useLocation();
  
  const isAuthPage = ['/welcome', '/login', '/signup'].includes(location.pathname);
  
  if (isAuthPage) {
    return <AuthRoutes />;
  }
  
  return <AppShell session={session} onSignOut={() => void signOut()} />;
}

import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useSync } from '../hooks/useSync';
import { clearLocalUserData } from '../sync/engine';

export function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="auth-shell">
        <p style={{ color: 'var(--cream)' }}>Loading your session…</p>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/sign-in" replace />;
  }
  return <Outlet />;
}

export function AppShell() {
  const { signOut } = useAuth();
  const { status, todayCount, loading } = useSync();
  const navigate = useNavigate();

  async function onLogout() {
    await signOut();
    await clearLocalUserData();
    navigate('/sign-in', { replace: true });
  }

  return (
    <div className="app-shell">
      <nav className="app-nav" aria-label="App">
        <p className="brand-sm">Ramakoti</p>
        <p className="nav-meta">
          {loading ? '…' : `${todayCount} today`}
          <br />
          <span className="nav-status">
            {status === 'syncing' ? 'Syncing…' : status === 'offline' ? 'Offline' : 'Synced'}
          </span>
        </p>
        <NavLink to="/app/home" className={({ isActive }) => (isActive ? 'active' : undefined)}>
          Home
        </NavLink>
        <NavLink to="/app/history" className={({ isActive }) => (isActive ? 'active' : undefined)}>
          History
        </NavLink>
        <NavLink
          to="/app/statistics"
          className={({ isActive }) => (isActive ? 'active' : undefined)}
        >
          Statistics
        </NavLink>
        <NavLink to="/app/goals" className={({ isActive }) => (isActive ? 'active' : undefined)}>
          Goals
        </NavLink>
        <NavLink to="/app/settings" className={({ isActive }) => (isActive ? 'active' : undefined)}>
          Settings
        </NavLink>
        <NavLink to="/app/account" className={({ isActive }) => (isActive ? 'active' : undefined)}>
          Account
        </NavLink>
        <button
          type="button"
          className="btn btn-ghost"
          style={{ marginTop: 'auto', width: '100%' }}
          onClick={() => void onLogout()}
        >
          Log out
        </button>
      </nav>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}

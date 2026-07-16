import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSync } from '../hooks/useSync';
import { useAuth } from '../hooks/useAuth';
import { api } from '../api/client';
import { clearLocalUserData } from '../sync/engine';
import type { Theme } from '@ramakoti/shared';

export function SettingsPage() {
  const { preferences, savePreferences, customChants, status, syncNow, online } = useSync();
  const [reminderTime, setReminderTime] = useState(preferences.reminderTime ?? '06:00');

  return (
    <div>
      <header className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="muted">
            Sync: {status}
            {online ? '' : ' (offline)'}
          </p>
        </div>
        <button type="button" className="btn btn-ghost dark" onClick={() => void syncNow()}>
          Sync now
        </button>
      </header>

      <section className="panel form">
        <div className="field">
          <label htmlFor="theme">Theme</label>
          <select
            id="theme"
            value={preferences.theme}
            onChange={(e) => void savePreferences({ theme: e.target.value as Theme })}
          >
            <option value="spiritual">Spiritual</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="autosave">Autosave every N counts</label>
          <input
            id="autosave"
            type="number"
            min={5}
            max={108}
            value={preferences.autosaveEveryCounts}
            onChange={(e) =>
              void savePreferences({ autosaveEveryCounts: Number(e.target.value) || 27 })
            }
          />
        </div>

        <label className="check-row">
          <input
            type="checkbox"
            checked={preferences.reminderEnabled}
            onChange={(e) => void savePreferences({ reminderEnabled: e.target.checked })}
          />
          Enable daily reminder preference
        </label>

        {preferences.reminderEnabled ? (
          <div className="field">
            <label htmlFor="reminder">Reminder time</label>
            <input
              id="reminder"
              type="time"
              value={reminderTime}
              onChange={(e) => {
                setReminderTime(e.target.value);
                void savePreferences({ reminderTime: e.target.value });
              }}
            />
            <p className="muted hint">
              Browser push reminders are optional (Phase 5). Preference syncs for Android notifications.
            </p>
          </div>
        ) : null}

        <p className="muted">
          You have {customChants.length} custom chant{customChants.length === 1 ? '' : 's'}. Manage them
          on Goals.
        </p>
      </section>

      <section className="panel">
        <h2 className="section-title">Privacy</h2>
        <p>
          Speech recognition runs in your browser. Microphone audio is <strong>not</strong> uploaded to
          Ramakoti servers for recognition.
        </p>
      </section>
    </div>
  );
}

export function AccountPage() {
  const { user, accessToken, signOut } = useAuth();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onLogout() {
    await signOut();
    await clearLocalUserData();
    navigate('/sign-in', { replace: true });
  }

  async function onDelete(e: FormEvent) {
    e.preventDefault();
    if (confirm !== user?.username) {
      setError('Type your username to confirm deletion.');
      return;
    }
    if (!accessToken) return;
    setBusy(true);
    setError('');
    try {
      await api.deleteAccount(accessToken);
      await clearLocalUserData();
      await signOut();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1>Account</h1>
          <p className="muted">Signed in as {user?.username}</p>
        </div>
        <button type="button" className="btn btn-ghost dark" onClick={() => void onLogout()}>
          Log out
        </button>
      </header>

      <section className="panel">
        <p>
          <strong>Username:</strong> {user?.username}
        </p>
        <p>
          <strong>Email:</strong> {maskEmail(user?.email ?? '')}
        </p>
        <p className="muted hint">Username cannot be changed in v1.</p>
      </section>

      <section className="panel">
        <h2 className="section-title">Delete account</h2>
        <p className="muted">This permanently removes cloud data for this account.</p>
        <form className="form" onSubmit={(e) => void onDelete(e)}>
          {error ? <p className="form-error">{error}</p> : null}
          <div className="field">
            <label htmlFor="confirm-user">Type your username to confirm</label>
            <input id="confirm-user" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          <button className="btn btn-danger" type="submit" disabled={busy}>
            {busy ? 'Deleting…' : 'Delete account'}
          </button>
        </form>
      </section>
    </div>
  );
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] ?? ''}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

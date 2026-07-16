import { useMemo, useState } from 'react';
import { useSync } from '../hooks/useSync';
import { downloadText, printHistoryPdf, sessionsToCsv } from '../lib/export';
import { useAuth } from '../hooks/useAuth';

export function HistoryPage() {
  const { sessions, loading, saveSession } = useSync();
  const { user } = useAuth();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => !q || s.chantName.toLowerCase().includes(q));
  }, [sessions, query]);

  if (loading) {
    return (
      <div className="panel">
        <div className="skeleton title" />
        <div className="skeleton block" />
      </div>
    );
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1>History</h1>
          <p className="muted">{filtered.length} sessions</p>
        </div>
        <div className="cta-row">
          <button
            type="button"
            className="btn btn-ghost dark"
            onClick={() =>
              downloadText(
                `ramakoti-history-${new Date().toISOString().slice(0, 10)}.csv`,
                sessionsToCsv(sessions),
                'text/csv'
              )
            }
          >
            Export CSV
          </button>
          <button
            type="button"
            className="btn btn-ghost dark"
            onClick={() => printHistoryPdf(sessions, user?.username ?? 'devotee')}
          >
            Export PDF
          </button>
        </div>
      </header>

      <label className="field">
        <span>Filter by chant</span>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Rama" />
      </label>

      {filtered.length === 0 ? (
        <p className="muted">No sessions yet. Start counting from Home.</p>
      ) : (
        <ul className="list">
          {filtered.map((s) => (
            <li key={s.clientId} className="list-row">
              <div>
                <strong>{s.chantName}</strong>
                <p className="muted">
                  {new Date(s.startedAt).toLocaleString()} · {s.count} · {s.durationSeconds}s
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost dark"
                onClick={() =>
                  void saveSession({
                    ...s,
                    deleted: true,
                    updatedAt: new Date().toISOString(),
                  })
                }
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

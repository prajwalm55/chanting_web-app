import { useEffect, useMemo, useRef, useState } from 'react';
import { createEmptySession, useSync } from '../hooks/useSync';
import { useSpeechCounter } from '../hooks/useSpeechCounter';

export function HomePage() {
  const {
    loading,
    preferences,
    allChants,
    sessions,
    saveSession,
    savePreferences,
    status,
  } = useSync();

  const selected = useMemo(
    () => allChants.find((c) => c.id === preferences.selectedChantId) ?? allChants[0]!,
    [allChants, preferences.selectedChantId]
  );

  const [session, setSession] = useState(() =>
    createEmptySession(selected.id, selected.name)
  );
  const [active, setActive] = useState(false);
  const startedAtMs = useRef(Date.now());
  const lastAutosaveCount = useRef(0);

  const displayTotals = useMemo(() => {
    const others = sessions.filter((s) => s.clientId !== session.clientId && !s.deleted);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayOthers = others
      .filter((s) => new Date(s.startedAt).getTime() >= todayStart.getTime())
      .reduce((sum, s) => sum + s.count, 0);
    const lifeOthers = others.reduce((sum, s) => sum + s.count, 0);
    return {
      todayCount: todayOthers + session.count,
      lifetimeCount: lifeOthers + session.count,
    };
  }, [sessions, session.clientId, session.count]);

  const speech = useSpeechCounter(selected.phrases);

  // Reset session when chant changes and not actively counting
  useEffect(() => {
    if (active) return;
    setSession(createEmptySession(selected.id, selected.name));
    lastAutosaveCount.current = 0;
    startedAtMs.current = Date.now();
  }, [selected.id, selected.name, active]);

  useEffect(() => {
    speech.setOnMatch((delta) => {
      setSession((prev) => ({
        ...prev,
        count: prev.count + delta,
        updatedAt: new Date().toISOString(),
        durationSeconds: Math.max(
          prev.durationSeconds,
          Math.floor((Date.now() - startedAtMs.current) / 1000)
        ),
      }));
    });
  }, [speech]);

  useEffect(() => {
    if (!active) return;
    const every = preferences.autosaveEveryCounts || 27;
    if (session.count > 0 && session.count - lastAutosaveCount.current >= every) {
      lastAutosaveCount.current = session.count;
      void saveSession({
        ...session,
        updatedAt: new Date().toISOString(),
      });
    }
  }, [session, active, preferences.autosaveEveryCounts, saveSession]);

  // Periodic autosave every 30s while active
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setSession((prev) => {
        const next = {
          ...prev,
          durationSeconds: Math.floor((Date.now() - startedAtMs.current) / 1000),
          updatedAt: new Date().toISOString(),
        };
        void saveSession(next);
        return next;
      });
    }, 30_000);
    return () => window.clearInterval(id);
  }, [active, saveSession]);

  // Space = start/stop
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      void toggleListen();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, speech.listening, session]);

  async function toggleListen() {
    if (active) {
      speech.stop();
      setActive(false);
      const ended = {
        ...session,
        endedAt: new Date().toISOString(),
        durationSeconds: Math.floor((Date.now() - startedAtMs.current) / 1000),
        updatedAt: new Date().toISOString(),
      };
      setSession(ended);
      await saveSession(ended);
      return;
    }
    startedAtMs.current = Date.now();
    lastAutosaveCount.current = session.count;
    const ok = await speech.start();
    setActive(true);
    if (!ok && speech.support === 'unsupported') {
      // Manual-only mode still allowed
    }
  }

  function bump(delta: number) {
    setSession((prev) => {
      const next = {
        ...prev,
        count: Math.max(0, prev.count + delta),
        updatedAt: new Date().toISOString(),
      };
      return next;
    });
  }

  if (loading) {
    return (
      <div className="panel">
        <div className="skeleton title" />
        <div className="skeleton counter" />
        <p className="muted">Loading your synced counts…</p>
      </div>
    );
  }

  return (
    <div className="home">
      <header className="page-header">
        <div>
          <h1>Home</h1>
          <p className="muted">
            Today <strong>{displayTotals.todayCount}</strong>
            {' · '}
            Lifetime <strong>{displayTotals.lifetimeCount}</strong>
            {status === 'syncing' ? ' · Syncing…' : null}
            {status === 'offline' ? ' · Offline' : null}
          </p>
        </div>
        <label className="field inline">
          <span>Chant</span>
          <select
            value={selected.id}
            disabled={active}
            onChange={(e) => {
              void savePreferences({ selectedChantId: e.target.value });
            }}
          >
            {allChants.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.builtIn ? '' : ' (custom)'}
              </option>
            ))}
          </select>
        </label>
      </header>

      <section className="counter-stage" aria-live="polite">
        <p className="chant-label">{selected.name}</p>
        <p className="count-display" aria-label="Session count">
          {session.count}
        </p>
        {speech.heard ? (
          <p className="heard-chip" aria-label="Heard transcript">
            Heard: {speech.heard}
          </p>
        ) : (
          <p className="heard-chip quiet">Listening for your chant…</p>
        )}
        {speech.micError ? <p className="form-error">{speech.micError}</p> : null}
        {speech.support === 'unsupported' ? (
          <p className="muted">
            Speech recognition isn’t available here. Use manual +1 / −1 — counting still syncs.
          </p>
        ) : null}

        <div className="cta-row counter-actions">
          <button type="button" className="btn btn-primary" onClick={() => void toggleListen()}>
            {active ? 'Stop' : 'Start listening'}
          </button>
          <button type="button" className="btn btn-ghost dark" onClick={() => bump(1)} aria-label="Add one">
            +1
          </button>
          <button type="button" className="btn btn-ghost dark" onClick={() => bump(-1)} aria-label="Subtract one">
            −1
          </button>
        </div>
        <p className="hint">Space starts or stops · Audio stays in your browser</p>
      </section>
    </div>
  );
}

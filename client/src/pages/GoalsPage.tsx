import { FormEvent, useState } from 'react';
import { createEmptyGoal, useSync } from '../hooks/useSync';
import { newClientId } from '@ramakoti/shared';

export function GoalsPage() {
  const { goals, loading, saveGoal, todayCount, lifetimeCount } = useSync();
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('108');

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const targetCount = Number(target);
    if (!title.trim() || !Number.isFinite(targetCount) || targetCount < 1) return;
    await saveGoal(createEmptyGoal(title.trim(), targetCount));
    setTitle('');
    setTarget('108');
  }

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
          <h1>Goals</h1>
          <p className="muted">Track intentions calmly — progress syncs across devices.</p>
        </div>
      </header>

      <form className="form panel" onSubmit={(e) => void onCreate(e)}>
        <div className="field">
          <label htmlFor="goal-title">Goal title</label>
          <input
            id="goal-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Complete one mala today"
          />
        </div>
        <div className="field">
          <label htmlFor="goal-target">Target count</label>
          <input
            id="goal-target"
            type="number"
            min={1}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" type="submit">
          Add goal
        </button>
      </form>

      <ul className="list">
        {goals.map((g) => {
          const progress =
            g.period === 'daily' ? todayCount : g.period === 'lifetime' ? lifetimeCount : g.progressCount;
          const pct = Math.min(100, Math.round((progress / g.targetCount) * 100));
          return (
            <li key={g.clientId} className="list-row column">
              <div className="list-row">
                <div>
                  <strong>{g.title}</strong>
                  <p className="muted">
                    {progress} / {g.targetCount} ({g.period})
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost dark"
                  onClick={() =>
                    void saveGoal({
                      ...g,
                      deleted: true,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                >
                  Remove
                </button>
              </div>
              <div className="progress" aria-hidden>
                <div className="progress-bar" style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>

      {goals.length === 0 ? <p className="muted">No goals yet.</p> : null}

      <CustomChantsSection />
    </div>
  );
}

function CustomChantsSection() {
  const { customChants, saveCustomChant } = useSync();
  const [name, setName] = useState('');
  const [phrases, setPhrases] = useState('');

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    const phraseList = phrases
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (!name.trim() || !phraseList.length) return;
    const now = new Date().toISOString();
    await saveCustomChant({
      clientId: newClientId('chant'),
      name: name.trim(),
      phrases: phraseList,
      deleted: false,
      updatedAt: now,
      dirty: true,
    });
    setName('');
    setPhrases('');
  }

  return (
    <section className="panel" style={{ marginTop: '2rem' }}>
      <h2 className="section-title">Custom chants</h2>
      <p className="muted">Synced to your account for phone and web.</p>
      <form className="form" onSubmit={(e) => void onAdd(e)}>
        <div className="field">
          <label htmlFor="chant-name">Name</label>
          <input id="chant-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="chant-phrases">Phrases (comma-separated)</label>
          <input
            id="chant-phrases"
            value={phrases}
            onChange={(e) => setPhrases(e.target.value)}
            placeholder="rama, sri rama"
          />
        </div>
        <button className="btn btn-primary" type="submit">
          Add chant
        </button>
      </form>
      <ul className="list">
        {customChants.map((c) => (
          <li key={c.clientId} className="list-row">
            <div>
              <strong>{c.name}</strong>
              <p className="muted">{c.phrases.join(', ')}</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost dark"
              onClick={() =>
                void saveCustomChant({
                  ...c,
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
    </section>
  );
}

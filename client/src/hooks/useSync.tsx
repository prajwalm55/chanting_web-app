import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { liveQuery } from 'dexie';
import { BUILT_IN_CHANTS, newClientId, type Theme } from '@ramakoti/shared';
import { useAuth } from './useAuth';
import {
  computeTotals,
  fullSync,
  getActiveCustomChants,
  getActiveGoals,
  getActiveSessions,
  getPreferences,
  upsertCustomChant,
  upsertGoal,
  upsertPreferences,
  upsertSession,
  type SyncStatus,
} from '../sync/engine';
import type { LocalCustomChant, LocalGoal, LocalPreferences, LocalSession } from '../db/localDb';

type SyncContextValue = {
  status: SyncStatus;
  loading: boolean;
  sessions: LocalSession[];
  goals: LocalGoal[];
  customChants: LocalCustomChant[];
  preferences: LocalPreferences;
  todayCount: number;
  lifetimeCount: number;
  online: boolean;
  syncNow: () => Promise<void>;
  saveSession: (session: LocalSession) => Promise<void>;
  saveGoal: (goal: LocalGoal) => Promise<void>;
  saveCustomChant: (chant: LocalCustomChant) => Promise<void>;
  savePreferences: (prefs: Partial<LocalPreferences>) => Promise<void>;
  allChants: Array<{ id: string; name: string; phrases: string[]; builtIn: boolean }>;
};

const defaultPrefs: LocalPreferences = {
  theme: 'spiritual',
  selectedChantId: 'rama',
  reminderEnabled: false,
  reminderTime: null,
  autosaveEveryCounts: 27,
  updatedAt: new Date(0).toISOString(),
};

const SyncContext = createContext<SyncContextValue | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { accessToken, user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<SyncStatus>('idle');
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<LocalSession[]>([]);
  const [goals, setGoals] = useState<LocalGoal[]>([]);
  const [customChants, setCustomChants] = useState<LocalCustomChant[]>([]);
  const [preferences, setPreferences] = useState<LocalPreferences>(defaultPrefs);
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    const sub = liveQuery(async () => {
      const [s, g, c, p] = await Promise.all([
        getActiveSessions(),
        getActiveGoals(),
        getActiveCustomChants(),
        getPreferences(),
      ]);
      return { s, g, c, p };
    }).subscribe({
      next: ({ s, g, c, p }) => {
        setSessions(s.sort((a, b) => +new Date(b.startedAt) - +new Date(a.startedAt)));
        setGoals(g.sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)));
        setCustomChants(c.sort((a, b) => a.name.localeCompare(b.name)));
        if (p) setPreferences(p);
      },
      error: (err) => console.error('[sync liveQuery]', err),
    });
    return () => sub.unsubscribe();
  }, []);

  const syncNow = useCallback(async () => {
    if (!accessToken) return;
    if (!navigator.onLine) {
      setStatus('offline');
      return;
    }
    setStatus('syncing');
    try {
      await fullSync(accessToken);
      setStatus('idle');
    } catch (err) {
      console.error('[sync]', err);
      setStatus('error');
    }
  }, [accessToken]);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      if (authLoading) return;

      if (!user || !accessToken) {
        // Do not wipe cache until auth has finished loading
        if (!cancelled) {
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      try {
        if (navigator.onLine) {
          await fullSync(accessToken);
          if (!cancelled) setStatus('idle');
        } else if (!cancelled) {
          setStatus('offline');
        }
      } catch {
        if (!cancelled) setStatus('error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, [user, accessToken, authLoading]);

  useEffect(() => {
    if (!accessToken || !online) return;
    const id = window.setInterval(() => {
      void syncNow();
    }, 30_000);
    return () => window.clearInterval(id);
  }, [accessToken, online, syncNow]);

  useEffect(() => {
    if (online && accessToken) {
      void syncNow();
    } else if (!online) {
      setStatus('offline');
    }
  }, [online, accessToken, syncNow]);

  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme;
  }, [preferences.theme]);

  const saveSession = useCallback(
    async (session: LocalSession) => {
      await upsertSession(session);
      if (navigator.onLine && accessToken) {
        void syncNow();
      }
    },
    [accessToken, syncNow]
  );

  const saveGoal = useCallback(
    async (goal: LocalGoal) => {
      await upsertGoal(goal);
      if (navigator.onLine && accessToken) void syncNow();
    },
    [accessToken, syncNow]
  );

  const saveCustomChant = useCallback(
    async (chant: LocalCustomChant) => {
      await upsertCustomChant(chant);
      if (navigator.onLine && accessToken) void syncNow();
    },
    [accessToken, syncNow]
  );

  const savePreferences = useCallback(
    async (partial: Partial<LocalPreferences>) => {
      const next: LocalPreferences = {
        ...preferences,
        ...partial,
        updatedAt: new Date().toISOString(),
      };
      await upsertPreferences(next);
      setPreferences(next);
      if (navigator.onLine && accessToken) void syncNow();
    },
    [preferences, accessToken, syncNow]
  );

  const totals = useMemo(() => computeTotals(sessions), [sessions]);

  const allChants = useMemo(
    () => [
      ...BUILT_IN_CHANTS.map((c) => ({
        id: c.id,
        name: c.name,
        phrases: c.phrases,
        builtIn: true as const,
      })),
      ...customChants.map((c) => ({
        id: c.clientId,
        name: c.name,
        phrases: c.phrases,
        builtIn: false as const,
      })),
    ],
    [customChants]
  );

  const value: SyncContextValue = {
    status,
    loading,
    sessions,
    goals,
    customChants,
    preferences,
    todayCount: totals.todayCount,
    lifetimeCount: totals.lifetimeCount,
    online,
    syncNow,
    saveSession,
    saveGoal,
    saveCustomChant,
    savePreferences,
    allChants,
  };

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used within SyncProvider');
  return ctx;
}

export function createEmptySession(chantId: string, chantName: string): LocalSession {
  const now = new Date().toISOString();
  return {
    clientId: newClientId('ses'),
    chantId,
    chantName,
    count: 0,
    durationSeconds: 0,
    startedAt: now,
    endedAt: null,
    deleted: false,
    updatedAt: now,
    dirty: true,
  };
}

export function createEmptyGoal(title: string, targetCount: number): LocalGoal {
  const now = new Date().toISOString();
  return {
    clientId: newClientId('goal'),
    title,
    targetCount,
    chantId: null,
    period: 'lifetime',
    progressCount: 0,
    completed: false,
    deleted: false,
    updatedAt: now,
    dirty: true,
  };
}

export type { Theme };

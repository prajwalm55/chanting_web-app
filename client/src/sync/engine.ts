import type {
  CustomChantInput,
  GoalInput,
  PreferencesInput,
  SessionInput,
} from '@ramakoti/shared';
import { api, type Snapshot } from '../api/client';
import {
  clearLocalUserData,
  db,
  type LocalCustomChant,
  type LocalGoal,
  type LocalPreferences,
  type LocalSession,
} from '../db/localDb';

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';

function stripDirty<T extends { dirty?: boolean }>(row: T): Omit<T, 'dirty'> {
  const { dirty: _d, ...rest } = row;
  return rest;
}

export async function applySnapshot(snapshot: Snapshot) {
  await db.transaction('rw', db.sessions, db.goals, db.customChants, db.preferences, db.meta, async () => {
    await db.sessions.clear();
    await db.goals.clear();
    await db.customChants.clear();

    if (snapshot.sessions.length) {
      await db.sessions.bulkPut(snapshot.sessions.map((s) => ({ ...s, dirty: false })));
    }
    if (snapshot.goals.length) {
      await db.goals.bulkPut(snapshot.goals.map((g) => ({ ...g, dirty: false })));
    }
    if (snapshot.customChants.length) {
      await db.customChants.bulkPut(snapshot.customChants.map((c) => ({ ...c, dirty: false })));
    }

    await db.preferences.put({ id: 'me', ...snapshot.preferences, dirty: false });
    await db.meta.put({
      id: 'sync',
      lastSyncedAt: snapshot.serverTime,
      offlineQueue: 0,
    });
  });
}

export async function pullAndMerge(accessToken: string) {
  const snapshot = await api.snapshot(accessToken);
  // Preserve dirty local rows (unsynced) — merge LWW for clean rows only
  const dirtySessions = await db.sessions.filter((s) => Boolean(s.dirty)).toArray();
  const dirtyGoals = await db.goals.filter((g) => Boolean(g.dirty)).toArray();
  const dirtyChants = await db.customChants.filter((c) => Boolean(c.dirty)).toArray();
  const dirtyPrefs = await db.preferences.get('me');

  await applySnapshot(snapshot);

  for (const s of dirtySessions) {
    const remote = snapshot.sessions.find((r) => r.clientId === s.clientId);
    if (!remote || new Date(s.updatedAt) >= new Date(remote.updatedAt)) {
      await db.sessions.put({ ...s, dirty: true });
    }
  }
  for (const g of dirtyGoals) {
    const remote = snapshot.goals.find((r) => r.clientId === g.clientId);
    if (!remote || new Date(g.updatedAt) >= new Date(remote.updatedAt)) {
      await db.goals.put({ ...g, dirty: true });
    }
  }
  for (const c of dirtyChants) {
    const remote = snapshot.customChants.find((r) => r.clientId === c.clientId);
    if (!remote || new Date(c.updatedAt) >= new Date(remote.updatedAt)) {
      await db.customChants.put({ ...c, dirty: true });
    }
  }
  if (dirtyPrefs?.dirty) {
    const remoteAt = snapshot.preferences.updatedAt;
    if (new Date(dirtyPrefs.updatedAt) >= new Date(remoteAt)) {
      await db.preferences.put(dirtyPrefs);
    }
  }

  return snapshot;
}

export async function pushDirty(accessToken: string) {
  const sessions = (await db.sessions.filter((s) => Boolean(s.dirty)).toArray()).map(
    (s) => stripDirty(s) as SessionInput
  );
  const goals = (await db.goals.filter((g) => Boolean(g.dirty)).toArray()).map(
    (g) => stripDirty(g) as GoalInput
  );
  const customChants = (await db.customChants.filter((c) => Boolean(c.dirty)).toArray()).map(
    (c) => stripDirty(c) as CustomChantInput
  );
  const prefsRow = await db.preferences.get('me');
  const preferences =
    prefsRow?.dirty ? (stripDirty(prefsRow) as PreferencesInput) : undefined;

  if (!sessions.length && !goals.length && !customChants.length && !preferences) {
    return null;
  }

  const result = await api.push(accessToken, {
    sessions,
    goals,
    customChants,
    preferences,
  });

  await applySnapshot(result.snapshot);
  return result.snapshot;
}

export async function fullSync(accessToken: string) {
  await pushDirty(accessToken);
  return pullAndMerge(accessToken);
}

export async function upsertSession(session: LocalSession) {
  await db.sessions.put({ ...session, dirty: true });
}

export async function upsertGoal(goal: LocalGoal) {
  await db.goals.put({ ...goal, dirty: true });
}

export async function upsertCustomChant(chant: LocalCustomChant) {
  await db.customChants.put({ ...chant, dirty: true });
}

export async function upsertPreferences(prefs: LocalPreferences) {
  await db.preferences.put({ id: 'me', ...prefs, dirty: true });
}

export async function getActiveSessions(): Promise<LocalSession[]> {
  return db.sessions.filter((s) => !s.deleted).toArray();
}

export async function getActiveGoals(): Promise<LocalGoal[]> {
  return db.goals.filter((g) => !g.deleted).toArray();
}

export async function getActiveCustomChants(): Promise<LocalCustomChant[]> {
  return db.customChants.filter((c) => !c.deleted).toArray();
}

export async function getPreferences(): Promise<LocalPreferences | null> {
  const row = await db.preferences.get('me');
  if (!row) return null;
  const { id: _id, ...rest } = row;
  return rest;
}

export { clearLocalUserData };

export function computeTotals(sessions: LocalSession[]) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const active = sessions.filter((s) => !s.deleted);
  const todayCount = active
    .filter((s) => new Date(s.startedAt).getTime() >= todayStart.getTime())
    .reduce((sum, s) => sum + s.count, 0);
  const lifetimeCount = active.reduce((sum, s) => sum + s.count, 0);
  return { todayCount, lifetimeCount };
}

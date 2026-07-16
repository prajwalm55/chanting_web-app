import Dexie, { type Table } from 'dexie';
import type {
  CustomChantInput,
  GoalInput,
  PreferencesInput,
  SessionInput,
} from '@ramakoti/shared';

export type LocalSession = SessionInput & { dirty?: boolean };
export type LocalGoal = GoalInput & { dirty?: boolean };
export type LocalCustomChant = CustomChantInput & { dirty?: boolean };
export type LocalPreferences = PreferencesInput & { dirty?: boolean };

export type SyncMeta = {
  id: string;
  lastSyncedAt: string | null;
  offlineQueue: number;
};

class RamakotiDb extends Dexie {
  sessions!: Table<LocalSession, string>;
  goals!: Table<LocalGoal, string>;
  customChants!: Table<LocalCustomChant, string>;
  preferences!: Table<LocalPreferences & { id: string }, string>;
  meta!: Table<SyncMeta, string>;

  constructor() {
    super('ramakoti');
    this.version(1).stores({
      sessions: 'clientId, updatedAt, startedAt, deleted, dirty',
      goals: 'clientId, updatedAt, deleted, dirty',
      customChants: 'clientId, updatedAt, deleted, dirty',
      preferences: 'id',
      meta: 'id',
    });
  }
}

export const db = new RamakotiDb();

export async function clearLocalUserData() {
  await Promise.all([
    db.sessions.clear(),
    db.goals.clear(),
    db.customChants.clear(),
    db.preferences.clear(),
    db.meta.clear(),
  ]);
}

import { syncPushSchema, type SyncPushInput } from '@ramakoti/shared';
import { ChantSession } from '../models/ChantSession.js';
import { CustomChant } from '../models/CustomChant.js';
import { Goal } from '../models/Goal.js';
import { Preferences } from '../models/Preferences.js';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { AppError } from '../utils/errors.js';

function toIso(d: Date | string | null | undefined): string | null {
  if (!d) return null;
  return new Date(d).toISOString();
}

function isNewer(incoming: string, existing: Date | undefined): boolean {
  if (!existing) return true;
  return new Date(incoming).getTime() >= existing.getTime();
}

export async function getSnapshot(userId: string) {
  const [sessions, goals, customChants, preferences, user] = await Promise.all([
    ChantSession.find({ userId }).lean(),
    Goal.find({ userId }).lean(),
    CustomChant.find({ userId }).lean(),
    Preferences.findOne({ userId }).lean(),
    User.findById(userId).lean(),
  ]);

  if (!user) throw new AppError('User not found.', 404);

  const activeSessions = sessions.filter((s) => !s.deleted);
  const todayStart = startOfLocalDay(new Date());
  const todayCount = activeSessions
    .filter((s) => new Date(s.startedAt).getTime() >= todayStart.getTime())
    .reduce((sum, s) => sum + s.count, 0);
  const lifetimeCount = activeSessions.reduce((sum, s) => sum + s.count, 0);

  return {
    profile: {
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
    },
    totals: { todayCount, lifetimeCount },
    sessions: sessions.map(mapSession),
    goals: goals.map(mapGoal),
    customChants: customChants.map(mapCustomChant),
    preferences: preferences
      ? mapPreferences(preferences)
      : {
          theme: 'spiritual' as const,
          selectedChantId: 'rama',
          reminderEnabled: false,
          reminderTime: null,
          autosaveEveryCounts: 27,
          updatedAt: new Date(0).toISOString(),
        },
    serverTime: new Date().toISOString(),
  };
}

export async function pushSync(userId: string, raw: unknown) {
  const data = syncPushSchema.parse(raw) as SyncPushInput;
  const results = {
    sessionsUpserted: 0,
    goalsUpserted: 0,
    customChantsUpserted: 0,
    preferencesUpdated: false,
  };

  for (const item of data.sessions) {
    const existing = await ChantSession.findOne({ userId, clientId: item.clientId });
    if (existing && !isNewer(item.updatedAt, existing.updatedAt)) continue;
    await ChantSession.findOneAndUpdate(
      { userId, clientId: item.clientId },
      {
        $set: {
          chantId: item.chantId,
          chantName: item.chantName,
          count: item.count,
          durationSeconds: item.durationSeconds ?? 0,
          startedAt: new Date(item.startedAt),
          endedAt: item.endedAt ? new Date(item.endedAt) : null,
          deleted: item.deleted ?? false,
          updatedAt: new Date(item.updatedAt),
        },
        $setOnInsert: { userId, clientId: item.clientId },
      },
      { upsert: true, new: true }
    );
    results.sessionsUpserted += 1;
  }

  for (const item of data.goals) {
    const existing = await Goal.findOne({ userId, clientId: item.clientId });
    if (existing && !isNewer(item.updatedAt, existing.updatedAt)) continue;
    await Goal.findOneAndUpdate(
      { userId, clientId: item.clientId },
      {
        $set: {
          title: item.title,
          targetCount: item.targetCount,
          chantId: item.chantId ?? null,
          period: item.period ?? 'lifetime',
          progressCount: item.progressCount ?? 0,
          completed: item.completed ?? false,
          deleted: item.deleted ?? false,
          updatedAt: new Date(item.updatedAt),
        },
        $setOnInsert: { userId, clientId: item.clientId },
      },
      { upsert: true, new: true }
    );
    results.goalsUpserted += 1;
  }

  for (const item of data.customChants) {
    const existing = await CustomChant.findOne({ userId, clientId: item.clientId });
    if (existing && !isNewer(item.updatedAt, existing.updatedAt)) continue;
    await CustomChant.findOneAndUpdate(
      { userId, clientId: item.clientId },
      {
        $set: {
          name: item.name,
          phrases: item.phrases,
          deleted: item.deleted ?? false,
          updatedAt: new Date(item.updatedAt),
        },
        $setOnInsert: { userId, clientId: item.clientId },
      },
      { upsert: true, new: true }
    );
    results.customChantsUpserted += 1;
  }

  if (data.preferences) {
    const existing = await Preferences.findOne({ userId });
    if (!existing || isNewer(data.preferences.updatedAt, existing.updatedAt)) {
      await Preferences.findOneAndUpdate(
        { userId },
        {
          $set: {
            theme: data.preferences.theme,
            selectedChantId: data.preferences.selectedChantId,
            reminderEnabled: data.preferences.reminderEnabled,
            reminderTime: data.preferences.reminderTime ?? null,
            autosaveEveryCounts: data.preferences.autosaveEveryCounts,
            updatedAt: new Date(data.preferences.updatedAt),
          },
          $setOnInsert: { userId },
        },
        { upsert: true, new: true }
      );
      results.preferencesUpdated = true;
    }
  }

  const snapshot = await getSnapshot(userId);
  return { results, snapshot };
}

export async function deleteAccount(userId: string) {
  await Promise.all([
    ChantSession.deleteMany({ userId }),
    Goal.deleteMany({ userId }),
    CustomChant.deleteMany({ userId }),
    Preferences.deleteMany({ userId }),
    RefreshToken.deleteMany({ userId }),
    User.findByIdAndDelete(userId),
  ]);
}

function mapSession(s: {
  clientId: string;
  chantId: string;
  chantName: string;
  count: number;
  durationSeconds?: number | null;
  startedAt: Date;
  endedAt?: Date | null;
  deleted?: boolean | null;
  updatedAt: Date;
}) {
  return {
    clientId: s.clientId,
    chantId: s.chantId,
    chantName: s.chantName,
    count: s.count,
    durationSeconds: s.durationSeconds ?? 0,
    startedAt: toIso(s.startedAt)!,
    endedAt: toIso(s.endedAt ?? null),
    deleted: Boolean(s.deleted),
    updatedAt: toIso(s.updatedAt)!,
  };
}

function mapGoal(g: {
  clientId: string;
  title: string;
  targetCount: number;
  chantId?: string | null;
  period?: string;
  progressCount?: number;
  completed?: boolean;
  deleted?: boolean;
  updatedAt: Date;
}) {
  return {
    clientId: g.clientId,
    title: g.title,
    targetCount: g.targetCount,
    chantId: g.chantId ?? null,
    period: (g.period ?? 'lifetime') as 'daily' | 'weekly' | 'lifetime' | 'custom',
    progressCount: g.progressCount ?? 0,
    completed: Boolean(g.completed),
    deleted: Boolean(g.deleted),
    updatedAt: toIso(g.updatedAt)!,
  };
}

function mapCustomChant(c: {
  clientId: string;
  name: string;
  phrases: string[];
  deleted?: boolean;
  updatedAt: Date;
}) {
  return {
    clientId: c.clientId,
    name: c.name,
    phrases: c.phrases,
    deleted: Boolean(c.deleted),
    updatedAt: toIso(c.updatedAt)!,
  };
}

function mapPreferences(p: {
  theme?: string;
  selectedChantId?: string;
  reminderEnabled?: boolean;
  reminderTime?: string | null;
  autosaveEveryCounts?: number;
  updatedAt: Date;
}) {
  return {
    theme: (p.theme ?? 'spiritual') as 'light' | 'dark' | 'spiritual',
    selectedChantId: p.selectedChantId ?? 'rama',
    reminderEnabled: Boolean(p.reminderEnabled),
    reminderTime: p.reminderTime ?? null,
    autosaveEveryCounts: p.autosaveEveryCounts ?? 27,
    updatedAt: toIso(p.updatedAt)!,
  };
}

function startOfLocalDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

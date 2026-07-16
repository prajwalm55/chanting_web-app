import { z } from 'zod';

export const clientIdSchema = z
  .string()
  .trim()
  .min(8)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid client id');

export const themeSchema = z.enum(['light', 'dark', 'spiritual']);

export const sessionSchema = z.object({
  clientId: clientIdSchema,
  chantId: z.string().min(1).max(80),
  chantName: z.string().min(1).max(120),
  count: z.number().int().min(0).max(1_000_000),
  durationSeconds: z.number().int().min(0).max(86_400).default(0),
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime().optional().nullable(),
  deleted: z.boolean().default(false),
  updatedAt: z.string().datetime(),
});

export const goalSchema = z.object({
  clientId: clientIdSchema,
  title: z.string().trim().min(1).max(120),
  targetCount: z.number().int().min(1).max(10_000_000),
  chantId: z.string().min(1).max(80).optional().nullable(),
  period: z.enum(['daily', 'weekly', 'lifetime', 'custom']).default('lifetime'),
  progressCount: z.number().int().min(0).max(10_000_000).default(0),
  completed: z.boolean().default(false),
  deleted: z.boolean().default(false),
  updatedAt: z.string().datetime(),
});

export const customChantSchema = z.object({
  clientId: clientIdSchema,
  name: z.string().trim().min(1).max(80),
  phrases: z.array(z.string().trim().min(1).max(120)).min(1).max(20),
  deleted: z.boolean().default(false),
  updatedAt: z.string().datetime(),
});

export const preferencesSchema = z.object({
  theme: themeSchema.default('spiritual'),
  selectedChantId: z.string().min(1).max(80).default('rama'),
  reminderEnabled: z.boolean().default(false),
  reminderTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Use HH:MM')
    .optional()
    .nullable(),
  autosaveEveryCounts: z.number().int().min(5).max(108).default(27),
  updatedAt: z.string().datetime(),
});

export const syncPushSchema = z.object({
  sessions: z.array(sessionSchema).max(500).default([]),
  goals: z.array(goalSchema).max(100).default([]),
  customChants: z.array(customChantSchema).max(100).default([]),
  preferences: preferencesSchema.optional().nullable(),
});

export type SessionInput = z.infer<typeof sessionSchema>;
export type GoalInput = z.infer<typeof goalSchema>;
export type CustomChantInput = z.infer<typeof customChantSchema>;
export type PreferencesInput = z.infer<typeof preferencesSchema>;
export type SyncPushInput = z.infer<typeof syncPushSchema>;
export type Theme = z.infer<typeof themeSchema>;

export type BuiltInChant = {
  id: string;
  name: string;
  phrases: string[];
  builtIn: true;
};

export const BUILT_IN_CHANTS: BuiltInChant[] = [
  {
    id: 'rama',
    name: 'Rama',
    phrases: ['rama', 'ram', 'sri rama', 'sri ram', 'ram ram'],
    builtIn: true,
  },
  {
    id: 'hare-rama',
    name: 'Hare Rama',
    phrases: ['hare rama', 'hare ram', 'hare krishna', 'hare rama hare krishna'],
    builtIn: true,
  },
  {
    id: 'om-namah-shivaya',
    name: 'Om Namah Shivaya',
    phrases: ['om namah shivaya', 'namah shivaya', 'om namah shivay'],
    builtIn: true,
  },
  {
    id: 'gayatri',
    name: 'Gayatri Mantra',
    phrases: ['om bhur bhuvah svaha', 'gayatri', 'om bhur bhuvah'],
    builtIn: true,
  },
  {
    id: 'om',
    name: 'Om',
    phrases: ['om', 'aum'],
    builtIn: true,
  },
];

export function newClientId(prefix = 'c'): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 64);
}

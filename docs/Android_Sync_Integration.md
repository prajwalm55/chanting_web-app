# Android integration (Phase 4)

This web monorepo does not contain the original Kotlin Android app. Wire the existing Ramakoti Android project to the same API.

## Auth

| Endpoint | Body |
|----------|------|
| `POST /auth/signup` | `{ username, email, password }` |
| `POST /auth/signin` | `{ username, password }` only |
| `POST /auth/forgot-password` | `{ email }` |
| `POST /auth/verify-otp` | `{ email, otp }` |
| `POST /auth/reset-password` | `{ email, otp, newPassword }` |
| `POST /auth/refresh` | `{ refreshToken }` |
| `POST /auth/logout` | `{ refreshToken }` |
| `GET /me` | Bearer access token |

Store access + refresh tokens in EncryptedSharedPreferences / DataStore.

## Sync

| Endpoint | Purpose |
|----------|---------|
| `GET /sync/snapshot` | Full pull |
| `POST /sync/push` | Batch upsert (LWW by `updatedAt`) |

Push payload shape (see `@ramakoti/shared`):

```json
{
  "sessions": [{ "clientId", "chantId", "chantName", "count", "durationSeconds", "startedAt", "endedAt", "deleted", "updatedAt" }],
  "goals": [{ "clientId", "title", "targetCount", "chantId", "period", "progressCount", "completed", "deleted", "updatedAt" }],
  "customChants": [{ "clientId", "name", "phrases", "deleted", "updatedAt" }],
  "preferences": { "theme", "selectedChantId", "reminderEnabled", "reminderTime", "autosaveEveryCounts", "updatedAt" }
}
```

### Rules

1. Increment counts locally during speech (Room).
2. Autosave / push on pause, stop, every N counts, or every ~30s.
3. Conflicts: last-write-wins by `updatedAt`.
4. Guest mode: keep Room data; on first login prompt “Upload local data to my account?” then push with new `clientId`s.
5. Soft-delete with `deleted: true` (do not hard-delete until tombstone synced).

## Suggested Android modules

- `feature-auth` — Compose screens matching web flows
- `data-remote` — Retrofit/Ktor API client
- `data-sync` — WorkManager periodic sync + online observer
- Reuse existing `ChantNormalizer` (web ports the same rules in `@ramakoti/shared`)

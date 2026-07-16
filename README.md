# Ramakoti

Sacred chant companion — Web + API with multi-device sync. Designed for parity with the existing Android app.

See [PRD](docs/Ramakoti_Website_and_Auth_PRD.md) and [Android integration notes](docs/Android_Sync_Integration.md).

## Monorepo structure

```
client/           React + Vite SPA (UI)
server/           Express + TypeScript API (auth + sync)
packages/shared   Zod schemas, built-in chants, ChantNormalizer
docs/             PRD + Android sync contract
```

## Features (complete for web)

- **Auth:** signup, username-only sign-in, email OTP forgot-password, JWT + refresh, logout, delete account
- **Sync:** snapshot/push, IndexedDB (Dexie) cache, offline queue, LWW by `updatedAt`, 30s autosync
- **Home:** Web Speech API counting + Heard chip + manual ±1 + Space shortcut
- **History / Statistics / Goals / Custom chants / Settings / Account**
- **Extras:** streak heat-map, CSV + print PDF export, theme (spiritual/light/dark), installable PWA

## Prerequisites

- Node.js 18+ (22 recommended via `.nvmrc`)
- MongoDB Atlas / local **or** `MONGODB_URI=memory` for local demos

```bash
nvm use
cp .env.example .env
npm install
npm run build --workspace=@ramakoti/shared
```

## Run

```bash
npm run dev:server   # http://localhost:4000
npm run dev:client   # http://localhost:5173
```

(Aliases `dev:api` / `dev:web` still work.)

OTP codes log to the API console when `LOG_OTP=true`.

## How sync works

1. UI writes go to **Dexie** first (optimistic, snappy counting).
2. Dirty rows are **pushed** to `POST /sync/push`.
3. Device **pulls** `GET /sync/snapshot` and merges (dirty local rows win if newer).
4. Online reconnect and a 30s timer trigger sync. Status shows Offline / Syncing / Synced.

Speech audio never leaves the browser for recognition.

## API surface

| Area | Routes |
|------|--------|
| Auth | `/auth/signup` `/signin` `/logout` `/forgot-password` `/verify-otp` `/reset-password` `/refresh` |
| Me | `GET /me` |
| Sync | `GET /sync/snapshot` `POST /sync/push` |
| Account | `DELETE /account` |

## Phases

| Phase | Status |
|-------|--------|
| 1 Auth | Done |
| 2 Sync + app data screens | Done |
| 3 Speech counting UX | Done |
| 4 Android wiring | Contract in `docs/Android_Sync_Integration.md` (app lives in separate repo) |
| 5 Polish (heat-map, export, PWA) | Done |

## Privacy

Microphone audio is processed in-browser only. Account passwords are bcrypt-hashed; OTPs are hashed at rest.

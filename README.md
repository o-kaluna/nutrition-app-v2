# nutrition-app-v2

Expo (React Native) nutrition tracking app with a local-first multilingual meal parser and an optional backend AI fallback for unresolved food terms.

## Repo layout

```
nutrition-app-v2/   ← Expo app (iOS / Android / Web)
server/             ← Node.js/Express food resolver API (TypeScript)
```

---

## Fresh clone — install everything

```bash
npm run setup
```

This runs `npm install` for the Expo app **and** `npm install --prefix server` for the backend in one step.

> If you prefer separate installs:
> ```bash
> npm install
> npm install --prefix server
> ```

---

## Validation (run from repo root)

```bash
# Expo app
npm run typecheck       # tsc --noEmit (excludes server/)
npm run lint            # expo lint

# Backend
npm run typecheck:server   # cd server && tsc --noEmit
```

All three must exit 0 after a fresh install.

---

## Running the app

```bash
npx expo start          # then press i (iOS), a (Android), or w (web)
```

### AI fallback (optional)

The deterministic parser works without the server. To enable AI fallback for unresolved food phrases:

**1. Configure the app** — create `.env.local` in the repo root:

```
# iOS Simulator
EXPO_PUBLIC_API_BASE_URL=http://localhost:3001

# Android Emulator
# EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:3001

# Physical device (use your machine's LAN IP)
# EXPO_PUBLIC_API_BASE_URL=http://192.168.x.x:3001
```

**2. Configure the server** — create `server/.env.local`:

```
OPENAI_API_KEY=sk-...
PORT=3001
```

> ⚠️ `OPENAI_API_KEY` must never appear in the Expo app or be prefixed with `EXPO_PUBLIC_`.

**3. Start the server**:

```bash
npm run dev:server
# or: cd server && npm run dev
```

---

## Project structure

| Path | Purpose |
|---|---|
| `app/` | Expo Router screens |
| `services/parser.ts` | Deterministic multilingual meal parser |
| `services/ai-resolver.ts` | AI fallback client (calls backend) |
| `services/mock-data.ts` | Seed food catalog (source of truth) |
| `server/src/resolve.ts` | AI fallback route handler |
| `server/src/catalog.json` | `{id,name}[]` mirror of `mock-data.ts` |
| `server/src/index.ts` | Express entry point |

> **Note:** `server/src/catalog.json` must be kept in sync with `services/mock-data.ts` when foods are added.

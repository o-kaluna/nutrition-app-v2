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
OPENAI_API_KEY=sk-...      # AI fallback (optional)
USDA_API_KEY=your_key_here # USDA runtime search (Stage 2)
PORT=3001
```

> ⚠️ Neither key must appear in the Expo app or be prefixed with `EXPO_PUBLIC_`.

**Getting a free USDA API key:** register at <https://fdc.nal.usda.gov/api-guide.html>.
The `DEMO_KEY` fallback has very low rate limits (30 req/hr, 50 req/day) and is **not
suitable for real testing** — USDA runtime search will silently return empty results once
the quota is exhausted. If you see `[usda-runtime] USDA rate limit (429)` in dev logs,
the key is exhausted and must be replaced.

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
| `services/usda-catalog.ts` | Stage 1 static USDA sample (bundled at build time) |
| `services/usda-runtime-search.ts` | Stage 2 runtime USDA search client + candidate scoring |
| `services/usda-importer.ts` | USDA FoodData Central normalizer / rejection rules |
| `server/src/resolve.ts` | AI fallback route handler |
| `server/src/usda-search.ts` | USDA FDC proxy (`GET /api/food/usda-search`) |
| `server/src/catalog.json` | `{id,name}[]` mirror of `mock-data.ts` |
| `server/src/index.ts` | Express entry point |

> **Note:** `server/src/catalog.json` must be kept in sync with `services/mock-data.ts` when foods are added.

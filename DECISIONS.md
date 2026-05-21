# Architecture Decisions

## USDA Stage 2: Runtime FoodData Central Search

**Date:** 2026-05-21
**Status:** Accepted — founder QA passed with personal API key

### Context

Stage 1 bundles a small static USDA sample at build time (`services/usda-catalog.ts`).
Stage 2 adds a runtime path that queries USDA FoodData Central via a server proxy,
enabling resolution of arbitrary food names not in the local or static catalogs —
including transliterated and Ukrainian-language inputs.

### Decision

A server-side proxy (`server/src/usda-search.ts`) accepts a `q` query string,
requests Foundation and SR Legacy data types only (no branded foods), explicitly
requests macro nutrient IDs so `normalizeUsdaFood` does not reject results, and
returns a simplified `USDAFoodItem[]` payload. The `USDA_API_KEY` never leaves
the server.

The client (`services/usda-runtime-search.ts`) applies:
- Ukrainian→English query translation for common food terms before the FDC request
- Result normalization via `normalizeUsdaFood`
- Local-first deduplication (`CORE_FOOD_NAMES` filter)
- Ingredient-biased candidate scoring for Quick Meal single-food resolution
- 10 s client timeout (exceeds server-side 6 s FDC timeout to avoid silent aborts)

### Root Cause History

Initial founder QA failures (cucumber, огірок, ogirok, кориця) had **two distinct
causes**, both required to be fixed before acceptance:

**1. App logic bugs** — fixed across commits `eea4f01`–`71ee29c`:
- `AbortController` timeout on client (5 s) was shorter than server FDC timeout
  (6 s), causing silent fetch aborts on every Quick Meal USDA call
- Quick Meal mutated the segments array inside `Promise.all` (race condition)
- Candidate pool was too small; only the first result was used, not scored
- Macro nutrients not requested from FDC → `normalizeUsdaFood` rejected valid
  ingredient foods for missing protein/fat/carbs

**2. External dependency / quota exhaustion** — fixed in commit `16e9aba`:
- `DEMO_KEY` was rate-limited (HTTP 429; 30 req/hr / 50 req/day)
- The server swallowed FDC 429 silently as `{ foods: [] }`, making it
  indistinguishable from a genuine "no results" response
- Stage 2 appeared broken even after all app logic bugs were resolved
- Fix: propagate FDC 429 as HTTP 429 to the client; add `console.error` with
  the key registration URL on the server and `console.warn` on the client
- Founder replaced `DEMO_KEY` with a personal free API key; live QA passed

**Acceptance was conditional on founder live QA with a valid personal key —
not on dry-run analysis or curl tests.**

### Consequences

- `USDA_API_KEY` must be set in `server/.env.local` for Stage 2 to function
- `DEMO_KEY` may be used for initial setup but will exhaust under real testing;
  it is **not suitable as a permanent configuration**
- 429 responses are an expected resilience path — the app degrades gracefully:
  the "More from USDA" section stays empty; local-first results are unaffected;
  Quick Meal items fall through to AI fallback or stay unresolved explicitly
- Server logs `[usda-search] FDC rate limit hit (429)` with the registration URL
  when quota is exhausted

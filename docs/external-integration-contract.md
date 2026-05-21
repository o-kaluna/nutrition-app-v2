# External Data Integration Contract

**Status:** Pre-integration planning — USDA / OpenFoodFacts NOT yet wired.
**Accepted base commits:** `30e8966`, `c30772b`
**Last updated:** 2026-05-21

---

## 1. Current Architecture Snapshot

### Resolution chain (as of c30772b)

```
Quick Meal input
  └─ parser.ts  parseMealSegment()
       ├─ resolveLocal(name, cookState)          [primary — searches mockFoods]
       ├─ resolveFood(name, cookState)            [parser internal fallback]
       └─ variantByFat(base, fatPct)             [fat-% dairy selector]

Food Search screen
  └─ food-search.tsx
       ├─ searchLocal(query)  → results ranked by confidence   [query present]
       └─ mockFoods (full list, 23 items)                      [empty query]

AI fallback (unresolved segments only)
  └─ ai-resolver.ts  resolveViaAI()
       └─ POST /api/food/resolve
            └─ server/src/resolve.ts  (OpenAI + catalog.json → foodId)
                  └─ validates foodId against mockFoods
                  └─ mutates FoodItem.aliases in-memory + persists to AsyncStorage
```

### Data currency: `FoodItem` flows everywhere

Every screen, calculation, and snapshot receives a plain `FoodItem`.
The `sourceType` field (`'core' | 'custom' | 'usda' | 'openfoodfacts' | 'learned'`) is already defined
and discriminates origin — no schema change is needed to ingest external data.

### Freeze point: `MealEntrySnapshot`

`createMealEntrySnapshot()` in `utils/nutrition.ts` copies macros + `sourceType` into an immutable
snapshot at save time. Past meals are therefore safe from future catalog changes or food removals.
`MealEntrySnapshot` must NOT be extended with micronutrients or extended metadata — keep it minimal.

### mockFoods assembly (the injection point)

```
mockFoods = [...CORE_FOODS, ...EXTRA_FOODS].sort(by id)
                              ↑
            This is the ONLY place to inject external food arrays.
```

---

## 2. Source-of-Truth Boundary

| Layer | Owner | Authority |
|---|---|---|
| `CORE_FOODS` in `local-catalog.ts` | Curated by founder | **Always wins** for any food it covers. Never overwritten by external sources. |
| `EXTRA_FOODS` in `mock-data.ts` | Legacy extras, will shrink | Same protection as CORE once promoted; candidates for promotion or removal. |
| `USDA` (future) | USDA FoodData Central | Allowed for branded foods, less-common generics, micronutrient enrichment queries. Never for foods already in CORE. |
| `OpenFoodFacts` (future) | OFF barcode/name API | Packaged/branded products only. Runtime search results, never bundled into mockFoods. |
| `learned` aliases | `ai-resolver.ts` + AsyncStorage | Alias-only mutation, never creates new FoodItems. |

**Hard rule:** A `CORE_FOODS` entry for food X is the permanent truth for X.
No external source may overwrite its `caloriesPer100g`, `proteinPer100g`, `fatPer100g`, or `carbsPer100g`.

---

## 3. Resolver Decision Policy

Priority order (first match wins):

```
1. Local exact or alias match  (confidence ≥ 0.85)
   → Use local. Never query external. Done.

2. Local alias/prefix match  (confidence 0.65 – 0.84)
   → Use local if food is a known generic type (brand === 'Generic' or no brand).
   → If query looks branded (contains brand keywords), allow external alongside.

3. Local token match  (confidence 0.45 – 0.64)
   → Use local result. Optionally surface one external candidate as secondary suggestion.

4. No local match  (confidence < 0.45 or null)
   → Allow external search. Present results with sourceType badge in UI.

5. Branded product identified (e.g. product has brand name prefix in query)
   → Skip local. Go directly to external (USDA branded or OFF).
```

**Conflict rule:** If both local and external produce a result for the same food, local wins.
External micronutrient data may be used to *fill gaps* in `micronutrientsPer100g` for core foods,
but only as an explicit enrichment step, never silently.

---

## 4. Normalized Internal Contract for External Food Data

All USDA and OFF data must be normalized into `FoodItem` before any app use.
No screen, store, or utility may consume raw USDA/OFF payloads directly.

```typescript
// Normalization target — already defined in stores/types.ts
// Rules below define required vs optional and namespace conventions.

FoodItem {
  // REQUIRED — reject item if absent or invalid
  id:               "usda_<fdcId>"  |  "off_<barcode>"   // namespaced, never bare numeric
  canonicalName:    string   // USDA description or OFF product_name, sanitized, < 80 chars
  displayName:      string   // same as canonicalName initially
  sourceType:       'usda'   |  'openfoodfacts'
  sourceRef:        string   // fdcId (string) or barcode — REQUIRED for external items
  caloriesPer100g:  number   // > 0; reject item if missing or 0 for non-oil foods
  proteinPer100g:   number   // ≥ 0
  fatPer100g:       number   // ≥ 0
  carbsPer100g:     number   // ≥ 0

  // OPTIONAL — omit rather than fabricate
  brand?:               string    // USDA brand_owner or OFF brands field
  defaultServingGrams?: number    // from USDA gram_weight of first portion, or OFF serving_size_g
  defaultServingLabel?: string    // "serving", "piece", etc.
  aliases?:             []        // empty on ingestion; only AI-learned path adds aliases
  isFavorite?:          false     // never set by importer
  micronutrientsPer100g?: {
    // Map available nutrients by USDA nutrient ID / OFF nutrient key.
    // Use undefined (field absent), never 0, for nutrients not present in source data.
    vitaminC_mg?:    // USDA nutrientId 1162
    vitaminA_mcg?:   // USDA nutrientId 1106
    vitaminD_mcg?:   // USDA nutrientId 1114
    vitaminB12_mcg?: // USDA nutrientId 1178
    folate_mcg?:     // USDA nutrientId 1177
    calcium_mg?:     // USDA nutrientId 1087
    iron_mg?:        // USDA nutrientId 1089
    magnesium_mg?:   // USDA nutrientId 1090
    potassium_mg?:   // USDA nutrientId 1092
    sodium_mg?:      // USDA nutrientId 1093
    zinc_mg?:        // USDA nutrientId 1095
    fiber_g?:        // USDA nutrientId 1079
  }
}
```

### ID namespace rules

| Source | ID format | Example |
|---|---|---|
| CORE_FOODS | Bare integer string | `"1"`, `"17"` |
| EXTRA_FOODS | Bare integer string | `"9"`, `"12"` |
| USDA | `"usda_<fdcId>"` | `"usda_171534"` |
| OpenFoodFacts | `"off_<barcode>"` | `"off_0737628064502"` |

Bare integer namespace is reserved for local foods only. Collision is impossible by construction.

### Cook-state rule for external items

The cook/raw state must be embedded in `canonicalName` during normalization:
- If USDA description contains "raw", "unprepared", "uncooked" → append `, raw` if not already present.
- If USDA description contains "cooked", "boiled", "roasted" → append `, cooked` if not already present.
- If state is ambiguous → leave as-is; the `cookStateBonus` in `local-resolver.ts` will apply appropriate penalties.

---

## 5. Staged Delivery Path

### Stage 0 — Complete ✅
- CORE_FOODS with micronutrient-ready model (`MicronutrientsPer100g`)
- Resolver with confidence-ranked results and cook-state bonus/penalty
- Immutable snapshot-based meal history
- `sourceType` discrimination already in `FoodItem`
- Convention comment documenting value rules in `local-catalog.ts`

### Stage 1 — USDA bundled import (next discrete slice)
1. Create `services/usda-importer.ts` — normalizer function; no runtime, no API calls.
   Converts USDA FoodData Central JSON export items → `FoodItem | null` (null = reject).
2. Create `data/usda-seed.json` — curated ~50–100 high-frequency branded/extended foods,
   pre-normalized offline using the importer. No runtime fetch.
3. Create `services/usda-catalog.ts` — loads `usda-seed.json` and exports `USDA_FOODS: FoodItem[]`.
4. Inject into `mock-data.ts`: `mockFoods = [...CORE_FOODS, ...USDA_FOODS, ...EXTRA_FOODS].sort(...)`.
   Add deduplication guard (see Task B below).
5. Update `food-search.tsx` empty-state to show favorites + recents instead of full list.
6. Add `sourceType` badge display to food search cards for non-core items.

### Stage 2 — OpenFoodFacts runtime search (later)
1. Create `services/off-search.ts` — calls OFF API `/cgi/search.pl?search_terms=…&json=1`.
   Returns `FoodItem[]` with `sourceType: 'openfoodfacts'`, normalized per §4 contract.
2. Show OFF results as a secondary "Web results" section in `food-search.tsx` only.
   Never inject into Quick Meal path. Never into `mockFoods`.
3. Results are ephemeral — only the `MealEntrySnapshot` is persisted, not the FoodItem.

### Stage 3 — Hybrid micronutrient enrichment (future, optional)
- For CORE_FOODS with `undefined` micronutrient fields, allow an offline-first background fetch
  from USDA to fill gaps. Stored in AsyncStorage, never overwrites catalog macros/calories.

---

## 6. Architecture Risks

### R1 — Local truth overwrite
**Risk:** A USDA import produces a food whose name or alias shadows a CORE_FOOD in resolver scoring.
**Mitigation:** Add a deduplication guard in `mock-data.ts` that filters any non-core food
whose `canonicalName.toLowerCase()` matches any CORE_FOODS canonical name.
Also: resolver `cookStateBonus` already favors exact matches; CORE_FOODS exact/alias matches
score ≥ 0.85 while external token matches score ≤ 0.60.

### R2 — Cooked/raw mismatch from USDA
**Risk:** USDA "Chicken, broiler" (no state) injected alongside "Chicken breast, raw" (core),
confusing the resolver's cook-state penalty logic.
**Mitigation:** USDA importer must apply the cook-state canonicalization rule (§4) during normalization.
"Chicken, broiler" without state qualifier → leave as-is; resolver will de-rank it vs exact alias.

### R3 — Branded vs generic confusion in search
**Risk:** User types "milk" and gets a branded product (e.g. "Fairlife Whole Milk") ahead of
"Milk, whole 3.2%" (core generic).
**Mitigation:** `brand === 'Generic'` (or absent brand) items already score higher than branded
items for generic queries via alias matching. Enforce this by ensuring core generics always have
a covering alias for any common generic term.

### R4 — Search UX degradation from list bloat
**Risk:** Adding even 100 USDA foods makes the empty-query full-list in `food-search.tsx` unusable.
Current list = 23 items; 123 would be overwhelming.
**Mitigation:** Task A (below) — fix the empty-state UX before any USDA injection.
This is a **hard prerequisite** for Stage 1.

### R5 — Inconsistent USDA serving size normalization
**Risk:** USDA portion sizes vary (oz, cups, pieces with varying gram weights). Wrong
`defaultServingGrams` misleads users in review screen.
**Mitigation:** Importer must use `gram_weight` from the USDA first portion object.
Reject items where no gram conversion is available; default to `100` as last resort with label "100g".

### R6 — AI resolver catalog drift
**Risk:** AI resolver (`server/src/catalog.json`) doesn't know about USDA/OFF IDs, so it
can't return them. This is actually desirable for now — AI resolver stays scoped to core catalog.
**Note:** When Stage 1 lands, the AI resolver should remain scoped to `CORE_FOODS` IDs only.
USDA/OFF resolution happens through a separate search path, not through AI fallback.

---

## 7. Next 3 Implementation Tasks

### Task A — Fix food-search.tsx empty-state (pre-integration prerequisite)
**Why:** Before adding USDA foods to `mockFoods`, the empty-query full-list must not
show all foods. This is the blocking UX risk.
**What:**
- Replace the `mockFoods` fallback in `food-search.tsx` with `mockFavorites` + `mockRecents`
  (both already exported from `mock-data.ts`).
- Show a section header "Favorites" / "Recents" to distinguish.
**Scope:** ~15 lines in `food-search.tsx`. No logic changes, no new files.
**Acceptance:** Empty query state shows ≤ 15 items; query state shows ranked results as before.

### Task B — Add CORE_FOODS deduplication guard to mockFoods assembly
**Why:** Prevents any future external food from silently shadowing a core food in the resolver.
**What:** In `mock-data.ts`, after the sort, add:
```typescript
const _coreNames = new Set(CORE_FOODS.map((f) => f.canonicalName.toLowerCase()));
// Future external arrays must be filtered through this before spreading into mockFoods:
// e.g. USDA_FOODS.filter((f) => !_coreNames.has(f.canonicalName.toLowerCase()))
```
Add the guard as a comment/stub now, enforce it when Stage 1 lands.
**Scope:** ~5 lines in `mock-data.ts`. Zero behavior change today.

### Task C — Stub `services/usda-importer.ts` with normalization contract
**Why:** Makes the USDA data contract concrete and executable. The next developer session
can immediately fill in the function body without architectural rethinking.
**What:** Create `services/usda-importer.ts` with:
- `USDAFoodItem` input interface (FDC JSON schema — `fdcId`, `description`, `foodNutrients[]`, `brandOwner?`, `foodPortions?`)
- `normalizeUsdaFood(item: USDAFoodItem): FoodItem | null` function signature + documented rejection criteria
- USDA nutrient ID constants for the 12 micronutrients we track
**Scope:** ~60 lines, no runtime imports. Types only + documented stubs.
**Acceptance:** `npm run typecheck` passes; function body is `throw new Error('not implemented')` or returns null.

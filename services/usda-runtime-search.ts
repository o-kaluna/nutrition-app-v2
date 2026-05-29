import { CORE_FOOD_NAMES } from '@/services/mock-data';
import { applyUsdaDisplayMetadata } from '@/services/usda-display-names';
import type { USDAFoodItem } from '@/services/usda-importer';
import { normalizeUsdaFood } from '@/services/usda-importer';
import type { FoodItem } from '@/stores/types';

// ─── USDA Stage 2: runtime search ─────────────────────────────────────────────
// Calls the app server, which proxies USDA FoodData Central /foods/search.
// The USDA API key never touches the client.
//
// Results are EPHEMERAL — they are NOT injected into mockFoods or persisted.
// Only the MealEntrySnapshot is saved when the user confirms a meal entry.
// See docs/external-integration-contract.md §5 Stage 2.
//
// Requires EXPO_PUBLIC_API_BASE_URL pointing to a running server instance.
// If absent or if the server is unreachable, returns [] silently.

const MAX_RUNTIME_RESULTS = 5;
const MAX_RUNTIME_CANDIDATES = 30;

// ─── Error types exposed to callers ──────────────────────────────────────────
// 'timeout'     — AbortError: request took longer than the threshold (Render cold start)
// 'unavailable' — network failure or non-ok HTTP status
export type UsdaRuntimeError = 'timeout' | 'unavailable';

export interface UsdaRuntimeResult {
  foods: FoodItem[];
  error?: UsdaRuntimeError;
}

export interface UsdaResolveResult {
  food: FoodItem | null;
  error?: UsdaRuntimeError;
}

const DEBUG_USDA = __DEV__ && process.env.EXPO_PUBLIC_USDA_DEBUG === '1';

// Narrow Ukrainian→English lookup for USDA FDC queries.
// USDA FDC only understands English; this translates whole-query Ukrainian terms
// before the request is sent. Does not affect local search or UI in any way.
const QUERY_TRANSLATIONS: Record<string, string> = {
  'огірок':    'cucumber',
  'огірки':    'cucumber',
  'ogirok':    'cucumber',
  'ohirok':    'cucumber',
  'oripok':    'cucumber',
  'кориця':    'cinnamon',
  'koritsya':  'cinnamon',
  'koritsia':  'cinnamon',
  'korytsya':  'cinnamon',
  'korytsia':  'cinnamon',
  'морква':    'carrot',
  'морквина':  'carrot',
  'цибуля':    'onion',
  'часник':    'garlic',
  'полуниця':  'strawberry',
  'полуниці':  'strawberries',
  'малина':    'raspberry',
  'ананас':    'pineapple',
  'кавун':     'watermelon',
  'диня':      'melon',
  'гречка':    'buckwheat',
  'буряк':     'beet',
  'перець':    'pepper',
  'горох':     'peas',
  'квасоля':   'beans',
  'нут':       'chickpeas',
  'варений нут': 'chickpeas cooked',
  'сочевиця':  'lentils',
  'варена сочевиця': 'lentils cooked',
  'тунець':    'tuna',
  'фета':      'feta cheese',
  'чіа':       'chia seeds',
  'насіння чіа': 'chia seeds',
  'хумус':     'hummus',
  'арахісова паста': 'peanut butter',
  'арахісове масло': 'peanut butter',
  // ─── Spice / pepper family (multi-word) ─────────────────────────────────────
  'чорний перець':   'black pepper',
  'білий перець':    'white pepper',
  'червоний перець': 'red pepper',
  'лавровий лист':   'bay leaf',
  // ─── Spices (single-word) ────────────────────────────────────────────────────
  'куркума':   'turmeric',
  'паприка':   'paprika',
  'орегано':   'oregano',
  'базилік':   'basil',
  'петрушка':  'parsley',
  'кріп':      'dill',
  'розмарин':  'rosemary',
  // ─── Fruits ──────────────────────────────────────────────────────────────────
  'лимон':     'lemon',
  'апельсин':  'orange',
  'яблуко':    'apple',
  'яблука':    'apple',
  'банан':     'banana',
  'персик':    'peach',
  'персики':   'peach',
  'виноград':  'grapes',
  'слива':     'plum',
  'вишня':     'cherry',
  'груша':     'pear',
  // ─── Vegetables ──────────────────────────────────────────────────────────────
  'капуста':   'cabbage',
  'кукурудза': 'corn',
  'помідор':   'tomato',
  'помідори':  'tomato',
  'картопля':  'potato',
  'баклажан':  'eggplant',
  'кабачок':   'zucchini',
  'броколі':   'broccoli',
  'шпинат':    'spinach',
  'гриби':     'mushroom',
  'гриб':      'mushroom',
};

const BEST_MATCH_MIN_SCORE = 0.6;
const CATEGORY_PREFIXES = new Set(['spice', 'spices', 'herb', 'herbs', 'vegetable', 'vegetables', 'fruit', 'fruits']);
const INGREDIENT_HINTS = new Set([
  'raw',
  'fresh',
  'uncooked',
  'plain',
  'whole',
  'ground',
  'powder',
  'spice',
  'spices',
  'herb',
  'herbs',
]);
const COMPOSITE_HINTS = new Set([
  'bread',
  'bagel',
  'biscuit',
  'cake',
  'cookie',
  'muffin',
  'pastry',
  'pie',
  'roll',
  'donut',
  'doughnut',
  'pizza',
  'sandwich',
  'burger',
  'casserole',
  'stew',
  'soup',
  'sauce',
  'salad',
  'cereal',
  'granola',
  'bar',
  'snack',
  'cracker',
  'chip',
  'chips',
  'pickled',
  'pickle',
  'pickles',
  'flavored',
  'seasoned',
  'candied',
  'frosted',
]);

function normalizeQuery(query: string): string {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9\u0400-\u04ff\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildQueryVariants(query: string): string[] {
  const normalized = normalizeQuery(query);
  if (normalized.length === 0) return [];
  const translated = QUERY_TRANSLATIONS[normalized] ?? normalized;
  return Array.from(new Set([normalized, translated])).filter((q) => q.length > 0);
}

function tokenize(text: string): string[] {
  return text.split(/\s+/).filter((w) => w.length > 1);
}

function scoreCandidateName(name: string, query: string): number {
  if (!query) return 0;
  if (name === query) return 1.0;
  if (name.startsWith(query)) return 0.9;
  if (name.includes(query)) return 0.8;
  const queryTokens = tokenize(query);
  const nameTokens = tokenize(name);
  if (queryTokens.some((qt) => nameTokens.includes(qt))) return 0.7;
  if (queryTokens.some((qt) => nameTokens.some((nt) => nt.startsWith(qt) || qt.startsWith(nt)))) {
    return 0.6;
  }
  return 0;
}

function searchableNames(food: FoodItem): string[] {
  return Array.from(new Set([
    food.canonicalName,
    food.displayName,
    ...(food.aliases ?? []),
  ].map(normalizeQuery).filter((name) => name.length > 0)));
}

function bestSearchableNameScore(food: FoodItem, variants: string[], queryTokens: string[], allQueryTokens: string[]) {
  let best: { score: number; nameTokens: string[] } | null = null;
  for (const name of searchableNames(food)) {
    const baseScore = Math.max(...variants.map((variant) => scoreCandidateName(name, variant)));
    if (baseScore <= 0) continue;
    const nameTokens = tokenize(name);
    const score = baseScore + ingredientBias(nameTokens, queryTokens, allQueryTokens);
    if (!best || score > best.score) best = { score, nameTokens };
  }
  return best;
}

function isIngredientQuery(queryTokens: string[]): boolean {
  if (queryTokens.length === 0) return false;
  if (queryTokens.some((t) => COMPOSITE_HINTS.has(t))) return false;
  return queryTokens.length <= 2;
}

// allQueryTokens = union of tokens from the raw query AND all translated variants.
// Passed to ingredientBias so that translated food tokens ("pepper","black" from
// "чорний перець" → "black pepper") are never wrongly penalised as variant markers.
function buildAllQueryTokens(queryTokens: string[], variants: string[]): string[] {
  return Array.from(new Set([...queryTokens, ...variants.flatMap((v) => tokenize(v))]));
}

function ingredientBias(nameTokens: string[], queryTokens: string[], allQueryTokens: string[]): number {
  if (!isIngredientQuery(queryTokens)) return 0;

  let bonus = 0;
  if (nameTokens[0] === queryTokens[0]) bonus += 0.12;
  if (nameTokens.length >= 2 && CATEGORY_PREFIXES.has(nameTokens[0]) && nameTokens[1] === queryTokens[0]) {
    bonus += 0.15;
  }
  if (nameTokens.some((t) => INGREDIENT_HINTS.has(t) && !queryTokens.includes(t))) bonus += 0.08;

  let penalty = 0;
  for (const token of nameTokens) {
    if (!COMPOSITE_HINTS.has(token) || queryTokens.includes(token)) continue;
    penalty += token.startsWith('pickl') ? 0.35 : 0.25;
  }
  if (penalty > 0.45) penalty = 0.45;

  // Penalize non-trivial variant tokens that are not covered by any query/translation token.
  // Coverage uses prefix matching so plurals are handled correctly:
  //   "cucumbers" is covered by query token "cucumber" (cucumbers.startsWith(cucumber))
  // allQueryTokens includes English translation tokens, so for Ukrainian "чорний перець":
  //   allQueryTokens = ["чорний","перець","black","pepper"]
  //   ⇒ "pepper" and "black" are covered → no penalty for "Spices, pepper, black"
  let variantPenalty = 0;
  for (const t of nameTokens) {
    if (t.length <= 2 || INGREDIENT_HINTS.has(t)) continue;
    const covered = allQueryTokens.some((qt) => qt === t || t.startsWith(qt) || qt.startsWith(t));
    if (!covered) {
      variantPenalty += 0.15;
      if (variantPenalty >= 0.30) break;
    }
  }

  return bonus - penalty - variantPenalty;
}

// Returns true when every non-trivial name token is covered by the query (and its translations).
// "non-trivial" = length > 2, not a generic INGREDIENT_HINTS qualifier, not a CATEGORY_PREFIXES prefix.
// A food is a "base food" for a query when it has no uncovered modifier tokens.
// Example: "Spices, pepper, black" is a base food for "black pepper"
//          but NOT for plain "pepper" ("black" is uncovered).
function isBaseCandidate(nameTokens: string[], allQueryTokens: string[]): boolean {
  for (const t of nameTokens) {
    if (t.length <= 2) continue;
    if (INGREDIENT_HINTS.has(t)) continue;
    if (CATEGORY_PREFIXES.has(t)) continue;
    const covered = allQueryTokens.some(
      (qt) => qt === t || t.startsWith(qt) || qt.startsWith(t),
    );
    if (!covered) return false;
  }
  return true;
}

// Rank a results array so that the best match for rawQuery comes first.
// Used by searchUsdaRuntimeSafe to give Food Search a quality-sorted list.
function rankByQuery(foods: FoodItem[], rawQuery: string): FoodItem[] {
  if (foods.length <= 1) return foods;
  const variants = buildQueryVariants(rawQuery);
  if (variants.length === 0) return foods;
  const queryTokens = tokenize(normalizeQuery(rawQuery));
  const allQueryTokens = buildAllQueryTokens(queryTokens, variants);
  return [...foods]
    .map((food) => {
      const best = bestSearchableNameScore(food, variants, queryTokens, allQueryTokens);
      return { food, score: best?.score ?? 0 };
    })
    .sort((a, b) => b.score - a.score)
    .map((item) => item.food);
}

function pickBestUsdaCandidate(results: FoodItem[], rawQuery: string): FoodItem | null {
  if (results.length === 0) return null;
  const variants = buildQueryVariants(rawQuery);
  if (variants.length === 0) return null;

  const queryTokens = tokenize(normalizeQuery(rawQuery));
  const allQueryTokens = buildAllQueryTokens(queryTokens, variants);
  const ingredientQuery = isIngredientQuery(queryTokens);

  const scored = results
    .map((food) => {
      const best = bestSearchableNameScore(food, variants, queryTokens, allQueryTokens);
      if (!best) return null;
      return { food, score: best.score, nameTokens: best.nameTokens };
    })
    .filter((item): item is { food: FoodItem; score: number; nameTokens: string[] } => item !== null);

  // For ingredient queries: only accept base candidates (all name tokens covered by query).
  // If none qualify, return null — refuse to silently select a variant for a generic query.
  const pool = ingredientQuery
    ? scored.filter((item) => isBaseCandidate(item.nameTokens, allQueryTokens))
    : scored;

  if (DEBUG_USDA) {
    console.log(
      '[usda-runtime] candidates',
      scored.length,
      'base',
      pool.length,
    );
  }

  if (ingredientQuery && pool.length === 0) return null;

  let best: { food: FoodItem; score: number } | null = null;
  for (const item of pool) {
    if (!best || item.score > best.score) best = { food: item.food, score: item.score };
  }

  if (DEBUG_USDA) {
    console.log(
      '[usda-runtime] best candidate',
      best?.food?.canonicalName ?? 'none',
      'score',
      best?.score ?? 0,
    );
  }

  if (!best || best.score < BEST_MATCH_MIN_SCORE) return null;
  return best.food;
}

/**
 * Resolves a single food name via USDA runtime search.
 * Returns the best match (first result after dedup/normalization) or null.
 * Applies the same Ukrainian→English translation as typed Food Search.
 * Used by Quick Meal as a fallback when local resolution fails.
 */
export async function resolveUsdaFoodByName(name: string): Promise<FoodItem | null> {
  const results = await searchUsdaRuntime(name, { limit: MAX_RUNTIME_CANDIDATES });
  return pickBestUsdaCandidate(results, name);
}

/**
 * Structured variant of resolveUsdaFoodByName.
 * Returns { food, error? } so callers can distinguish genuine not-found from
 * timeout / unavailable (Render cold start, network failure).
 * Quick Meal uses this to show honest per-segment failure messaging.
 */
export async function resolveUsdaFoodByNameSafe(name: string): Promise<UsdaResolveResult> {
  const result = await searchUsdaRuntimeSafe(name, { limit: MAX_RUNTIME_CANDIDATES });
  if (result.error) return { food: null, error: result.error };
  return { food: pickBestUsdaCandidate(result.foods, name) };
}

/**
 * Structured variant of searchUsdaRuntime.
 * Returns { foods, error? } — callers can detect timeout vs unavailable vs success.
 * Used by food-search and quick-meal for richer UX messaging.
 */
export async function searchUsdaRuntimeSafe(
  query: string,
  options: { limit?: number; timeoutMs?: number } = {},
): Promise<UsdaRuntimeResult> {
  const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '');
  if (!apiBase) {
    if (__DEV__) console.warn('[usda-runtime] EXPO_PUBLIC_API_BASE_URL not set — runtime USDA search disabled');
    return { foods: [] };
  }

  const q = normalizeQuery(query);
  if (q.length < 3) return { foods: [] };

  const usdaQ = QUERY_TRANSLATIONS[q] ?? q;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const limit = options.limit ?? MAX_RUNTIME_RESULTS;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `${apiBase}/api/food/usda-search?q=${encodeURIComponent(usdaQ)}`;
    if (__DEV__) console.log('[usda-runtime] GET', url);
    const res = await fetch(url, { signal: controller.signal });

    if (!res.ok) {
      if (res.status === 429) {
        console.warn(
          '[usda-runtime] USDA rate limit (429). DEMO_KEY is exhausted.' +
          ' Add a free USDA_API_KEY to server/.env.local:' +
          ' https://fdc.nal.usda.gov/api-guide.html',
        );
      } else if (__DEV__) {
        console.warn('[usda-runtime] server returned', res.status);
      }
      return { foods: [], error: 'unavailable' };
    }

    const data = (await res.json()) as { foods?: USDAFoodItem[] };
    const rawFoods = data.foods ?? [];
    if (DEBUG_USDA) console.log('[usda-runtime] raw count', rawFoods.length);

    const normalized = rawFoods
      .map(normalizeUsdaFood)
      .filter((f): f is FoodItem => f !== null)
      .map(applyUsdaDisplayMetadata);
    if (DEBUG_USDA) console.log('[usda-runtime] normalized count', normalized.length);

    const filtered = normalized
      // Enforce local-first: drop anything whose canonical name is owned by CORE_FOODS
      .filter((f) => !CORE_FOOD_NAMES.has(f.canonicalName.toLowerCase()));
    if (DEBUG_USDA) console.log('[usda-runtime] filtered count', filtered.length);

    return { foods: rankByQuery(filtered, query).slice(0, limit) };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    if (__DEV__) console.warn('[usda-runtime] fetch error:', isAbort ? 'timeout' : err);
    return { foods: [], error: isAbort ? 'timeout' : 'unavailable' };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function searchUsdaRuntime(
  query: string,
  options: { limit?: number } = {},
): Promise<FoodItem[]> {
  const result = await searchUsdaRuntimeSafe(query, options);
  return result.foods;
}

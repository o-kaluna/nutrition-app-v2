import { CORE_FOOD_NAMES } from '@/services/mock-data';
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
  'сочевиця':  'lentils',
};

const BEST_MATCH_MIN_SCORE = 0.6;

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

function pickBestUsdaCandidate(results: FoodItem[], rawQuery: string): FoodItem | null {
  if (results.length === 0) return null;
  const variants = buildQueryVariants(rawQuery);
  if (variants.length === 0) return null;

  let best: { food: FoodItem; score: number } | null = null;
  for (const food of results) {
    const name = normalizeQuery(food.canonicalName);
    const score = Math.max(...variants.map((variant) => scoreCandidateName(name, variant)));
    if (!best || score > best.score) best = { food, score };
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
  const results = await searchUsdaRuntime(name);
  return pickBestUsdaCandidate(results, name);
}

export async function searchUsdaRuntime(query: string): Promise<FoodItem[]> {
  const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '');
  if (!apiBase) {
    if (__DEV__) console.warn('[usda-runtime] EXPO_PUBLIC_API_BASE_URL not set — runtime USDA search disabled');
    return [];
  }

  const q = normalizeQuery(query);
  if (q.length < 3) return [];

  const usdaQ = QUERY_TRANSLATIONS[q] ?? q;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);

  try {
    const url = `${apiBase}/api/food/usda-search?q=${encodeURIComponent(usdaQ)}`;
    if (__DEV__) console.log('[usda-runtime] GET', url);
    const res = await fetch(url, { signal: controller.signal });

    if (!res.ok) {
      if (__DEV__) console.warn('[usda-runtime] server returned', res.status);
      return [];
    }

    const data = (await res.json()) as { foods?: USDAFoodItem[] };

    return (data.foods ?? [])
      .map(normalizeUsdaFood)
      .filter((f): f is FoodItem => f !== null)
      // Enforce local-first: drop anything whose canonical name is owned by CORE_FOODS
      .filter((f) => !CORE_FOOD_NAMES.has(f.canonicalName.toLowerCase()))
      .slice(0, MAX_RUNTIME_RESULTS);
  } catch (err) {
    if (__DEV__) console.warn('[usda-runtime] fetch error:', err);
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

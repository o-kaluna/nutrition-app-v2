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
  'кориця':    'cinnamon',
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

/**
 * Resolves a single food name via USDA runtime search.
 * Returns the best match (first result after dedup/normalization) or null.
 * Applies the same Ukrainian→English translation as typed Food Search.
 * Used by Quick Meal as a fallback when local resolution fails.
 */
export async function resolveUsdaFoodByName(name: string): Promise<FoodItem | null> {
  const results = await searchUsdaRuntime(name);
  return results[0] ?? null;
}

export async function searchUsdaRuntime(query: string): Promise<FoodItem[]> {
  const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '');
  if (!apiBase) {
    if (__DEV__) console.warn('[usda-runtime] EXPO_PUBLIC_API_BASE_URL not set — runtime USDA search disabled');
    return [];
  }

  const q = query.trim();
  if (q.length < 3) return [];

  const usdaQ = QUERY_TRANSLATIONS[q.toLowerCase()] ?? q;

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

import type { FoodItem } from '@/stores/types';
import { normalizeUsdaFood } from '@/services/usda-importer';
import type { USDAFoodItem } from '@/services/usda-importer';
import { CORE_FOOD_NAMES } from '@/services/mock-data';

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

export async function searchUsdaRuntime(query: string): Promise<FoodItem[]> {
  const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '');
  if (!apiBase) return [];

  const q = query.trim();
  if (q.length < 3) return [];

  try {
    const res = await fetch(
      `${apiBase}/api/food/usda-search?q=${encodeURIComponent(q)}`,
      { signal: AbortSignal.timeout(5_000) },
    );

    if (!res.ok) return [];

    const data = (await res.json()) as { foods?: USDAFoodItem[] };

    return (data.foods ?? [])
      .map(normalizeUsdaFood)
      .filter((f): f is FoodItem => f !== null)
      // Enforce local-first: drop anything whose canonical name is owned by CORE_FOODS
      .filter((f) => !CORE_FOOD_NAMES.has(f.canonicalName.toLowerCase()))
      .slice(0, MAX_RUNTIME_RESULTS);
  } catch {
    // Network error, timeout, server down — fail silently; local search still works
    return [];
  }
}

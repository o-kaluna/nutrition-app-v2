import AsyncStorage from '@react-native-async-storage/async-storage';

import { mockFoods } from '@/services/mock-data';

// ─── Storage key ──────────────────────────────────────────────────────────────
// All AI-resolved term→food mappings live under this single AsyncStorage key.
// Shape: Record<foodId, string[]>  (merged into FoodItem.aliases on hydration)

const LEARNED_KEY = 'learned_aliases_v1';

function ensureFoodAliases(foodId: string): string[] | null {
  const food = mockFoods.find((item) => item.id === foodId);
  if (!food) return null;
  food.aliases ??= [];
  return food.aliases;
}

// ─── Hydration (call once on app start) ───────────────────────────────────────
// Loads previously learned aliases from AsyncStorage and merges them into the
// in-memory FoodItem.aliases arrays so the deterministic resolver benefits immediately.

export async function hydrateLearnedAliases(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(LEARNED_KEY);
    if (!raw) return;
    const learned = JSON.parse(raw) as Record<string, string[]>;
    for (const [id, terms] of Object.entries(learned)) {
      const aliases = ensureFoodAliases(id);
      if (!aliases) continue;
      for (const term of terms) {
        if (!aliases.includes(term)) aliases.push(term);
      }
    }
  } catch {
    // Non-fatal — learned aliases simply won't apply this session
  }
}

// ─── Persistence (internal) ───────────────────────────────────────────────────

async function persistAlias(foodId: string, alias: string): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(LEARNED_KEY);
    const store = (raw ? JSON.parse(raw) : {}) as Record<string, string[]>;
    if (!store[foodId]) store[foodId] = [];
    if (!store[foodId].includes(alias)) {
      store[foodId].push(alias);
      await AsyncStorage.setItem(LEARNED_KEY, JSON.stringify(store));
    }
  } catch {
    // Non-fatal
  }
}

// ─── AI fallback ──────────────────────────────────────────────────────────────
// Called ONLY when parseMealSegment returns food=null (unresolved segment).
// Calls our backend endpoint — the OpenAI key never lives in the client.
// Requires EXPO_PUBLIC_API_BASE_URL (e.g. http://localhost:3001).
// If not set, or if backend returns an error, returns false immediately.
//
// On success:
//   1. Validates the returned foodId exists in mockFoods (defense-in-depth)
//   2. Mutates FoodItem.aliases in-memory so the next parseMealSegment call resolves it
//   3. Persists the mapping to AsyncStorage for future sessions
//   4. Returns true — caller should re-run parseMealSegment on the same raw segment
//
// On any failure (no URL, network error, invalid response): returns false silently.

export async function resolveViaAI(rawSegment: string): Promise<boolean> {
  const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '');
  if (!apiBase) return false;

  try {
    const res = await fetch(`${apiBase}/api/food/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ segment: rawSegment }),
    });

    if (!res.ok) return false;

    const data = (await res.json()) as { foodId: string | null; alias?: string };
    if (!data.foodId) return false;

    // Defense-in-depth: validate the returned ID exists in our local catalog
    const food = mockFoods.find((f) => f.id === data.foodId);
    if (!food) return false;

    const alias = (data.alias ?? '').toLowerCase().trim();
    if (alias.length < 2) return false;

    const aliases = ensureFoodAliases(data.foodId);
    if (!aliases) return false;

    // Mutate in-memory aliases immediately
    if (!aliases.includes(alias)) {
      aliases.push(alias);
    }

    // Persist for future sessions
    await persistAlias(data.foodId, alias);
    return true;
  } catch {
    // Network error, JSON parse error, etc. — fall through silently
    return false;
  }
}

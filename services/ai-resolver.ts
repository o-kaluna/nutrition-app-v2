import AsyncStorage from '@react-native-async-storage/async-storage';

import { mockFoods } from '@/services/mock-data';
import { ALIASES } from '@/services/parser';

// ─── Storage key ──────────────────────────────────────────────────────────────
// All AI-resolved term→food mappings live under this single AsyncStorage key.
// Shape: Record<foodId, string[]>  (same structure as ALIASES in parser.ts)

const LEARNED_KEY = 'learned_aliases_v1';

// ─── Hydration (call once on app start) ───────────────────────────────────────
// Loads previously learned aliases from AsyncStorage and merges them into the
// in-memory ALIASES object so the deterministic parser benefits immediately.

export async function hydrateLearnedAliases(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(LEARNED_KEY);
    if (!raw) return;
    const learned = JSON.parse(raw) as Record<string, string[]>;
    for (const [id, terms] of Object.entries(learned)) {
      if (!ALIASES[id]) ALIASES[id] = [];
      for (const term of terms) {
        if (!ALIASES[id].includes(term)) ALIASES[id].push(term);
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
//   2. Mutates ALIASES in-memory so the next parseMealSegment call resolves it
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

    // Mutate in-memory ALIASES immediately
    if (!ALIASES[data.foodId]) ALIASES[data.foodId] = [];
    if (!ALIASES[data.foodId].includes(alias)) {
      ALIASES[data.foodId].push(alias);
    }

    // Persist for future sessions
    await persistAlias(data.foodId, alias);
    return true;
  } catch {
    // Network error, JSON parse error, etc. — fall through silently
    return false;
  }
}

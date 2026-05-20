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
// Uses EXPO_PUBLIC_OPENAI_API_KEY — if not set, returns false immediately.
//
// On success:
//   1. Validates the returned foodId exists in mockFoods
//   2. Mutates ALIASES in-memory so the next parseMealSegment call resolves it
//   3. Persists the mapping to AsyncStorage for future sessions
//   4. Returns true — caller should re-run parseMealSegment on the same raw segment
//
// On any failure (network, parse error, missing key, invalid ID): returns false.

export async function resolveViaAI(rawSegment: string): Promise<boolean> {
  const apiKey = process.env.EXPO_PUBLIC_OPENAI_API_KEY;
  if (!apiKey) return false;

  const catalog = mockFoods.map((f) => `${f.id}: ${f.name}`).join('\n');
  const prompt =
    `Identify the food item in this input: "${rawSegment}"\n` +
    `Match it to exactly ONE item from the catalog below by numeric ID.\n` +
    `If no match, use null.\n` +
    `Catalog:\n${catalog}\n\n` +
    `Reply with ONLY valid JSON, no markdown:\n` +
    `{"foodId":"<id>","alias":"<normalised_food_term_from_input>"} or {"foodId":null}`;

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 60,
        temperature: 0,
      }),
    });

    if (!res.ok) return false;

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = (data.choices?.[0]?.message?.content ?? '').trim();
    if (!text) return false;

    const parsed = JSON.parse(text) as { foodId: string | null; alias?: string };
    if (!parsed.foodId) return false;

    // Validate: the ID must exist in our catalog
    const food = mockFoods.find((f) => f.id === parsed.foodId);
    if (!food) return false;

    const alias = (parsed.alias ?? '').toLowerCase().trim();
    if (alias.length < 2) return false;

    // Mutate in-memory ALIASES immediately
    if (!ALIASES[parsed.foodId]) ALIASES[parsed.foodId] = [];
    if (!ALIASES[parsed.foodId].includes(alias)) {
      ALIASES[parsed.foodId].push(alias);
    }

    // Persist for future sessions
    await persistAlias(parsed.foodId, alias);
    return true;
  } catch {
    // Network error, JSON parse error, etc. — fall through silently
    return false;
  }
}

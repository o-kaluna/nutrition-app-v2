import { mockFoods } from '@/services/mock-data';
import type { FoodItem, ResolvedFood } from '@/stores/types';

export type ResolveCookState = 'raw' | 'cooked' | 'unspecified';

interface ResolveLocalOptions {
  cookState?: ResolveCookState;
}

// ─── Internal match result ────────────────────────────────────────────────────

interface MatchResult {
  type: ResolvedFood['matchType'];
  confidence: number;
  badge: string;
}

function inferCookVariant(food: FoodItem): ResolveCookState {
  const name = food.canonicalName.toLowerCase();
  if (name.includes('dry') || name.includes('raw') || name.includes('uncooked')) return 'raw';
  if (name.includes('cooked') || name.includes('boiled') || name.includes('prepared')) return 'cooked';
  return 'unspecified';
}

function cookStateBonus(food: FoodItem, cookState: ResolveCookState): number {
  const variant = inferCookVariant(food);
  if (cookState === 'raw') {
    if (variant === 'raw') return 0.2;
    if (variant === 'cooked') return -0.12;
    return 0;
  }
  if (cookState === 'cooked') {
    if (variant === 'cooked') return 0.2;
    if (variant === 'raw') return -0.12;
    return 0;
  }
  if (variant === 'cooked') return 0.08;
  if (variant === 'raw') return -0.02;
  return 0.04;
}

// ─── Per-food best-match evaluator ────────────────────────────────────────────
// Checks match types in descending priority order and returns the best one.

function bestMatch(food: FoodItem, q: string, cookState: ResolveCookState): MatchResult | null {
  const name    = food.canonicalName.toLowerCase();
  const aliases = (food.aliases ?? []).map((a) => a.toLowerCase());

  // 1. Exact canonical name
  if (name === q) {
    return { type: 'exact', confidence: 1.0 + cookStateBonus(food, cookState), badge: 'Exact' };
  }

  // 2. Exact alias
  if (aliases.includes(q)) {
    return { type: 'alias', confidence: 0.85 + cookStateBonus(food, cookState), badge: 'Alias' };
  }

  // For multi-word queries, only exact matches (checks 1–2) are trusted.
  // Checks 3–7 use prefix/substring/token overlap and can allow a generic local anchor
  // (e.g. alias "перець") to capture an explicit variant query ("чорний перець" → Bell
  // pepper, or "cucumber peeled" → Cucumber via q.startsWith(alias)). Explicit variant
  // intent must fall through to USDA, not be captured by a generic anchor.
  if (q.includes(' ')) return null;

  // 3. Alias prefix match (alias starts with query, or query starts with alias)
  if (aliases.some((a) => a.startsWith(q) || q.startsWith(a))) {
    return { type: 'alias', confidence: 0.75 + cookStateBonus(food, cookState), badge: 'Alias' };
  }

  // 4. Alias substring
  if (aliases.some((a) => a.includes(q))) {
    return { type: 'alias', confidence: 0.65 + cookStateBonus(food, cookState), badge: 'Alias' };
  }

  // 5. Canonical name starts with query
  if (name.startsWith(q)) {
    return { type: 'token', confidence: 0.6 + cookStateBonus(food, cookState), badge: 'Match' };
  }

  // 6. Canonical name contains query
  if (name.includes(q)) {
    return { type: 'token', confidence: 0.55 + cookStateBonus(food, cookState), badge: 'Match' };
  }

  // 7. Word-level token overlap on canonical name
  const qWords   = q.split(/\s+/).filter((w) => w.length > 1);
  const nameWords = name.split(/[\s,]+/).filter((w) => w.length > 1);
  if (
    qWords.length > 0 &&
    qWords.some((qw) => nameWords.some((nw) => nw.startsWith(qw) || qw.startsWith(nw)))
  ) {
    return { type: 'token', confidence: 0.45 + cookStateBonus(food, cookState), badge: 'Match' };
  }

  return null;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Returns all local foods that match the query, ranked by confidence.
 * matchType and confidence follow the ResolvedFood contract:
 *   exact  (1.0)  — query equals canonicalName
 *   alias  (0.65–0.85) — query matches a registered alias
 *   token  (0.45–0.60) — query overlaps with canonical name words
 */
export function searchLocal(query: string, options: ResolveLocalOptions = {}): ResolvedFood[] {
  const q = query.trim().toLowerCase();
  if (q.length < 1) return [];
  const cookState = options.cookState ?? 'unspecified';

  const results: ResolvedFood[] = [];

  for (const food of mockFoods) {
    const match = bestMatch(food, q, cookState);
    if (match) {
      results.push({
        food,
        matchType:    match.type,
        confidence:   match.confidence,
        matchedQuery: q,
        displayBadge: match.badge,
      });
    }
  }

  return results.sort(
    (a, b) => b.confidence - a.confidence || a.food.canonicalName.localeCompare(b.food.canonicalName),
  );
}

/**
 * Returns the single best local match for a query, or null if nothing matches.
 */
export function resolveLocal(query: string, options: ResolveLocalOptions = {}): ResolvedFood | null {
  return searchLocal(query, options)[0] ?? null;
}

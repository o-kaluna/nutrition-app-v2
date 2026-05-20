import type { FoodItem, ResolvedFood } from '@/stores/types';
import { mockFoods } from '@/services/mock-data';

// ─── Internal match result ────────────────────────────────────────────────────

interface MatchResult {
  type: ResolvedFood['matchType'];
  confidence: number;
  badge: string;
}

// ─── Per-food best-match evaluator ────────────────────────────────────────────
// Checks match types in descending priority order and returns the best one.

function bestMatch(food: FoodItem, q: string): MatchResult | null {
  const name    = food.canonicalName.toLowerCase();
  const aliases = (food.aliases ?? []).map((a) => a.toLowerCase());

  // 1. Exact canonical name
  if (name === q) {
    return { type: 'exact', confidence: 1.0, badge: 'Exact' };
  }

  // 2. Exact alias
  if (aliases.includes(q)) {
    return { type: 'alias', confidence: 0.85, badge: 'Alias' };
  }

  // 3. Alias prefix match (alias starts with query, or query starts with alias)
  if (aliases.some((a) => a.startsWith(q) || q.startsWith(a))) {
    return { type: 'alias', confidence: 0.75, badge: 'Alias' };
  }

  // 4. Alias substring
  if (aliases.some((a) => a.includes(q))) {
    return { type: 'alias', confidence: 0.65, badge: 'Alias' };
  }

  // 5. Canonical name starts with query
  if (name.startsWith(q)) {
    return { type: 'token', confidence: 0.6, badge: 'Match' };
  }

  // 6. Canonical name contains query
  if (name.includes(q)) {
    return { type: 'token', confidence: 0.55, badge: 'Match' };
  }

  // 7. Word-level token overlap on canonical name
  const qWords   = q.split(/\s+/).filter((w) => w.length > 1);
  const nameWords = name.split(/[\s,]+/).filter((w) => w.length > 1);
  if (
    qWords.length > 0 &&
    qWords.some((qw) => nameWords.some((nw) => nw.startsWith(qw) || qw.startsWith(nw)))
  ) {
    return { type: 'token', confidence: 0.45, badge: 'Match' };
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
export function searchLocal(query: string): ResolvedFood[] {
  const q = query.trim().toLowerCase();
  if (q.length < 1) return [];

  const results: ResolvedFood[] = [];

  for (const food of mockFoods) {
    const match = bestMatch(food, q);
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

  return results.sort((a, b) => b.confidence - a.confidence);
}

/**
 * Returns the single best local match for a query, or null if nothing matches.
 */
export function resolveLocal(query: string): ResolvedFood | null {
  return searchLocal(query)[0] ?? null;
}

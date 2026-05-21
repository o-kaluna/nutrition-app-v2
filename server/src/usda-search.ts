import type { RequestHandler } from 'express';

// ─── USDA FoodData Central search proxy ───────────────────────────────────────
// Proxies /foods/search to the FDC API.  The USDA_API_KEY never leaves the
// server.  Returns a simplified payload that matches the client-side
// USDAFoodItem contract so the client can run normalizeUsdaFood() directly.
//
// Only Foundation and SR Legacy data types are queried — these are curated,
// nutrient-complete datasets.  Branded foods are excluded in this slice.

const FDC_BASE = 'https://api.nal.usda.gov/fdc/v1';
const PAGE_SIZE = 50;
const MACRO_NUTRIENT_IDS = [1008, 1003, 1004, 1005];

// ─── FDC API response shapes (subset of actual FDC JSON) ─────────────────────

interface FdcNutrient {
  nutrientId: number;
  value: number;
}

interface FdcMeasure {
  gramWeight: number;
  disseminationText?: string;
}

interface FdcSearchFood {
  fdcId: number;
  description: string;
  brandOwner?: string | null;
  foodNutrients?: Array<{ nutrientId?: number; value?: number }>;
  foodMeasures?: FdcMeasure[];
}

interface FdcSearchResponse {
  foods?: FdcSearchFood[];
}

// ─── Outgoing shape (client receives this as USDAFoodItem[]) ──────────────────

interface UsdaSearchResult {
  fdcId: number;
  description: string;
  brandOwner?: string;
  foodNutrients: FdcNutrient[];
  foodPortions: Array<{ gramWeight: number; portionDescription?: string }>;
}

// ─── Handler ──────────────────────────────────────────────────────────────────
// GET /api/food/usda-search?q=<query>

export const usdaSearchHandler: RequestHandler = async (req, res): Promise<void> => {
  const q = ((req.query.q as string) ?? '').trim();

  if (!q || q.length < 2 || q.length > 100) {
    res.status(400).json({ error: 'q must be 2–100 characters' });
    return;
  }

  const apiKey = process.env.USDA_API_KEY ?? 'DEMO_KEY';

  try {
    const url = new URL(`${FDC_BASE}/foods/search`);
    url.searchParams.set('query', q);
    url.searchParams.set('api_key', apiKey);
    url.searchParams.set('pageSize', String(PAGE_SIZE));
    url.searchParams.set('dataType', 'Foundation,SR Legacy');
    MACRO_NUTRIENT_IDS.forEach((id) => url.searchParams.append('nutrients', String(id)));

    const fdcRes = await fetch(url.toString(), {
      signal: AbortSignal.timeout(6_000),
    });

    if (!fdcRes.ok) {
      if (fdcRes.status === 429) {
        console.error(
          '[usda-search] FDC rate limit hit (429). DEMO_KEY exhausted.' +
          ' Register a free key at https://fdc.nal.usda.gov/api-guide.html' +
          ' and set USDA_API_KEY in server/.env.local',
        );
        res.status(429).json({ error: 'USDA rate limit exceeded' });
      } else {
        console.error('[usda-search] FDC returned', fdcRes.status);
        res.json({ foods: [] });
      }
      return;
    }

    const data = (await fdcRes.json()) as FdcSearchResponse;

    const foods: UsdaSearchResult[] = (data.foods ?? []).map((f) => ({
      fdcId: f.fdcId,
      description: f.description ?? '',
      brandOwner: f.brandOwner ?? undefined,
      foodNutrients: (f.foodNutrients ?? [])
        .filter(
          (n): n is FdcNutrient =>
            typeof n.nutrientId === 'number' && typeof n.value === 'number',
        )
        .map((n) => ({ nutrientId: n.nutrientId, value: n.value })),
      foodPortions: (f.foodMeasures ?? [])
        .filter((m) => m.gramWeight > 0)
        .slice(0, 2)
        .map((m) => ({
          gramWeight: m.gramWeight,
          portionDescription: m.disseminationText,
        })),
    }));

    res.json({ foods });
  } catch {
    // Network error, timeout, or unexpected error — never expose internals
    res.json({ foods: [] });
  }
};

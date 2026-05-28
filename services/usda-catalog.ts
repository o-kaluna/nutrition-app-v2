import { applyUsdaDisplayMetadata } from '@/services/usda-display-names';
import type { USDAFoodItem } from '@/services/usda-importer';
import { normalizeUsdaFood } from '@/services/usda-importer';
import type { FoodItem } from '@/stores/types';

// ─── Stage 1: Static USDA sample ──────────────────────────────────────────────
// A tiny curated slice of USDA FoodData Central data bundled at build time.
// This is NOT the final integration model — Stage 2 adds a runtime USDA search
// path.  See docs/external-integration-contract.md §5 for the staged plan.
//
// Selection criteria:
//   • Foods with no canonical-name collision with CORE_FOODS.
//   • High-frequency foods that genuinely add coverage.
//   • Nutrition values sourced from USDA FDC Foundation Foods / SR Legacy.
//
// The CORE_FOOD_NAMES dedup filter in mock-data.ts is the final safety net;
// the selection below is already collision-free by design.

const RAW_USDA_SAMPLE: USDAFoodItem[] = [
  // ── Avocado, raw (FDC 171705 — Foundation Food) ───────────────────────────
  {
    fdcId: 171705,
    description: 'Avocado, raw',
    foodNutrients: [
      { nutrientId: 1008, value: 160  },  // Energy (kcal)
      { nutrientId: 1003, value: 2.0  },  // Protein
      { nutrientId: 1004, value: 14.66 }, // Total fat
      { nutrientId: 1005, value: 8.53 },  // Carbs
      { nutrientId: 1079, value: 6.7  },  // Fiber
      { nutrientId: 1092, value: 485  },  // Potassium
      { nutrientId: 1162, value: 10.0 },  // Vitamin C
      { nutrientId: 1109, value: 2.07 },  // Vitamin E
      { nutrientId: 1177, value: 81   },  // Folate
    ],
    foodPortions: [{ gramWeight: 150, portionDescription: 'piece' }],
  },

  // ── Brown rice, long-grain, cooked (FDC 168880 — SR Legacy) ──────────────
  {
    fdcId: 168880,
    description: 'Brown rice, long-grain, cooked',
    foodNutrients: [
      { nutrientId: 1008, value: 123   }, // Energy (kcal)
      { nutrientId: 1003, value: 2.74  }, // Protein
      { nutrientId: 1004, value: 0.97  }, // Total fat
      { nutrientId: 1005, value: 25.58 }, // Carbs
      { nutrientId: 1079, value: 1.8   }, // Fiber
      { nutrientId: 1089, value: 0.53  }, // Iron
      { nutrientId: 1090, value: 44    }, // Magnesium
      { nutrientId: 1092, value: 79    }, // Potassium
      { nutrientId: 1093, value: 1     }, // Sodium
    ],
    foodPortions: [{ gramWeight: 202, portionDescription: 'cup' }],
  },

  // ── Sweet potato, cooked, baked in skin (FDC 168482 — SR Legacy) ─────────
  {
    fdcId: 168482,
    description: 'Sweet potato, cooked, baked in skin',
    foodNutrients: [
      { nutrientId: 1008, value: 90    }, // Energy (kcal)
      { nutrientId: 1003, value: 2.01  }, // Protein
      { nutrientId: 1004, value: 0.15  }, // Total fat
      { nutrientId: 1005, value: 20.71 }, // Carbs
      { nutrientId: 1079, value: 3.3   }, // Fiber
      { nutrientId: 1106, value: 961   }, // Vitamin A (RAE)
      { nutrientId: 1162, value: 19.6  }, // Vitamin C
      { nutrientId: 1087, value: 38    }, // Calcium
      { nutrientId: 1092, value: 475   }, // Potassium
    ],
    foodPortions: [{ gramWeight: 114, portionDescription: 'medium piece' }],
  },

  // ── Blueberries, raw (FDC 171711 — Foundation Food) ──────────────────────
  {
    fdcId: 171711,
    description: 'Blueberries, raw',
    foodNutrients: [
      { nutrientId: 1008, value: 57    }, // Energy (kcal)
      { nutrientId: 1003, value: 0.74  }, // Protein
      { nutrientId: 1004, value: 0.33  }, // Total fat
      { nutrientId: 1005, value: 14.49 }, // Carbs
      { nutrientId: 1079, value: 2.4   }, // Fiber
      { nutrientId: 1162, value: 9.7   }, // Vitamin C
      { nutrientId: 1092, value: 77    }, // Potassium
    ],
    foodPortions: [{ gramWeight: 148, portionDescription: 'cup' }],
  },
];

// ─── Curated aliases for Stage 1 USDA sample ─────────────────────────────────
// Keyed by fdcId.  Includes Ukrainian transliterations / native terms used by
// the founder.  Not sourced from USDA — explicitly curated per food.
// Does NOT include generic terms owned by CORE_FOODS (e.g. 'рис' stays local).
const USDA_ALIASES: Record<number, string[]> = {
  171705: ['авокадо'],
  168880: ['браун райс', 'бурий рис', 'коричневий рис'],
  168482: ['батат', 'солодка картопля'],
  171711: ['чорниця', 'блюберрі'],
};

// Pre-normalize at module load; items failing rejection rules are dropped.
// Post-apply curated aliases keyed by fdcId.
export const USDA_FOODS: FoodItem[] = RAW_USDA_SAMPLE
  .map(normalizeUsdaFood)
  .filter((f): f is FoodItem => f !== null)
  .map((f) => applyUsdaDisplayMetadata({ ...f, aliases: USDA_ALIASES[Number(f.sourceRef)] ?? [] }));

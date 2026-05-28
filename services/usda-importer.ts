import type { FoodItem, MicronutrientsPer100g } from '@/stores/types';

// ─── USDA FoodData Central nutrient IDs ───────────────────────────────────────
// Reference: https://fdc.nal.usda.gov/
// These are stable nutrient identifiers used across FDC Foundation, SR Legacy,
// and Branded food types.

export const USDA_NUTRIENT_IDS = {
  ENERGY_KCAL:     1008,  // Energy (kcal)
  ENERGY_KCAL_ALT: 2047,  // Energy, by proximity approximation (fallback)
  PROTEIN:         1003,  // Protein
  TOTAL_FAT:       1004,  // Total lipid (fat)
  CARBS:           1005,  // Carbohydrate, by difference
  FIBER:           1079,  // Fiber, total dietary
  CALCIUM:         1087,  // Calcium, Ca
  IRON:            1089,  // Iron, Fe
  MAGNESIUM:       1090,  // Magnesium, Mg
  POTASSIUM:       1092,  // Potassium, K
  SODIUM:          1093,  // Sodium, Na
  ZINC:            1095,  // Zinc, Zn
  VITAMIN_A_RAE:   1106,  // Vitamin A, RAE (mcg)
  VITAMIN_E:       1109,  // Vitamin E (alpha-tocopherol, mg)
  VITAMIN_D:       1114,  // Vitamin D (D2 + D3, mcg)
  VITAMIN_C:       1162,  // Vitamin C, total ascorbic acid (mg)
  FOLATE:          1177,  // Folate, total (mcg)
  VITAMIN_B12:     1178,  // Vitamin B-12 (mcg)
} as const;

// ─── USDA FoodData Central raw item shape ─────────────────────────────────────
// Subset of the FDC JSON response used by this importer.
// Full schema: https://fdc.nal.usda.gov/fdc-app.html#/

export interface USDAFoodNutrient {
  nutrientId: number;
  value: number;
}

export interface USDAFoodPortion {
  gramWeight: number;
  portionDescription?: string;
}

export interface USDAFoodItem {
  fdcId: number;
  description: string;
  brandOwner?: string;
  foodNutrients: USDAFoodNutrient[];
  foodPortions?: USDAFoodPortion[];
}

// ─── USDA display name humanization ──────────────────────────────────────────
// USDA canonical names (e.g. "Spices, cinnamon, ground") are too raw for UI.
// humanizeUsdaDisplayName extracts a short readable label while canonicalName
// stays unchanged for internal scoring / dedup.
//
// Rules:
//  • Category-prefixed names ("Spices, …", "Nuts, …", etc.): use the second
//    comma-part, prepending the third part if it is a color/flavor qualifier.
//    "Spices, cinnamon, ground" → "Cinnamon"
//    "Spices, pepper, black"   → "Black pepper"
//  • All other names: use the first comma-part.
//    "Cucumber, peeled, raw"   → "Cucumber"
//    "Milk, whole, 3.25%"      → "Milk"

const USDA_CATEGORY_PREFIXES = new Set([
  'spices', 'spice', 'herbs', 'herb', 'nuts', 'seeds', 'beverages',
]);

const USDA_QUALIFIER_WORDS = new Set([
  'black', 'white', 'red', 'green', 'yellow', 'orange', 'purple',
  'hot', 'sweet', 'dark', 'light',
]);

function capitalizeFirst(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function humanizeUsdaDisplayName(description: string): string {
  const parts = description.split(',').map((p) => p.trim()).filter((p) => p.length > 0);
  if (parts.length === 0) return description;

  const firstLower = parts[0].toLowerCase();

  if (USDA_CATEGORY_PREFIXES.has(firstLower) && parts.length >= 2) {
    const food = parts[1];
    if (parts.length >= 3) {
      const qualifierWord = parts[2].toLowerCase().split(/\s+/)[0];
      if (USDA_QUALIFIER_WORDS.has(qualifierWord)) {
        return capitalizeFirst(qualifierWord) + ' ' + food.toLowerCase();
      }
    }
    return capitalizeFirst(food);
  }

  return capitalizeFirst(parts[0]);
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

function getNutrient(nutrients: USDAFoodNutrient[], id: number): number | undefined {
  return nutrients.find((n) => n.nutrientId === id)?.value;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

// ─── Normalization ────────────────────────────────────────────────────────────
// Converts a raw USDA FoodData Central item into the app's internal FoodItem
// contract.  Returns null if any required field is missing or unusable.
// See docs/external-integration-contract.md §4 for the full normalized contract.
//
// Rejection rules:
//   • no fdcId or empty description        → null
//   • calories missing or ≤ 0             → null
//   • any of protein / fat / carbs absent → null

export function normalizeUsdaFood(item: USDAFoodItem): FoodItem | null {
  if (!item.fdcId || !item.description?.trim()) return null;

  const ns = item.foodNutrients ?? [];

  const calories = getNutrient(ns, USDA_NUTRIENT_IDS.ENERGY_KCAL)
                ?? getNutrient(ns, USDA_NUTRIENT_IDS.ENERGY_KCAL_ALT);
  const protein  = getNutrient(ns, USDA_NUTRIENT_IDS.PROTEIN);
  const fat      = getNutrient(ns, USDA_NUTRIENT_IDS.TOTAL_FAT);
  const carbs    = getNutrient(ns, USDA_NUTRIENT_IDS.CARBS);

  if (calories === undefined || calories <= 0) return null;
  if (protein === undefined || fat === undefined || carbs === undefined) return null;

  // Optional serving — first portion with a valid gram weight
  const portion = item.foodPortions?.find((p) => p.gramWeight > 0);

  // Optional micronutrients — only populate fields present in source data.
  // undefined = not yet sourced (consistent with MicronutrientsPer100g convention).
  const micro: MicronutrientsPer100g = {};
  const microMap: Array<[keyof MicronutrientsPer100g, number]> = [
    ['vitaminC_mg',    USDA_NUTRIENT_IDS.VITAMIN_C],
    ['vitaminA_mcg',   USDA_NUTRIENT_IDS.VITAMIN_A_RAE],
    ['vitaminD_mcg',   USDA_NUTRIENT_IDS.VITAMIN_D],
    ['vitaminE_mg',    USDA_NUTRIENT_IDS.VITAMIN_E],
    ['vitaminB12_mcg', USDA_NUTRIENT_IDS.VITAMIN_B12],
    ['folate_mcg',     USDA_NUTRIENT_IDS.FOLATE],
    ['calcium_mg',     USDA_NUTRIENT_IDS.CALCIUM],
    ['iron_mg',        USDA_NUTRIENT_IDS.IRON],
    ['magnesium_mg',   USDA_NUTRIENT_IDS.MAGNESIUM],
    ['potassium_mg',   USDA_NUTRIENT_IDS.POTASSIUM],
    ['sodium_mg',      USDA_NUTRIENT_IDS.SODIUM],
    ['zinc_mg',        USDA_NUTRIENT_IDS.ZINC],
    ['fiber_g',        USDA_NUTRIENT_IDS.FIBER],
  ];
  for (const [field, nutrientId] of microMap) {
    const v = getNutrient(ns, nutrientId);
    if (v !== undefined) {
      (micro as Record<string, number | undefined>)[field] = round1(v);
    }
  }

  const brand = item.brandOwner?.trim() || undefined;

  const rawDesc = item.description.trim();

  return {
    id: `usda_${item.fdcId}`,
    canonicalName: rawDesc,
    displayName:   humanizeUsdaDisplayName(rawDesc),
    brand,
    sourceType: 'usda',
    sourceRef:  String(item.fdcId),
    caloriesPer100g: Math.round(calories),
    proteinPer100g:  round1(protein),
    fatPer100g:      round1(fat),
    carbsPer100g:    round1(carbs),
    defaultServingGrams: portion?.gramWeight,
    defaultServingLabel: portion?.portionDescription ?? 'serving',
    aliases: [],
    micronutrientsPer100g: Object.keys(micro).length > 0 ? micro : undefined,
  };
}

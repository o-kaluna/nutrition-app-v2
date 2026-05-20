import type { DailyTotals, FoodItem, LoggedMeal, MealEntrySnapshot } from '@/stores/types';

// ─── Intermediate result type ─────────────────────────────────────────────────

export interface EntryNutrition {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
}

// ─── Round for display ────────────────────────────────────────────────────────
// calories → integer; macros → 1 decimal place

export function roundNutrition(n: EntryNutrition): EntryNutrition {
  return {
    calories: Math.round(n.calories),
    protein: Math.round(n.protein * 10) / 10,
    fat: Math.round(n.fat * 10) / 10,
    carbs: Math.round(n.carbs * 10) / 10,
  };
}

// ─── Single entry ─────────────────────────────────────────────────────────────
// Returns raw (unrounded) values — sum first, round last.

export function calculateEntryNutrition(food: FoodItem, grams: number): EntryNutrition {
  const ratio = grams / 100;
  return {
    calories: food.caloriesPer100g * ratio,
    protein: food.proteinPer100g * ratio,
    fat: food.fatPer100g * ratio,
    carbs: food.carbsPer100g * ratio,
  };
}

// ─── Meal totals ──────────────────────────────────────────────────────────────
// Accepts any array with {food, grams} shape (MealEntry[], DraftEntry[], etc.)

export function calculateMealTotals(
  entries: ReadonlyArray<{ food: FoodItem; grams: number }>,
): EntryNutrition {
  return entries.reduce(
    (acc, e) => {
      const n = calculateEntryNutrition(e.food, e.grams);
      return {
        calories: acc.calories + n.calories,
        protein: acc.protein + n.protein,
        fat: acc.fat + n.fat,
        carbs: acc.carbs + n.carbs,
      };
    },
    { calories: 0, protein: 0, fat: 0, carbs: 0 },
  );
}

// ─── Daily totals ─────────────────────────────────────────────────────────────
// Accumulates across all meals and rounds once at the end.

export function calculateDailyTotals(meals: LoggedMeal[]): DailyTotals {
  let cal = 0, p = 0, f = 0, c = 0;
  for (const meal of meals) {
    for (const e of meal.entries) {
      const n = calculateEntryNutrition(e.food, e.grams);
      cal += n.calories;
      p += n.protein;
      f += n.fat;
      c += n.carbs;
    }
  }
  return {
    calories: Math.round(cal),
    protein: Math.round(p),
    fat: Math.round(f),
    carbs: Math.round(c),
  };
}

// ─── Snapshot helper ─────────────────────────────────────────────────────────
// Freezes the nutrition truth at the moment a meal entry is saved.
// Uses a simple local id — no external uuid dependency needed.

export function createMealEntrySnapshot(food: FoodItem, grams: number): MealEntrySnapshot {
  const n = roundNutrition(calculateEntryNutrition(food, grams));
  const id = `snap_${food.id}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    foodId: food.id,
    foodName: food.displayName,
    brand: food.brand,
    sourceType: food.sourceType,
    grams,
    calories: n.calories,
    protein: n.protein,
    fat: n.fat,
    carbs: n.carbs,
    caloriesPer100g: food.caloriesPer100g,
    proteinPer100g: food.proteinPer100g,
    fatPer100g: food.fatPer100g,
    carbsPer100g: food.carbsPer100g,
  };
}

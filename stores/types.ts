import type { ActivityLevel, GoalType, MealType } from '@/constants/config';

export interface MacroTargets {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  sourceType: 'manual' | 'calculated';
}

export interface DailyTotals {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
}

// ─── Micronutrient structure ──────────────────────────────────────────────────
// All fields optional: undefined = not yet researched (not the same as zero).
// Populate only from trusted sources (USDA FoodData Central or equivalent).

export interface MicronutrientsPer100g {
  vitaminC_mg?: number;    // Vitamin C (ascorbic acid)
  vitaminA_mcg?: number;   // Vitamin A (retinol activity equivalents)
  vitaminD_mcg?: number;   // Vitamin D (D2 + D3)
  vitaminE_mg?: number;    // Vitamin E (alpha-tocopherol)
  vitaminB12_mcg?: number; // Vitamin B12 (cobalamin)
  folate_mcg?: number;     // Folate / Vitamin B9
  calcium_mg?: number;
  iron_mg?: number;
  magnesium_mg?: number;
  potassium_mg?: number;
  sodium_mg?: number;
  zinc_mg?: number;
  fiber_g?: number;        // Dietary fiber
}

export interface FoodItem {
  id: string;
  canonicalName: string;
  displayName: string;
  brand?: string;
  sourceType: 'core' | 'custom' | 'usda' | 'openfoodfacts' | 'learned';
  sourceRef?: string;
  caloriesPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbsPer100g: number;
  defaultServingGrams?: number;
  defaultServingLabel?: string;
  aliases?: string[];
  isFavorite?: boolean;
  micronutrientsPer100g?: MicronutrientsPer100g;
}

export interface ResolvedFood {
  food: FoodItem;
  matchType: 'exact' | 'alias' | 'token' | 'recent' | 'favorite' | 'custom';
  confidence: number;
  matchedQuery: string;
  displayBadge: string;
}

export interface MealEntrySnapshot {
  id: string;
  foodId: string;
  foodName: string;
  brand?: string;
  sourceType: FoodItem['sourceType'];
  grams: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  caloriesPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbsPer100g: number;
}

export interface MealEntry {
  id?: string;
  food: FoodItem;
  grams: number;
  quantityLabel: string;
  snapshot?: MealEntrySnapshot;
}

export interface LoggedMeal {
  id: string;
  type: MealType;
  timeLabel: string;
  eatenAt: string;
  entries: MealEntry[];
}

export interface SavedMeal {
  id: string;
  name: string;
  items: MealEntry[];
  updatedAt: string;
}

export interface HistoryDay {
  date: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  mealsCount: number;
}

export interface ProfileSetup {
  name: string;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
  sex: string;
}


export function calculateTargets(profile: ProfileSetup): MacroTargets {
  const base =
    profile.goalType === 'Gain mass'
      ? 2600
      : profile.goalType === 'Lose weight'
        ? 1900
        : 2200;
  return {
    calories: base,
    protein: Math.round(profile.weightKg * 2),
    fat: Math.round(profile.weightKg * 0.9),
    carbs: Math.round((base * 0.45) / 4),
    sourceType: 'calculated',
  };
}

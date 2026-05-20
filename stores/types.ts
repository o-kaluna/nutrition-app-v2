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

// --- Computed helpers ---

export function mealEntryCalories(entry: MealEntry): number {
  return Math.round((entry.food.caloriesPer100g * entry.grams) / 100);
}

export function mealEntryProtein(entry: MealEntry): number {
  return (entry.food.proteinPer100g * entry.grams) / 100;
}

export function mealEntryFat(entry: MealEntry): number {
  return (entry.food.fatPer100g * entry.grams) / 100;
}

export function mealEntryCarbs(entry: MealEntry): number {
  return (entry.food.carbsPer100g * entry.grams) / 100;
}

export function loggedMealCalories(meal: LoggedMeal): number {
  return meal.entries.reduce((sum, e) => sum + mealEntryCalories(e), 0);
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

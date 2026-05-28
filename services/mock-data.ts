import { CORE_FOODS } from '@/services/local-catalog';
import { USDA_FOODS } from '@/services/usda-catalog';
import type {
    DailyTotals,
    FoodItem,
    HistoryDay,
    LoggedMeal,
    MacroTargets,
    MealEntry,
    ProfileSetup,
    SavedMeal,
} from '@/stores/types';

// ---------------------------------------------------------------------------
// Seed foods (from v1 schema)
// ---------------------------------------------------------------------------

// Extra foods not owned by the core catalog (ids 2,7,11,18,19,20 promoted to CORE_FOODS).
const EXTRA_FOODS: FoodItem[] = [
  { id: '9',  canonicalName: 'Bread, whole wheat', displayName: 'Bread, whole wheat', brand: 'Generic', caloriesPer100g: 247, proteinPer100g: 13,   fatPer100g: 4.2,  carbsPer100g: 41,   defaultServingLabel: 'slice',   defaultServingGrams: 35,  sourceType: 'core', aliases: ['bread', 'whole wheat bread', 'хлеб', 'хліб'] },
  { id: '12', canonicalName: 'Lean beef',          displayName: 'Lean beef',          brand: 'Generic', caloriesPer100g: 187, proteinPer100g: 26,   fatPer100g: 9,    carbsPer100g: 0,    defaultServingLabel: 'portion', defaultServingGrams: 120, sourceType: 'core', aliases: ['beef', 'lean beef', 'говядина', 'яловичина', 'яловичини', 'яловичину'] },
  { id: '13', canonicalName: 'Apple',              displayName: 'Apple',              brand: 'Generic', caloriesPer100g: 52,  proteinPer100g: 0.3,  fatPer100g: 0.2,  carbsPer100g: 13.8, defaultServingLabel: 'piece',   defaultServingGrams: 180, sourceType: 'core', aliases: ['apple', 'apples', 'яблоко', 'яблуко', 'яблука', 'яблуком'] },
  { id: '14', canonicalName: 'Almonds',            displayName: 'Almonds',            brand: 'Generic', caloriesPer100g: 579, proteinPer100g: 21.2, fatPer100g: 49.9, carbsPer100g: 21.6, defaultServingLabel: 'handful', defaultServingGrams: 30,  sourceType: 'core', aliases: ['almond', 'almonds', 'мигдаль'] },
  { id: '15', canonicalName: 'Whey protein',       displayName: 'Whey protein',       brand: 'Generic', caloriesPer100g: 400, proteinPer100g: 80,   fatPer100g: 7,    carbsPer100g: 8,    defaultServingLabel: 'scoop',   defaultServingGrams: 30,  sourceType: 'core', aliases: ['whey', 'whey protein', 'protein', 'протеин', 'протеїн', 'сироватковий протеїн'] },
];

// ─── Core-food dedup guard ────────────────────────────────────────────────────
// Any external food array (USDA, OFF, custom) MUST be filtered against this set
// before being spread into mockFoods.  This ensures no external item can shadow
// a curated CORE_FOODS entry.  See docs/external-integration-contract.md §2.
export const CORE_FOOD_NAMES: ReadonlySet<string> = new Set(
  CORE_FOODS.map((f) => f.canonicalName.toLowerCase()),
);

// Core foods + USDA sample (deduped) + extras.
// Sort: numeric IDs (core + extra) first in ascending order; namespaced IDs
// (usda_*, off_*) follow alphabetically — ensures core foods always rank first
// in any iteration-order-sensitive path.
export const mockFoods: FoodItem[] = [
  ...CORE_FOODS,
  ...USDA_FOODS.filter((f) => !CORE_FOOD_NAMES.has(f.canonicalName.toLowerCase())),
  ...EXTRA_FOODS,
].sort((a, b) => {
  const aNum = Number(a.id);
  const bNum = Number(b.id);
  if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum; // numeric ids ascending
  if (!isNaN(aNum)) return -1;                          // numeric before namespaced
  if (!isNaN(bNum)) return 1;
  return a.id.localeCompare(b.id);                      // namespaced alphabetically
});

// ---------------------------------------------------------------------------
// Mock profile & targets
// ---------------------------------------------------------------------------

export const mockProfile: ProfileSetup = {
  name: 'Demo',
  age: 25,
  heightCm: 175,
  weightKg: 75,
  activityLevel: 'Moderate',
  goalType: 'Maintain',
  sex: '',
};

export const mockTargets: MacroTargets = {
  calories: 2200,
  protein: 150,
  fat: 68,
  carbs: 248,
  sourceType: 'calculated',
};

// ---------------------------------------------------------------------------
// Mock today's meals
// ---------------------------------------------------------------------------

function entry(foodId: string, grams: number): MealEntry {
  const food = mockFoods.find((f) => f.id === foodId)!;
  return { food, grams, quantityLabel: `${grams} g` };
}

export const mockTodayMeals: LoggedMeal[] = [
  {
    id: 'm1',
    type: 'Breakfast',
    timeLabel: '08:30',
    eatenAt: new Date().toISOString(),
    entries: [entry('3', 100), entry('6', 80), entry('4', 118)],
  },
  {
    id: 'm2',
    type: 'Lunch',
    timeLabel: '13:00',
    eatenAt: new Date().toISOString(),
    entries: [entry('1', 200), entry('2', 150)],
  },
];

export const mockTodayTotals: DailyTotals = (() => {
  let cal = 0,
    p = 0,
    f = 0,
    c = 0;
  for (const meal of mockTodayMeals) {
    for (const e of meal.entries) {
      const g = e.grams;
      cal += Math.round((e.food.caloriesPer100g * g) / 100);
      p += (e.food.proteinPer100g * g) / 100;
      f += (e.food.fatPer100g * g) / 100;
      c += (e.food.carbsPer100g * g) / 100;
    }
  }
  return { calories: cal, protein: Math.round(p), fat: Math.round(f), carbs: Math.round(c) };
})();

// ---------------------------------------------------------------------------
// Mock history
// ---------------------------------------------------------------------------

export const mockHistoryDays: HistoryDay[] = Array.from({ length: 7 }, (_, i) => {
  const d = new Date();
  d.setDate(d.getDate() - i);
  const dateStr = d.toISOString().slice(0, 10);
  const cals = 1800 + Math.round(Math.random() * 600);
  return {
    date: dateStr,
    calories: cals,
    protein: 120 + Math.round(Math.random() * 60),
    fat: 50 + Math.round(Math.random() * 30),
    carbs: 200 + Math.round(Math.random() * 80),
    mealsCount: 2 + Math.round(Math.random() * 2),
  };
});

// ---------------------------------------------------------------------------
// Mock favorites & recents
// ---------------------------------------------------------------------------

export const mockFavorites: FoodItem[] = mockFoods.filter((f) => f.isFavorite);

export const mockRecents: FoodItem[] = mockFoods.slice(0, 8);

// ---------------------------------------------------------------------------
// Mock saved meals
// ---------------------------------------------------------------------------

export const mockSavedMeals: SavedMeal[] = [
  {
    id: 'sm1',
    name: 'Post-workout',
    items: [entry('15', 30), entry('4', 118), entry('5', 170)],
    updatedAt: new Date().toISOString(),
  },
];

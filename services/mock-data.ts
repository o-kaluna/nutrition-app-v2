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

export const mockFoods: FoodItem[] = [
  { id: '1', name: 'Chicken breast', brand: 'Generic', caloriesPer100g: 165, proteinPer100g: 31, fatPer100g: 3.6, carbsPer100g: 0, defaultServingLabel: 'portion', defaultServingGrams: 120, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: true },
  { id: '2', name: 'White rice, cooked', brand: 'Generic', caloriesPer100g: 130, proteinPer100g: 2.7, fatPer100g: 0.3, carbsPer100g: 28, defaultServingLabel: 'cup', defaultServingGrams: 158, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '3', name: 'Egg', brand: 'Generic', caloriesPer100g: 143, proteinPer100g: 12.6, fatPer100g: 9.5, carbsPer100g: 0.7, defaultServingLabel: 'piece', defaultServingGrams: 50, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: true },
  { id: '4', name: 'Banana', brand: 'Generic', caloriesPer100g: 89, proteinPer100g: 1.1, fatPer100g: 0.3, carbsPer100g: 22.8, defaultServingLabel: 'piece', defaultServingGrams: 118, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '5', name: 'Greek yogurt 2%', brand: 'Generic', caloriesPer100g: 73, proteinPer100g: 9.9, fatPer100g: 2, carbsPer100g: 3.9, defaultServingLabel: 'cup', defaultServingGrams: 170, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: true },
  { id: '6', name: 'Oatmeal, dry', brand: 'Generic', caloriesPer100g: 389, proteinPer100g: 16.9, fatPer100g: 6.9, carbsPer100g: 66.3, defaultServingLabel: 'cup', defaultServingGrams: 80, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '7', name: 'Salmon', brand: 'Generic', caloriesPer100g: 208, proteinPer100g: 20, fatPer100g: 13, carbsPer100g: 0, defaultServingLabel: 'portion', defaultServingGrams: 120, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '8', name: 'Pasta, cooked', brand: 'Generic', caloriesPer100g: 157, proteinPer100g: 5.8, fatPer100g: 0.9, carbsPer100g: 30.9, defaultServingLabel: 'cup', defaultServingGrams: 140, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '9', name: 'Bread, whole wheat', brand: 'Generic', caloriesPer100g: 247, proteinPer100g: 13, fatPer100g: 4.2, carbsPer100g: 41, defaultServingLabel: 'slice', defaultServingGrams: 35, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '10', name: 'Olive oil', brand: 'Generic', caloriesPer100g: 884, proteinPer100g: 0, fatPer100g: 100, carbsPer100g: 0, defaultServingLabel: 'tbsp', defaultServingGrams: 14, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '11', name: 'Cottage cheese 5%', brand: 'Generic', caloriesPer100g: 121, proteinPer100g: 17, fatPer100g: 5, carbsPer100g: 3, defaultServingLabel: 'portion', defaultServingGrams: 150, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '12', name: 'Lean beef', brand: 'Generic', caloriesPer100g: 187, proteinPer100g: 26, fatPer100g: 9, carbsPer100g: 0, defaultServingLabel: 'portion', defaultServingGrams: 120, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '13', name: 'Apple', brand: 'Generic', caloriesPer100g: 52, proteinPer100g: 0.3, fatPer100g: 0.2, carbsPer100g: 13.8, defaultServingLabel: 'piece', defaultServingGrams: 180, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '14', name: 'Almonds', brand: 'Generic', caloriesPer100g: 579, proteinPer100g: 21.2, fatPer100g: 49.9, carbsPer100g: 21.6, defaultServingLabel: 'handful', defaultServingGrams: 30, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '15', name: 'Whey protein', brand: 'Generic', caloriesPer100g: 400, proteinPer100g: 80, fatPer100g: 7, carbsPer100g: 8, defaultServingLabel: 'scoop', defaultServingGrams: 30, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '16', name: 'Milk, whole 3.2%', brand: 'Generic', caloriesPer100g: 61, proteinPer100g: 3.2, fatPer100g: 3.2, carbsPer100g: 4.8, defaultServingLabel: 'glass', defaultServingGrams: 250, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '17', name: 'White rice, dry', brand: 'Generic', caloriesPer100g: 365, proteinPer100g: 7, fatPer100g: 0.7, carbsPer100g: 80, defaultServingLabel: 'cup', defaultServingGrams: 90, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '18', name: 'Milk 2.5%', brand: 'Generic', caloriesPer100g: 52, proteinPer100g: 2.8, fatPer100g: 2.5, carbsPer100g: 4.7, defaultServingLabel: 'glass', defaultServingGrams: 250, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '19', name: 'Milk 1%', brand: 'Generic', caloriesPer100g: 42, proteinPer100g: 3.0, fatPer100g: 1.0, carbsPer100g: 4.8, defaultServingLabel: 'glass', defaultServingGrams: 250, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
  { id: '20', name: 'Apricot', brand: 'Generic', caloriesPer100g: 48, proteinPer100g: 1.4, fatPer100g: 0.4, carbsPer100g: 11.1, defaultServingLabel: 'piece', defaultServingGrams: 50, sourceType: 'manual_seed', sourceName: 'MVP seed', isVerified: false, isFavorite: false },
];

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

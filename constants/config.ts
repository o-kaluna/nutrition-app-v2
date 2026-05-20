export const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snack'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const ACTIVITY_LEVELS = ['Low', 'Moderate', 'High'] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];

export const GOAL_TYPES = ['Lose weight', 'Maintain', 'Gain mass'] as const;
export type GoalType = (typeof GOAL_TYPES)[number];

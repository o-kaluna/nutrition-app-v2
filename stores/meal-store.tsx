import React, { createContext, useContext, useMemo, useState } from 'react';

import type { MealType } from '@/constants/config';
import { mockTodayMeals } from '@/services/mock-data';
import type { DailyTotals, FoodItem, LoggedMeal } from '@/stores/types';
import { calculateDailyTotals, createMealEntrySnapshot } from '@/utils/nutrition';

export interface DraftEntry {
  key: string;
  food: FoodItem;
  grams: number;
}

export interface SwapResult {
  idx: number;
  food: FoodItem;
  grams: number;
}

interface MealStore {
  meals: LoggedMeal[];
  draft: DraftEntry[];
  totals: DailyTotals;
  swapResult: SwapResult | null;
  setSwapResult: React.Dispatch<React.SetStateAction<SwapResult | null>>;
  addToDraft: (food: FoodItem, grams?: number) => void;
  updateDraftGrams: (key: string, grams: number) => void;
  removeFromDraft: (key: string) => void;
  clearDraft: () => void;
  confirmMeal: (type: MealType) => void;
}

const MealContext = createContext<MealStore | null>(null);

export function MealStoreProvider({ children }: { children: React.ReactNode }) {
  const [meals, setMeals] = useState<LoggedMeal[]>(mockTodayMeals);
  const [draft, setDraft] = useState<DraftEntry[]>([]);
  const [swapResult, setSwapResult] = useState<SwapResult | null>(null);

  const totals = useMemo<DailyTotals>(() => calculateDailyTotals(meals), [meals]);

  function addToDraft(food: FoodItem, grams?: number) {
    setDraft((prev) => [
      ...prev,
      { key: `${food.id}-${Date.now()}`, food, grams: grams ?? food.defaultServingGrams ?? 100 },
    ]);
  }

  function updateDraftGrams(key: string, grams: number) {
    setDraft((prev) => prev.map((e) => (e.key === key ? { ...e, grams } : e)));
  }

  function removeFromDraft(key: string) {
    setDraft((prev) => prev.filter((e) => e.key !== key));
  }

  function clearDraft() {
    setDraft([]);
  }

  function confirmMeal(type: MealType) {
    if (draft.length === 0) return;
    const now = new Date();
    const newMeal: LoggedMeal = {
      id: `m${Date.now()}`,
      type,
      timeLabel: now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
      eatenAt: now.toISOString(),
      entries: draft.map((e) => ({
        food: e.food,
        grams: e.grams,
        quantityLabel: `${e.grams} g`,
        snapshot: createMealEntrySnapshot(e.food, e.grams),
      })),
    };
    setMeals((prev) => [...prev, newMeal]);
    setDraft([]);
  }

  return (
    <MealContext.Provider
      value={{ meals, draft, totals, swapResult, setSwapResult, addToDraft, updateDraftGrams, removeFromDraft, clearDraft, confirmMeal }}
    >
      {children}
    </MealContext.Provider>
  );
}

export function useMealStore(): MealStore {
  const ctx = useContext(MealContext);
  if (!ctx) throw new Error('useMealStore must be used within MealStoreProvider');
  return ctx;
}

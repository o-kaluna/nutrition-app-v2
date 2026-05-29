import type { FoodItem } from '@/stores/types';

// ─── Input source types ─────────────────────────────────────────────────────────────
// Tracks where the extraction originated. Future-proof for photo/voice analyzers.

export type ExtractionSource = 'quick_meal' | 'freeform_text' | 'voice' | 'photo';

// ─── Item resolution status ───────────────────────────────────────────────────────
// Tracks how each item was resolved. Critical for review-before-save UX.

export type ItemResolutionStatus =
  | 'resolved_local'      // Matched from local catalog (exact/alias/token)
  | 'resolved_usda'       // Fetched from USDA runtime
  | 'resolved_ai'         // Resolved via AI alias-learning
  | 'unresolved'          // No match found (not in local, USDA, or AI)
  | 'ambiguous';          // Multiple low-confidence matches

// ─── Extracted item within a meal ───────────────────────────────────────────────────
// Represents a single food item extracted from any input source.

export interface ExtractedItem {
  id: string;
  rawPhrase: string;                    // Original text/voice/photo region
  food: FoodItem | null;                // Resolved food, or null if unresolved
  quantity: number;                     // Amount in base unit (g or ml)
  unit: 'g' | 'ml';                     // Base unit
  cookState: 'raw' | 'cooked' | 'unspecified';
  fatPercent?: number;                  // e.g., 2.5 for "2.5%" milk
  brand?: string;                      // Detected or user-specified brand
  resolutionStatus: ItemResolutionStatus;
  confidence: number;                  // 0-1, higher = more certain
  needsReview: boolean;                 // Flag for user attention
  error?: 'timeout' | 'unavailable' | 'not_found';  // USDA/AI failure
}

// ─── Extracted meal (grouped items) ───────────────────────────────────────────────
// A meal is a collection of items. Labels can be explicit (user said "Breakfast")
// or inferred from context/time.

export interface ExtractedMeal {
  id: string;
  label?: string;                       // "Breakfast", "Lunch", "Dinner", "Snack"
  items: ExtractedItem[];
  inferredFromContext?: boolean;        // true if label was auto-detected
}

// ─── Full extraction draft ─────────────────────────────────────────────────────────
// The top-level contract that all input analyzers must produce.
// This is the intermediate representation before user review and save.

export interface ExtractionDraft {
  id: string;
  source: ExtractionSource;
  rawInput: string;                     // Original text transcript or photo reference
  meals: ExtractedMeal[];
  createdAt: string;                    // ISO timestamp
  metadata?: {
    voiceLanguage?: string;             // For voice input
    photoId?: string;                   // For photo input
    aiModel?: string;                   // For AI-powered analyzers
  };
}

// ─── Builder helpers ───────────────────────────────────────────────────────────────
// Convenience functions to create extraction drafts from different sources.

export function createExtractionDraft(
  source: ExtractionSource,
  rawInput: string,
  meals: ExtractedMeal[],
  metadata?: ExtractionDraft['metadata'],
): ExtractionDraft {
  return {
    id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    source,
    rawInput,
    meals,
    createdAt: new Date().toISOString(),
    metadata,
  };
}

export function createExtractedMeal(
  items: ExtractedItem[],
  label?: string,
  inferredFromContext?: boolean,
): ExtractedMeal {
  return {
    id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    label,
    items,
    inferredFromContext,
  };
}

export function createExtractedItem(
  rawPhrase: string,
  food: FoodItem | null,
  quantity: number,
  unit: 'g' | 'ml',
  resolutionStatus: ItemResolutionStatus,
  options: {
    cookState?: 'raw' | 'cooked' | 'unspecified';
    fatPercent?: number;
    brand?: string;
    confidence?: number;
    needsReview?: boolean;
    error?: 'timeout' | 'unavailable' | 'not_found';
  } = {},
): ExtractedItem {
  return {
    id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    rawPhrase,
    food,
    quantity,
    unit,
    cookState: options.cookState ?? 'unspecified',
    fatPercent: options.fatPercent,
    brand: options.brand,
    resolutionStatus,
    confidence: options.confidence ?? (food ? 1.0 : 0.0),
    needsReview: options.needsReview ?? (food === null),
    error: options.error,
  };
}

// ─── Conversion from parser output ─────────────────────────────────────────────────
// Maps the existing ParsedSegment from parser.ts to ExtractedItem.
// This preserves current Quick Meal behavior while introducing the new contract.

import type { ParsedSegment } from './parser';

export function parsedSegmentToExtractedItem(
  segment: ParsedSegment,
  resolutionStatus: ItemResolutionStatus,
  options: {
    confidence?: number;
    needsReview?: boolean;
    error?: 'timeout' | 'unavailable' | 'not_found';
  } = {},
): ExtractedItem {
  return createExtractedItem(
    segment.raw,
    segment.food,
    segment.amount,
    segment.unit,
    resolutionStatus,
    {
      cookState: segment.cookState,
      confidence: options.confidence,
      needsReview: options.needsReview,
      error: options.error,
    },
  );
}

// ─── Conversion to draft entries ───────────────────────────────────────────────────
// Converts an ExtractionDraft to the current DraftEntry[] format used by meal-store.
// This allows the new contract to integrate with the existing review/save flow.

import type { DraftEntry } from '@/stores/meal-store';

export function extractionDraftToDraftEntries(draft: ExtractionDraft): DraftEntry[] {
  const entries: DraftEntry[] = [];
  for (const meal of draft.meals) {
    for (const item of meal.items) {
      if (item.food) {
        entries.push({
          key: item.id,
          food: item.food,
          grams: item.quantity,
        });
      }
    }
  }
  return entries;
}

// ─── Validation helpers ─────────────────────────────────────────────────────────────
// Check if a draft is ready for review/save.

export function isExtractionDraftValid(draft: ExtractionDraft): boolean {
  if (draft.meals.length === 0) return false;
  const totalItems = draft.meals.reduce((sum, meal) => sum + meal.items.length, 0);
  if (totalItems === 0) return false;
  return true;
}

export function hasUnresolvedItems(draft: ExtractionDraft): boolean {
  for (const meal of draft.meals) {
    for (const item of meal.items) {
      if (item.food === null) return true;
    }
  }
  return false;
}

export function hasItemsNeedingReview(draft: ExtractionDraft): boolean {
  for (const meal of draft.meals) {
    for (const item of meal.items) {
      if (item.needsReview) return true;
    }
  }
  return false;
}

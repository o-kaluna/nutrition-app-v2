import { mockFoods } from '@/services/mock-data';
import type { FoodItem } from '@/stores/types';

// ─── Public types ─────────────────────────────────────────────────────────────

export type QuantityUnit = 'g' | 'ml';

export interface ParsedSegment {
  raw: string;
  food: FoodItem | null;
  amount: number;
  unit: QuantityUnit;
}

// ─── Unit map  ────────────────────────────────────────────────────────────────
// Each key is a lowercase token; value = { base unit, multiplier to that base }

type UnitDef = { base: QuantityUnit; factor: number };

const UNIT_MAP: Record<string, UnitDef> = {
  // Grams
  'г':          { base: 'g', factor: 1 },
  'г.':         { base: 'g', factor: 1 },
  'гр':         { base: 'g', factor: 1 },
  'гр.':        { base: 'g', factor: 1 },
  'грам':       { base: 'g', factor: 1 },
  'грама':      { base: 'g', factor: 1 },
  'грами':      { base: 'g', factor: 1 },
  'грамів':     { base: 'g', factor: 1 },
  'грамм':      { base: 'g', factor: 1 },
  'грамма':     { base: 'g', factor: 1 },
  'граммов':    { base: 'g', factor: 1 },
  'g':          { base: 'g', factor: 1 },
  'g.':         { base: 'g', factor: 1 },
  'gram':       { base: 'g', factor: 1 },
  'grams':      { base: 'g', factor: 1 },
  // Kilograms → grams
  'кг':         { base: 'g', factor: 1000 },
  'кг.':        { base: 'g', factor: 1000 },
  'кілограм':   { base: 'g', factor: 1000 },
  'кілограми':  { base: 'g', factor: 1000 },
  'килограмм':  { base: 'g', factor: 1000 },
  'килограмма': { base: 'g', factor: 1000 },
  'kg':         { base: 'g', factor: 1000 },
  'kg.':        { base: 'g', factor: 1000 },
  'kilogram':   { base: 'g', factor: 1000 },
  'kilograms':  { base: 'g', factor: 1000 },
  // Milliliters
  'мл':           { base: 'ml', factor: 1 },
  'ml':           { base: 'ml', factor: 1 },
  'міл':          { base: 'ml', factor: 1 },
  'мілілітр':     { base: 'ml', factor: 1 },
  'мілілітри':    { base: 'ml', factor: 1 },
  'миллилитр':    { base: 'ml', factor: 1 },
  'миллилитры':   { base: 'ml', factor: 1 },
  'milliliter':   { base: 'ml', factor: 1 },
  'milliliters':  { base: 'ml', factor: 1 },
  // Liters → milliliters
  'л':      { base: 'ml', factor: 1000 },
  'л.':     { base: 'ml', factor: 1000 },
  'літр':   { base: 'ml', factor: 1000 },
  'літри':  { base: 'ml', factor: 1000 },
  'литр':   { base: 'ml', factor: 1000 },
  'литры':  { base: 'ml', factor: 1000 },
  'l':      { base: 'ml', factor: 1000 },
  'liter':  { base: 'ml', factor: 1000 },
  'litre':  { base: 'ml', factor: 1000 },
  'liters': { base: 'ml', factor: 1000 },
  'litres': { base: 'ml', factor: 1000 },
};

// Build alternation sorted longest-first to prevent prefix short-circuits
const _unitPattern = Object.keys(UNIT_MAP)
  .sort((a, b) => b.length - a.length)
  .map((t) => t.replace(/\./g, '\\.'))
  .join('|');

// Matches: <number> <optional-space> <unit-token>  followed by word-end
const QTY_UNIT_RE = new RegExp(
  `(\\d+(?:[.,]\\d+)?)\\s*(${_unitPattern})(?=\\s|$|[,;])`,
  'i',
);

// ─── Liquid food terms ────────────────────────────────────────────────────────
// When a food name matches one of these and no explicit unit is given,
// bare integers default to ml instead of g.

const LIQUID_TERMS = new Set([
  'молоко', 'milk',
  'вода', 'water',
  'juice', 'сік', 'сок',
  'кефір', 'кефир', 'кефіру', 'кефира',
]);

// ─── Food aliases ─────────────────────────────────────────────────────────────
// Controlled mapping: food id → recognised alias tokens (Ukrainian / Russian / English).
// AI fallback integration point: if an unresolved alias is returned by the AI,
// append it here and persist to AsyncStorage under key 'learned_aliases_v1'.

export const ALIASES: Record<string, string[]> = {
  '1':  ['chicken', 'breast', 'курица', 'курка', 'курятина'],
  '2':  ['rice', 'рис', 'рисом'],
  '3':  ['egg', 'eggs', 'яйцо', 'яйця', 'яйце'],
  '4':  ['banana', 'банан'],
  '5':  ['yogurt', 'йогурт'],
  '6':  ['oatmeal', 'oats', 'овсянка', 'вівсянка'],
  '7':  ['salmon', 'лосось'],
  '8':  ['pasta', 'паста'],
  '9':  ['bread', 'хлеб', 'хліб'],
  '10': ['oil', 'олія', 'оливковое'],
  '11': ['cottage', 'tvorog', 'творог', 'сир'],
  '12': ['beef', 'говядина', 'яловичина'],
  '13': ['apple', 'яблоко', 'яблуко'],
  '14': ['almond', 'мигдаль'],
  '15': ['whey', 'protein', 'протеин'],
  '16': ['milk', 'молоко', 'молока', 'молоку'],
};

// ─── Food lookup ──────────────────────────────────────────────────────────────

function resolveFood(namePart: string): FoodItem | null {
  if (namePart.length === 0) return null;

  const direct = mockFoods.find(
    (f) =>
      f.name.toLowerCase().includes(namePart) ||
      namePart.includes(f.name.toLowerCase().split(' ')[0]),
  );
  if (direct) return direct;

  for (const [id, aliases] of Object.entries(ALIASES)) {
    if (
      aliases.some(
        (a) => namePart.includes(a) || (namePart.length > 2 && a.includes(namePart)),
      )
    ) {
      return mockFoods.find((f) => f.id === id) ?? null;
    }
  }

  return null;
}

// ─── Main segment parser ──────────────────────────────────────────────────────

export function parseMealSegment(raw: string): ParsedSegment {
  const s = raw.trim();
  const sl = s.toLowerCase();

  // ── Pass 1: explicit unit anywhere in the segment ──────────────────────────
  const unitMatch = sl.match(QTY_UNIT_RE);
  if (unitMatch && unitMatch.index !== undefined) {
    const numVal = parseFloat(unitMatch[1].replace(',', '.'));
    const def = UNIT_MAP[unitMatch[2].toLowerCase()];
    if (def && numVal > 0) {
      const amount = Math.round(numVal * def.factor);
      const stripped = (
        sl.slice(0, unitMatch.index) +
        sl.slice(unitMatch.index + unitMatch[0].length)
      ).trim();
      return { raw, food: resolveFood(stripped), amount, unit: def.base };
    }
  }

  // ── Pass 2: bare trailing number, heuristic unit assignment ───────────────
  const bareMatch = sl.match(/(\d+(?:[.,]\d+)?)\s*$/);
  if (bareMatch && bareMatch.index !== undefined) {
    const numStr = bareMatch[1].replace(',', '.');
    const numVal = parseFloat(numStr);
    if (numVal > 0) {
      const stripped = sl.slice(0, bareMatch.index).trim();
      const isDecimal = numStr.includes('.');
      const isLiquid =
        LIQUID_TERMS.has(stripped) ||
        [...LIQUID_TERMS].some((t) => stripped.includes(t));

      let amount: number;
      let unit: QuantityUnit;

      if (isLiquid) {
        // liquid + integer → ml; liquid + decimal → treat as liters → ml
        unit = 'ml';
        amount = isDecimal ? Math.round(numVal * 1000) : Math.round(numVal);
      } else if (isDecimal) {
        // solid + decimal without unit → kilograms → grams
        unit = 'g';
        amount = Math.round(numVal * 1000);
      } else {
        // solid + integer without unit → grams
        unit = 'g';
        amount = Math.round(numVal);
      }

      return { raw, food: resolveFood(stripped), amount, unit };
    }
  }

  // ── Pass 3: no number at all — food only, use default serving ─────────────
  const food = resolveFood(sl);
  return { raw, food, amount: food?.defaultServingGrams ?? 100, unit: 'g' };
}

// ─── AI fallback integration point ───────────────────────────────────────────
// Status: NOT WIRED. No AI/OpenAI SDK is present in this repo.
//
// When ready, wire like this:
//   1. After Pass 3 returns food=null, call your AI util:
//        const resolved = await resolveViaAI(raw);
//   2. If resolved, add the new alias to ALIASES and persist to AsyncStorage:
//        ALIASES[resolved.foodId].push(resolved.newAlias);
//        await AsyncStorage.setItem('learned_aliases_v1', JSON.stringify(ALIASES));
//   3. Return the resolved segment.
//
// The controlled store key is 'learned_aliases_v1' in AsyncStorage.
// Load it on app start and merge into ALIASES before any parsing.

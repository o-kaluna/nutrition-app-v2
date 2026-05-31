import { resolveLocal } from '@/services/local-resolver';
import { mockFoods } from '@/services/mock-data';
import type { FoodItem } from '@/stores/types';

// ─── Public types ─────────────────────────────────────────────────────────────

export type QuantityUnit = 'g' | 'ml';
export type CookState = 'raw' | 'cooked' | 'unspecified';

export interface ParsedSegment {
  raw: string;
  food: FoodItem | null;
  amount: number;
  unit: QuantityUnit;
  cookState: CookState;
}

// ─── Lookup normalization ─────────────────────────────────────────────────────
// Strips quantities, units, percentages, cook-state/prep tokens from the front of
// a phrase to recover the base food name for lookup while keeping parseMealSegment
// cooking state detection intact.

function stripTrailingPunctuation(text: string): string {
  return text.replace(/[.,;:]+$/g, '');
}

function normalizeLookupName(name: string): string {
  const lower = stripTrailingPunctuation(name.toLowerCase());
  const withoutPercent = lower.replace(/\b\d+(?:[.,]\d+)?\s*%/g, ' ');
  const withoutQtyUnit = withoutPercent.replace(QTY_UNIT_RE, ' ');
  const withoutBareNums = withoutQtyUnit.replace(/\b\d+(?:[.,]\d+)?\b/g, ' ');
  const tokens = withoutBareNums.split(/\s+/).filter(Boolean);

  const filtered = tokens.filter((t: string, idx: number) => {
    if (idx === 0 && (UNIT_WORDS.has(t) || PREPOSITION_TOKENS.has(t))) return false;
    if (RAW_TERMS.has(t) || COOKED_TERMS.has(t) || OIL_TOKENS.has(t)) return false;
    return true;
  });

  return filtered.join(' ').trim();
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

// ─── Conversational fillers to drop for day-recap text ───────────────────────────

const FILLER_RE = /\b(потім|потiм|потом|далі|далi|ще|після|після цього|після того як|тоді|then|after|afterwards)\b/gi;

// ─── Unit words (non-numeric) used in segmentation ──────────────────────────────

const UNIT_WORDS = new Set([
  'г', 'гр', 'гр.', 'грам', 'грама', 'грами', 'грамів', 'грамм', 'грамма', 'граммов',
  'ml', 'мл', 'мілілітр', 'мілілітри', 'миллилитр', 'миллилитры',
  'літр', 'літри', 'литр', 'литры', 'l', 'liter', 'liters',
]);

const PREPOSITION_TOKENS = new Set([
  'на', 'з', 'зі', 'із', 'в', 'у', 'with', 'in', 'on',
]);

const OIL_TOKENS = new Set([
  'олії', 'олiї', 'олію', 'оливкова', 'оливковій', 'оливкове', 'оливкової', 'оливкова', 'масло', 'маслі', 'маслом', 'oil', 'olive', 'olive oil',
]);

// ─── Cook-state vocabulary ───────────────────────────────────────────────────

const RAW_TERMS = new Set([
  'сирий', 'сирого', 'сирому', 'сиру', 'сирою', 'сира', 'сире',
  'сирі', 'сирих', 'сирої',
  'сырой', 'сырого', 'сырую', 'сырая', 'сыром',
  'raw', 'uncooked', 'fresh',
  'сухий', 'суха', 'сухе', 'сухої', 'сухого', 'суху', 'сухою', 'сухих', // dry uncooked
  'сухі',
]);

const COOKED_TERMS = new Set([
  'варений', 'вареного', 'вареному', 'варену', 'вареною', 'варена', 'варене',
  'вареної', 'варених', 'вареній',
  'варёный', 'варёного', 'варёную', 'варёной', 'варёных',
  'готовий', 'готового', 'готову', 'готова',
  'приготований', 'приготованого',
  'жарений', 'жарена', 'жарене', 'жареного', 'жареної', 'жарену',
  'смажений', 'смажена', 'смажене', 'смаженого', 'смаженої', 'смажену',
  'fried', 'sauteed', 'grilled',
  'cooked', 'boiled', 'prepared', 'ready',
]);

// ─── Word-form normalization ──────────────────────────────────────────────────
// Controlled suffix rules for Ukrainian/Russian food noun inflections.
// Longer suffixes listed first to prevent prefix shadowing.
// Generates candidate base forms; matching tries all candidates.

const SUFFIX_RULES: Array<[string, string]> = [
  // Ukrainian/Russian feminine -а nouns: inflected endings → base -ка
  ['кою',  'ка'],
  ['ками', 'ка'],
  ['кам',  'ка'],
  ['ках',  'ка'],
  ['ки',   'ка'],
  ['ку',   'ка'],
  // Ukrainian neuter -це nouns
  ['цями', 'це'],
  ['цям',  'це'],
  ['цях',  'це'],
  ['ців',  'це'],
  ['ця',   'це'],
  ['цю',   'це'],
  // Russian feminine -ца nouns
  ['цы',   'ца'],
  ['цу',   'ца'],
  // Soft-stem -я words: accusative -ю → base -я (олію→олія)
  ['ю',    'я'],
  // Masculine genitive -у: рису→рис, банану→банан, йогурту→йогурт
  ['у',    ''],
  // English plurals
  ['ies',  'y'],
  ['es',   ''],
  ['s',    ''],
];

const MIN_STEM_LEN = 3;

function stemWord(word: string): string[] {
  const out: string[] = [word];
  for (const [suffix, replacement] of SUFFIX_RULES) {
    if (
      word.endsWith(suffix) &&
      word.length - suffix.length + replacement.length >= MIN_STEM_LEN
    ) {
      out.push(word.slice(0, word.length - suffix.length) + replacement);
    }
  }
  return [...new Set(out)];
}

// ─── Cook-state preference scoring ────────────────────────────────────────────

function cookScore(food: FoodItem, state: CookState): number {
  if (state === 'unspecified') return 1;
  const n = food.canonicalName.toLowerCase();
  const isRaw = n.includes('raw') || n.includes('dry') || n.includes('uncooked');
  const isCooked = n.includes('cooked') || n.includes('boiled') || n.includes('prepared');
  if (state === 'raw') return isRaw ? 2 : isCooked ? 0 : 1;
  return isCooked ? 2 : isRaw ? 0 : 1;
}

// ─── Cook-state detection ─────────────────────────────────────────────────────

function extractCookState(phrase: string): { state: CookState; cleaned: string } {
  const words = phrase.split(/\s+/);
  let state: CookState = 'unspecified';
  const remaining: string[] = [];
  for (const word of words) {
    if (RAW_TERMS.has(word)) state = 'raw';
    else if (COOKED_TERMS.has(word)) state = 'cooked';
    else if (word.length > 0) remaining.push(word);
  }
  const cleanedTokens =
    state === 'unspecified'
      ? remaining
      : remaining.filter((t) => !PREPOSITION_TOKENS.has(t) && !OIL_TOKENS.has(t));
  return { state, cleaned: cleanedTokens.join(' ') };
}

// ─── Food lookup ──────────────────────────────────────────────────────────────

function resolveFood(namePart: string, cookState: CookState): FoodItem | null {
  if (namePart.length === 0) return null;

  // Strip leading qty/unit/state tokens for lookup while keeping the raw phrase intact for cooking state detection.
  const cleanedForLookup = normalizeLookupName(namePart);
  if (cleanedForLookup.length === 0) return null;

  // Expand: stem the full phrase AND each individual word
  const phraseForms = stemWord(cleanedForLookup);
  const wordForms = cleanedForLookup
    .split(/\s+/)
    .filter((w: string) => w.length > 1)
    .flatMap((w: string) => stemWord(w));
  const candidates = [...new Set([...phraseForms, ...wordForms])];

  // Collect ALL matching foods (de-duped by id) across all candidate forms
  const seen = new Set<string>();
  const matches: FoodItem[] = [];

  for (const candidate of candidates) {
    if (candidate.length < 2) continue;

    for (const f of mockFoods) {
      if (
        !seen.has(f.id) &&
        (
          f.canonicalName.toLowerCase().includes(candidate) ||
          f.displayName.toLowerCase().includes(candidate) ||
          candidate.includes(f.canonicalName.toLowerCase().split(/[\s,]+/)[0]) ||
          (f.aliases ?? []).some((alias) => {
            const lowerAlias = alias.toLowerCase();
            return candidate.includes(lowerAlias) || (candidate.length > 2 && lowerAlias.includes(candidate));
          })
        )
      ) {
        seen.add(f.id);
        matches.push(f);
      }
    }
  }

  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];

  // Multiple candidates: rank by cook-state compatibility
  return matches
    .map((f) => ({ food: f, score: cookScore(f, cookState) }))
    .sort((a, b) => b.score - a.score)[0].food;
}

// ─── Fat-percent variant selector ───────────────────────────────────────────
// When the user appends a fat-percent hint (e.g. "молоко 500 2.5%"), only allow
// an exact/safe match within the same local family. Do NOT silently remap
// "20%" to "15%" or any other nearest-fat sibling.

const FAT_MATCH_EPSILON = 0.05;

function variantByFat(seed: FoodItem, fatPct: number): FoodItem | null {
  const baseWord = seed.canonicalName.toLowerCase().split(/[\s,]/)[0];
  const siblings = mockFoods.filter(
    (f) => f.canonicalName.toLowerCase().split(/[\s,]/)[0] === baseWord,
  );
  if (siblings.length <= 1) {
    return Math.abs(seed.fatPer100g - fatPct) <= FAT_MATCH_EPSILON ? seed : null;
  }

  return (
    siblings.find((f) => Math.abs(f.fatPer100g - fatPct) <= FAT_MATCH_EPSILON) ??
    null
  );
}

// Presentation helper: align display name with detected cook state without altering nutrition.
function presentState(food: FoodItem, state: CookState): FoodItem {
  const label = food.displayName;
  if (state === 'cooked') {
    if (/raw/i.test(label)) {
      return { ...food, displayName: label.replace(/raw/i, 'cooked') };
    }
    if (/dry|uncooked/i.test(label)) {
      return { ...food, displayName: label.replace(/dry|uncooked/i, 'cooked') };
    }
    if (!/cooked|boiled|fried/i.test(label)) {
      return { ...food, displayName: `${label} (cooked)` };
    }
    return food;
  }

  if (state === 'raw') {
    if (/cooked|boiled|fried/i.test(label)) {
      return { ...food, displayName: label.replace(/cooked|boiled|fried/gi, 'raw') };
    }
    if (!/raw|uncooked|dry/i.test(label)) {
      return { ...food, displayName: `${label} (raw)` };
    }
    return food;
  }

  return food;
}

// ─── Main segment parser ──────────────────────────────────────────────────────

export function parseMealSegment(raw: string): ParsedSegment {
  const s = raw.trim();
  const sl = s.toLowerCase();
  const slBase = stripTrailingPunctuation(sl);

  // ── Pre-pass: extract fat-percent modifier (e.g. "2.5%", "1%") ──────────────
  // Strip it from the working string so it doesn't confuse quantity parsing.
  const fatPctMatch = slBase.match(/\b(\d+(?:[.,]\d+)?)\s*%/);
  const fatPct = fatPctMatch ? parseFloat(fatPctMatch[1].replace(',', '.')) : null;
  const slWork = fatPctMatch
    ? (slBase.slice(0, fatPctMatch.index!) + slBase.slice(fatPctMatch.index! + fatPctMatch[0].length)).trim()
    : slBase;

  // Helper: shared local resolver is the primary deterministic path.
  // resolveFood (word-level heuristic) is skipped for multi-word names: it splits the
  // phrase into individual word candidates and can match generic local anchors via a
  // single matching word token (e.g. "перець" from "чорний перець" → Bell pepper alias).
  // Multi-word names that miss local exact resolution fall through to USDA lookup.
  const resolve = (name: string, state: CookState): FoodItem | null => {
    const base =
      resolveLocal(name, { cookState: state })?.food ??
      (name.includes(' ') ? null : resolveFood(name, state));
    const fatAdjusted = fatPct !== null && base !== null ? variantByFat(base, fatPct) : base;
    return fatAdjusted ? presentState(fatAdjusted, state) : null;
  };

  // ── Pass 1: explicit unit anywhere in the segment ──────────────────────────
  const unitMatch = slWork.match(QTY_UNIT_RE);
  if (unitMatch && unitMatch.index !== undefined) {
    const numVal = parseFloat(unitMatch[1].replace(',', '.'));
    const def = UNIT_MAP[unitMatch[2].toLowerCase()];
    if (def && numVal > 0) {
      const amount = Math.round(numVal * def.factor);
      const rawName = (
        slWork.slice(0, unitMatch.index) +
        slWork.slice(unitMatch.index + unitMatch[0].length)
      ).trim();
      const { state, cleaned } = extractCookState(rawName);
      const effectiveState: CookState = state === 'unspecified' ? 'cooked' : state;
      return { raw, food: resolve(cleaned, effectiveState), amount, unit: def.base, cookState: effectiveState };
    }
  }

  // ── Pass 2: bare trailing number, heuristic unit assignment ───────────────
  const bareMatch = slWork.match(/(\d+(?:[.,]\d+)?)\s*$/);
  if (bareMatch && bareMatch.index !== undefined) {
    const numStr = bareMatch[1].replace(',', '.');
    const numVal = parseFloat(numStr);
    if (numVal > 0) {
      let rawName = slWork.slice(0, bareMatch.index).trim();
      let effectiveNumStr = numStr;

      // ── Pass 2b: double-number guard ──────────────────────────────────────
      // When rawName itself ends in a bare integer (e.g. "курка 500" from
      // "курка 500 150"), two consecutive numbers were present.  The first
      // number is the intended amount; the trailing one is noise.  Use the
      // inner number as amount and strip it so the food name stays clean.
      const innerMatch = rawName.match(/(\d+(?:[.,]\d+)?)\s*$/);
      if (innerMatch && innerMatch.index !== undefined) {
        effectiveNumStr = innerMatch[1].replace(',', '.');
        rawName = rawName.slice(0, innerMatch.index).trim();
      }

      const effectiveNumVal = parseFloat(effectiveNumStr);
      const { state, cleaned } = extractCookState(rawName);
      const effectiveState: CookState = state === 'unspecified' ? 'cooked' : state;
      const isDecimal = effectiveNumStr.includes('.');
      const isLiquid =
        LIQUID_TERMS.has(cleaned) ||
        [...LIQUID_TERMS].some((t) => cleaned.includes(t));

      let amount: number;
      let unit: QuantityUnit;

      if (isLiquid) {
        unit = 'ml';
        amount = isDecimal ? Math.round(effectiveNumVal * 1000) : Math.round(effectiveNumVal);
      } else if (isDecimal) {
        unit = 'g';
        amount = Math.round(effectiveNumVal * 1000);
      } else {
        unit = 'g';
        amount = Math.round(effectiveNumVal);
      }

      return { raw, food: resolve(cleaned, effectiveState), amount, unit, cookState: effectiveState };
    }
  }

  // ── Pass 3: no number — food only, use default serving ────────────────────
  const { state, cleaned } = extractCookState(slWork);
  const effectiveState: CookState = state === 'unspecified' ? 'cooked' : state;
  const food = resolve(cleaned, effectiveState);
  return { raw, food, amount: food?.defaultServingGrams ?? 100, unit: 'g', cookState: effectiveState };
}

// ─── Compact one-line segmentation ───────────────────────────────────────────
// Splits a segment like "курка 200 рис 500 авокадо 100" into
// ["курка 200", "рис 500", "авокадо 100"].
//
// Split rules (applied in order per token):
//   1.  [int] followed by a letter-starting token → normal segment boundary.
//   1b. [token ending in '.'] followed by a letter-starting token → sentence
//       boundary (handles "рис." in compact sequences like the case below).
//   2.  [int] followed by another bare [int] → segment boundary at the first int;
//       the second (consecutive) int is saved as pendingAmount for the next
//       digit-free food segment.
//       e.g. "курка 500 150 рис. авокадо 500":
//         Rule 2 fires at "500 150"  → closes "курка 500", saves pendingAmount="150"
//         Rule 1b fires at "рис."   → appends pendingAmount → "рис. 150"
//         Final split: ["курка 500", "рис. 150", "авокадо 500"]
//
// Guards:
//   • If the segment has fewer than 3 tokens, it cannot encode two items → skip.
//   • If the first token is itself a bare integer (e.g. "2 eggs"), the segment
//     uses count-first format — do not split to avoid stripping the leading count.
//   • Fat-percent tokens like "2.5%" and unit-suffixed tokens like "80g" are NOT
//     bare integers (they contain non-digit chars) → never trigger a split.

const BARE_INT_RE = /^\d+(?:[.,]\d+)?$/;
const STARTS_LETTER_RE = /^[a-zA-Zа-яА-ЯёЁіІїЇєЄ]/;

function splitCompactSequence(segment: string): string[] {
  const tokens = segment.trim().split(/\s+/);
  if (tokens.length < 3) return [segment];
  if (BARE_INT_RE.test(tokens[0])) return [segment];

  const items: string[] = [];
  let current: string[] = [];
  let pendingAmount: string | null = null;

  for (let i = 0; i < tokens.length; i++) {
    current.push(tokens[i]);
    const isBareNumber = BARE_INT_RE.test(tokens[i]);
    const isPeriodEnded = tokens[i].endsWith('.');
    const nextToken = tokens[i + 1];
    const nextIsWord = nextToken !== undefined && STARTS_LETTER_RE.test(nextToken);
    const nextIsBareNumber = nextToken !== undefined && BARE_INT_RE.test(nextToken);
    if (isBareNumber && nextIsWord) {
      // Rule 1: normal segment boundary — segment has its own amount; any pending
      // amount from a prior Rule 2 is discarded (the food claimed its own number).
      items.push(current.join(' '));
      pendingAmount = null;
      current = [];
    } else if (isBareNumber && nextIsBareNumber) {
      // Rule 2: consecutive ints — close current item, save the stray int as
      // pendingAmount so the next digit-free food segment can claim it.
      items.push(current.join(' '));
      pendingAmount = nextToken;
      current = [];
      i++; // advance past the stray bare int
    } else if (isPeriodEnded && nextIsWord) {
      // Rule 1b: period-terminated token (e.g. "рис.") followed by a word → boundary.
      // Attach pendingAmount (if any) so a stranded "150" reaches this food segment.
      const seg = current.join(' ');
      items.push(pendingAmount !== null && !/\d/.test(seg) ? `${seg} ${pendingAmount}` : seg);
      pendingAmount = null;
      current = [];
    }
  }

  if (current.length > 0) {
    const seg = current.join(' ');
    items.push(pendingAmount !== null && !/\d/.test(seg) ? `${seg} ${pendingAmount}` : seg);
  }
  return items.length > 1 ? items : [segment];
}

// Splits raw Quick Meal input into individual food-item strings.
// Step 1: clean conversational fillers (day recap friendly)
// Step 2: explicit delimiters — comma, newline, Ukrainian/English conjunctions.
// Step 3: compact-sequence detection per segment (handles "курка 200 рис 500").
// Step 4: merge-pass — if segment N has no digits (pure food name) and segment
//         N+1 is a bare number, rejoin them ("рис\n150" → "рис 150") so the
//         explicit amount reaches Pass 2 instead of Pass 3 (defaultServingGrams).
// Step 5: day recap boundary refinement — split when a word-only token follows a unit word/int pair.
export function segmentRawInput(raw: string): string[] {
  const cleaned = stripTrailingPunctuation(raw.replace(FILLER_RE, ' '));
  const segs = cleaned
    .split(/,|\n|\s+і\s+|\s+та\s+|\s+and\s+|\s+потім\s+|\s+після\s+/i)
    .map((s) => s.trim())
    .map(stripTrailingPunctuation)
    .filter(Boolean)
    .flatMap(splitCompactSequence)
    .flatMap(refineByUnits);

  const out: string[] = [];
  let i = 0;
  while (i < segs.length) {
    const cur = segs[i];
    const nxt = segs[i + 1];
    if (nxt !== undefined && BARE_INT_RE.test(nxt) && !/\d/.test(cur)) {
      out.push(`${cur} ${nxt}`);
      i += 2;
    } else {
      out.push(cur);
      i++;
    }
  }
  return mergeTrailingTails(out);
}

// Day recap refinement: split segments like "гречка 150 грам сухої з стейком телячим 400 грам"
// into clearer boundaries by detecting a unit/number run followed by a new word-only token.
function refineByUnits(segment: string): string[] {
  const tokens = segment.split(/\s+/).filter(Boolean);
  if (tokens.length < 5) return [segment];

  const parts: string[] = [];
  let current: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    current.push(t);

    const next = tokens[i + 1];
    const prev = tokens[i - 1];
    const isNumber = BARE_INT_RE.test(t);
    const isUnitWord = UNIT_WORDS.has(t.toLowerCase());
    const prevNumber = prev ? BARE_INT_RE.test(prev) : false;
    const prevUnit = prev ? UNIT_WORDS.has(prev.toLowerCase()) : false;
    const nextIsWord = next !== undefined && STARTS_LETTER_RE.test(next);
    const nextLower = next?.toLowerCase() ?? '';
    const nextIsCookOrPrep = RAW_TERMS.has(nextLower) || COOKED_TERMS.has(nextLower) || PREPOSITION_TOKENS.has(nextLower);
    const hasFutureNumber = tokens.slice(i + 1).some((tk) => BARE_INT_RE.test(tk));

    // If we just saw number+unit or unit after number and the next token is a word,
    // treat that as a boundary start for the next item only when the next word is
    // not a cook-state/preposition and there is another quantity ahead (avoids
    // orphaning tails like "грам вареної").
    if ((isUnitWord && (prevNumber || prevUnit)) && nextIsWord && !nextIsCookOrPrep && hasFutureNumber) {
      parts.push(current.join(' '));
      current = [];
    }
  }

  if (current.length) parts.push(current.join(' '));
  return parts.length > 1 ? parts : [segment];
}

// Recovery pass: if a segment looks like a trailing quantity/unit/state tail (e.g. "грам вареної"),
// merge it back into the previous segment so it stays with the food item.
function mergeTrailingTails(segments: string[]): string[] {
  const merged: string[] = [];
  for (const seg of segments) {
    const trimmed = seg.trim();
    if (merged.length === 0) {
      merged.push(trimmed);
      continue;
    }

    const tokens = trimmed.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const first = tokens[0].toLowerCase();
    const startsWithUnit = UNIT_WORDS.has(first) || first === 'kg' || first === 'кг';
    const startsWithCook = RAW_TERMS.has(first) || COOKED_TERMS.has(first);
    const startsWithPrep = PREPOSITION_TOKENS.has(first);

    const looksLikeTail = startsWithUnit || startsWithCook || startsWithPrep;

    if (looksLikeTail) {
      const lastIdx = merged.length - 1;
      merged[lastIdx] = `${merged[lastIdx]} ${trimmed}`.trim();
    } else {
      merged.push(trimmed);
    }
  }
  return merged;
}

// ─── AI fallback integration point ───────────────────────────────────────────
// Status: NOT WIRED. No AI/OpenAI SDK is present in this repo.
//
// When ready, wire like this:
//   1. After Pass 3 returns food=null, call your AI util:
//        const resolved = await resolveViaAI(raw);
//   2. If resolved, add the new alias to the matching FoodItem.aliases and persist it.
//   3. Return the resolved segment.
//
// The controlled store key is 'learned_aliases_v1' in AsyncStorage.
// Load it on app start and merge into FoodItem.aliases before any parsing.

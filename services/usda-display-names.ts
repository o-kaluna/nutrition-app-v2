import type { FoodItem } from '@/stores/types';

// ─── USDA Display Name + Alias Metadata ───────────────────────────────────────
// Single authoritative place for curated display names and multilingual aliases
// for USDA-backed foods. Applied on top of the automatic humanizeUsdaDisplayName
// layer for cases where the heuristic produces an awkward result, and to enrich
// runtime USDA results with Ukrainian/English search aliases.
//
// Keys are lowercase USDA canonical names (food.canonicalName.toLowerCase()).
// Adding a new USDA food: add an entry here; no screen-level changes needed.

// Override the humanized display name when the automatic result is awkward.
// humanizeUsdaDisplayName handles most cases correctly; this covers edge cases.
const USDA_DISPLAY_OVERRIDES: Record<string, string> = {
  // "Cucumber, with peel, raw" humanizes to "Cucumber, with peel" — override to "Cucumber"
  'cucumber, with peel, raw':         'Cucumber',
  'cucumber, raw, with peel':         'Cucumber',
  'cucumbers, raw, with peel':        'Cucumber',
  'cucumbers, with peel, raw':        'Cucumber',
  // "Cucumber, peeled, raw" humanizes correctly to "Cucumber, peeled" — keep as-is but listed for clarity
  'cucumber, peeled, raw':            'Cucumber, peeled',
  'cucumbers, peeled, raw':           'Cucumber, peeled',
  // These are the common SR Legacy canonical names; included defensively:
  'spices, pepper, black':            'Black pepper',
  'spices, pepper, white':            'White pepper',
  'spices, pepper, red or cayenne':   'Cayenne pepper',
  'spices, cinnamon, ground':         'Cinnamon',
  'spices, turmeric, ground':         'Turmeric',
  'spices, paprika':                  'Paprika',
  'spices, oregano, dried':           'Oregano',
  'spices, basil, dried':             'Basil',
  'spices, parsley, dried':           'Parsley',
  'spices, dill weed, dried':         'Dill',
  'spices, rosemary, dried':          'Rosemary',
  'spices, bay leaf':                 'Bay leaf',
  'spices, garlic powder':            'Garlic powder',
  'spices, onion powder':             'Onion powder',
  'spices, cumin seed':               'Cumin',
  'spices, caraway seed':             'Caraway',
  'spices, cardamom':                 'Cardamom',
  'spices, ginger':                   'Ginger',
  'spices, mustard seed, yellow':     'Mustard seed',
  'spices, nutmeg, ground':           'Nutmeg',
  'spices, cloves, ground':           'Cloves',
  'fish, tuna, light, canned in water, drained solids': 'Tuna, canned in water',
  'cheese, feta':                     'Feta cheese',
  'seeds, chia seeds, dried':         'Chia seeds',
  'hummus, commercial':               'Hummus',
  'chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt': 'Chickpeas, cooked',
  'lentils, mature seeds, cooked, boiled, without salt': 'Lentils, cooked',
  'strawberries, raw':                'Strawberries',
  'peanut butter, smooth, without salt': 'Peanut butter',
  'corn, sweet, yellow, canned, whole kernel, drained solids': 'Corn, canned',
  'corn, sweet, yellow, raw':         'Corn, raw',
};

// Multilingual search aliases attached to runtime USDA food objects.
// Keys are lowercase USDA canonical names.
// Includes Ukrainian common names + English variants + common misspellings.
const USDA_MULTILINGUAL_ALIASES: Record<string, string[]> = {
  'cucumber, with peel, raw':         ['cucumber', 'fresh cucumber', 'raw cucumber', 'cucumber with peel', 'огірок', 'огірки', 'огірка', 'огірку', 'свіжий огірок', 'свіжі огірки'],
  'cucumber, raw, with peel':         ['cucumber', 'fresh cucumber', 'raw cucumber', 'cucumber with peel', 'огірок', 'огірки', 'огірка', 'огірку', 'свіжий огірок', 'свіжі огірки'],
  'cucumbers, raw, with peel':        ['cucumber', 'cucumbers', 'fresh cucumber', 'raw cucumber', 'cucumber with peel', 'огірок', 'огірки', 'огірка', 'огірку', 'свіжий огірок', 'свіжі огірки'],
  'cucumbers, with peel, raw':        ['cucumber', 'cucumbers', 'fresh cucumber', 'raw cucumber', 'cucumber with peel', 'огірок', 'огірки', 'огірка', 'огірку', 'свіжий огірок', 'свіжі огірки'],
  'cucumber, peeled, raw':            ['cucumber peeled', 'peeled cucumber', 'cucumber without peel', 'огірок очищений', 'очищений огірок', 'огірок без шкірки'],
  'cucumbers, peeled, raw':           ['cucumber peeled', 'peeled cucumber', 'cucumber without peel', 'огірок очищений', 'очищений огірок', 'огірок без шкірки'],
  'spices, pepper, black':            ['black pepper', 'ground black pepper', 'pepper black', 'чорний перець', 'перець чорний', 'мелений чорний перець', 'чорний мелений перець'],
  'spices, pepper, white':            ['white pepper', 'білий перець', 'перець білий'],
  'spices, pepper, red or cayenne':   ['cayenne', 'cayenne pepper', 'red pepper', 'червоний перець'],
  'spices, cinnamon, ground':         ['cinnamon', 'ground cinnamon', 'кориця', 'мелена кориця', 'кориця мелена', 'корица', 'korica', 'koritsia'],
  'spices, turmeric, ground':         ['turmeric', 'куркума', 'kurkuma'],
  'spices, paprika':                  ['paprika', 'паприка'],
  'spices, oregano, dried':           ['oregano', 'орегано'],
  'spices, basil, dried':             ['basil', 'базилік', 'базилик'],
  'spices, parsley, dried':           ['parsley', 'петрушка'],
  'spices, dill weed, dried':         ['dill', 'кріп', 'крип'],
  'spices, rosemary, dried':          ['rosemary', 'розмарин'],
  'spices, bay leaf':                 ['bay leaf', 'bay', 'лавровий лист', 'лавровий'],
  'spices, garlic powder':            ['garlic powder', 'часниковий порошок'],
  'spices, onion powder':             ['onion powder', 'цибулевий порошок'],
  'spices, ginger':                   ['ginger', 'імбир', 'імбирь'],
  'spices, cumin seed':               ['cumin', 'кмин', 'зіра'],
  'spices, nutmeg, ground':           ['nutmeg', 'мускатний горіх'],
  'spices, cloves, ground':           ['cloves', 'гвоздика'],
  'spices, cardamom':                 ['cardamom', 'кардамон'],
  'fish, tuna, light, canned in water, drained solids': ['tuna', 'canned tuna', 'тунець', 'тунець консервований'],
  'cheese, feta':                     ['feta', 'feta cheese', 'фета', 'сир фета'],
  'seeds, chia seeds, dried':         ['chia', 'chia seeds', 'чіа', 'насіння чіа'],
  'hummus, commercial':               ['hummus', 'хумус'],
  'chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt': ['chickpeas', 'chickpea', 'garbanzo', 'нут', 'варений нут'],
  'lentils, mature seeds, cooked, boiled, without salt': ['lentils', 'lentil', 'сочевиця', 'варена сочевиця'],
  'strawberries, raw':                ['strawberries', 'strawberry', 'полуниця', 'полуниці', 'полуницю'],
  'peanut butter, smooth, without salt': ['peanut butter', 'арахісова паста', 'арахісове масло'],
  'corn, sweet, yellow, canned, whole kernel, drained solids': ['corn', 'canned corn', 'кукурудза', 'консервована кукурудза'],
  'corn, sweet, yellow, raw':         ['corn', 'raw corn', 'кукурудза', 'свіжа кукурудза'],
};

/**
 * Applies curated display name overrides and multilingual aliases to a USDA food.
 * Used in the runtime search pipeline after normalizeUsdaFood.
 * Does not mutate the input — returns a new object only when changes are needed.
 */
export function applyUsdaDisplayMetadata(food: FoodItem): FoodItem {
  const key = food.canonicalName.toLowerCase();
  const displayOverride = USDA_DISPLAY_OVERRIDES[key];
  const extraAliases = USDA_MULTILINGUAL_ALIASES[key] ?? [];

  if (!displayOverride && extraAliases.length === 0) return food;

  const existingAliases = food.aliases ?? [];
  const mergedAliases =
    extraAliases.length > 0
      ? Array.from(new Set([...existingAliases, ...extraAliases]))
      : existingAliases;

  return {
    ...food,
    ...(displayOverride ? { displayName: displayOverride } : {}),
    aliases: mergedAliases,
  };
}

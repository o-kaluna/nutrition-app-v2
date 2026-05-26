import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { AppColors } from '@/constants/colors';
import { Radius, Typography } from '@/constants/theme';
import { resolveViaAI } from '@/services/ai-resolver';
import type { ParsedSegment } from '@/services/parser';
import { parseMealSegment } from '@/services/parser';
import { resolveUsdaFoodByName } from '@/services/usda-runtime-search';
import { useMealStore } from '@/stores/meal-store';
import type { FoodItem } from '@/stores/types';

// Strips quantity/unit tokens from a raw segment string to get the bare food name.
// Used to build the USDA lookup query when local resolution fails.
function getNamePart(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b\d+(?:[.,]\d+)?\s*%/g, '')
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:g\.?|мл|ml|kg|кг?\.?|l|л)\b/gi, '')
    .replace(/\s+\d+(?:[.,]\d+)?\s*$/, '')
    .replace(/^\d+\s+/, '')
    .trim();
}

export default function QuickMealScreen() {
  const router = useRouter();
  const { addToDraft, clearDraft, swapResult, setSwapResult } = useMealStore();

  // Apply a pending swap result that arrived from food-search and clear it.
  // swapResult is set by food-search when mode=swap; setSwapResult is the stable
  // React setState, safe to include in deps without causing infinite re-renders.
  useEffect(() => {
    if (!swapResult) return;
    const { idx, food, grams } = swapResult;
    setParsed((prev) =>
      prev === null
        ? prev
        : prev.map((seg, i) => (i === idx ? { ...seg, food, amount: grams } : seg)),
    );
    setSwapResult(null);
  }, [swapResult, setSwapResult]);

  // Draft ownership contract:
  // Quick Meal is the canonical owner of the draft for the duration of a Quick Meal
  // session. Only handleConfirm writes to the draft. Swaps are handled entirely via
  // swapResult in the store and never touch the draft — the parsed state stays live
  // until the user explicitly confirms. This intentionally discards any items appended
  // via "Add more food" in Meal Review, which are subordinate and invalidated when the
  // user rebuilds from Quick Meal. "Add more food" (food-search → addToDraft) is the
  // only intentional append path and does NOT clear.

  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParsedSegment[] | null>(null);
  const [resolving, setResolving] = useState(false);

  const HINTS = [
    '2 eggs, oatmeal 80g, banana',
    'рис 150, курка 200',
    'yogurt 250, berries 100',
  ];

  async function handleParse() {
    const lines = text
      .split(/,|\n|\s+і\s+|\s+та\s+|\s+and\s+/i)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const initial = lines.map(parseMealSegment);

    if (!initial.some((s) => s.food === null)) {
      setParsed(initial);
      return;
    }

    setResolving(true);

    // Map every segment; unresolved ones go through USDA then AI fallback.
    // Returns a new array — no in-place mutation.
    const resolved = await Promise.all(
      initial.map(async (seg) => {
        if (seg.food !== null) return seg;

        // 1. USDA runtime — works without OpenAI, inherits Ukrainian translation
        const namePart = getNamePart(seg.raw);
        if (namePart.length >= 2) {
          const usdaFood = await resolveUsdaFoodByName(namePart);
          if (usdaFood) return { ...seg, food: usdaFood };
        }

        // 2. AI alias-learning fallback (requires OpenAI key on server)
        const aiResolved = await resolveViaAI(seg.raw);
        if (aiResolved) return parseMealSegment(seg.raw);

        return seg;
      }),
    );

    setResolving(false);
    setParsed(resolved);
  }

  function handleConfirm() {
    if (!parsed) return;
    clearDraft(); // owns draft: discard all prior entries (including any review-added items) before rebuilding.
    parsed.filter((p) => p.food !== null).forEach((p) => addToDraft(p.food!, p.amount));
    router.push('/meal-review');
  }

  // Opens food-search for an unrecognised parsed row (food === null).
  // Returns to Quick Meal with the selected food replacing that row.
  function handleSearchForItem(idx: number, namePart: string) {
    if (!parsed) return;
    const grams = parsed[idx].amount || 100;
    router.push({ pathname: '/food-search', params: { mode: 'swap', swapIdx: String(idx), swapGrams: String(grams), q: namePart || '' } });
  }

  // Opens food-search in swap mode for a recognised row.
  // Does NOT touch the draft — swapResult carries the result back.
  function handleSwapItem(idx: number) {
    if (!parsed) return;
    const seg = parsed[idx];
    const searchQ = seg.food ? seg.food.displayName : getNamePart(seg.raw) || seg.raw.trim();
    const grams = seg.amount;
    router.push({ pathname: '/food-search', params: { mode: 'swap', swapIdx: String(idx), swapGrams: String(grams), q: searchQ } });
  }

  return (
    <ScreenShell title="Quick meal">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={Typography.titleLarge}>Describe the whole meal</Text>
          <Text style={Typography.bodyMedium}>
            Separate items with commas or new lines.
          </Text>

          <TextInput
            style={styles.textArea}
            placeholder="rice 150g, chicken 200g, salad 120g"
            placeholderTextColor={AppColors.muted}
            value={text}
            onChangeText={(t) => { setText(t); setParsed(null); }}
            multiline
            textAlignVertical="top"
          />

          <View style={styles.hints}>
            {HINTS.map((h) => (
              <TouchableOpacity
                key={h}
                style={styles.chip}
                onPress={() => { setText(h); setParsed(null); }}
              >
                <Text style={styles.chipText}>{h}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {parsed !== null && (
          <View style={styles.parsedCard}>
            <Text style={[Typography.labelLarge, { marginBottom: 4 }]}>Parsed items</Text>
            {parsed.map((p, i) =>
              p.food !== null ? (
                <ParsedItemRow
                  key={i}
                  food={p.food}
                  amount={p.amount}
                  unit={p.unit}
                  cookState={p.cookState}
                  onAmountChange={(n) =>
                    setParsed((prev) => prev!.map((seg, j) => (j === i ? { ...seg, amount: n } : seg)))
                  }
                  onRemove={() => setParsed((prev) => prev!.filter((_, j) => j !== i))}
                  onSwap={() => handleSwapItem(i)}
                />
              ) : (
                <View key={i} style={styles.parsedRow}>
                  <Text style={styles.parsedDot}>❌</Text>
                  <View style={styles.parsedText}>
                    <Text style={Typography.titleMedium}>{p.raw}</Text>
                    <Text style={[Typography.bodyMedium, { color: AppColors.danger }]}>Not recognised — skipped</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.parsedSearchBtn}
                    onPress={() => handleSearchForItem(i, getNamePart(p.raw) || p.raw.trim())}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.parsedSearchBtnText}>Search</Text>
                  </TouchableOpacity>
                </View>
              )
            )}
          </View>
        )}

        {parsed === null ? (
          <TouchableOpacity
            style={[styles.buttonPrimary, (text.trim().length === 0 || resolving) && styles.buttonDisabled]}
            onPress={handleParse}
            disabled={text.trim().length === 0 || resolving}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonPrimaryText}>{resolving ? 'Resolving…' : 'Parse meal'}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.buttonPrimary, !parsed.some((p) => p.food) && styles.buttonDisabled]}
            onPress={handleConfirm}
            disabled={!parsed.some((p) => p.food)}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonPrimaryText}>Add to draft → Review</Text>
          </TouchableOpacity>
        )}

        {parsed !== null && (
          <TouchableOpacity
            style={styles.buttonOutline}
            onPress={() => setParsed(null)}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonOutlineText}>Edit text</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </ScreenShell>
  );
}

interface ParsedItemRowProps {
  food: FoodItem;
  amount: number;
  unit: string;
  cookState: string;
  onAmountChange: (n: number) => void;
  onRemove: () => void;
  onSwap: () => void;
}

function ParsedItemRow({ food, amount, unit, cookState, onAmountChange, onRemove, onSwap }: ParsedItemRowProps) {
  const [rawGrams, setRawGrams] = useState(String(amount));

  const liveAmount = parseInt(rawGrams, 10);
  const previewAmount = !isNaN(liveAmount) && liveAmount > 0 ? liveAmount : amount;
  const liveKcal = Math.round((food.caloriesPer100g * previewAmount) / 100);

  function handleChangeText(v: string) {
    setRawGrams(v);
    const n = parseInt(v, 10);
    if (!isNaN(n) && n > 0) onAmountChange(n);
  }

  function handleBlur() {
    const n = parseInt(rawGrams, 10);
    if (isNaN(n) || n <= 0) setRawGrams(String(amount));
  }

  return (
    <View style={styles.parsedRow}>
      <Text style={styles.parsedDot}>✅</Text>
      <View style={styles.parsedText}>
        <Text style={Typography.titleMedium} numberOfLines={1}>
          {food.displayName}
        </Text>
        <View style={styles.parsedSubRow}>
          <Text style={Typography.bodyMedium}>
            {liveKcal} kcal{cookState !== 'unspecified' ? ` · ${cookState}` : ''}
          </Text>
          <TouchableOpacity onPress={onSwap} hitSlop={8}>
            <Text style={styles.swapLink}>Swap</Text>
          </TouchableOpacity>
        </View>
      </View>
      <TextInput
        style={styles.parsedGramsInput}
        value={rawGrams}
        onChangeText={handleChangeText}
        onBlur={handleBlur}
        onSubmitEditing={handleBlur}
        keyboardType="number-pad"
        selectTextOnFocus
      />
      <Text style={styles.parsedGramsUnit}>{unit}</Text>
      <TouchableOpacity style={styles.parsedRemoveBtn} onPress={onRemove} hitSlop={8}>
        <Text style={styles.parsedRemoveBtnText}>✕</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 40, gap: 14 },
  card: {
    backgroundColor: AppColors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 20,
    gap: 12,
  },
  textArea: {
    backgroundColor: AppColors.canvas,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 18,
    paddingVertical: 14,
    minHeight: 100,
    fontSize: 15,
    color: AppColors.ink,
  },
  hints: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: AppColors.white,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: {
    fontSize: 13,
    color: AppColors.muted,
  },
  parsedCard: {
    backgroundColor: AppColors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 20,
    gap: 10,
  },
  parsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  parsedDot: {
    fontSize: 16,
  },
  parsedText: { flex: 1, gap: 2 },
  parsedSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swapLink: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.primary,
  },
  parsedGramsInput: {
    width: 52,
    backgroundColor: AppColors.canvas,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 6,
    paddingVertical: 4,
    fontSize: 14,
    fontWeight: '700',
    color: AppColors.ink,
    textAlign: 'center',
  },
  parsedGramsUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: AppColors.muted,
  },
  buttonPrimary: {
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonPrimaryText: {
    color: AppColors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  buttonOutline: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonOutlineText: {
    color: AppColors.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  parsedRemoveBtn: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  parsedRemoveBtnText: {
    fontSize: 13,
    color: AppColors.danger,
    fontWeight: '700',
  },
  parsedSearchBtn: {
    backgroundColor: AppColors.primary,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  parsedSearchBtnText: {
    color: AppColors.white,
    fontSize: 12,
    fontWeight: '700',
  },
});

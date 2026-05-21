import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { AppColors } from '@/constants/colors';
import type { MealType } from '@/constants/config';
import { MEAL_TYPES } from '@/constants/config';
import { Radius, Typography } from '@/constants/theme';
import type { DraftEntry } from '@/stores/meal-store';
import { useMealStore } from '@/stores/meal-store';
import { calculateEntryNutrition, calculateMealTotals, roundNutrition } from '@/utils/nutrition';

export default function MealReviewScreen() {
  const router = useRouter();
  const { draft, updateDraftGrams, removeFromDraft, confirmMeal } = useMealStore();
  const [mealType, setMealType] = useState<MealType>('Lunch');

  const totals = roundNutrition(calculateMealTotals(draft));

  function handleConfirm() {
    if (draft.length === 0) {
      Alert.alert('No items', 'Add at least one food before confirming.');
      return;
    }
    confirmMeal(mealType);
    router.navigate('/(tabs)');
  }

  return (
    <ScreenShell title="Meal review">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Meal type */}
        <View style={styles.card}>
          <Text style={Typography.labelLarge}>Meal type</Text>
          <View style={styles.typeRow}>
            {MEAL_TYPES.map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.typeChip, mealType === t && styles.typeChipActive]}
                onPress={() => setMealType(t)}
                activeOpacity={0.7}
              >
                <Text style={[styles.typeChipText, mealType === t && styles.typeChipTextActive]}>
                  {t}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Draft items */}
        <View style={styles.card}>
          <Text style={Typography.labelLarge}>Draft items{draft.length > 0 ? ` (${draft.length})` : ''}</Text>
          {draft.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={Typography.bodyMedium}>No items yet.</Text>
              <TouchableOpacity
                style={styles.emptyAddBtn}
                onPress={() => router.push('/food-search')}
                activeOpacity={0.7}
              >
                <Text style={styles.emptyAddBtnText}>Search food</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {draft.map((e) => (
                <DraftRow
                  key={e.key}
                  entry={e}
                  onGramsChange={(g) => updateDraftGrams(e.key, g)}
                  onRemove={() => removeFromDraft(e.key)}
                />
              ))}
              <View style={styles.addMoreRow}>
                <TouchableOpacity onPress={() => router.push('/food-search')} activeOpacity={0.7}>
                  <Text style={styles.addMoreText}>+ Add more food</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>

        {/* Summary */}
        <View style={styles.summaryCard}>
          <SummaryRow label="Calories" value={`${totals.calories} kcal`} />
          <SummaryRow label="Protein"  value={`${totals.protein.toFixed(1)} g`} />
          <SummaryRow label="Fat"      value={`${totals.fat.toFixed(1)} g`} />
          <SummaryRow label="Carbs"    value={`${totals.carbs.toFixed(1)} g`} />
        </View>

        {/* Confirm */}
        <TouchableOpacity
          style={[styles.button, draft.length === 0 && styles.buttonDisabled]}
          onPress={handleConfirm}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>Confirm meal</Text>
        </TouchableOpacity>
      </ScrollView>
    </ScreenShell>
  );
}

function DraftRow({
  entry,
  onGramsChange,
  onRemove,
}: {
  entry: DraftEntry;
  onGramsChange: (g: number) => void;
  onRemove: () => void;
}) {
  const [raw, setRaw] = useState(String(entry.grams));

  const liveGrams = parseInt(raw, 10);
  const previewGrams = !isNaN(liveGrams) && liveGrams > 0 ? liveGrams : entry.grams;
  const previewNutrition = roundNutrition(calculateEntryNutrition(entry.food, previewGrams));

  function handleChangeText(v: string) {
    setRaw(v);
    const n = parseInt(v, 10);
    if (!isNaN(n) && n > 0) onGramsChange(n);
  }

  function commit(val: string) {
    const n = parseInt(val, 10);
    if (!isNaN(n) && n > 0) onGramsChange(n);
    else setRaw(String(entry.grams));
  }

  return (
    <View style={styles.draftRow}>
      <View style={styles.draftInfo}>
        <Text style={Typography.titleMedium} numberOfLines={1}>{entry.food.displayName}</Text>
        <Text style={Typography.bodyMedium}>{previewNutrition.calories} kcal</Text>
        <View style={styles.macroRow}>
          <Text style={[styles.macroTag, styles.macroP]}>P {previewNutrition.protein.toFixed(1)}g</Text>
          <Text style={[styles.macroTag, styles.macroF]}>F {previewNutrition.fat.toFixed(1)}g</Text>
          <Text style={[styles.macroTag, styles.macroC]}>C {previewNutrition.carbs.toFixed(1)}g</Text>
        </View>
      </View>
      <TextInput
        style={styles.gramsInput}
        value={raw}
        onChangeText={handleChangeText}
        onBlur={() => commit(raw)}
        onSubmitEditing={() => commit(raw)}
        keyboardType="number-pad"
        selectTextOnFocus
      />
      <Text style={styles.gramsUnit}>g</Text>
      <TouchableOpacity style={styles.removeBtn} onPress={onRemove} hitSlop={8}>
        <Text style={styles.removeBtnText}>✕</Text>
      </TouchableOpacity>
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={Typography.bodyMedium}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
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
    gap: 10,
  },
  typeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: AppColors.surfaceMuted,
  },
  typeChipActive: {
    backgroundColor: AppColors.primary,
    borderColor: AppColors.primary,
  },
  typeChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: AppColors.muted,
  },
  typeChipTextActive: {
    color: AppColors.white,
  },
  draftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  draftInfo: { flex: 1, gap: 2 },
  gramsInput: {
    width: 60,
    backgroundColor: AppColors.canvas,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 15,
    fontWeight: '700',
    color: AppColors.ink,
    textAlign: 'center',
  },
  gramsUnit: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.muted,
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtnText: {
    fontSize: 14,
    color: AppColors.danger,
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: AppColors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 20,
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '900',
    color: AppColors.ink,
  },
  button: {
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonText: {
    color: AppColors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  macroRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 2,
  },
  macroTag: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  macroP: {
    backgroundColor: '#DBEAFE',
    color: AppColors.protein,
  },
  macroF: {
    backgroundColor: '#FEF3C7',
    color: AppColors.fat,
  },
  macroC: {
    backgroundColor: '#DCFCE7',
    color: AppColors.carbs,
  },
  addMoreRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AppColors.border,
    paddingTop: 10,
    marginTop: 2,
    alignItems: 'center',
  },
  addMoreText: {
    fontSize: 14,
    fontWeight: '700',
    color: AppColors.primary,
  },
  emptyState: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  emptyAddBtn: {
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  emptyAddBtnText: {
    color: AppColors.white,
    fontSize: 14,
    fontWeight: '700',
  },
});

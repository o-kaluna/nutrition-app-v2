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

export default function MealReviewScreen() {
  const router = useRouter();
  const { draft, updateDraftGrams, removeFromDraft, confirmMeal } = useMealStore();
  const [mealType, setMealType] = useState<MealType>('Lunch');

  const totals = draft.reduce(
    (acc, e) => {
      const ratio = e.grams / 100;
      acc.calories += Math.round(e.food.caloriesPer100g * ratio);
      acc.protein  += e.food.proteinPer100g * ratio;
      acc.fat      += e.food.fatPer100g * ratio;
      acc.carbs    += e.food.carbsPer100g * ratio;
      return acc;
    },
    { calories: 0, protein: 0, fat: 0, carbs: 0 },
  );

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
          <Text style={Typography.labelLarge}>Draft items</Text>
          {draft.length === 0 ? (
            <Text style={Typography.bodyMedium}>
              No items yet. Go back and add some food.
            </Text>
          ) : (
            draft.map((e) => (
              <DraftRow
                key={e.key}
                entry={e}
                onGramsChange={(g) => updateDraftGrams(e.key, g)}
                onRemove={() => removeFromDraft(e.key)}
              />
            ))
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
  const previewCalories =
    !isNaN(liveGrams) && liveGrams > 0
      ? Math.round((entry.food.caloriesPer100g * liveGrams) / 100)
      : Math.round((entry.food.caloriesPer100g * entry.grams) / 100);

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
        <Text style={Typography.bodyMedium}>
          {previewCalories} kcal
        </Text>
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
    paddingVertical: 4,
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
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: AppColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtnText: {
    fontSize: 13,
    color: AppColors.muted,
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
});

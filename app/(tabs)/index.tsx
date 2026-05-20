import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { AppColors } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { mockTargets } from '@/services/mock-data';
import { useMealStore } from '@/stores/meal-store';
import { calculateMealTotals } from '@/utils/nutrition';

const MEAL_ICONS: Record<string, string> = {
  Breakfast: '☀️',
  Lunch: '🥗',
  Dinner: '🌙',
  Snack: '🍎',
};

const dateLabel = new Date().toLocaleDateString('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

export default function DashboardScreen() {
  const router = useRouter();
  const { meals, totals } = useMealStore();
  const remaining = mockTargets.calories - totals.calories;
  const calPct = Math.min(totals.calories / mockTargets.calories, 1);
  const isOver = remaining < 0;

  return (
    <ScreenShell title="Today">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* ── Hero card ── */}
        <View style={styles.heroCard}>
          <Text style={styles.dateLabel}>{dateLabel}</Text>
          <View style={styles.heroCalRow}>
            <Text style={styles.heroNum}>{totals.calories.toLocaleString()}</Text>
            <Text style={styles.heroUnit}>kcal</Text>
          </View>
          <View style={styles.heroBarTrack}>
            <View
              style={[
                styles.heroBarFill,
                {
                  width: `${Math.round(calPct * 100)}%`,
                  backgroundColor: isOver ? AppColors.danger : AppColors.primary,
                },
              ]}
            />
          </View>
          <Text style={[styles.heroSub, isOver && styles.heroSubOver]}>
            {isOver
              ? `${Math.abs(remaining)} kcal over target`
              : `${remaining} kcal remaining · goal ${mockTargets.calories}`}
          </Text>
        </View>

        {/* ── Macros ── */}
        <View style={styles.macrosCard}>
          <Text style={[Typography.labelLarge, styles.cardLabel]}>Macros</Text>
          <View style={styles.macrosRow}>
            <MacroChip
              label="Protein"
              value={totals.protein}
              target={mockTargets.protein}
              color={AppColors.protein}
            />
            <View style={styles.macroDivider} />
            <MacroChip
              label="Fat"
              value={totals.fat}
              target={mockTargets.fat}
              color={AppColors.fat}
            />
            <View style={styles.macroDivider} />
            <MacroChip
              label="Carbs"
              value={totals.carbs}
              target={mockTargets.carbs}
              color={AppColors.carbs}
            />
          </View>
        </View>

        {/* ── Meals ── */}
        <Text style={[Typography.titleLarge, styles.sectionTitle]}>Meals</Text>

        {meals.map((meal) => (
          <View key={meal.id} style={styles.mealCard}>
            <View style={styles.mealHeader}>
              <View style={styles.mealIconWrap}>
                <Text style={styles.mealIcon}>{MEAL_ICONS[meal.type] ?? '🍽️'}</Text>
              </View>
              <View style={styles.mealMeta}>
                <Text style={Typography.titleMedium}>{meal.type}</Text>
                <Text style={Typography.bodyMedium}>{meal.timeLabel}</Text>
              </View>
              <View style={styles.calBadge}>
                <Text style={styles.calBadgeText}>{Math.round(calculateMealTotals(meal.entries).calories)} kcal</Text>
              </View>
            </View>
            <View style={styles.mealDivider} />
            {meal.entries.map((entry, i) => (
              <View key={i} style={styles.entryRow}>
                <Text style={[Typography.bodyLarge, styles.entryName]}>{entry.food.displayName}</Text>
                <Text style={Typography.bodyMedium}>{entry.quantityLabel}</Text>
              </View>
            ))}
          </View>
        ))}

        <View style={styles.fabSpacer} />
      </ScrollView>

      {/* ── Add Meal FAB ── */}
      <View style={styles.fabWrap} pointerEvents="box-none">
        <TouchableOpacity style={styles.fab} activeOpacity={0.85} onPress={() => router.navigate('/(tabs)/add')}>
          <Text style={styles.fabPlus}>＋</Text>
          <Text style={styles.fabLabel}>Add Meal</Text>
        </TouchableOpacity>
      </View>
    </ScreenShell>
  );
}

function MacroChip({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
}) {
  const pct = target > 0 ? Math.min(value / target, 1) : 0;
  return (
    <View style={styles.macroChip}>
      <Text style={[styles.macroChipLabel, { color }]}>{label}</Text>
      <Text style={styles.macroChipValue}>
        {value}
        <Text style={Typography.bodyMedium}>/{target}g</Text>
      </Text>
      <View style={[styles.macroBarTrack, { backgroundColor: color + '22' }]}>
        <View
          style={[styles.macroBarFill, { width: `${Math.round(pct * 100)}%`, backgroundColor: color }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 24, gap: 14 },

  // Hero
  heroCard: {
    backgroundColor: AppColors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: Spacing.xl,
    gap: 10,
  },
  dateLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.muted,
    letterSpacing: 0.2,
  },
  heroCalRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  heroNum: {
    fontSize: 56,
    fontWeight: '800',
    letterSpacing: -2,
    lineHeight: 60,
    color: AppColors.ink,
  },
  heroUnit: {
    fontSize: 18,
    fontWeight: '700',
    color: AppColors.muted,
    marginBottom: 8,
  },
  heroBarTrack: {
    height: 8,
    borderRadius: Radius.full,
    backgroundColor: AppColors.surfaceMuted,
  },
  heroBarFill: {
    height: 8,
    borderRadius: Radius.full,
  },
  heroSub: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.muted,
  },
  heroSubOver: {
    color: AppColors.danger,
  },

  // Macros
  macrosCard: {
    backgroundColor: AppColors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: Spacing.xl,
    gap: 14,
  },
  cardLabel: {
    marginBottom: -2,
  },
  macrosRow: {
    flexDirection: 'row',
  },
  macroDivider: {
    width: 1,
    backgroundColor: AppColors.border,
    marginVertical: 4,
  },
  macroChip: {
    flex: 1,
    gap: 6,
    paddingHorizontal: 10,
  },
  macroChipLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  macroChipValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: AppColors.ink,
    lineHeight: 24,
  },
  macroBarTrack: {
    height: 6,
    borderRadius: Radius.full,
  },
  macroBarFill: {
    height: 6,
    borderRadius: Radius.full,
  },

  // Meals
  sectionTitle: { marginTop: 4 },
  mealCard: {
    backgroundColor: AppColors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: Spacing.xl,
    gap: 10,
  },
  mealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mealIconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: AppColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealIcon: { fontSize: 22 },
  mealMeta: { flex: 1, gap: 2 },
  calBadge: {
    backgroundColor: AppColors.surfaceMuted,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  calBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: AppColors.primary,
  },
  mealDivider: {
    height: 1,
    backgroundColor: AppColors.border,
    marginHorizontal: -Spacing.xl,
  },
  entryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  entryName: { flex: 1 },

  // FAB
  fabSpacer: { height: 80 },
  fabWrap: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.primary,
    borderRadius: Radius.full,
    paddingVertical: 16,
    paddingHorizontal: 32,
    gap: 10,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  fabPlus: {
    fontSize: 22,
    fontWeight: '700',
    color: AppColors.white,
    lineHeight: 24,
  },
  fabLabel: {
    fontSize: 17,
    fontWeight: '800',
    color: AppColors.white,
    letterSpacing: -0.2,
  },
});

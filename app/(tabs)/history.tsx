import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { AppColors } from '@/constants/colors';
import { Typography } from '@/constants/theme';
import { mockHistoryDays } from '@/services/mock-data';

export default function HistoryScreen() {
  return (
    <ScreenShell title="History">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {mockHistoryDays.map((day) => (
          <View key={day.date} style={styles.card}>
            <View style={styles.row}>
              <Text style={Typography.titleMedium}>{day.date}</Text>
              <Text style={styles.calText}>{day.calories} kcal</Text>
            </View>
            <View style={styles.macroRow}>
              <MacroPill label="Protein" value={`${day.protein}g`} />
              <MacroPill label="Fat" value={`${day.fat}g`} />
              <MacroPill label="Carbs" value={`${day.carbs}g`} />
            </View>
            <Text style={Typography.bodyMedium}>{day.mealsCount} meals</Text>
          </View>
        ))}
      </ScrollView>
    </ScreenShell>
  );
}

function MacroPill({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillLabel}>{label}</Text>
      <Text style={styles.pillValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 100, gap: 12 },
  card: {
    backgroundColor: AppColors.surface,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 20,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calText: {
    fontSize: 15,
    fontWeight: '900',
    color: AppColors.primary,
  },
  macroRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pill: {
    backgroundColor: AppColors.surfaceMuted,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pillLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: AppColors.muted,
  },
  pillValue: {
    fontSize: 14,
    fontWeight: '900',
    color: AppColors.ink,
  },
});

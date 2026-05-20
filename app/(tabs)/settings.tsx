import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { AppColors } from '@/constants/colors';
import { Typography } from '@/constants/theme';
import { mockProfile, mockTargets } from '@/services/mock-data';

export default function SettingsScreen() {
  return (
    <ScreenShell title="Settings">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={Typography.titleLarge}>Profile</Text>
          <Text style={Typography.bodyMedium}>
            Keep your inputs current so targets stay realistic.
          </Text>
          <ProfileRow label="Name" value={mockProfile.name} />
          <ProfileRow label="Age" value={String(mockProfile.age)} />
          <ProfileRow label="Height" value={`${mockProfile.heightCm} cm`} />
          <ProfileRow label="Weight" value={`${mockProfile.weightKg} kg`} />
          <ProfileRow label="Activity" value={mockProfile.activityLevel} />
          <ProfileRow label="Goal" value={mockProfile.goalType} />
        </View>

        <View style={styles.card}>
          <Text style={Typography.titleLarge}>Daily targets</Text>
          <ProfileRow label="Calories" value={`${mockTargets.calories} kcal`} />
          <ProfileRow label="Protein" value={`${mockTargets.protein} g`} />
          <ProfileRow label="Fat" value={`${mockTargets.fat} g`} />
          <ProfileRow label="Carbs" value={`${mockTargets.carbs} g`} />
        </View>
      </ScrollView>
    </ScreenShell>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.profileRow}>
      <Text style={Typography.bodyMedium}>{label}</Text>
      <Text style={styles.profileValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 100, gap: 16 },
  card: {
    backgroundColor: AppColors.surface,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 20,
    gap: 12,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  profileValue: {
    fontSize: 15,
    fontWeight: '800',
    color: AppColors.ink,
  },
});

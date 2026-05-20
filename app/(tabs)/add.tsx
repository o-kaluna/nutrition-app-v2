import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { AppColors } from '@/constants/colors';
import { Typography } from '@/constants/theme';

const entries = [
  { icon: '✏️', title: 'Describe full meal', subtitle: 'Type a sentence, parse it, review', href: '/quick-meal' as const },
  { icon: '🔍', title: 'Search food database', subtitle: 'Find and add individual foods', href: '/food-search' as const },
];

export default function AddMealScreen() {
  const router = useRouter();

  return (
    <ScreenShell title="Add meal">
      <View style={styles.card}>
        <Text style={Typography.titleLarge}>Fast entry points</Text>
        <Text style={Typography.bodyMedium}>Choose the fastest path to log accurately.</Text>

        {entries.map((item) => (
          <TouchableOpacity
            key={item.title}
            style={styles.entryTile}
            activeOpacity={0.7}
            onPress={() => router.push(item.href)}
          >
            <View style={styles.iconBox}>
              <Text style={styles.iconText}>{item.icon}</Text>
            </View>
            <View style={styles.entryText}>
              <Text style={Typography.titleMedium}>{item.title}</Text>
              <Text style={Typography.bodyMedium}>{item.subtitle}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AppColors.surface,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 20,
    gap: 14,
  },
  entryTile: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.surfaceMuted,
    borderRadius: 22,
    padding: 14,
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 16,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: { fontSize: 20 },
  entryText: { flex: 1, gap: 2 },
  chevron: {
    fontSize: 22,
    color: AppColors.muted,
    fontWeight: '600',
  },
});

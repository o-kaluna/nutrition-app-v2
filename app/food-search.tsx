import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { AppColors } from '@/constants/colors';
import { Radius, Typography } from '@/constants/theme';
import { mockFoods } from '@/services/mock-data';
import { useMealStore } from '@/stores/meal-store';

export default function FoodSearchScreen() {
  const router = useRouter();
  const { addToDraft, draft } = useMealStore();
  const [query, setQuery] = useState('');

  const filtered =
    query.trim().length > 0
      ? mockFoods.filter(
          (f) =>
            f.displayName.toLowerCase().includes(query.toLowerCase()) ||
            (f.brand ?? '').toLowerCase().includes(query.toLowerCase()),
        )
      : mockFoods;

  function handleAdd(foodId: string) {
    const food = mockFoods.find((f) => f.id === foodId)!;
    addToDraft(food);
    router.push('/meal-review');
  }

  return (
    <ScreenShell title="Search foods">
      <TextInput
        style={styles.searchBox}
        placeholder="Search chicken, rice, yogurt..."
        placeholderTextColor={AppColors.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      {draft.length > 0 && (
        <TouchableOpacity style={styles.reviewBanner} onPress={() => router.push('/meal-review')}>
          <Text style={styles.reviewBannerText}>Review draft · {draft.length} item{draft.length !== 1 ? 's' : ''}</Text>
          <Text style={styles.reviewBannerArrow}>›</Text>
        </TouchableOpacity>
      )}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {filtered.length === 0 && (
          <Text style={styles.empty}>No foods found for &ldquo;{query}&rdquo;</Text>
        )}
        {filtered.map((food) => (
          <TouchableOpacity
            key={food.id}
            style={styles.card}
            activeOpacity={0.7}
            onPress={() => handleAdd(food.id)}
          >
            <View style={styles.cardText}>
              <Text style={Typography.titleMedium}>{food.displayName}</Text>
              <Text style={Typography.bodyMedium}>
                {food.brand} · {food.caloriesPer100g} kcal/100g
              </Text>
            </View>
            <Text style={styles.serving}>{food.defaultServingGrams} g</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    backgroundColor: AppColors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 18,
    paddingVertical: 14,
    fontSize: 15,
    color: AppColors.ink,
    marginBottom: 10,
  },
  reviewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.primary,
    borderRadius: Radius.lg,
    paddingHorizontal: 18,
    paddingVertical: 12,
    marginBottom: 10,
  },
  reviewBannerText: {
    flex: 1,
    color: AppColors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  reviewBannerArrow: {
    color: AppColors.white,
    fontSize: 20,
    fontWeight: '700',
  },
  scroll: { paddingBottom: 40, gap: 10 },
  empty: {
    fontSize: 15,
    color: AppColors.muted,
    textAlign: 'center',
    marginTop: 32,
  },
  card: {
    backgroundColor: AppColors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardText: { flex: 1, gap: 4 },
  serving: {
    fontSize: 13,
    fontWeight: '700',
    color: AppColors.muted,
  },
});

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { AppColors } from '@/constants/colors';
import { Radius, Typography } from '@/constants/theme';
import { searchLocal } from '@/services/local-resolver';
import { mockFavorites, mockFoods, mockRecents } from '@/services/mock-data';
import { USDA_FOODS } from '@/services/usda-catalog';
import { searchUsdaRuntimeSafe } from '@/services/usda-runtime-search';
import { useMealStore } from '@/stores/meal-store';
import type { FoodItem } from '@/stores/types';

// Explicit substring match on USDA canonical names.
// Runs after local resolver so local results always take priority.
// This guarantees USDA foods surface for typed queries without relying
// solely on the resolver's confidence-scoring path.
function searchUsdaFoods(query: string) {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return USDA_FOODS.filter(
    (f) =>
      f.canonicalName.toLowerCase().includes(q) ||
      f.displayName.toLowerCase().includes(q) ||
      (f.aliases ?? []).some((a) => a.toLowerCase().includes(q)),
  );
}

// Empty-query default: favorites first, then non-duplicate recents.
// Intentionally small — must not grow unbounded when external food arrays land.
const DEFAULT_DISPLAY = (() => {
  const favIds = new Set(mockFavorites.map((f) => f.id));
  return [...mockFavorites, ...mockRecents.filter((f) => !favIds.has(f.id))];
})();

export default function FoodSearchScreen() {
  const router = useRouter();
  const { q, mode, swapIdx, swapGrams } = useLocalSearchParams<{ q?: string; mode?: string; swapIdx?: string; swapGrams?: string }>();
  const { addToDraft, draft, setSwapResult } = useMealStore();
  const [query, setQuery] = useState(q ?? '');
  const [runtimeUsdaFoods, setRuntimeUsdaFoods] = useState<FoodItem[]>([]);
  const [runtimeStatus, setRuntimeStatus] = useState<'idle' | 'searching' | 'ok' | 'timeout' | 'error'>('idle');
  const [isColdStart, setIsColdStart] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const coldStartRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isDefaultState = query.trim().length === 0;
  const localResults = isDefaultState ? [] : searchLocal(query).map((r) => r.food);
  const localIds = new Set(localResults.map((f) => f.id));
  const usdaResults = isDefaultState ? [] : searchUsdaFoods(query).filter((f) => !localIds.has(f.id));
  const filtered = isDefaultState ? DEFAULT_DISPLAY : [...localResults, ...usdaResults];
  const allStaticIds = new Set(filtered.map((f) => f.id));
  const runtimeUsdaFiltered = runtimeUsdaFoods.filter((f) => !allStaticIds.has(f.id));

  function runRuntimeSearch(q: string) {
    if (coldStartRef.current) clearTimeout(coldStartRef.current);
    setIsColdStart(false);
    setRuntimeStatus('searching');
    coldStartRef.current = setTimeout(() => setIsColdStart(true), 5_500);
    searchUsdaRuntimeSafe(q)
      .then(({ foods, error }) => {
        if (coldStartRef.current) clearTimeout(coldStartRef.current);
        setIsColdStart(false);
        setRuntimeUsdaFoods(foods);
        setRuntimeStatus(error == null ? 'ok' : error === 'timeout' ? 'timeout' : 'error');
      });
  }

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (coldStartRef.current) clearTimeout(coldStartRef.current);
    const q = query.trim();
    if (q.length < 3) {
      setRuntimeUsdaFoods([]);
      setRuntimeStatus('idle');
      setIsColdStart(false);
      return;
    }
    debounceRef.current = setTimeout(() => runRuntimeSearch(q), 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (coldStartRef.current) clearTimeout(coldStartRef.current);
    };
  }, [query]);

  function handleAdd(foodId: string) {
    const food =
      mockFoods.find((f) => f.id === foodId) ??
      runtimeUsdaFoods.find((f) => f.id === foodId);
    if (!food) return;
    if (mode === 'swap') {
      const parsedGrams = Number(swapGrams);
      setSwapResult({
        idx: Number(swapIdx ?? '0'),
        food,
        grams: parsedGrams > 0 ? parsedGrams : (food.defaultServingGrams ?? 100),
      });
      router.back();
    } else {
      addToDraft(food);
      router.push('/meal-review');
    }
  }

  return (
    <ScreenShell title={mode === 'swap' ? 'Swap food' : 'Search foods'}>
      <TextInput
        style={styles.searchBox}
        placeholder="Search chicken, rice, yogurt..."
        placeholderTextColor={AppColors.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      {draft.length > 0 && mode !== 'swap' && (
        <TouchableOpacity style={styles.reviewBanner} onPress={() => router.push('/meal-review')}>
          <Text style={styles.reviewBannerText}>Review draft · {draft.length} item{draft.length !== 1 ? 's' : ''}</Text>
          <Text style={styles.reviewBannerArrow}>›</Text>
        </TouchableOpacity>
      )}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {isDefaultState && filtered.length > 0 && (
          <Text style={styles.sectionLabel}>Favorites &amp; recent</Text>
        )}
        {!isDefaultState && filtered.length === 0 && runtimeUsdaFiltered.length === 0 && runtimeStatus !== 'searching' && (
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
                {food.brand ? `${food.brand} · ` : ''}{food.caloriesPer100g} kcal/100g
              </Text>
            </View>
            <Text style={styles.serving}>{food.defaultServingGrams} g</Text>
          </TouchableOpacity>
        ))}
        {!isDefaultState && runtimeStatus === 'searching' && (
          <View style={styles.runtimeBanner}>
            <ActivityIndicator size="small" color={AppColors.muted} />
            <Text style={styles.runtimeBannerText}>
              {isColdStart ? 'External search is waking up… almost there' : 'Searching more foods…'}
            </Text>
          </View>
        )}
        {!isDefaultState && (runtimeStatus === 'timeout' || runtimeStatus === 'error') && (
          <View style={styles.runtimeErrorBanner}>
            <Text style={styles.runtimeErrorText}>
              {runtimeStatus === 'timeout'
                ? 'External search is taking a while to wake up.'
                : 'External search is temporarily unavailable.'}
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => runRuntimeSearch(query.trim())}
              activeOpacity={0.7}
            >
              <Text style={styles.retryBtnText}>Try again</Text>
            </TouchableOpacity>
          </View>
        )}
        {!isDefaultState && runtimeUsdaFiltered.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>More from USDA</Text>
            {runtimeUsdaFiltered.map((food) => (
              <TouchableOpacity
                key={food.id}
                style={styles.card}
                activeOpacity={0.7}
                onPress={() => handleAdd(food.id)}
              >
                <View style={styles.cardText}>
                  <Text style={Typography.titleMedium}>{food.displayName}</Text>
                  <Text style={Typography.bodyMedium}>
                    {food.brand ? `${food.brand} · ` : ''}{food.caloriesPer100g} kcal/100g
                  </Text>
                </View>
                <Text style={styles.serving}>{food.defaultServingGrams} g</Text>
              </TouchableOpacity>
            ))}
          </>
        )}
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
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: AppColors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  empty: {
    fontSize: 15,
    color: AppColors.muted,
    textAlign: 'center',
    marginTop: 32,
  },
  runtimeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: AppColors.surfaceMuted,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  runtimeBannerText: {
    fontSize: 13,
    color: AppColors.muted,
    flex: 1,
  },
  runtimeErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#FEF9EC',
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: '#F5D97A',
  },
  runtimeErrorText: {
    flex: 1,
    fontSize: 13,
    color: AppColors.ink,
  },
  retryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.sm,
  },
  retryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: AppColors.white,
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

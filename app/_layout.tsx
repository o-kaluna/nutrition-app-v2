import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { AppColors } from '@/constants/colors';
import { hydrateLearnedAliases } from '@/services/ai-resolver';
import { MealStoreProvider } from '@/stores/meal-store';

export default function RootLayout() {
  useEffect(() => { hydrateLearnedAliases(); }, []);

  return (
    <MealStoreProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: AppColors.canvas },
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ presentation: 'modal' }} />
        <Stack.Screen name="food-search" options={{ headerShown: true, title: 'Search Foods' }} />
        <Stack.Screen name="meal-review" options={{ headerShown: true, title: 'Meal Review' }} />
        <Stack.Screen name="quick-meal" options={{ headerShown: true, title: 'Quick Meal' }} />
      </Stack>
      <StatusBar style="dark" />
    </MealStoreProvider>
  );
}

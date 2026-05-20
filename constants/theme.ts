import { StyleSheet } from 'react-native';

import { AppColors } from './colors';

// Backward-compat for leftover template components (ThemedText, Collapsible, etc.)
export const Colors = {
  light: {
    text: AppColors.ink,
    background: AppColors.surface,
    tint: AppColors.primary,
    icon: AppColors.muted,
    tabIconDefault: AppColors.muted,
    tabIconSelected: AppColors.primary,
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: '#fff',
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: '#fff',
  },
};

export const Typography = StyleSheet.create({
  displaySmall: {
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -1.2,
    lineHeight: 40,
    color: AppColors.ink,
  },
  headlineMedium: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 34,
    color: AppColors.ink,
  },
  titleLarge: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.35,
    color: AppColors.ink,
  },
  titleMedium: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.1,
    color: AppColors.ink,
  },
  bodyLarge: {
    fontSize: 16,
    fontWeight: '500',
    lineHeight: 22,
    color: AppColors.ink,
  },
  bodyMedium: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 19,
    color: AppColors.muted,
  },
  labelLarge: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.1,
    color: AppColors.ink,
  },
});

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const Radius = {
  sm: 12,
  md: 18,
  lg: 22,
  xl: 30,
  full: 999,
} as const;

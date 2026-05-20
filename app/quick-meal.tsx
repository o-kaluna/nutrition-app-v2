import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { AppColors } from '@/constants/colors';
import { Radius, Typography } from '@/constants/theme';
import { mockFoods } from '@/services/mock-data';
import { useMealStore } from '@/stores/meal-store';
import type { FoodItem } from '@/stores/types';

const ALIASES: Record<string, string[]> = {
  '1':  ['chicken', 'breast', 'курица', 'курка', 'курятина'],
  '2':  ['rice', 'рис', 'рисом'],
  '3':  ['egg', 'eggs', 'яйцо', 'яйця', 'яйце'],
  '4':  ['banana', 'банан'],
  '5':  ['yogurt', 'йогурт'],
  '6':  ['oatmeal', 'oats', 'овсянка', 'вівсянка'],
  '7':  ['salmon', 'лосось'],
  '8':  ['pasta', 'паста'],
  '9':  ['bread', 'хлеб', 'хліб'],
  '10': ['oil', 'олія', 'оливковое'],
  '11': ['cottage', 'tvorog', 'творог', 'сир'],
  '12': ['beef', 'говядина', 'яловичина'],
  '13': ['apple', 'яблоко', 'яблуко'],
  '14': ['almond', 'мигдаль'],
  '15': ['whey', 'protein', 'протеин'],
};

interface ParsedLine {
  raw: string;
  food: FoodItem | null;
  grams: number;
}

function parseLine(raw: string): ParsedLine {
  const s = raw.trim();

  // Priority 1: number followed by an explicit gram-word anywhere in the segment
  // Covers: грам, грама, грами, грамів, gram, grams, г, g
  const explicitGramsMatch =
    s.match(/(\d+)\s*(?:грам(?:а|и|ів)?|гр(?=\s|$)|gram[s]?|g(?=\s|$))/i) ??
    s.match(/(\d+)\s*[gгG]?\s*$/);
  const grams = explicitGramsMatch ? parseInt(explicitGramsMatch[1], 10) : 0;

  // Strip the matched quantity portion to isolate the food name
  const namePart = explicitGramsMatch
    ? s.replace(explicitGramsMatch[0], '').trim().toLowerCase()
    : s.trim().toLowerCase();

  let food: FoodItem | null = null;

  if (namePart.length > 0) {
    food =
      mockFoods.find(
        (f) =>
          f.name.toLowerCase().includes(namePart) ||
          namePart.includes(f.name.toLowerCase().split(' ')[0]),
      ) ?? null;
  }

  if (!food && namePart.length > 0) {
    for (const [id, aliases] of Object.entries(ALIASES)) {
      if (
        aliases.some(
          (a) => namePart.includes(a) || (namePart.length > 2 && a.includes(namePart)),
        )
      ) {
        food = mockFoods.find((f) => f.id === id) ?? null;
        break;
      }
    }
  }

  return { raw, food, grams: grams || food?.defaultServingGrams || 100 };
}

export default function QuickMealScreen() {
  const router = useRouter();
  const { addToDraft } = useMealStore();
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParsedLine[] | null>(null);

  const HINTS = [
    '2 eggs, oatmeal 80g, banana',
    'рис 150, курка 200',
    'yogurt 250, berries 100',
  ];

  function handleParse() {
    const lines = text
      .split(/,|\n|\s+і\s+|\s+та\s+|\s+and\s+/i)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    setParsed(lines.map(parseLine));
  }

  function handleConfirm() {
    if (!parsed) return;
    parsed.filter((p) => p.food !== null).forEach((p) => addToDraft(p.food!, p.grams));
    router.push('/meal-review');
  }

  return (
    <ScreenShell title="Quick meal">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={Typography.titleLarge}>Describe the whole meal</Text>
          <Text style={Typography.bodyMedium}>
            Separate items with commas or new lines.
          </Text>

          <TextInput
            style={styles.textArea}
            placeholder="rice 150g, chicken 200g, salad 120g"
            placeholderTextColor={AppColors.muted}
            value={text}
            onChangeText={(t) => { setText(t); setParsed(null); }}
            multiline
            textAlignVertical="top"
          />

          <View style={styles.hints}>
            {HINTS.map((h) => (
              <TouchableOpacity
                key={h}
                style={styles.chip}
                onPress={() => { setText(h); setParsed(null); }}
              >
                <Text style={styles.chipText}>{h}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {parsed !== null && (
          <View style={styles.parsedCard}>
            <Text style={[Typography.labelLarge, { marginBottom: 4 }]}>Parsed items</Text>
            {parsed.map((p, i) => (
              <View key={i} style={styles.parsedRow}>
                <Text style={styles.parsedDot}>{p.food ? '✅' : '❌'}</Text>
                <View style={styles.parsedText}>
                  <Text style={Typography.titleMedium}>
                    {p.food ? p.food.name : p.raw}
                  </Text>
                  {p.food ? (
                    <Text style={Typography.bodyMedium}>{p.grams} g · {Math.round(p.food.caloriesPer100g * p.grams / 100)} kcal</Text>
                  ) : (
                    <Text style={[Typography.bodyMedium, { color: AppColors.danger }]}>Not recognised — skipped</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}

        {parsed === null ? (
          <TouchableOpacity
            style={[styles.buttonPrimary, text.trim().length === 0 && styles.buttonDisabled]}
            onPress={handleParse}
            disabled={text.trim().length === 0}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonPrimaryText}>Parse meal</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.buttonPrimary, !parsed.some((p) => p.food) && styles.buttonDisabled]}
            onPress={handleConfirm}
            disabled={!parsed.some((p) => p.food)}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonPrimaryText}>Add to draft → Review</Text>
          </TouchableOpacity>
        )}

        {parsed !== null && (
          <TouchableOpacity
            style={styles.buttonOutline}
            onPress={() => setParsed(null)}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonOutlineText}>Edit text</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </ScreenShell>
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
    gap: 12,
  },
  textArea: {
    backgroundColor: AppColors.canvas,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 18,
    paddingVertical: 14,
    minHeight: 100,
    fontSize: 15,
    color: AppColors.ink,
  },
  hints: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: AppColors.white,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: {
    fontSize: 13,
    color: AppColors.muted,
  },
  parsedCard: {
    backgroundColor: AppColors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 20,
    gap: 10,
  },
  parsedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  parsedDot: {
    fontSize: 16,
    marginTop: 2,
  },
  parsedText: { flex: 1, gap: 2 },
  buttonPrimary: {
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonPrimaryText: {
    color: AppColors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  buttonOutline: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: AppColors.border,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonOutlineText: {
    color: AppColors.ink,
    fontSize: 15,
    fontWeight: '800',
  },
});

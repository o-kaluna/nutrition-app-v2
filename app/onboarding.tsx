import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppColors } from '@/constants/colors';
import { Typography } from '@/constants/theme';

export default function OnboardingScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Text style={Typography.headlineMedium}>Quick setup</Text>
        <Text style={[Typography.bodyLarge, styles.subtitle]}>
          Dial in your targets and start logging with a cleaner baseline.
        </Text>

        <View style={styles.card}>
          <Text style={Typography.titleLarge}>Your nutrition tracker</Text>
          <Text style={Typography.bodyMedium}>
            Set the basics, confirm targets, start logging food in a few taps.
          </Text>
        </View>

        <View style={{ flex: 1 }} />

        <View style={styles.button}>
          <Text style={styles.buttonText}>Start setup</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AppColors.canvas,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 24,
  },
  card: {
    backgroundColor: AppColors.surface,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 20,
    gap: 8,
  },
  button: {
    backgroundColor: AppColors.primary,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: {
    color: AppColors.white,
    fontSize: 15,
    fontWeight: '800',
  },
});

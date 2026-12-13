import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getGlassTokens } from '@/theme/colors';
import { FONT_FAMILIES } from '@/theme/typography';

interface CardControlsProps {
  currentIndex: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
  isDark: boolean;
}

export function CardControls({
  currentIndex,
  total,
  onPrevious,
  onNext,
  isDark,
}: CardControlsProps) {
  const tokens = getGlassTokens(isDark);
  const isFirst = currentIndex <= 0;
  const isLast = currentIndex >= total - 1;

  const handlePrevious = () => {
    if (isFirst) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPrevious();
  };

  const handleNext = () => {
    if (isLast) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onNext();
  };

  return (
    <View style={styles.container}>
      <Pressable
        onPress={handlePrevious}
        disabled={isFirst}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: tokens.buttonFill,
            borderColor: tokens.buttonBorder,
            opacity: isFirst
              ? tokens.buttonDisabledOpacity
              : pressed
                ? 0.72
                : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Previous quote"
        accessibilityState={{ disabled: isFirst }}
      >
        <Text
          style={[styles.buttonText, { color: tokens.primaryText }]}
          maxFontSizeMultiplier={1.25}
        >
          Previous
        </Text>
      </Pressable>

      <Text
        style={[styles.counter, { color: tokens.secondaryText }]}
        maxFontSizeMultiplier={1.25}
        accessibilityLabel={`Quote ${currentIndex + 1} of ${total}`}
      >
        {currentIndex + 1} / {total}
      </Text>

      <Pressable
        onPress={handleNext}
        disabled={isLast}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: tokens.buttonFill,
            borderColor: tokens.buttonBorder,
            opacity: isLast
              ? tokens.buttonDisabledOpacity
              : pressed
                ? 0.72
                : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Next quote"
        accessibilityState={{ disabled: isLast }}
      >
        <Text
          style={[styles.buttonText, { color: tokens.primaryText }]}
          maxFontSizeMultiplier={1.25}
        >
          Next
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 18,
    paddingHorizontal: 4,
  },
  button: {
    minWidth: 108,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  buttonText: {
    fontFamily: FONT_FAMILIES.sansMedium,
    fontSize: 15,
    letterSpacing: 0.2,
  },
  counter: {
    fontFamily: FONT_FAMILIES.sansMedium,
    fontSize: 13.5,
    letterSpacing: 0.8,
  },
});

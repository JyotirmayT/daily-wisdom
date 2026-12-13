import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassCardSurface } from '@/components/GlassCardSurface';
import { getGlassTokens } from '@/theme/colors';
import { FONT_FAMILIES } from '@/theme/typography';

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
  isDark: boolean;
}

export function ErrorState({ message, onRetry, isDark }: ErrorStateProps) {
  const tokens = getGlassTokens(isDark);

  return (
    <GlassCardSurface isDark={isDark}>
      <View style={styles.container}>
        <Text
          style={[styles.eyebrow, { color: tokens.accentGold }]}
          maxFontSizeMultiplier={1.3}
        >
          Offline or Unavailable
        </Text>
        <Text
          style={[styles.title, { color: tokens.primaryText }]}
          maxFontSizeMultiplier={1.3}
          accessibilityRole="header"
        >
          Today’s thoughts couldn’t load
        </Text>
        <Text
          style={[styles.body, { color: tokens.secondaryText }]}
          maxFontSizeMultiplier={1.35}
        >
          {message}
        </Text>

        <Pressable
          onPress={onRetry}
          style={({ pressed }) => [
            styles.retryButton,
            {
              backgroundColor: tokens.buttonFill,
              borderColor: tokens.buttonBorder,
              opacity: pressed ? 0.72 : 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Retry loading today's quotes"
        >
          <Text
            style={[styles.retryText, { color: tokens.primaryText }]}
            maxFontSizeMultiplier={1.25}
          >
            Try Again
          </Text>
        </Pressable>
      </View>
    </GlassCardSurface>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 14,
  },
  eyebrow: {
    fontFamily: FONT_FAMILIES.sansSemiBold,
    fontSize: 11.5,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: FONT_FAMILIES.serifMedium,
    fontSize: 25,
    lineHeight: 33,
    textAlign: 'center',
  },
  body: {
    fontFamily: FONT_FAMILIES.sansRegular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 8,
  },
  retryButton: {
    height: 44,
    paddingHorizontal: 28,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontFamily: FONT_FAMILIES.sansMedium,
    fontSize: 15,
  },
});

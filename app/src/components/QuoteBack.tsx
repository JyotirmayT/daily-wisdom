import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Quote } from '@/types/quote';
import { getGlassTokens } from '@/theme/colors';
import { FONT_FAMILIES } from '@/theme/typography';

interface QuoteBackProps {
  quote: Quote;
  isDark: boolean;
}

function parseApplicationSteps(application: string): string[] {
  const lines = application
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\d+[\.\)]\s*/, '').trim())
    .filter(Boolean);

  if (lines.length > 0) {
    return lines.slice(0, 3);
  }
  return [application.trim()].filter(Boolean);
}

export function QuoteBack({ quote, isDark }: QuoteBackProps) {
  const tokens = getGlassTokens(isDark);
  const steps = useMemo(
    () => parseApplicationSteps(quote.application),
    [quote.application]
  );

  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <Text
          style={[styles.eyebrow, { color: tokens.accentGold }]}
          maxFontSizeMultiplier={1.3}
        >
          {quote.author}
        </Text>
        <Text
          style={[styles.title, { color: tokens.primaryText }]}
          maxFontSizeMultiplier={1.3}
          accessibilityRole="header"
        >
          How to apply this today
        </Text>
      </View>

      <ScrollView
        style={styles.stepsScroll}
        contentContainerStyle={styles.stepsContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {steps.map((step, idx) => (
          <View
            key={`${quote.id}-step-${idx}`}
            style={[
              styles.stepRow,
              {
                borderColor: tokens.cardBorder,
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
              },
            ]}
          >
            <View
              style={[
                styles.stepBadge,
                { borderColor: tokens.accentGold },
              ]}
            >
              <Text
                style={[styles.stepNumber, { color: tokens.accentGold }]}
                maxFontSizeMultiplier={1.2}
              >
                {idx + 1}
              </Text>
            </View>
            <Text
              style={[styles.stepText, { color: tokens.primaryText }]}
              maxFontSizeMultiplier={1.35}
            >
              {step}
            </Text>
          </View>
        ))}
      </ScrollView>

      <Text
        style={[styles.tapHint, { color: tokens.mutedText }]}
        maxFontSizeMultiplier={1.2}
      >
        Tap card to return
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
  },
  headerBlock: {
    alignItems: 'center',
    paddingTop: 6,
    gap: 6,
  },
  eyebrow: {
    fontFamily: FONT_FAMILIES.sansMedium,
    fontSize: 12.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: FONT_FAMILIES.serifMedium,
    fontSize: 23,
    lineHeight: 30,
    textAlign: 'center',
  },
  stepsScroll: {
    flex: 1,
    marginVertical: 18,
  },
  stepsContent: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 18,
    borderWidth: 1,
  },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumber: {
    fontFamily: FONT_FAMILIES.sansSemiBold,
    fontSize: 12.5,
  },
  stepText: {
    flex: 1,
    fontFamily: FONT_FAMILIES.sansRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  tapHint: {
    fontFamily: FONT_FAMILIES.sansRegular,
    fontSize: 12,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
});

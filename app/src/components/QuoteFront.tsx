import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Quote } from '@/types/quote';
import { getGlassTokens } from '@/theme/colors';
import { FONT_FAMILIES, getQuoteTypography } from '@/theme/typography';

interface QuoteFrontProps {
  quote: Quote;
  isDark: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function QuoteFront({ quote, isDark }: QuoteFrontProps) {
  const { width, height } = useWindowDimensions();
  const tokens = getGlassTokens(isDark);
  const quoteMetrics = getQuoteTypography(quote.quote.length, height);

  const compactScreen = height < 720;
  const longQuoteScale = quote.quote.length > 140 ? 0.86 : 1;
  const basePortraitWidth = compactScreen
    ? 118
    : Math.round(Math.min(182, Math.max(152, width * 0.43)));
  const portraitWidth = Math.round(basePortraitWidth * longQuoteScale);
  const portraitHeight = Math.round(portraitWidth * 1.16);

  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [quote.id, quote.authorImageUrl]);

  const showPortrait = Boolean(quote.authorImageUrl) && !imageFailed;

  return (
    <View style={styles.container}>
      {/* Top: Author name and role */}
      <View style={styles.authorBlock}>
        <Text
          style={[styles.authorName, { color: tokens.primaryText }]}
          maxFontSizeMultiplier={1.35}
          accessibilityRole="header"
        >
          {quote.author}
        </Text>
        <Text
          style={[styles.authorRole, { color: tokens.accentGold }]}
          maxFontSizeMultiplier={1.3}
        >
          {quote.authorRole}
        </Text>
      </View>

      {/* Author portrait in curved rectangle */}
      <View style={styles.portraitWrapper}>
        <View
          style={[
            styles.portraitFrame,
            {
              width: portraitWidth,
              height: portraitHeight,
              borderColor: 'rgba(255, 255, 255, 0.28)',
            },
          ]}
          accessibilityLabel={`Portrait of ${quote.author}`}
        >
          {showPortrait ? (
            <Image
              source={{ uri: quote.authorImageUrl! }}
              style={styles.portraitImage}
              contentFit="cover"
              contentPosition="top"
              transition={250}
              cachePolicy="memory-disk"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <View style={styles.monogramFallback}>
              <Text
                style={[styles.monogramText, { color: tokens.accentGold }]}
                maxFontSizeMultiplier={1.2}
              >
                {getInitials(quote.author)}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Center: Large serif quote */}
      <View style={styles.quoteCenter}>
        <Text
          style={[
            styles.quoteText,
            {
              color: tokens.primaryText,
              fontSize: quoteMetrics.fontSize,
              lineHeight: quoteMetrics.lineHeight,
            },
          ]}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
          maxFontSizeMultiplier={1.3}
          accessibilityLabel={`Quote: ${quote.quote}`}
        >
          “{quote.quote}”
        </Text>
      </View>

      {/* Bottom: Meaning */}
      <ScrollView
        style={styles.meaningScroll}
        contentContainerStyle={styles.meaningContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={[styles.divider, { backgroundColor: tokens.cardBorder }]} />
        <Text
          style={[styles.meaningText, { color: tokens.secondaryText }]}
          maxFontSizeMultiplier={1.35}
          accessibilityLabel={`Meaning: ${quote.meaning}`}
        >
          {quote.meaning}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-evenly',
    gap: 12,
  },
  authorBlock: {
    alignItems: 'center',
    gap: 3,
  },
  authorName: {
    fontFamily: FONT_FAMILIES.sansSemiBold,
    fontSize: 17,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  authorRole: {
    fontFamily: FONT_FAMILIES.sansMedium,
    fontSize: 12.5,
    letterSpacing: 0.4,
    textAlign: 'center',
    opacity: 0.92,
  },
  portraitWrapper: {
    alignItems: 'center',
  },
  portraitFrame: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.32,
    shadowRadius: 18,
    elevation: 8,
  },
  portraitImage: {
    width: '100%',
    height: '100%',
  },
  monogramFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 22, 30, 0.5)',
  },
  monogramText: {
    fontFamily: FONT_FAMILIES.serifMedium,
    fontSize: 34,
    letterSpacing: 1.5,
  },
  quoteCenter: {
    flexShrink: 1,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  quoteText: {
    fontFamily: FONT_FAMILIES.serifRegular,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  meaningScroll: {
    maxHeight: 145,
    flexGrow: 0,
  },
  meaningContent: {
    alignItems: 'center',
  },
  divider: {
    width: 36,
    height: 1,
    marginBottom: 10,
  },
  meaningText: {
    fontFamily: FONT_FAMILIES.sansRegular,
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
  },
});

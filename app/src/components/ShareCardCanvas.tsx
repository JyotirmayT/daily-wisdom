import React, { forwardRef } from 'react';
import { PixelRatio, Platform, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import ViewShot, { ViewShotRef } from 'react-native-view-shot';
import { getMoodGradient } from '@/theme/colors';
import { FONT_FAMILIES } from '@/theme/typography';
import { Quote } from '@/types/quote';

export const SHARE_CANVAS_WIDTH = 1080;
export const SHARE_CANVAS_HEIGHT = 1920;

export type { ViewShotRef };

interface ShareCardCanvasProps {
  quote: Quote;
}

function getShareQuoteSize(length: number): { fontSize: number; lineHeight: number } {
  if (length <= 75) return { fontSize: 64, lineHeight: 88 };
  if (length <= 130) return { fontSize: 54, lineHeight: 76 };
  if (length <= 190) return { fontSize: 46, lineHeight: 65 };
  if (length <= 260) return { fontSize: 40, lineHeight: 56 };
  return { fontSize: 35, lineHeight: 49 };
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Off-screen 9:16 (1080×1920) export canvas, completely independent of the
 * user's on-screen iPhone dimensions.
 */
export const ShareCardCanvas = forwardRef<ViewShotRef, ShareCardCanvasProps>(
  function ShareCardCanvas({ quote }, ref) {
    const gradient = getMoodGradient(quote.mood);
    const quoteType = getShareQuoteSize(quote.quote.length);

    // On iOS, RNViewShot passes width/height in points into UIGraphicsImageRenderer
    // with rendererFormat.scale = 0 (device PixelRatio). Dividing by PixelRatio
    // ensures the exported PNG is exactly 1080×1920 pixels on 2x & 3x iPhones.
    const pixelRatio = Platform.OS === 'ios' ? PixelRatio.get() : 1;

    return (
      <ViewShot
        ref={ref}
        style={styles.canvas}
        options={{
          format: 'png',
          quality: 1,
          width: SHARE_CANVAS_WIDTH / pixelRatio,
          height: SHARE_CANVAS_HEIGHT / pixelRatio,
          result: 'tmpfile',
        }}
      >
        {/* Background mood gradient + photo + contrast scrim */}
        <LinearGradient
          colors={gradient}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {quote.imageUrl ? (
          <Image
            source={{ uri: quote.imageUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        ) : null}

        <LinearGradient
          colors={[
            'rgba(8, 11, 16, 0.42)',
            'rgba(8, 11, 16, 0.34)',
            'rgba(8, 11, 16, 0.62)',
          ]}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />

        {/* Centered editorial glass card */}
        <View style={styles.framePadding}>
          <View style={styles.glassCard}>
            <LinearGradient
              colors={[
                'rgba(20, 25, 36, 0.74)',
                'rgba(16, 20, 28, 0.6)',
                'rgba(12, 16, 24, 0.74)',
              ]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />

            <View style={styles.cardInner}>
              {/* Author & Role */}
              <View style={styles.authorBlock}>
                <Text style={styles.authorName} numberOfLines={2}>
                  {quote.author}
                </Text>
                <Text style={styles.authorRole} numberOfLines={2}>
                  {quote.authorRole}
                </Text>
              </View>

              {/* Author Portrait */}
              <View style={styles.portraitFrame}>
                {quote.authorImageUrl ? (
                  <Image
                    source={{ uri: quote.authorImageUrl }}
                    style={styles.portraitImage}
                    contentFit="cover"
                    contentPosition="top"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View style={styles.monogramBox}>
                    <Text style={styles.monogramText}>
                      {getInitials(quote.author)}
                    </Text>
                  </View>
                )}
              </View>

              {/* Quote */}
              <View style={styles.quoteBlock}>
                <Text
                  style={[
                    styles.quoteText,
                    {
                      fontSize: quoteType.fontSize,
                      lineHeight: quoteType.lineHeight,
                    },
                  ]}
                  numberOfLines={7}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  “{quote.quote}”
                </Text>
              </View>

              {/* Meaning */}
              <View style={styles.meaningBlock}>
                <View style={styles.divider} />
                <Text
                  style={styles.meaningText}
                  numberOfLines={6}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                >
                  {quote.meaning}
                </Text>
              </View>
            </View>
          </View>

          {/* Bottom Watermark */}
          <View style={styles.watermarkRow}>
            <Text style={styles.watermarkText}>DAILY WISDOM</Text>
            {quote.imageCredit ? (
              <Text style={styles.creditText}>{quote.imageCredit}</Text>
            ) : null}
          </View>
        </View>
      </ViewShot>
    );
  }
);

const styles = StyleSheet.create({
  canvas: {
    position: 'absolute',
    left: -5000,
    top: 0,
    width: SHARE_CANVAS_WIDTH,
    height: SHARE_CANVAS_HEIGHT,
    backgroundColor: '#0E1016',
    overflow: 'hidden',
  },
  framePadding: {
    flex: 1,
    paddingHorizontal: 72,
    paddingTop: 140,
    paddingBottom: 96,
    justifyContent: 'space-between',
  },
  glassCard: {
    flex: 1,
    borderRadius: 64,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.4,
    shadowRadius: 40,
  },
  cardInner: {
    flex: 1,
    paddingHorizontal: 68,
    paddingVertical: 76,
    justifyContent: 'space-evenly',
    alignItems: 'center',
    gap: 28,
  },
  authorBlock: {
    alignItems: 'center',
    gap: 10,
  },
  authorName: {
    fontFamily: FONT_FAMILIES.sansSemiBold,
    fontSize: 38,
    letterSpacing: 0.6,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  authorRole: {
    fontFamily: FONT_FAMILIES.sansMedium,
    fontSize: 28,
    letterSpacing: 0.8,
    color: '#E8D5B5',
    textAlign: 'center',
  },
  portraitFrame: {
    width: 310,
    height: 360,
    borderRadius: 42,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  portraitImage: {
    width: '100%',
    height: '100%',
  },
  monogramBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 22, 30, 0.5)',
  },
  monogramText: {
    fontFamily: FONT_FAMILIES.serifMedium,
    fontSize: 76,
    color: '#E8D5B5',
    letterSpacing: 3,
  },
  quoteBlock: {
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  quoteText: {
    fontFamily: FONT_FAMILIES.serifRegular,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  meaningBlock: {
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  divider: {
    width: 96,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
    marginBottom: 28,
  },
  meaningText: {
    fontFamily: FONT_FAMILIES.sansRegular,
    fontSize: 31,
    lineHeight: 46,
    color: 'rgba(255, 255, 255, 0.88)',
    textAlign: 'center',
  },
  watermarkRow: {
    alignItems: 'center',
    paddingTop: 38,
    gap: 8,
  },
  watermarkText: {
    fontFamily: FONT_FAMILIES.sansSemiBold,
    fontSize: 26,
    letterSpacing: 6,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  creditText: {
    fontFamily: FONT_FAMILIES.sansRegular,
    fontSize: 20,
    color: 'rgba(255, 255, 255, 0.5)',
  },
});

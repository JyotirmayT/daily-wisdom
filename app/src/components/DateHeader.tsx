import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ShareIcon } from '@/components/ShareIcon';
import { getGlassTokens } from '@/theme/colors';
import { FONT_FAMILIES } from '@/theme/typography';

interface DateHeaderProps {
  weekday: string;
  fullDate: string;
  isFallbackFromYesterday?: boolean;
  canShare?: boolean;
  onShare: () => void;
  isDark: boolean;
}

export function DateHeader({
  weekday,
  fullDate,
  isFallbackFromYesterday = false,
  canShare = true,
  onShare,
  isDark,
}: DateHeaderProps) {
  const tokens = getGlassTokens(isDark);

  return (
    <View style={styles.container}>
      <View
        style={styles.dateColumn}
        accessible
        accessibilityLabel={`${weekday}, ${fullDate}${
          isFallbackFromYesterday ? ', showing quotes from yesterday' : ''
        }`}
      >
        <View style={styles.weekdayRow}>
          <Text
            style={[styles.weekday, { color: tokens.accentGold }]}
            maxFontSizeMultiplier={1.25}
          >
            {weekday}
          </Text>
          {isFallbackFromYesterday ? (
            <View
              style={[
                styles.yesterdayTag,
                { borderColor: tokens.cardBorder },
              ]}
            >
              <Text
                style={[styles.yesterdayText, { color: tokens.secondaryText }]}
                maxFontSizeMultiplier={1.2}
              >
                from yesterday
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[styles.fullDate, { color: tokens.primaryText }]}
          maxFontSizeMultiplier={1.25}
        >
          {fullDate}
        </Text>
      </View>

      {canShare ? (
        <Pressable
          onPress={onShare}
          hitSlop={12}
          style={({ pressed }) => [
            styles.shareButton,
            {
              borderColor: 'rgba(255, 255, 255, 0.28)',
              opacity: pressed ? 0.72 : 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Share quote as image"
          accessibilityHint="Exports a 9 by 16 PNG image and opens the share sheet"
        >
          <ShareIcon size={20} color={tokens.primaryText} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingBottom: 14,
  },
  dateColumn: {
    flex: 1,
    gap: 2,
  },
  weekdayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  weekday: {
    fontFamily: FONT_FAMILIES.sansSemiBold,
    fontSize: 11.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  yesterdayTag: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  yesterdayText: {
    fontFamily: FONT_FAMILIES.sansMedium,
    fontSize: 10.5,
  },
  fullDate: {
    fontFamily: FONT_FAMILIES.sansMedium,
    fontSize: 16,
    letterSpacing: 0.1,
  },
  shareButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    backgroundColor: 'rgba(18, 22, 30, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
});

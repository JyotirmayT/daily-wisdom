import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { GlassCardSurface } from '@/components/GlassCardSurface';

interface SkeletonCardProps {
  isDark: boolean;
}

export function SkeletonCard({ isDark }: SkeletonCardProps) {
  const pulse = useSharedValue(0.32);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.68, { duration: 850, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.32, { duration: 850, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [pulse]);

  const shimmerStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <GlassCardSurface isDark={isDark}>
      <View style={styles.container} accessibilityLabel="Loading today’s wisdom">
        <View style={styles.topGroup}>
          <Animated.View style={[styles.bar, styles.authorBar, shimmerStyle]} />
          <Animated.View style={[styles.bar, styles.roleBar, shimmerStyle]} />
          <Animated.View style={[styles.portraitBox, shimmerStyle]} />
        </View>

        <View style={styles.quoteGroup}>
          <Animated.View style={[styles.bar, styles.quoteWide, shimmerStyle]} />
          <Animated.View style={[styles.bar, styles.quoteMedium, shimmerStyle]} />
          <Animated.View style={[styles.bar, styles.quoteShort, shimmerStyle]} />
        </View>

        <View style={styles.meaningGroup}>
          <Animated.View style={[styles.bar, styles.meaningLine, shimmerStyle]} />
          <Animated.View style={[styles.bar, styles.meaningLineShort, shimmerStyle]} />
        </View>
      </View>
    </GlassCardSurface>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  topGroup: {
    alignItems: 'center',
    gap: 10,
  },
  bar: {
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  authorBar: {
    width: 140,
    height: 16,
  },
  roleBar: {
    width: 190,
    height: 12,
  },
  portraitBox: {
    marginTop: 6,
    width: 156,
    height: 180,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  quoteGroup: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  quoteWide: {
    width: '92%',
    height: 22,
  },
  quoteMedium: {
    width: '84%',
    height: 22,
  },
  quoteShort: {
    width: '58%',
    height: 22,
  },
  meaningGroup: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  meaningLine: {
    width: '88%',
    height: 14,
  },
  meaningLineShort: {
    width: '70%',
    height: 14,
  },
});

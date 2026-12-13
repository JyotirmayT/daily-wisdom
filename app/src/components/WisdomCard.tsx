import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Quote } from '@/types/quote';
import { GlassCardSurface } from '@/components/GlassCardSurface';
import { QuoteFront } from '@/components/QuoteFront';
import { QuoteBack } from '@/components/QuoteBack';

interface WisdomCardProps {
  quote: Quote;
  isFlipped: boolean;
  onToggleFlip: () => void;
  transitionDirection: 1 | -1 | 0;
  isDark: boolean;
}

const FLIP_SPRING = {
  damping: 18,
  stiffness: 125,
  mass: 0.9,
};

export function WisdomCard({
  quote,
  isFlipped,
  onToggleFlip,
  transitionDirection,
  isDark,
}: WisdomCardProps) {
  const flipProgress = useSharedValue(isFlipped ? 1 : 0);
  const slideX = useSharedValue(0);
  const cardOpacity = useSharedValue(1);

  useEffect(() => {
    flipProgress.value = withSpring(isFlipped ? 1 : 0, FLIP_SPRING);
  }, [isFlipped, flipProgress]);

  useEffect(() => {
    if (transitionDirection === 0) {
      slideX.value = 0;
      cardOpacity.value = 1;
      return;
    }

    slideX.value = transitionDirection * 42;
    cardOpacity.value = 0.25;
    slideX.value = withSpring(0, { damping: 20, stiffness: 160, mass: 0.85 });
    cardOpacity.value = withTiming(1, { duration: 260 });
  }, [quote.id, transitionDirection, slideX, cardOpacity]);

  const containerSlideStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateX: slideX.value }],
  }));

  const frontAnimatedStyle = useAnimatedStyle(() => {
    const rotateY = interpolate(flipProgress.value, [0, 1], [0, 180]);
    const opacity = flipProgress.value < 0.5 ? 1 : 0;
    return {
      opacity,
      transform: [{ perspective: 1200 }, { rotateY: `${rotateY}deg` }],
    };
  });

  const backAnimatedStyle = useAnimatedStyle(() => {
    const rotateY = interpolate(flipProgress.value, [0, 1], [-180, 0]);
    const opacity = flipProgress.value >= 0.5 ? 1 : 0;
    return {
      opacity,
      transform: [{ perspective: 1200 }, { rotateY: `${rotateY}deg` }],
    };
  });

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onToggleFlip();
  };

  return (
    <Animated.View style={[styles.outer, containerSlideStyle]}>
      <Pressable
        onPress={handlePress}
        style={styles.pressable}
        accessibilityRole="button"
        accessibilityLabel={
          isFlipped
            ? `Practical applications for quote by ${quote.author}.`
            : `Quote by ${quote.author}: ${quote.quote}`
        }
        accessibilityHint={
          isFlipped
            ? 'Double tap to flip back to the quote'
            : 'Double tap to flip for three practical ways to apply this today'
        }
      >
        <View style={styles.cardStage}>
          <Animated.View
            style={[StyleSheet.absoluteFill, styles.face, frontAnimatedStyle]}
            pointerEvents={isFlipped ? 'none' : 'auto'}
            accessibilityElementsHidden={isFlipped}
            importantForAccessibility={isFlipped ? 'no-hide-descendants' : 'yes'}
          >
            <GlassCardSurface isDark={isDark}>
              <QuoteFront quote={quote} isDark={isDark} />
            </GlassCardSurface>
          </Animated.View>

          <Animated.View
            style={[StyleSheet.absoluteFill, styles.face, backAnimatedStyle]}
            pointerEvents={isFlipped ? 'auto' : 'none'}
            accessibilityElementsHidden={!isFlipped}
            importantForAccessibility={!isFlipped ? 'no-hide-descendants' : 'yes'}
          >
            <GlassCardSurface isDark={isDark}>
              <QuoteBack quote={quote} isDark={isDark} />
            </GlassCardSurface>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
  },
  pressable: {
    flex: 1,
  },
  cardStage: {
    flex: 1,
    position: 'relative',
  },
  face: {
    backfaceVisibility: 'hidden',
  },
});

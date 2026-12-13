import React, { useEffect, useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

interface SplashFadeOverlayProps {
  ready: boolean;
}

export function SplashFadeOverlay({ ready }: SplashFadeOverlayProps) {
  const [visible, setVisible] = useState(true);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (!ready) return;

    opacity.value = withDelay(
      120,
      withTiming(
        0,
        {
          duration: 700,
          easing: Easing.out(Easing.cubic),
        },
        (finished) => {
          if (finished) {
            runOnJS(setVisible)(false);
          }
        }
      )
    );
  }, [ready, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (!visible) {
    return null;
  }

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.overlay, animatedStyle]}
      pointerEvents="none"
      accessibilityElementsHidden
    >
      <Image
        source={require('../../assets/splash-icon.png')}
        style={styles.logo}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    backgroundColor: '#0E1016',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  logo: {
    width: 220,
    height: 220,
  },
});

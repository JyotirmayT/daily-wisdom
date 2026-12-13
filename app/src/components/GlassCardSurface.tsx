import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { getGlassTokens } from '@/theme/colors';

interface GlassCardSurfaceProps {
  isDark: boolean;
  children: React.ReactNode;
  style?: ViewStyle;
}

export function GlassCardSurface({
  isDark,
  children,
  style,
}: GlassCardSurfaceProps) {
  const tokens = getGlassTokens(isDark);

  return (
    <View style={[styles.shadowWrapper, style]}>
      <View
        style={[
          styles.clipContainer,
          {
            borderColor: tokens.cardBorder,
            backgroundColor: tokens.cardFill,
          },
        ]}
      >
        <BlurView
          intensity={tokens.blurIntensity}
          tint={tokens.blurTint}
          style={StyleSheet.absoluteFill}
        />
        {/* Subtle inner top sheen for Apple-style glass depth */}
        <LinearGradient
          colors={[tokens.innerHighlight, 'rgba(255, 255, 255, 0.02)', 'transparent']}
          locations={[0, 0.25, 0.7]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.content}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadowWrapper: {
    flex: 1,
    borderRadius: 28,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.34,
    shadowRadius: 28,
    elevation: 12,
  },
  clipContainer: {
    flex: 1,
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
  },
  content: {
    flex: 1,
    paddingHorizontal: 26,
    paddingVertical: 28,
  },
});

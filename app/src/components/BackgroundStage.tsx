import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { getGlassTokens, getMoodGradient } from '@/theme/colors';

interface BackgroundStageProps {
  imageUrl: string;
  mood: string;
  isDark: boolean;
}

export function BackgroundStage({
  imageUrl,
  mood,
  isDark,
}: BackgroundStageProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const gradient = getMoodGradient(mood);
  const tokens = getGlassTokens(isDark);
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Mood gradient always sits underneath as instant placeholder and error fallback */}
      <LinearGradient
        colors={gradient}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {showImage ? (
        <Image
          source={{ uri: imageUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={450}
          cachePolicy="memory-disk"
          onError={() => setFailedUrl(imageUrl)}
        />
      ) : null}

      {/* Adaptive contrast scrim ensures crisp readability on bright or high-contrast imagery */}
      <LinearGradient
        colors={[tokens.scrimTop, tokens.scrimMiddle, tokens.scrimBottom]}
        locations={[0, 0.48, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

import React from 'react';
import { StyleSheet, View } from 'react-native';

interface ShareIconProps {
  color?: string;
  size?: number;
}

/**
 * Pure React Native iOS "square.and.arrow.up" icon so it renders immediately
 * without waiting on icon font loading.
 */
export function ShareIcon({ color = '#FFFFFF', size = 20 }: ShareIconProps) {
  const stroke = Math.max(1.6, size * 0.09);
  const trayWidth = size * 0.72;
  const trayHeight = size * 0.56;
  const arrowLength = size * 0.54;
  const chevronSize = size * 0.28;

  return (
    <View
      style={[styles.box, { width: size, height: size }]}
      pointerEvents="none"
    >
      {/* Upward arrow */}
      <View
        style={[
          styles.arrowContainer,
          { top: size * 0.06, height: arrowLength },
        ]}
      >
        <View
          style={[
            styles.chevron,
            {
              width: chevronSize,
              height: chevronSize,
              borderTopWidth: stroke,
              borderLeftWidth: stroke,
              borderColor: color,
            },
          ]}
        />
        <View
          style={[
            styles.shaft,
            {
              width: stroke,
              height: arrowLength * 0.86,
              backgroundColor: color,
            },
          ]}
        />
      </View>

      {/* Open-top rounded tray */}
      <View
        style={[
          styles.tray,
          {
            width: trayWidth,
            height: trayHeight,
            borderLeftWidth: stroke,
            borderRightWidth: stroke,
            borderBottomWidth: stroke,
            borderColor: color,
            borderBottomLeftRadius: size * 0.16,
            borderBottomRightRadius: size * 0.16,
            bottom: size * 0.06,
          },
        ]}
      >
        {/* Top-left and top-right short lip segments leaving center open for arrow */}
        <View
          style={[
            styles.topLip,
            styles.topLipLeft,
            {
              height: stroke,
              width: trayWidth * 0.24,
              backgroundColor: color,
            },
          ]}
        />
        <View
          style={[
            styles.topLip,
            styles.topLipRight,
            {
              height: stroke,
              width: trayWidth * 0.24,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  arrowContainer: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 2,
  },
  chevron: {
    transform: [{ rotate: '45deg' }],
    marginBottom: -4,
  },
  shaft: {
    borderRadius: 1,
  },
  tray: {
    position: 'absolute',
  },
  topLip: {
    position: 'absolute',
    top: 0,
  },
  topLipLeft: {
    left: 0,
  },
  topLipRight: {
    right: 0,
  },
});

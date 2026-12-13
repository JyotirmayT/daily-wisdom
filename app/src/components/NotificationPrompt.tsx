import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { getGlassTokens } from '@/theme/colors';
import { FONT_FAMILIES } from '@/theme/typography';

interface NotificationPromptProps {
  visible: boolean;
  isDark: boolean;
  onEnable: () => void;
  onDismiss: () => void;
}

export function NotificationPrompt({
  visible,
  isDark,
  onEnable,
  onDismiss,
}: NotificationPromptProps) {
  const tokens = getGlassTokens(isDark);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              borderColor: tokens.cardBorder,
              backgroundColor: 'rgba(18, 22, 30, 0.72)',
            },
          ]}
        >
          <BlurView
            intensity={55}
            tint={tokens.blurTint}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.inner}>
            <Text
              style={[styles.headline, { color: tokens.accentGold }]}
              maxFontSizeMultiplier={1.3}
            >
              Morning Reminder
            </Text>
            <Text
              style={[styles.explanation, { color: tokens.primaryText }]}
              maxFontSizeMultiplier={1.35}
            >
              Get one quiet 8:00 AM nudge each morning when your 5 daily thoughts are ready.
            </Text>
            <View style={styles.actions}>
              <Pressable
                onPress={onDismiss}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  {
                    borderColor: tokens.buttonBorder,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Not now"
              >
                <Text
                  style={[styles.secondaryText, { color: tokens.secondaryText }]}
                  maxFontSizeMultiplier={1.25}
                >
                  Not now
                </Text>
              </Pressable>

              <Pressable
                onPress={onEnable}
                style={({ pressed }) => [
                  styles.primaryButton,
                  {
                    backgroundColor: tokens.accentGold,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Enable 8:00 AM daily reminder"
              >
                <Text
                  style={styles.primaryText}
                  maxFontSizeMultiplier={1.25}
                >
                  Allow 8:00 AM
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 8, 12, 0.56)',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingBottom: 38,
  },
  sheet: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  inner: {
    padding: 22,
    gap: 12,
  },
  headline: {
    fontFamily: FONT_FAMILIES.sansSemiBold,
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  explanation: {
    fontFamily: FONT_FAMILIES.sansRegular,
    fontSize: 15.5,
    lineHeight: 23,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  secondaryButton: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontFamily: FONT_FAMILIES.sansMedium,
    fontSize: 14.5,
  },
  primaryButton: {
    flex: 1.2,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    fontFamily: FONT_FAMILIES.sansSemiBold,
    fontSize: 14.5,
    color: '#0E1016',
  },
});

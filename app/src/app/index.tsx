import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackgroundStage } from '@/components/BackgroundStage';
import { CardControls } from '@/components/CardControls';
import { DateHeader } from '@/components/DateHeader';
import { ErrorState } from '@/components/ErrorState';
import { NotificationPrompt } from '@/components/NotificationPrompt';
import { ShareCardCanvas, ViewShotRef } from '@/components/ShareCardCanvas';
import { SkeletonCard } from '@/components/SkeletonCard';
import { SplashFadeOverlay } from '@/components/SplashFadeOverlay';
import { WisdomCard } from '@/components/WisdomCard';
import { useDailyQuotes } from '@/hooks/useDailyQuotes';
import { useNotifications } from '@/hooks/useNotifications';
import { useRealtimeDate } from '@/hooks/useRealtimeDate';
import { shareQuoteCard } from '@/services/share';

export default function DailyWisdomScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme !== 'light';

  const { dateKey, weekday, fullDate } = useRealtimeDate();
  const {
    quotes,
    isFallbackFromYesterday,
    loading,
    error,
    hasLoadedOnce,
    retry,
  } = useDailyQuotes(dateKey);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [transitionDirection, setTransitionDirection] = useState<1 | -1 | 0>(0);
  const [isSharing, setIsSharing] = useState(false);
  const shareCanvasRef = useRef<ViewShotRef | null>(null);

  // Reset to quote 1 automatically when midnight crosses into a new date
  useEffect(() => {
    setCurrentIndex(0);
    setIsFlipped(false);
    setTransitionDirection(0);
  }, [dateKey]);

  const openQuoteOne = useCallback(() => {
    setTransitionDirection(0);
    setIsFlipped(false);
    setCurrentIndex(0);
  }, []);

  const {
    shouldShowPrePermissionPrompt,
    requestPermissionAndSchedule,
    dismissPrompt,
  } = useNotifications(hasLoadedOnce && quotes.length > 0, openQuoteOne);

  const safeIndex =
    quotes.length > 0 ? Math.min(currentIndex, quotes.length - 1) : 0;
  const currentQuote = quotes[safeIndex];

  const handlePrevious = () => {
    if (safeIndex <= 0) return;
    setTransitionDirection(-1);
    setIsFlipped(false);
    setCurrentIndex((idx) => Math.max(0, idx - 1));
  };

  const handleNext = () => {
    if (safeIndex >= quotes.length - 1) return;
    setTransitionDirection(1);
    setIsFlipped(false);
    setCurrentIndex((idx) => Math.min(quotes.length - 1, idx + 1));
  };

  const handleShare = async () => {
    if (!currentQuote || isSharing) return;
    setIsSharing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    try {
      await shareQuoteCard(shareCanvasRef);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not prepare image for sharing.';
      Alert.alert('Share Failed', message);
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <View style={styles.root}>
      <BackgroundStage
        imageUrl={currentQuote?.imageUrl ?? ''}
        mood={currentQuote?.mood ?? 'calm'}
        isDark={isDark}
      />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.contentColumn}>
          <DateHeader
            weekday={weekday}
            fullDate={fullDate}
            isFallbackFromYesterday={isFallbackFromYesterday}
            canShare={Boolean(currentQuote)}
            onShare={handleShare}
            isDark={isDark}
          />

          <View style={styles.cardWrapper}>
            {loading && quotes.length === 0 ? (
              <SkeletonCard isDark={isDark} />
            ) : error && quotes.length === 0 ? (
              <ErrorState message={error} onRetry={retry} isDark={isDark} />
            ) : currentQuote ? (
              <WisdomCard
                quote={currentQuote}
                isFlipped={isFlipped}
                onToggleFlip={() => setIsFlipped((prev) => !prev)}
                transitionDirection={transitionDirection}
                isDark={isDark}
              />
            ) : null}
          </View>

          {quotes.length > 0 ? (
            <CardControls
              currentIndex={safeIndex}
              total={quotes.length}
              onPrevious={handlePrevious}
              onNext={handleNext}
              isDark={isDark}
            />
          ) : (
            <View style={styles.controlsPlaceholder} />
          )}
        </View>
      </SafeAreaView>

      <NotificationPrompt
        visible={shouldShowPrePermissionPrompt}
        isDark={isDark}
        onEnable={requestPermissionAndSchedule}
        onDismiss={dismissPrompt}
      />

      {currentQuote ? (
        <ShareCardCanvas ref={shareCanvasRef} quote={currentQuote} />
      ) : null}

      <SplashFadeOverlay ready />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0E1016',
  },
  safeArea: {
    flex: 1,
  },
  contentColumn: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
  },
  cardWrapper: {
    flex: 1,
  },
  controlsPlaceholder: {
    height: 62,
  },
});

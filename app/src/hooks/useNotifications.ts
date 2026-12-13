import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

const PROMPTED_KEY = '@daily_wisdom/notif_prompted_v1';
const SCHEDULED_TZ_KEY = '@daily_wisdom/notif_timezone_v1';
const DAILY_IDENTIFIER_TAG = 'daily-wisdom-morning';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function getCurrentTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

async function ensureDailyMorningSchedule(): Promise<void> {
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') {
    return;
  }

  const currentTz = getCurrentTimezone();
  const [savedTz, existing] = await Promise.all([
    AsyncStorage.getItem(SCHEDULED_TZ_KEY),
    Notifications.getAllScheduledNotificationsAsync(),
  ]);

  const hasSingleValidSchedule =
    existing.length === 1 &&
    existing[0]?.content?.data?.tag === DAILY_IDENTIFIER_TAG &&
    savedTz === currentTz;

  if (hasSingleValidSchedule) {
    return;
  }

  // Cancel any prior/duplicate notifications before scheduling a single 8:00 AM local trigger
  await Notifications.cancelAllScheduledNotificationsAsync();

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Daily Wisdom',
      body: 'Your 5 thoughts for today are ready.',
      sound: true,
      data: {
        tag: DAILY_IDENTIFIER_TAG,
        targetQuoteIndex: 0,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 8,
      minute: 0,
    },
  });

  await AsyncStorage.setItem(SCHEDULED_TZ_KEY, currentTz);
}

export interface NotificationManager {
  shouldShowPrePermissionPrompt: boolean;
  requestPermissionAndSchedule: () => Promise<void>;
  dismissPrompt: () => Promise<void>;
}

export function useNotifications(
  hasLoadedFirstQuote: boolean,
  onOpenFirstQuote: () => void
): NotificationManager {
  const [shouldShowPrompt, setShouldShowPrompt] = useState(false);

  // Sync schedule on mount & whenever app returns to foreground (catches timezone shifts)
  useEffect(() => {
    ensureDailyMorningSchedule().catch(() => {});

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        ensureDailyMorningSchedule().catch(() => {});
      }
    });

    return () => sub.remove();
  }, []);

  // Open directly on quote 1 when user taps the daily notification (warm or cold start)
  useEffect(() => {
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response?.notification) {
          onOpenFirstQuote();
        }
      })
      .catch(() => {});

    const subscription =
      Notifications.addNotificationResponseReceivedListener(() => {
        onOpenFirstQuote();
      });

    return () => subscription.remove();
  }, [onOpenFirstQuote]);

  // Show pre-permission explanation ONLY after the first successful load
  useEffect(() => {
    if (!hasLoadedFirstQuote) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const [prompted, perms] = await Promise.all([
          AsyncStorage.getItem(PROMPTED_KEY),
          Notifications.getPermissionsAsync(),
        ]);

        if (cancelled) return;

        if (perms.status === 'granted') {
          await ensureDailyMorningSchedule();
          return;
        }

        if (!prompted && perms.status === 'undetermined') {
          setShouldShowPrompt(true);
        }
      } catch {
        // Ignore permission check failures
      }
    }, 1100);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hasLoadedFirstQuote]);

  const requestPermissionAndSchedule = useCallback(async () => {
    setShouldShowPrompt(false);
    await AsyncStorage.setItem(PROMPTED_KEY, 'true').catch(() => {});

    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status === 'granted') {
        await ensureDailyMorningSchedule();
      }
    } catch {
      // Ignore permission request errors
    }
  }, []);

  const dismissPrompt = useCallback(async () => {
    setShouldShowPrompt(false);
    await AsyncStorage.setItem(PROMPTED_KEY, 'true').catch(() => {});
  }, []);

  return {
    shouldShowPrePermissionPrompt: shouldShowPrompt,
    requestPermissionAndSchedule,
    dismissPrompt,
  };
}

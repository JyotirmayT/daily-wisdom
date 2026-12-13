import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export interface RealtimeDateInfo {
  dateKey: string; // Local YYYY-MM-DD
  weekday: string; // e.g. "Saturday"
  fullDate: string; // e.g. "December 12, 2026"
}

function formatDateInfo(now: Date): RealtimeDateInfo {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  const weekday = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
  }).format(now);

  const fullDate = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(now);

  return {
    dateKey: `${year}-${month}-${day}`,
    weekday,
    fullDate,
  };
}

function msUntilNextMidnight(now: Date): number {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    50
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}

export function useRealtimeDate(): RealtimeDateInfo {
  const [dateInfo, setDateInfo] = useState<RealtimeDateInfo>(() =>
    formatDateInfo(new Date())
  );

  useEffect(() => {
    let midnightTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleMidnightRefresh = () => {
      if (midnightTimer) {
        clearTimeout(midnightTimer);
      }
      const now = new Date();
      setDateInfo(formatDateInfo(now));
      midnightTimer = setTimeout(() => {
        scheduleMidnightRefresh();
      }, msUntilNextMidnight(now));
    };

    scheduleMidnightRefresh();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        scheduleMidnightRefresh();
      }
    });

    return () => {
      if (midnightTimer) {
        clearTimeout(midnightTimer);
      }
      subscription.remove();
    };
  }, []);

  return dateInfo;
}

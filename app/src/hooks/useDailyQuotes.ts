import { useCallback, useEffect, useState } from 'react';
import { fetchDailyQuotesFromBackend, getApiBaseUrl } from '@/services/api';
import {
  getCachedQuotesForDate,
  setCachedQuotesForDate,
} from '@/services/cache';
import { Quote } from '@/types/quote';

export interface DailyQuotesState {
  quotes: Quote[];
  isFallbackFromYesterday: boolean;
  loading: boolean;
  error: string | null;
  hasLoadedOnce: boolean;
  isUsingBackend: boolean;
  retry: () => void;
}

export function useDailyQuotes(dateKey: string): DailyQuotesState {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [isFallbackFromYesterday, setIsFallbackFromYesterday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const isUsingBackend = Boolean(getApiBaseUrl());

  const retry = useCallback(() => {
    setReloadToken((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadForDate() {
      setError(null);

      // 1. Check memory + device cache for today's exact date
      const cached = await getCachedQuotesForDate(dateKey);
      if (cached && !cancelled) {
        setQuotes(cached.quotes);
        setIsFallbackFromYesterday(cached.isFallbackFromYesterday);
        setLoading(false);
        setHasLoadedOnce(true);

        // If today's cached set was a yesterday fallback, try refreshing silently
        if (!cached.isFallbackFromYesterday) {
          return;
        }
      } else if (!cancelled) {
        setLoading(true);
      }

      // 2. Single API request for today's 5 quotes
      try {
        const fresh = await fetchDailyQuotesFromBackend(dateKey);
        if (cancelled) return;

        await setCachedQuotesForDate(dateKey, fresh);
        setQuotes(fresh.quotes);
        setIsFallbackFromYesterday(fresh.isFallbackFromYesterday);
        setError(null);
        setHasLoadedOnce(true);
      } catch (err) {
        if (cancelled) return;
        // If cached yesterday fallback already populated UI, keep it visible offline
        if (!cached) {
          const message =
            err instanceof Error && err.name === 'AbortError'
              ? 'Connection timed out while loading today’s wisdom.'
              : 'Unable to reach today’s wisdom right now. Check your connection and try again.';
          setError(message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadForDate();

    return () => {
      cancelled = true;
    };
  }, [dateKey, reloadToken]);

  return {
    quotes,
    isFallbackFromYesterday,
    loading,
    error,
    hasLoadedOnce,
    isUsingBackend,
    retry,
  };
}

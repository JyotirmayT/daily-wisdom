import AsyncStorage from '@react-native-async-storage/async-storage';
import { DailyQuotesResponse } from '@/types/quote';

const STORAGE_CACHE_KEY = '@daily_wisdom/cached_day_v1';

interface StoredCachePayload {
  dateKey: string;
  response: DailyQuotesResponse;
}

let memoryCache: StoredCachePayload | null = null;

/**
 * Returns cached quotes ONLY if they were stored for the exact requested local date.
 */
export async function getCachedQuotesForDate(
  dateKey: string
): Promise<DailyQuotesResponse | null> {
  if (memoryCache && memoryCache.dateKey === dateKey) {
    return memoryCache.response;
  }

  try {
    const raw = await AsyncStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredCachePayload>;
    if (
      parsed.dateKey === dateKey &&
      parsed.response &&
      Array.isArray(parsed.response.quotes) &&
      parsed.response.quotes.length > 0
    ) {
      memoryCache = {
        dateKey,
        response: parsed.response,
      };
      return parsed.response;
    }

    // Stale date in device storage: clear it so cache only holds current day
    await AsyncStorage.removeItem(STORAGE_CACHE_KEY);
    memoryCache = null;
    return null;
  } catch {
    return null;
  }
}

/**
 * Saves today's quotes into memory and device storage, replacing any prior date.
 */
export async function setCachedQuotesForDate(
  dateKey: string,
  response: DailyQuotesResponse
): Promise<void> {
  const payload: StoredCachePayload = { dateKey, response };
  memoryCache = payload;

  try {
    await AsyncStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Non-fatal: in-memory cache still holds today's quotes
  }
}

export function clearMemoryQuotesCache(): void {
  memoryCache = null;
}

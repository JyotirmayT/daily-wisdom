import Constants from 'expo-constants';
import { MOCK_QUOTES } from '@/data/mockQuotes';
import { DailyQuotesResponse, Quote } from '@/types/quote';

const REQUEST_TIMEOUT_MS = 12_000;

export function getApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  const extraUrl = (
    Constants.expoConfig?.extra as { apiBaseUrl?: string } | undefined
  )?.apiBaseUrl?.trim();
  if (extraUrl) {
    return extraUrl.replace(/\/+$/, '');
  }

  return '';
}

function isStaticFeedUrl(baseUrl: string): boolean {
  const lower = baseUrl.toLowerCase();
  return (
    lower.endsWith('.json') ||
    lower.includes('github.io') ||
    lower.includes('raw.githubusercontent.com') ||
    lower.includes('pages.dev') ||
    process.env.EXPO_PUBLIC_FEED_TYPE === 'static'
  );
}

function isValidQuote(item: unknown): item is Quote {
  if (!item || typeof item !== 'object') return false;
  const q = item as Record<string, unknown>;
  return (
    typeof q.id === 'string' &&
    typeof q.author === 'string' &&
    typeof q.quote === 'string' &&
    typeof q.meaning === 'string' &&
    typeof q.application === 'string'
  );
}

async function fetchJsonWithTimeout(
  url: string,
  signal: AbortSignal
): Promise<Response> {
  return fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
    },
    signal,
  });
}

async function fetchFromStaticFeed(
  baseUrl: string,
  dateKey: string,
  signal: AbortSignal
): Promise<DailyQuotesResponse> {
  if (baseUrl.toLowerCase().endsWith('.json')) {
    const res = await fetchJsonWithTimeout(baseUrl, signal);
    if (!res.ok) {
      throw new Error(`Feed responded with status ${res.status}`);
    }
    const payload = (await res.json()) as Partial<DailyQuotesResponse>;
    return normalizeStaticPayload(payload, dateKey);
  }

  // Try exact date file first, then fall back to today.json (yesterday fallback)
  const datedUrl = `${baseUrl}/daily/${encodeURIComponent(dateKey)}.json`;
  const datedRes = await fetchJsonWithTimeout(datedUrl, signal);
  if (datedRes.ok) {
    const payload = (await datedRes.json()) as Partial<DailyQuotesResponse>;
    return normalizeStaticPayload(payload, dateKey);
  }

  const fallbackUrl = `${baseUrl}/daily/today.json?date=${encodeURIComponent(dateKey)}`;
  const fallbackRes = await fetchJsonWithTimeout(fallbackUrl, signal);
  if (!fallbackRes.ok) {
    throw new Error(`Feed responded with status ${fallbackRes.status}`);
  }
  const payload = (await fallbackRes.json()) as Partial<DailyQuotesResponse>;
  return normalizeStaticPayload(payload, dateKey);
}

function normalizeStaticPayload(
  payload: Partial<DailyQuotesResponse>,
  requestedDate: string
): DailyQuotesResponse {
  if (!Array.isArray(payload.quotes) || payload.quotes.length === 0) {
    throw new Error('Feed returned an empty quotes list');
  }

  const validQuotes = payload.quotes.filter(isValidQuote);
  if (validQuotes.length === 0) {
    throw new Error('Feed returned invalid quote records');
  }

  const responseDate =
    typeof payload.date === 'string' ? payload.date : requestedDate;

  return {
    date: responseDate,
    isFallbackFromYesterday:
      typeof payload.isFallbackFromYesterday === 'boolean'
        ? payload.isFallbackFromYesterday
        : responseDate < requestedDate,
    quotes: validQuotes,
  };
}

/**
 * Fetches today's 5 quotes in a single API call from either:
 * - Free GitHub Pages static JSON feed (`https://<user>.github.io/<repo>`)
 * - Firebase Cloud Function (`https://<region>-<project>.cloudfunctions.net`)
 * Falls back to local preview quotes only when `EXPO_PUBLIC_API_BASE_URL` is unset.
 */
export async function fetchDailyQuotesFromBackend(
  dateKey: string
): Promise<DailyQuotesResponse> {
  const baseUrl = getApiBaseUrl();

  if (!baseUrl) {
    return {
      date: dateKey,
      isFallbackFromYesterday: false,
      quotes: MOCK_QUOTES.map((q) => ({ ...q, date: dateKey })),
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    if (isStaticFeedUrl(baseUrl)) {
      return await fetchFromStaticFeed(baseUrl, dateKey, controller.signal);
    }

    const endpoint = `${baseUrl}/getDailyQuotes?date=${encodeURIComponent(dateKey)}`;
    const response = await fetchJsonWithTimeout(endpoint, controller.signal);

    if (!response.ok) {
      throw new Error(`Server responded with status ${response.status}`);
    }

    const payload = (await response.json()) as Partial<DailyQuotesResponse>;
    return normalizeStaticPayload(payload, dateKey);
  } finally {
    clearTimeout(timeout);
  }
}

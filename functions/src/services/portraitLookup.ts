import { FetchLike } from './verification.js';

interface WikipediaSummaryResponse {
  thumbnail?: {
    source?: string;
  };
}

/**
 * Looks up a verified public portrait thumbnail URL from Wikipedia's REST summary API.
 * Returns null if no portrait exists so the mobile client falls back to a clean monogram.
 */
export async function lookupAuthorPortraitUrl(
  author: string,
  fetchFn: typeof globalThis.fetch = globalThis.fetch
): Promise<string | null> {
  const slug = author.trim().replace(/\s+/g, '_');
  if (!slug) return null;

  const endpoint = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    slug
  )}`;

  try {
    const res = await fetchFn(endpoint, {
      headers: {
        'User-Agent': 'DailyWisdomApp/1.0 (https://dailywisdom.app)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as WikipediaSummaryResponse;
    const rawSource = data.thumbnail?.source?.trim();
    if (!rawSource || !rawSource.startsWith('https://')) {
      return null;
    }

    // Strip Wikipedia API UTM query params for cleaner caching
    return rawSource.split('?')[0];
  } catch {
    return null;
  }
}

export type PortraitFetcher = FetchLike;

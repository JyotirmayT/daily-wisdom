import { normalizeText } from './deduplication.js';

interface MediaWikiQueryResponse {
  query?: {
    pages?: Record<
      string,
      {
        pageid?: number;
        title?: string;
        fullurl?: string;
        extract?: string;
        missing?: string;
      }
    >;
    search?: Array<{
      title?: string;
    }>;
  };
}

export interface WikiquoteVerificationResult {
  verified: boolean;
  sourceUrl: string | null;
  reason?: string;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'that',
  'have',
  'for',
  'not',
  'with',
  'you',
  'this',
  'but',
  'his',
  'from',
  'they',
  'say',
  'her',
  'she',
  'will',
  'one',
  'all',
  'would',
  'there',
  'their',
  'what',
  'out',
  'about',
  'who',
  'get',
  'which',
  'when',
  'make',
  'can',
  'like',
  'just',
  'him',
  'know',
  'take',
  'into',
  'your',
  'some',
  'could',
  'them',
  'than',
  'then',
  'only',
  'its',
  'over',
  'also',
  'are',
  'was',
  'were',
  'been',
  'has',
  'had',
]);

function extractContentTokens(normalizedQuote: string): string[] {
  return normalizedQuote
    .split(' ')
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

export function quoteMatchesExtract(quote: string, extract: string): boolean {
  const normQuote = normalizeText(quote);
  const normExtract = normalizeText(extract);
  if (!normQuote || !normExtract) return false;

  if (normExtract.includes(normQuote)) {
    return true;
  }

  const tokens = extractContentTokens(normQuote);
  if (tokens.length < 3) {
    return false;
  }

  const extractWords = new Set(normExtract.split(' '));
  let matched = 0;
  for (const token of tokens) {
    if (extractWords.has(token)) {
      matched++;
    }
  }

  // Require at least 72% of distinctive quote words to appear on the author's Wikiquote page
  return matched / tokens.length >= 0.72;
}

async function fetchWikiquotePageByTitle(
  title: string,
  fetchFn: typeof globalThis.fetch
): Promise<{ fullurl: string; extract: string } | null> {
  const endpoint = `https://en.wikiquote.org/w/api.php?action=query&prop=extracts|info&explaintext=1&inprop=url&redirects=1&format=json&titles=${encodeURIComponent(
    title
  )}`;

  const res = await fetchFn(endpoint, {
    headers: {
      'User-Agent': 'DailyWisdomApp/1.0 (https://dailywisdom.app)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as MediaWikiQueryResponse;
  const pages = data.query?.pages;
  if (!pages) return null;

  for (const page of Object.values(pages)) {
    if (page.missing !== undefined || !page.extract || !page.fullurl) {
      continue;
    }
    return {
      fullurl: page.fullurl,
      extract: page.extract,
    };
  }
  return null;
}

async function searchWikiquoteTitle(
  author: string,
  fetchFn: typeof globalThis.fetch
): Promise<string | null> {
  const endpoint = `https://en.wikiquote.org/w/api.php?action=query&list=search&srlimit=3&format=json&srsearch=${encodeURIComponent(
    author
  )}`;

  const res = await fetchFn(endpoint, {
    headers: {
      'User-Agent': 'DailyWisdomApp/1.0 (https://dailywisdom.app)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as MediaWikiQueryResponse;
  const firstTitle = data.query?.search?.[0]?.title?.trim();
  return firstTitle || null;
}

/**
 * Verifies a quote against the free Wikiquote API (no API key or billing required).
 */
export async function verifyQuoteOnWikiquote(
  author: string,
  quote: string,
  fetchFn: typeof globalThis.fetch = globalThis.fetch
): Promise<WikiquoteVerificationResult> {
  try {
    let page = await fetchWikiquotePageByTitle(author.trim(), fetchFn);

    if (!page) {
      const searchedTitle = await searchWikiquoteTitle(author.trim(), fetchFn);
      if (searchedTitle) {
        page = await fetchWikiquotePageByTitle(searchedTitle, fetchFn);
      }
    }

    if (!page) {
      return {
        verified: false,
        sourceUrl: null,
        reason: `No Wikiquote page found for "${author}"`,
      };
    }

    if (!quoteMatchesExtract(quote, page.extract)) {
      return {
        verified: false,
        sourceUrl: null,
        reason: `Quote could not be confirmed on ${page.fullurl}`,
      };
    }

    return {
      verified: true,
      sourceUrl: page.fullurl,
    };
  } catch (err) {
    return {
      verified: false,
      sourceUrl: null,
      reason: `Wikiquote lookup failed: ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
}

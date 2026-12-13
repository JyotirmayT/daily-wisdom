import { CandidateQuote, VerificationResult } from '../types.js';

const BLOCKED_QUOTE_FARM_HOSTS = [
  'brainyquote.com',
  'azquotes.com',
  'quotefancy.com',
  'quotespedia.org',
  'everydaypower.com',
  'keepinspiring.me',
  'goalcast.com',
  'wisdomquotes.com',
  'addicted2success.com',
  'parade.com',
  'quotemaster.org',
  'picturequotes.com',
];

const HIGH_TRUST_BOT_SENSITIVE_HOSTS = [
  'britannica.com',
  'nytimes.com',
  'theguardian.com',
  'newyorker.com',
  'nobelprize.org',
  'plato.stanford.edu',
  'poetryfoundation.org',
  'smithsonianmag.com',
  'harvard.edu',
  'ox.ac.uk',
  'wikiquote.org',
  'wikipedia.org',
];

const ALLOWED_MOODS = new Set([
  'calm',
  'serene',
  'reflective',
  'energetic',
  'grounded',
  'hopeful',
  'disciplined',
  'warm',
]);

export type FetchLike = (
  input: string,
  init?: RequestInit
) => Promise<{ ok: boolean; status: number }>;

export interface GroundingMetadataLike {
  groundingChunks?: Array<{
    web?: {
      uri?: string;
      title?: string;
    };
  }>;
}

export function extractGroundingUrls(
  metadata?: GroundingMetadataLike | null
): string[] {
  if (!metadata?.groundingChunks) return [];
  const urls: string[] = [];
  for (const chunk of metadata.groundingChunks) {
    const uri = chunk.web?.uri?.trim();
    if (uri && (uri.startsWith('https://') || uri.startsWith('http://'))) {
      urls.push(uri);
    }
  }
  return Array.from(new Set(urls));
}

function matchesDomainOrSubdomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

export function isReputableSourceUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (!host.includes('.') || host === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return false;
  }

  // Reject Goodreads quote aggregator pages while allowing authored book pages
  if (
    matchesDomainOrSubdomain(host, 'goodreads.com') &&
    parsed.pathname.toLowerCase().includes('/quotes')
  ) {
    return false;
  }

  for (const blocked of BLOCKED_QUOTE_FARM_HOSTS) {
    if (matchesDomainOrSubdomain(host, blocked)) {
      return false;
    }
  }

  return true;
}

export function validateCandidateSchema(
  candidate: Partial<CandidateQuote>
): VerificationResult {
  const author = candidate.author?.trim() ?? '';
  const authorRole = candidate.authorRole?.trim() ?? '';
  const quote = candidate.quote?.trim() ?? '';
  const meaning = candidate.meaning?.trim() ?? '';
  const application = candidate.application?.trim() ?? '';
  const mood = candidate.mood?.trim().toLowerCase() ?? '';
  const sourceUrl = candidate.sourceUrl?.trim() ?? '';

  if (
    author.length < 2 ||
    /^(unknown|anonymous|author unknown)$/i.test(author)
  ) {
    return { valid: false, reason: 'Missing or anonymous author' };
  }

  if (authorRole.length < 3) {
    return { valid: false, reason: 'Missing authorRole' };
  }

  if (quote.length < 15 || quote.length > 320) {
    return {
      valid: false,
      reason: `Quote length (${quote.length}) outside 15–320 char range`,
    };
  }

  if (meaning.length < 40) {
    return { valid: false, reason: 'Meaning is too brief' };
  }

  const appLines = application
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (appLines.length < 3) {
    return {
      valid: false,
      reason: 'Application must contain 3 concrete points',
    };
  }

  if (!ALLOWED_MOODS.has(mood)) {
    return { valid: false, reason: `Unsupported mood "${mood}"` };
  }

  if (!isReputableSourceUrl(sourceUrl)) {
    return {
      valid: false,
      reason: `Source URL is missing, non-HTTPS, or on blocked quote-farm list: ${sourceUrl}`,
    };
  }

  return { valid: true };
}

export async function verifySourceReachable(
  sourceUrl: string,
  fetchFn: FetchLike = globalThis.fetch
): Promise<boolean> {
  const host = new URL(sourceUrl).hostname.toLowerCase();
  const isHighTrust = HIGH_TRUST_BOT_SENSITIVE_HOSTS.some((d) =>
    matchesDomainOrSubdomain(host, d)
  );

  const requestInit: RequestInit = {
    method: 'HEAD',
    redirect: 'follow',
    headers: {
      'User-Agent': 'DailyWisdomVerifier/1.0 (+https://dailywisdom.app)',
    },
    signal: AbortSignal.timeout(7000),
  };

  try {
    let res = await fetchFn(sourceUrl, requestInit);
    if (res.status === 405 || res.status === 501) {
      res = await fetchFn(sourceUrl, { ...requestInit, method: 'GET' });
    }
    if (res.ok || (res.status >= 300 && res.status < 400)) {
      return true;
    }
    // Many reputable encyclopedias block automated HEAD/GET with 403/429
    if (isHighTrust && (res.status === 403 || res.status === 429)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Full authenticity gate for a researched quote:
 * 1. Validates required fields and reputable non-aggregator sourceUrl.
 * 2. Requires live Google Search grounding citations to be present.
 * 3. Confirms the cited sourceUrl is reachable over HTTPS.
 */
export async function verifyQuoteAuthenticity(
  candidate: Partial<CandidateQuote>,
  groundingUrls: readonly string[],
  fetchFn: FetchLike = globalThis.fetch
): Promise<VerificationResult> {
  const schemaCheck = validateCandidateSchema(candidate);
  if (!schemaCheck.valid) {
    return schemaCheck;
  }

  if (groundingUrls.length === 0) {
    return {
      valid: false,
      reason: 'No Google Search grounding sources returned for quote',
    };
  }

  const reachable = await verifySourceReachable(candidate.sourceUrl!, fetchFn);
  if (!reachable) {
    return {
      valid: false,
      reason: `Source URL is unreachable or returned error: ${candidate.sourceUrl}`,
    };
  }

  return { valid: true };
}

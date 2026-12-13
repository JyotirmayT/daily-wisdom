import { createHash } from 'node:crypto';
import { DeduplicationResult, DoNotRepeatEntry } from '../types.js';

/**
 * Normalizes quote text so minor punctuation, curly quotes, or spacing
 * differences still produce identical fingerprints.
 */
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeAuthor(author: string): string {
  return normalizeText(author)
    .replace(/^(dr|sir|swami|saint|st|mahatma|sri|lord|lady)\s+/i, '')
    .trim();
}

/**
 * Deterministic SHA-256 fingerprint combining normalized author + quote text.
 */
export function computeQuoteFingerprint(author: string, quote: string): string {
  const authorNorm = normalizeAuthor(author);
  const quoteNorm = normalizeText(quote);
  return createHash('sha256')
    .update(`${authorNorm}::${quoteNorm}`)
    .digest('hex');
}

function tokenize(normalized: string): Set<string> {
  return new Set(
    normalized
      .split(' ')
      .map((t) => t.trim())
      .filter((t) => t.length > 2)
  );
}

/**
 * Detects near-duplicate quotes (truncated versions, minor wording tweaks)
 * using substring containment and Jaccard token similarity.
 */
export function isNearDuplicateQuote(quoteA: string, quoteB: string): boolean {
  const normA = normalizeText(quoteA);
  const normB = normalizeText(quoteB);

  if (!normA || !normB) return false;
  if (normA === normB) return true;

  if (
    Math.min(normA.length, normB.length) >= 24 &&
    (normA.includes(normB) || normB.includes(normA))
  ) {
    return true;
  }

  const tokensA = tokenize(normA);
  const tokensB = tokenize(normB);
  if (tokensA.size < 4 || tokensB.size < 4) {
    return false;
  }

  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection++;
  }

  const union = tokensA.size + tokensB.size - intersection;
  const jaccard = union === 0 ? 0 : intersection / union;
  return jaccard >= 0.8;
}

/**
 * Checks a candidate quote against:
 * 1. All-time fingerprint hashes (author + normalized quote)
 * 2. Recent 90-day quotes (near-duplicate wording protection)
 * 3. Current day's already-accepted authors & quotes
 */
export function checkDuplicateCandidate(params: {
  author: string;
  quote: string;
  knownFingerprints: ReadonlySet<string>;
  recentEntries: readonly DoNotRepeatEntry[];
  acceptedToday: readonly DoNotRepeatEntry[];
}): DeduplicationResult {
  const { author, quote, knownFingerprints, recentEntries, acceptedToday } =
    params;
  const fingerprint = computeQuoteFingerprint(author, quote);

  if (knownFingerprints.has(fingerprint)) {
    return {
      isDuplicate: true,
      reason: 'Exact quote fingerprint already used previously',
      fingerprint,
    };
  }

  const candidateAuthorNorm = normalizeAuthor(author);
  for (const entry of acceptedToday) {
    if (normalizeAuthor(entry.author) === candidateAuthorNorm) {
      return {
        isDuplicate: true,
        reason: `Author "${author}" already selected in today's batch`,
        fingerprint,
      };
    }
    if (isNearDuplicateQuote(quote, entry.quote)) {
      return {
        isDuplicate: true,
        reason: 'Near-duplicate quote in today batch',
        fingerprint,
      };
    }
  }

  for (const entry of recentEntries) {
    if (isNearDuplicateQuote(quote, entry.quote)) {
      return {
        isDuplicate: true,
        reason: 'Near-duplicate quote within last 90 days',
        fingerprint,
      };
    }
  }

  return {
    isDuplicate: false,
    fingerprint,
  };
}

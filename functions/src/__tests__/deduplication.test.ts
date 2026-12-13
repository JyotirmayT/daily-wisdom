import { describe, expect, it } from 'vitest';
import { getThemesForDate } from '../config.js';
import {
  checkDuplicateCandidate,
  computeQuoteFingerprint,
  isNearDuplicateQuote,
  normalizeAuthor,
  normalizeText,
} from '../services/deduplication.js';

describe('deduplication', () => {
  it('produces identical fingerprints across punctuation, casing, and honorific variants', () => {
    const fpA = computeQuoteFingerprint(
      'Swami Vivekananda',
      '“Arise, awake, and stop not until the goal is reached.”'
    );
    const fpB = computeQuoteFingerprint(
      'vivekananda',
      'Arise, awake and stop not until the goal is reached!'
    );

    expect(fpA).toBe(fpB);
    expect(normalizeAuthor('Dr. A. P. J. Abdul Kalam')).toBe('a p j abdul kalam');
    expect(normalizeText('Mind—not events—gives strength.')).toBe(
      'mind not events gives strength'
    );
  });

  it('detects near-duplicate quotes via substring and token overlap', () => {
    const full =
      'You have power over your mind not outside events realize this and you will find strength.';
    const truncated =
      'You have power over your mind not outside events realize this';
    const distinct =
      'Happiness depends upon ourselves and the habits we cultivate each morning.';

    expect(isNearDuplicateQuote(full, truncated)).toBe(true);
    expect(isNearDuplicateQuote(full, distinct)).toBe(false);
  });

  it('rejects all-time fingerprint matches, 90-day near duplicates, and same-day author collisions', () => {
    const existingQuote =
      'Arise, awake, and stop not until the goal is reached.';
    const existingFp = computeQuoteFingerprint('Swami Vivekananda', existingQuote);
    const knownFingerprints = new Set([existingFp]);

    const exactHit = checkDuplicateCandidate({
      author: 'Swami Vivekananda',
      quote: existingQuote,
      knownFingerprints,
      recentEntries: [],
      acceptedToday: [],
    });
    expect(exactHit.isDuplicate).toBe(true);
    expect(exactHit.reason).toContain('fingerprint');

    const recentNearHit = checkDuplicateCandidate({
      author: 'Marcus Aurelius',
      quote:
        'You have power over your mind, not outside events; realize this and find strength.',
      knownFingerprints,
      recentEntries: [
        {
          author: 'Marcus Aurelius',
          quote:
            'You have power over your mind - not outside events. Realize this, and you will find strength.',
        },
      ],
      acceptedToday: [],
    });
    expect(recentNearHit.isDuplicate).toBe(true);
    expect(recentNearHit.reason).toContain('90 days');

    const sameDayAuthorHit = checkDuplicateCandidate({
      author: 'Maya Angelou',
      quote: 'Nothing will work unless you do.',
      knownFingerprints,
      recentEntries: [],
      acceptedToday: [
        {
          author: 'Maya Angelou',
          quote:
            'People will never forget how you made them feel.',
        },
      ],
    });
    expect(sameDayAuthorHit.isDuplicate).toBe(true);
    expect(sameDayAuthorHit.reason).toContain('already selected');

    const fresh = checkDuplicateCandidate({
      author: 'Rabindranath Tagore',
      quote: 'Let your life lightly dance on the edges of Time like dew on the tip of a leaf.',
      knownFingerprints,
      recentEntries: [],
      acceptedToday: [
        {
          author: 'Maya Angelou',
          quote: 'People will never forget how you made them feel.',
        },
      ],
    });
    expect(fresh.isDuplicate).toBe(false);
  });
});

describe('theme rotation', () => {
  it('enforces one quote per core category on weekdays and varies on weekends', () => {
    // 2026-12-14 is Monday
    expect(getThemesForDate('2026-12-14')).toEqual([
      'life',
      'purpose',
      'relationships',
      'health',
      'money',
    ]);

    // 2026-12-12 is Saturday
    const saturday = getThemesForDate('2026-12-12');
    expect(saturday).toHaveLength(5);
    expect(new Set(saturday).size).toBe(5);
    expect(
      saturday.some((t) =>
        ['courage', 'discipline', 'gratitude', 'mindset', 'wisdom'].includes(t)
      )
    ).toBe(true);
  });
});

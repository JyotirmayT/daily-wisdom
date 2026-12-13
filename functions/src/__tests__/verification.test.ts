import { describe, expect, it } from 'vitest';
import { CandidateQuote } from '../types.js';
import {
  extractGroundingUrls,
  FetchLike,
  isReputableSourceUrl,
  validateCandidateSchema,
  verifyQuoteAuthenticity,
} from '../services/verification.js';

const VALID_CANDIDATE: CandidateQuote = {
  author: 'Marcus Aurelius',
  authorRole: 'Roman Emperor & Stoic Philosopher',
  quote:
    'You have power over your mind—not outside events. Realize this, and you will find strength.',
  meaning:
    'External circumstances sit outside your direct command, while your inner judgment remains yours. Calm strength comes from investing energy in your response.',
  application:
    '1. Pause for ten seconds before reacting to today’s first disruption.\n2. Separate what you control from what you cannot.\n3. Replace one complaint with a concrete next action.',
  mood: 'calm',
  sourceUrl: 'https://en.wikiquote.org/wiki/Marcus_Aurelius',
};

describe('verification', () => {
  it('accepts reputable HTTPS sources and rejects quote-farm or insecure URLs', () => {
    expect(
      isReputableSourceUrl('https://en.wikiquote.org/wiki/Marcus_Aurelius')
    ).toBe(true);
    expect(
      isReputableSourceUrl('https://www.britannica.com/biography/Rabindranath-Tagore')
    ).toBe(true);

    expect(
      isReputableSourceUrl('http://en.wikiquote.org/wiki/Marcus_Aurelius')
    ).toBe(false);
    expect(
      isReputableSourceUrl('https://www.brainyquote.com/quotes/marcus_aurelius_1')
    ).toBe(false);
    expect(
      isReputableSourceUrl('https://www.azquotes.com/quote/12345')
    ).toBe(false);
    expect(
      isReputableSourceUrl('https://www.goodreads.com/quotes/12345')
    ).toBe(false);
    expect(isReputableSourceUrl('https://localhost/quote')).toBe(false);
  });

  it('validates schema fields including 3 concrete application points', () => {
    expect(validateCandidateSchema(VALID_CANDIDATE).valid).toBe(true);

    expect(
      validateCandidateSchema({ ...VALID_CANDIDATE, author: 'Unknown' }).valid
    ).toBe(false);
    expect(
      validateCandidateSchema({
        ...VALID_CANDIDATE,
        application: '1. Only one line.',
      }).valid
    ).toBe(false);
    expect(
      validateCandidateSchema({ ...VALID_CANDIDATE, mood: 'chaos' }).valid
    ).toBe(false);
  });

  it('extracts unique grounding URLs from Gemini groundingMetadata', () => {
    const urls = extractGroundingUrls({
      groundingChunks: [
        { web: { uri: 'https://en.wikiquote.org/wiki/Marcus_Aurelius' } },
        { web: { uri: 'https://en.wikiquote.org/wiki/Marcus_Aurelius' } },
        { web: { uri: 'https://www.britannica.com/biography/Marcus-Aurelius' } },
      ],
    });
    expect(urls).toEqual([
      'https://en.wikiquote.org/wiki/Marcus_Aurelius',
      'https://www.britannica.com/biography/Marcus-Aurelius',
    ]);
  });

  it('rejects ungrounded or unreachable quotes and accepts verified reachable sources', async () => {
    const okFetch: FetchLike = async () => ({ ok: true, status: 200 });
    const notFoundFetch: FetchLike = async () => ({ ok: false, status: 404 });

    const missingGrounding = await verifyQuoteAuthenticity(
      VALID_CANDIDATE,
      [],
      okFetch
    );
    expect(missingGrounding.valid).toBe(false);
    expect(missingGrounding.reason).toContain('grounding');

    const unreachable = await verifyQuoteAuthenticity(
      VALID_CANDIDATE,
      ['https://en.wikiquote.org/wiki/Marcus_Aurelius'],
      notFoundFetch
    );
    expect(unreachable.valid).toBe(false);
    expect(unreachable.reason).toContain('unreachable');

    const verified = await verifyQuoteAuthenticity(
      VALID_CANDIDATE,
      ['https://en.wikiquote.org/wiki/Marcus_Aurelius'],
      okFetch
    );
    expect(verified.valid).toBe(true);
  });

  it('handles HEAD 405 by retrying with GET and allows bot-blocked 403 on high-trust encyclopedias', async () => {
    const head405Get200: FetchLike = async (_url, init) => {
      if (init?.method === 'HEAD') {
        return { ok: false, status: 405 };
      }
      return { ok: true, status: 200 };
    };

    const res1 = await verifyQuoteAuthenticity(
      VALID_CANDIDATE,
      ['https://en.wikiquote.org/wiki/Marcus_Aurelius'],
      head405Get200
    );
    expect(res1.valid).toBe(true);

    const botBlocked403: FetchLike = async () => ({ ok: false, status: 403 });
    const resHighTrust = await verifyQuoteAuthenticity(
      {
        ...VALID_CANDIDATE,
        sourceUrl: 'https://www.britannica.com/biography/Marcus-Aurelius',
      },
      ['https://www.britannica.com/biography/Marcus-Aurelius'],
      botBlocked403
    );
    expect(resHighTrust.valid).toBe(true);

    const resUnknown403 = await verifyQuoteAuthenticity(
      {
        ...VALID_CANDIDATE,
        sourceUrl: 'https://random-personal-blog.example.org/post',
      },
      ['https://random-personal-blog.example.org/post'],
      botBlocked403
    );
    expect(resUnknown403.valid).toBe(false);
  });
});

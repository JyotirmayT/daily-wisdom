import { describe, expect, it } from 'vitest';
import {
  quoteMatchesExtract,
  verifyQuoteOnWikiquote,
} from '../services/wikiquoteVerify.js';

describe('wikiquoteVerify', () => {
  it('matches exact and lightly punctuated quotes inside a Wikiquote extract', () => {
    const extract =
      '== Meditations ==\nYou have power over your mind - not outside events. Realize this, and you will find strength.';

    expect(
      quoteMatchesExtract(
        'You have power over your mind—not outside events. Realize this, and you will find strength.',
        extract
      )
    ).toBe(true);

    expect(
      quoteMatchesExtract(
        'Be the change you wish to see on the internet today.',
        extract
      )
    ).toBe(false);
  });

  it('verifies quote via MediaWiki API and returns canonical Wikiquote URL', async () => {
    const mockFetch = (async () =>
      new Response(
        JSON.stringify({
          query: {
            pages: {
              '123': {
                pageid: 123,
                title: 'Swami Vivekananda',
                fullurl: 'https://en.wikiquote.org/wiki/Swami_Vivekananda',
                extract:
                  'Arise, awake, and stop not until the goal is reached.',
              },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof globalThis.fetch;

    const ok = await verifyQuoteOnWikiquote(
      'Swami Vivekananda',
      'Arise, awake, and stop not until the goal is reached.',
      mockFetch
    );
    expect(ok.verified).toBe(true);
    expect(ok.sourceUrl).toBe('https://en.wikiquote.org/wiki/Swami_Vivekananda');

    const bad = await verifyQuoteOnWikiquote(
      'Swami Vivekananda',
      'Totally fabricated sentence about spreadsheets and quarterly metrics.',
      mockFetch
    );
    expect(bad.verified).toBe(false);
    expect(bad.sourceUrl).toBeNull();
  });
});

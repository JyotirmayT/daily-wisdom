import { describe, expect, it } from 'vitest';
import {
  buildBackgroundPrompt,
  fetchUnsplashFallback,
  isExpiredBackgroundPath,
} from '../services/imageGenerator.js';
import { CandidateQuote } from '../types.js';

const SAMPLE_QUOTE: CandidateQuote = {
  author: 'Swami Vivekananda',
  authorRole: 'Indian Philosopher & Spiritual Leader',
  quote: 'Arise, awake, and stop not until the goal is reached.',
  meaning: 'Purpose requires steady persistence beyond initial inspiration.',
  application:
    '1. Define one clear outcome.\n2. Work distraction-free for 45 minutes.\n3. Take the next small step.',
  mood: 'energetic',
  sourceUrl: 'https://en.wikiquote.org/wiki/Swami_Vivekananda',
};

describe('imageGenerator', () => {
  it('builds mood-matched prompt with no text, no faces, and center space', () => {
    const prompt = buildBackgroundPrompt(SAMPLE_QUOTE);
    const lower = prompt.toLowerCase();

    expect(lower).toContain('9:16');
    expect(lower).toContain('no text');
    expect(lower).toContain('no faces');
    expect(lower).toContain('negative space at the center');
  });

  it('correctly identifies backgrounds older than the 7-day retention cutoff', () => {
    const cutoff = '2026-12-05';
    expect(
      isExpiredBackgroundPath('backgrounds/2026-12-04/2026-12-04-life-0.jpg', cutoff)
    ).toBe(true);
    expect(
      isExpiredBackgroundPath('backgrounds/2026-12-05/2026-12-05-life-0.jpg', cutoff)
    ).toBe(false);
    expect(
      isExpiredBackgroundPath('backgrounds/2026-12-12/2026-12-12-life-0.jpg', cutoff)
    ).toBe(false);
    expect(isExpiredBackgroundPath('other/2020-01-01/file.jpg', cutoff)).toBe(false);
  });

  it('returns Unsplash photo with attribution on fallback and handles empty/error safely', async () => {
    const mockFetch = (async (url: string) => {
      if (url.includes('/search/photos')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                urls: { regular: 'https://images.unsplash.com/photo-123?w=1080' },
                user: { name: 'Aarav Mehta' },
                links: {
                  download_location: 'https://api.unsplash.com/photos/123/download',
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 200 });
    }) as typeof globalThis.fetch;

    const result = await fetchUnsplashFallback(
      'calm',
      'test_unsplash_key',
      '2026-12-12-life-0',
      mockFetch
    );
    expect(result.imageUrl).toBe('https://images.unsplash.com/photo-123?w=1080');
    expect(result.imageCredit).toBe('Photo by Aarav Mehta on Unsplash');

    const emptyKey = await fetchUnsplashFallback(
      'calm',
      '',
      '2026-12-12-life-0',
      mockFetch
    );
    expect(emptyKey).toEqual({ imageUrl: '', imageCredit: null });
  });
});

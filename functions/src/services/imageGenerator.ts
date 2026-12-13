import { GoogleGenAI, PersonGeneration } from '@google/genai';
import { getDownloadURL, getStorage } from 'firebase-admin/storage';
import * as logger from 'firebase-functions/logger';
import {
  IMAGE_RETENTION_DAYS,
  IMAGEN_FALLBACK_MODEL,
  IMAGEN_PRIMARY_MODEL,
  shiftDateString,
} from '../config.js';
import { CandidateQuote } from '../types.js';

export interface ResolvedBackground {
  imageUrl: string;
  imageCredit: string | null;
}

export interface ResolveBackgroundOptions {
  ai: GoogleGenAI;
  unsplashAccessKey?: string;
  quote: CandidateQuote;
  date: string;
  slotId: string;
}

const MOOD_VISUAL_PROMPTS: Record<string, string> = {
  calm: 'misty twilight mountain lake, soft indigo and slate tones, tranquil still water, minimal horizon',
  serene: 'dawn fog over quiet pine hills, pastel silver-blue sky, soft diffused morning light',
  reflective: 'deep dusk ocean horizon, muted twilight violet and charcoal clouds, quiet minimal expanse',
  energetic: 'warm golden hour sunlight breaking across distant canyon ridges, amber and terracotta haze',
  grounded: 'ancient mossy forest canopy in gentle morning mist, deep emerald and earthy stone tones',
  hopeful: 'soft sunrise glow above serene clouds, warm champagne gold and pale dawn blue sky',
  disciplined: 'monolithic minimalist desert dunes at dawn, clean geometric light and shadow, muted slate',
  warm: 'gentle sunset over calm coastal waves, soft apricot, rosewood, and warm amber reflections',
};

const MOOD_UNSPLASH_QUERIES: Record<string, string> = {
  calm: 'calm misty lake twilight minimal landscape',
  serene: 'serene morning fog mountains minimal',
  reflective: 'twilight ocean horizon minimal atmospheric',
  energetic: 'golden sunrise mountain ridge warm light',
  grounded: 'peaceful forest mist nature minimal',
  hopeful: 'soft sunrise sky clouds minimal',
  disciplined: 'minimalist desert dunes shadow dawn',
  warm: 'warm sunset calm ocean waves minimal',
};

export function buildBackgroundPrompt(quote: CandidateQuote): string {
  const moodKey = quote.mood.trim().toLowerCase();
  const moodVisual =
    MOOD_VISUAL_PROMPTS[moodKey] ??
    'serene minimal twilight landscape, soft atmospheric depth, muted natural colors';

  return [
    `Vertical 9:16 fine-art minimal background: ${moodVisual}.`,
    'Soft blurred atmospheric negative space at the center suitable for reading overlaid typography.',
    'Abstract or natural landscape only.',
    'Strictly no text, no letters, no words, no typography, no watermarks, no faces, no people, no human figures.',
  ].join(' ');
}

export function isExpiredBackgroundPath(
  objectPath: string,
  cutoffDate: string
): boolean {
  const match = /^backgrounds\/(\d{4}-\d{2}-\d{2})\//.exec(objectPath);
  if (!match) return false;
  return match[1] < cutoffDate;
}

async function generateImageBytes(
  ai: GoogleGenAI,
  prompt: string
): Promise<Buffer> {
  const models = [IMAGEN_PRIMARY_MODEL, IMAGEN_FALLBACK_MODEL];
  let lastError: unknown;

  for (const model of models) {
    try {
      const response = await ai.models.generateImages({
        model,
        prompt,
        config: {
          numberOfImages: 1,
          aspectRatio: '9:16',
          outputMimeType: 'image/jpeg',
          outputCompressionQuality: 85,
          personGeneration: PersonGeneration.DONT_ALLOW,
        },
      });

      const base64 = response.generatedImages?.[0]?.image?.imageBytes;
      if (base64) {
        return Buffer.from(base64, 'base64');
      }
      lastError = new Error(`Model ${model} returned empty imageBytes`);
    } catch (err) {
      lastError = err;
      logger.warn('Imagen generation attempt failed', {
        model,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('AI image generation failed across all Imagen models');
}

async function uploadBackgroundToStorage(
  buffer: Buffer,
  date: string,
  slotId: string
): Promise<string> {
  const bucket = getStorage().bucket();
  const objectPath = `backgrounds/${date}/${slotId}.jpg`;
  const file = bucket.file(objectPath);

  await file.save(buffer, {
    resumable: false,
    metadata: {
      contentType: 'image/jpeg',
      cacheControl: 'public, max-age=604800',
    },
  });

  return getDownloadURL(file);
}

interface UnsplashSearchResponse {
  results?: Array<{
    urls?: {
      regular?: string;
      raw?: string;
    };
    user?: {
      name?: string;
    };
    links?: {
      download_location?: string;
    };
  }>;
}

export async function fetchUnsplashFallback(
  mood: string,
  accessKey: string,
  slotId: string,
  fetchFn: typeof globalThis.fetch = globalThis.fetch
): Promise<ResolvedBackground> {
  const trimmedKey = accessKey.trim();
  if (!trimmedKey) {
    return { imageUrl: '', imageCredit: null };
  }

  const moodKey = mood.trim().toLowerCase();
  const query = MOOD_UNSPLASH_QUERIES[moodKey] ?? 'calm minimal nature landscape';
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
    query
  )}&orientation=portrait&per_page=10&content_filter=high`;

  try {
    const res = await fetchFn(url, {
      headers: {
        Authorization: `Client-ID ${trimmedKey}`,
        'Accept-Version': 'v1',
      },
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) {
      logger.warn('Unsplash fallback returned non-OK status', {
        status: res.status,
      });
      return { imageUrl: '', imageCredit: null };
    }

    const data = (await res.json()) as UnsplashSearchResponse;
    const results = data.results ?? [];
    if (results.length === 0) {
      return { imageUrl: '', imageCredit: null };
    }

    // Deterministic index spread across the 5 daily slots
    const hashSum = slotId
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const chosen = results[hashSum % results.length];

    const imageUrl =
      chosen.urls?.regular ??
      (chosen.urls?.raw ? `${chosen.urls.raw}&w=1080&q=80&fit=crop` : '');
    if (!imageUrl) {
      return { imageUrl: '', imageCredit: null };
    }

    const photographer = chosen.user?.name?.trim();
    const imageCredit = photographer
      ? `Photo by ${photographer} on Unsplash`
      : 'Photo on Unsplash';

    // Best-effort Unsplash download attribution ping per API guidelines
    const downloadLocation = chosen.links?.download_location;
    if (downloadLocation) {
      fetchFn(downloadLocation, {
        headers: {
          Authorization: `Client-ID ${trimmedKey}`,
          'Accept-Version': 'v1',
        },
      }).catch(() => {});
    }

    return { imageUrl, imageCredit };
  } catch (err) {
    logger.warn('Unsplash fallback request failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    return { imageUrl: '', imageCredit: null };
  }
}

/**
 * Generates an AI mood background via Imagen and stores it in Cloud Storage.
 * Falls back to Unsplash mood photography (with attribution) if AI generation fails.
 */
export async function resolveQuoteBackground(
  options: ResolveBackgroundOptions
): Promise<ResolvedBackground> {
  const { ai, unsplashAccessKey = '', quote, date, slotId } = options;

  try {
    const prompt = buildBackgroundPrompt(quote);
    const buffer = await generateImageBytes(ai, prompt);
    const imageUrl = await uploadBackgroundToStorage(buffer, date, slotId);
    return {
      imageUrl,
      imageCredit: null,
    };
  } catch (err) {
    logger.warn('AI background generation failed; falling back to Unsplash', {
      slotId,
      mood: quote.mood,
      error: err instanceof Error ? err.message : String(err),
    });

    return fetchUnsplashFallback(quote.mood, unsplashAccessKey, slotId);
  }
}

/**
 * Deletes Cloud Storage background images older than 7 days (`IMAGE_RETENTION_DAYS`).
 */
export async function cleanupExpiredBackgrounds(
  referenceDate: string
): Promise<number> {
  const cutoffDate = shiftDateString(referenceDate, -IMAGE_RETENTION_DAYS);
  const bucket = getStorage().bucket();
  const [files] = await bucket.getFiles({ prefix: 'backgrounds/' });

  const expiredFiles = files.filter((f) =>
    isExpiredBackgroundPath(f.name, cutoffDate)
  );

  if (expiredFiles.length === 0) {
    return 0;
  }

  const results = await Promise.allSettled(
    expiredFiles.map((file) => file.delete({ ignoreNotFound: true }))
  );

  const deletedCount = results.filter((r) => r.status === 'fulfilled').length;
  logger.info('Cleaned up expired Cloud Storage backgrounds', {
    cutoffDate,
    deletedCount,
    attempted: expiredFiles.length,
  });

  return deletedCount;
}

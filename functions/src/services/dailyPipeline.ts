import { GoogleGenAI } from '@google/genai';
import * as logger from 'firebase-functions/logger';
import { getThemesForDate } from '../config.js';
import {
  DailyQuotesDocument,
  DoNotRepeatEntry,
  QuoteFingerprintRecord,
  QuoteRecord,
} from '../types.js';
import { normalizeAuthor, normalizeText } from './deduplication.js';
import {
  getDailyBatch,
  getKnownFingerprints,
  getRecentHistory,
  logGenerationEvent,
  saveDailyBatchAndFingerprints,
} from './firestoreRepo.js';
import {
  cleanupExpiredBackgrounds,
  resolveQuoteBackground,
} from './imageGenerator.js';
import { lookupAuthorPortraitUrl } from './portraitLookup.js';
import { researchVerifiedQuoteSlot } from './quoteResearch.js';

export interface GenerateDailyOptions {
  geminiApiKey: string;
  unsplashAccessKey?: string;
  force?: boolean;
}

export async function runDailyQuoteGeneration(
  targetDate: string,
  options: GenerateDailyOptions
): Promise<DailyQuotesDocument> {
  const { geminiApiKey, unsplashAccessKey = '', force = false } = options;

  if (!force) {
    const existing = await getDailyBatch(targetDate);
    if (existing && existing.status === 'ready' && existing.quotes.length === 5) {
      logger.info('Daily quotes already exist for date, skipping generation', {
        targetDate,
      });
      return existing;
    }
  }

  const startMs = Date.now();
  let completedSlots = 0;

  try {
    const ai = new GoogleGenAI({ apiKey: geminiApiKey });
    const themes = getThemesForDate(targetDate);

    const [knownFingerprints, recentEntries] = await Promise.all([
      getKnownFingerprints(),
      getRecentHistory(targetDate),
    ]);

    const acceptedToday: DoNotRepeatEntry[] = [];
    const quotes: QuoteRecord[] = [];
    const fingerprints: QuoteFingerprintRecord[] = [];

    for (let i = 0; i < themes.length; i++) {
      const theme = themes[i];
      const researched = await researchVerifiedQuoteSlot({
        ai,
        date: targetDate,
        theme,
        slotIndex: i,
        knownFingerprints,
        recentEntries,
        acceptedToday,
      });

      knownFingerprints.add(researched.fingerprint);
      acceptedToday.push({
        author: researched.candidate.author,
        quote: researched.candidate.quote,
      });

      const slotId = `${targetDate}-${theme}-${i}`;
      const [authorImageUrl, bg] = await Promise.all([
        lookupAuthorPortraitUrl(researched.candidate.author),
        resolveQuoteBackground({
          ai,
          unsplashAccessKey,
          quote: researched.candidate,
          date: targetDate,
          slotId,
        }),
      ]);

      quotes.push({
        id: slotId,
        date: targetDate,
        theme,
        author: researched.candidate.author,
        authorRole: researched.candidate.authorRole,
        authorImageUrl,
        quote: researched.candidate.quote,
        meaning: researched.candidate.meaning,
        application: researched.candidate.application,
        mood: researched.candidate.mood,
        imageUrl: bg.imageUrl,
        imageCredit: bg.imageCredit,
        sourceUrl: researched.candidate.sourceUrl,
      });

      fingerprints.push({
        hash: researched.fingerprint,
        author: researched.candidate.author,
        authorNormalized: normalizeAuthor(researched.candidate.author),
        quoteNormalized: normalizeText(researched.candidate.quote),
        quoteSnippet: researched.candidate.quote.slice(0, 120),
        date: targetDate,
        createdAt: new Date().toISOString(),
      });

      completedSlots++;
    }

    const saved = await saveDailyBatchAndFingerprints({
      date: targetDate,
      quotes,
      fingerprints,
    });

    await cleanupExpiredBackgrounds(targetDate).catch((cleanupErr) => {
      logger.warn('Background cleanup failed (non-fatal)', {
        error: String(cleanupErr),
      });
    });

    await logGenerationEvent({
      date: targetDate,
      status: 'success',
      attempts: completedSlots,
    });

    logger.info('Daily quotes generated successfully', {
      targetDate,
      count: saved.quotes.length,
      durationMs: Date.now() - startMs,
    });

    return saved;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    logger.error('Daily quote generation failed', {
      targetDate,
      completedSlots,
      error: errorMessage,
    });

    await logGenerationEvent({
      date: targetDate,
      status: 'failed',
      error: errorMessage,
      attempts: completedSlots,
    }).catch(() => {});

    throw err;
  }
}

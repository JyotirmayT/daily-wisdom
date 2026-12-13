import { timingSafeEqual } from 'node:crypto';
import { onRequest } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import {
  GEMINI_API_KEY,
  MANUAL_TRIGGER_SECRET,
  REGION,
  UNSPLASH_ACCESS_KEY,
  getTodayISTDateString,
} from '../config.js';
import { runDailyQuoteGeneration } from '../services/dailyPipeline.js';

function isAuthorized(authHeader: string | undefined, secret: string): boolean {
  if (!authHeader || !secret) return false;
  const prefix = 'Bearer ';
  if (!authHeader.startsWith(prefix)) return false;

  const provided = Buffer.from(authHeader.slice(prefix.length).trim());
  const expected = Buffer.from(secret.trim());
  if (provided.length !== expected.length) return false;

  return timingSafeEqual(provided, expected);
}

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Manual test endpoint to trigger today's quote generation on demand.
 * Requires `Authorization: Bearer <MANUAL_TRIGGER_SECRET>`.
 * Optional query params: `?date=YYYY-MM-DD&force=true`
 */
export const generateTodayNow = onRequest(
  {
    region: REGION,
    timeoutSeconds: 300,
    memory: '512MiB',
    secrets: [GEMINI_API_KEY, UNSPLASH_ACCESS_KEY, MANUAL_TRIGGER_SECRET],
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed. Use POST.' });
      return;
    }

    if (!isAuthorized(req.headers.authorization, MANUAL_TRIGGER_SECRET.value())) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const rawDate = typeof req.query.date === 'string' ? req.query.date : '';
    const targetDate = rawDate || getTodayISTDateString();

    if (!isValidDateString(targetDate)) {
      res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
      return;
    }

    const force = req.query.force === 'true';

    try {
      logger.info('Manual generateTodayNow triggered', { targetDate, force });
      const result = await runDailyQuoteGeneration(targetDate, {
        geminiApiKey: GEMINI_API_KEY.value(),
        unsplashAccessKey: UNSPLASH_ACCESS_KEY.value(),
        force,
      });

      res.status(200).json({
        ok: true,
        date: result.date,
        count: result.quotes.length,
        quotes: result.quotes,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ ok: false, error: message });
    }
  }
);

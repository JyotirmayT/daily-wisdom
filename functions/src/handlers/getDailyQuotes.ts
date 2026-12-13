import { onRequest } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { REGION, getTodayISTDateString } from '../config.js';
import {
  getDailyBatch,
  getLatestFallbackBatch,
} from '../services/firestoreRepo.js';

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Public read endpoint consumed once per day by the Daily Wisdom mobile app.
 * Optional query param: `?date=YYYY-MM-DD` (defaults to today in Asia/Kolkata).
 * If today's quotes failed to generate, serves the most recent prior batch
 * marked `isFallbackFromYesterday: true` and logs an error alert.
 */
export const getDailyQuotes = onRequest(
  {
    region: REGION,
    cors: true,
  },
  async (req, res) => {
    if (req.method !== 'GET') {
      res.status(405).json({ error: 'Method not allowed. Use GET.' });
      return;
    }

    const rawDate = typeof req.query.date === 'string' ? req.query.date : '';
    const requestedDate = rawDate || getTodayISTDateString();

    if (!isValidDateString(requestedDate)) {
      res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
      return;
    }

    try {
      const todayBatch = await getDailyBatch(requestedDate);
      if (todayBatch && todayBatch.quotes.length > 0) {
        res.set('Cache-Control', 'public, max-age=300');
        res.status(200).json({
          date: todayBatch.date,
          isFallbackFromYesterday: false,
          quotes: todayBatch.quotes,
        });
        return;
      }

      const fallback = await getLatestFallbackBatch(requestedDate);
      if (fallback && fallback.quotes.length > 0) {
        logger.error('Daily quotes missing for date; serving fallback batch', {
          requestedDate,
          fallbackDate: fallback.date,
        });

        res.set('Cache-Control', 'no-store');
        res.status(200).json({
          date: fallback.date,
          isFallbackFromYesterday: true,
          quotes: fallback.quotes,
        });
        return;
      }

      logger.error('No daily quotes or fallback batch available', {
        requestedDate,
      });
      res.status(503).json({
        error: 'Daily quotes are not yet available. Please try again shortly.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error('Failed to read daily quotes', { requestedDate, error: message });
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

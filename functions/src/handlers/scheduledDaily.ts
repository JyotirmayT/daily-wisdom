import { onSchedule } from 'firebase-functions/v2/scheduler';
import * as logger from 'firebase-functions/logger';
import {
  GEMINI_API_KEY,
  IST_TIMEZONE,
  REGION,
  UNSPLASH_ACCESS_KEY,
  getTodayISTDateString,
} from '../config.js';
import { runDailyQuoteGeneration } from '../services/dailyPipeline.js';

export const scheduledDailyQuotes = onSchedule(
  {
    schedule: '5 0 * * *',
    timeZone: IST_TIMEZONE,
    region: REGION,
    timeoutSeconds: 300,
    memory: '512MiB',
    secrets: [GEMINI_API_KEY, UNSPLASH_ACCESS_KEY],
  },
  async (event) => {
    const targetDate = getTodayISTDateString();
    logger.info('Starting scheduled daily quote generation', {
      targetDate,
      scheduleTime: event.scheduleTime,
    });

    await runDailyQuoteGeneration(targetDate, {
      geminiApiKey: GEMINI_API_KEY.value(),
      unsplashAccessKey: UNSPLASH_ACCESS_KEY.value(),
    });
  }
);

import { defineSecret } from 'firebase-functions/params';
import { CoreTheme, QuoteTheme } from './types.js';

export const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
export const UNSPLASH_ACCESS_KEY = defineSecret('UNSPLASH_ACCESS_KEY');
export const MANUAL_TRIGGER_SECRET = defineSecret('MANUAL_TRIGGER_SECRET');

export const REGION = 'asia-south1';
export const IST_TIMEZONE = 'Asia/Kolkata';

export const QUOTES_PER_DAY = 5;
export const HISTORY_LOOKBACK_DAYS = 90;
export const IMAGE_RETENTION_DAYS = 7;
export const MAX_SLOT_ATTEMPTS = 6;

export const GEMINI_RESEARCH_MODEL = 'gemini-3.5-flash-lite';
export const IMAGEN_PRIMARY_MODEL = 'imagen-4.0-generate-001';
export const IMAGEN_FALLBACK_MODEL = 'imagen-3.0-generate-002';

export const CORE_WEEKDAY_THEMES: readonly CoreTheme[] = [
  'life',
  'purpose',
  'relationships',
  'health',
  'money',
];

export const WEEKEND_EXTRA_THEMES: readonly QuoteTheme[] = [
  'courage',
  'discipline',
  'gratitude',
  'mindset',
  'wisdom',
];

/**
 * Returns the 5 themes for a given YYYY-MM-DD date.
 * - Monday through Friday: strictly one each of life, purpose, relationships, health, money.
 * - Saturday and Sunday: retains 3 core themes and rotates 2 weekend bonus themes.
 */
export function getThemesForDate(dateStr: string): QuoteTheme[] {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = utcDate.getUTCDay(); // 0 = Sun, 6 = Sat

  if (dayOfWeek >= 1 && dayOfWeek <= 5) {
    return [...CORE_WEEKDAY_THEMES];
  }

  const dayIndex = Math.floor(utcDate.getTime() / 86_400_000);
  const extraA = WEEKEND_EXTRA_THEMES[dayIndex % WEEKEND_EXTRA_THEMES.length];
  const extraB =
    WEEKEND_EXTRA_THEMES[(dayIndex + 2) % WEEKEND_EXTRA_THEMES.length];

  if (dayOfWeek === 6) {
    return ['life', 'purpose', extraA, 'relationships', extraB];
  }

  return ['health', extraA, 'money', 'purpose', extraB];
}

/**
 * Returns the current date string (YYYY-MM-DD) in Asia/Kolkata timezone.
 */
export function getTodayISTDateString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

/**
 * Subtracts N calendar days from a YYYY-MM-DD string.
 */
export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

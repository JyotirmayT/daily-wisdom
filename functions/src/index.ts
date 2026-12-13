import { initializeApp } from 'firebase-admin/app';

initializeApp();

export { scheduledDailyQuotes } from './handlers/scheduledDaily.js';
export { generateTodayNow } from './handlers/manualTrigger.js';
export { getDailyQuotes } from './handlers/getDailyQuotes.js';

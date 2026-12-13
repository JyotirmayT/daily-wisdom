import { getFirestore } from 'firebase-admin/firestore';
import { HISTORY_LOOKBACK_DAYS, shiftDateString } from '../config.js';
import {
  DailyQuotesDocument,
  DoNotRepeatEntry,
  GenerationLogRecord,
  QuoteFingerprintRecord,
  QuoteRecord,
} from '../types.js';

const DAILY_QUOTES_COLLECTION = 'daily_quotes';
const FINGERPRINTS_COLLECTION = 'quote_fingerprints';
const GENERATION_LOGS_COLLECTION = 'generation_logs';

export async function getDailyBatch(
  dateStr: string
): Promise<DailyQuotesDocument | null> {
  const db = getFirestore();
  const snap = await db.collection(DAILY_QUOTES_COLLECTION).doc(dateStr).get();
  if (!snap.exists) return null;
  return snap.data() as DailyQuotesDocument;
}

/**
 * Looks back up to 3 previous days when today's set is unavailable.
 */
export async function getLatestFallbackBatch(
  requestedDate: string
): Promise<DailyQuotesDocument | null> {
  const db = getFirestore();
  const snapshot = await db
    .collection(DAILY_QUOTES_COLLECTION)
    .where('status', '==', 'ready')
    .where('date', '<', requestedDate)
    .orderBy('date', 'desc')
    .limit(1)
    .get();

  if (snapshot.empty) {
    return null;
  }

  return snapshot.docs[0].data() as DailyQuotesDocument;
}

/**
 * Loads the last 90 days of used quotes to instruct Gemini not to repeat them
 * and to guard against near-duplicates in code.
 */
export async function getRecentHistory(
  referenceDate: string
): Promise<DoNotRepeatEntry[]> {
  const db = getFirestore();
  const cutoffDate = shiftDateString(referenceDate, -HISTORY_LOOKBACK_DAYS);

  const snapshot = await db
    .collection(DAILY_QUOTES_COLLECTION)
    .where('date', '>=', cutoffDate)
    .where('date', '<', referenceDate)
    .orderBy('date', 'desc')
    .get();

  const entries: DoNotRepeatEntry[] = [];
  for (const doc of snapshot.docs) {
    const data = doc.data() as DailyQuotesDocument;
    for (const q of data.quotes ?? []) {
      entries.push({ author: q.author, quote: q.quote });
    }
  }
  return entries;
}

/**
 * Loads all lightweight SHA-256 quote fingerprints ever persisted.
 */
export async function getKnownFingerprints(): Promise<Set<string>> {
  const db = getFirestore();
  const snapshot = await db
    .collection(FINGERPRINTS_COLLECTION)
    .select()
    .get();

  const hashes = new Set<string>();
  for (const doc of snapshot.docs) {
    hashes.add(doc.id);
  }
  return hashes;
}

export async function saveDailyBatchAndFingerprints(params: {
  date: string;
  quotes: QuoteRecord[];
  fingerprints: QuoteFingerprintRecord[];
}): Promise<DailyQuotesDocument> {
  const { date, quotes, fingerprints } = params;
  const db = getFirestore();
  const batch = db.batch();

  const dailyDoc: DailyQuotesDocument = {
    date,
    generatedAt: new Date().toISOString(),
    status: 'ready',
    quotes,
  };

  batch.set(db.collection(DAILY_QUOTES_COLLECTION).doc(date), dailyDoc);

  for (const fp of fingerprints) {
    batch.set(db.collection(FINGERPRINTS_COLLECTION).doc(fp.hash), fp, {
      merge: false,
    });
  }

  await batch.commit();
  return dailyDoc;
}

export async function logGenerationEvent(
  record: Omit<GenerationLogRecord, 'createdAt'>
): Promise<void> {
  const db = getFirestore();
  await db.collection(GENERATION_LOGS_COLLECTION).add({
    ...record,
    createdAt: new Date().toISOString(),
  });
}

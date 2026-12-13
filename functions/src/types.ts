export type CoreTheme =
  | 'life'
  | 'purpose'
  | 'relationships'
  | 'health'
  | 'money';

export type QuoteTheme =
  | CoreTheme
  | 'courage'
  | 'discipline'
  | 'gratitude'
  | 'mindset'
  | 'wisdom';

export interface CandidateQuote {
  author: string;
  authorRole: string;
  quote: string;
  meaning: string;
  application: string;
  mood: string;
  sourceUrl: string;
}

export interface QuoteRecord extends CandidateQuote {
  id: string;
  date: string; // YYYY-MM-DD
  theme: QuoteTheme;
  authorImageUrl: string | null;
  imageUrl: string;
  imageCredit: string | null;
}

export interface DailyQuotesDocument {
  date: string;
  generatedAt: string;
  status: 'ready';
  quotes: QuoteRecord[];
}

export interface QuoteFingerprintRecord {
  hash: string;
  author: string;
  authorNormalized: string;
  quoteNormalized: string;
  quoteSnippet: string;
  date: string;
  createdAt: string;
}

export interface DoNotRepeatEntry {
  author: string;
  quote: string;
}

export interface VerificationResult {
  valid: boolean;
  reason?: string;
}

export interface DeduplicationResult {
  isDuplicate: boolean;
  reason?: string;
  fingerprint: string;
}

export interface GenerationLogRecord {
  date: string;
  status: 'success' | 'failed';
  error?: string;
  attempts: number;
  createdAt: string;
}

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
  | string;

export interface Quote {
  id: string;
  date: string; // YYYY-MM-DD
  theme: QuoteTheme;
  author: string;
  authorRole: string;
  authorImageUrl?: string | null;
  quote: string;
  meaning: string;
  application: string;
  mood: string;
  imageUrl: string;
  imageCredit: string | null;
  sourceUrl: string;
}

export interface DailyQuotesResponse {
  date: string;
  isFallbackFromYesterday: boolean;
  quotes: Quote[];
}

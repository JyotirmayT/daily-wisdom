import { GoogleGenAI } from '@google/genai';
import * as logger from 'firebase-functions/logger';
import { GEMINI_RESEARCH_MODEL, MAX_SLOT_ATTEMPTS } from '../config.js';
import { CandidateQuote, DoNotRepeatEntry, QuoteTheme } from '../types.js';
import { checkDuplicateCandidate } from './deduplication.js';
import {
  extractGroundingUrls,
  GroundingMetadataLike,
  verifyQuoteAuthenticity,
} from './verification.js';

export interface ResearchedQuoteSlot {
  theme: QuoteTheme;
  candidate: CandidateQuote;
  fingerprint: string;
}

function extractJsonObject(rawText: string): CandidateQuote {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Gemini response did not contain a valid JSON object');
  }

  const parsed = JSON.parse(
    cleaned.slice(firstBrace, lastBrace + 1)
  ) as Partial<CandidateQuote>;

  return {
    author: String(parsed.author ?? '').trim(),
    authorRole: String(parsed.authorRole ?? '').trim(),
    quote: String(parsed.quote ?? '')
      .replace(/^[“"]|[”"]$/g, '')
      .trim(),
    meaning: String(parsed.meaning ?? '').trim(),
    application: String(parsed.application ?? '').trim(),
    mood: String(parsed.mood ?? 'calm').trim().toLowerCase(),
    sourceUrl: String(parsed.sourceUrl ?? '').trim(),
  };
}

function buildResearchPrompt(params: {
  date: string;
  theme: QuoteTheme;
  slotIndex: number;
  preferIndianThinker: boolean;
  doNotRepeat: readonly DoNotRepeatEntry[];
  rejectedReasons: readonly string[];
}): string {
  const {
    date,
    theme,
    slotIndex,
    preferIndianThinker,
    doNotRepeat,
    rejectedReasons,
  } = params;

  const recentList = doNotRepeat
    .slice(0, 450)
    .map((e) => `- ${e.author}: "${e.quote}"`)
    .join('\n');

  const regionalGuidance = preferIndianThinker
    ? 'For this slot, strongly prefer a well-documented Indian thinker, poet, scientist, or philosopher (for example: Swami Vivekananda, A. P. J. Abdul Kalam, Rabindranath Tagore, Chanakya, Sri Aurobindo, Savitribai Phule, Mahatma Gandhi, Thiruvalluvar).'
    : 'Choose a well-documented thinker from diverse eras and regions (classical antiquity, modern literature, science, Eastern or Western philosophy, civil rights, etc.).';

  const rejectionNote =
    rejectedReasons.length > 0
      ? `\nPrevious attempts for this slot were rejected for:\n${rejectedReasons
          .map((r) => `- ${r}`)
          .join('\n')}\nChoose a completely different verified quote and reputable source.\n`
      : '';

  return `You are researching one verified daily wisdom quote for ${date}, slot ${
    slotIndex + 1
  } of 5, theme: "${theme}".

CRITICAL INSTRUCTIONS:
1. Use Google Search to verify the EXACT wording and authentic attribution of a real, famous quote relevant to the theme "${theme}".
2. ${regionalGuidance}
3. Cite a reputable primary, encyclopedic, academic, or literary source URL in "sourceUrl" (such as en.wikiquote.org, britannica.com, nobelprize.org, plato.stanford.edu, poetryfoundation.org, gutenberg.org, loc.gov, or official biographies). NEVER use BrainyQuote, AZQuotes, QuoteFancy, Goodreads quotes pages, or spam quote blogs.
4. "meaning" must be 2–3 clear, plain-language sentences explaining the insight without clichés.
5. "application" must be a single string containing exactly 3 concrete, specific, practical actions someone can do today, formatted on 3 lines as:
1. ...
2. ...
3. ...
6. "mood" must be exactly one of: calm, serene, reflective, energetic, grounded, hopeful, disciplined, warm.
7. DO NOT repeat any author or quote from the forbidden list below.
${rejectionNote}
FORBIDDEN DO-NOT-REPEAT LIST (last 90 days + today's already selected quotes):
${recentList || '(none yet)'}

Return ONLY a valid JSON object (no markdown commentary) with these exact keys:
{
  "author": "string",
  "authorRole": "string",
  "quote": "string",
  "meaning": "string",
  "application": "1. ...\\n2. ...\\n3. ...",
  "mood": "calm|serene|reflective|energetic|grounded|hopeful|disciplined|warm",
  "sourceUrl": "https://..."
}`;
}

export async function researchVerifiedQuoteSlot(params: {
  ai: GoogleGenAI;
  date: string;
  theme: QuoteTheme;
  slotIndex: number;
  knownFingerprints: ReadonlySet<string>;
  recentEntries: readonly DoNotRepeatEntry[];
  acceptedToday: readonly DoNotRepeatEntry[];
}): Promise<ResearchedQuoteSlot> {
  const {
    ai,
    date,
    theme,
    slotIndex,
    knownFingerprints,
    recentEntries,
    acceptedToday,
  } = params;

  const preferIndianThinker = slotIndex === 1 || slotIndex === 3;
  const rejectedReasons: string[] = [];
  const combinedDoNotRepeat: DoNotRepeatEntry[] = [
    ...acceptedToday,
    ...recentEntries,
  ];

  for (let attempt = 1; attempt <= MAX_SLOT_ATTEMPTS; attempt++) {
    try {
      const prompt = buildResearchPrompt({
        date,
        theme,
        slotIndex,
        preferIndianThinker,
        doNotRepeat: combinedDoNotRepeat,
        rejectedReasons,
      });

      const response = await ai.models.generateContent({
        model: GEMINI_RESEARCH_MODEL,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0.7,
        },
      });

      const rawText = response.text ?? '';
      const candidate = extractJsonObject(rawText);

      const groundingMetadata = response.candidates?.[0]
        ?.groundingMetadata as GroundingMetadataLike | undefined;
      const groundingUrls = extractGroundingUrls(groundingMetadata);

      const verification = await verifyQuoteAuthenticity(
        candidate,
        groundingUrls
      );
      if (!verification.valid) {
        const reason = verification.reason ?? 'Failed verification';
        rejectedReasons.push(reason);
        logger.warn('Quote candidate failed verification', {
          date,
          theme,
          attempt,
          reason,
          author: candidate.author,
          sourceUrl: candidate.sourceUrl,
        });
        continue;
      }

      const dedupe = checkDuplicateCandidate({
        author: candidate.author,
        quote: candidate.quote,
        knownFingerprints,
        recentEntries,
        acceptedToday,
      });

      if (dedupe.isDuplicate) {
        const reason = dedupe.reason ?? 'Duplicate quote';
        rejectedReasons.push(reason);
        combinedDoNotRepeat.unshift({
          author: candidate.author,
          quote: candidate.quote,
        });
        logger.warn('Quote candidate rejected as duplicate', {
          date,
          theme,
          attempt,
          reason,
          author: candidate.author,
        });
        continue;
      }

      return {
        theme,
        candidate,
        fingerprint: dedupe.fingerprint,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      rejectedReasons.push(`Error: ${message}`);
      logger.warn('Quote research attempt threw error', {
        date,
        theme,
        attempt,
        error: message,
      });
    }
  }

  throw new Error(
    `Failed to research verified unique quote for ${date} theme "${theme}" after ${MAX_SLOT_ATTEMPTS} attempts: ${rejectedReasons.join(
      ' | '
    )}`
  );
}

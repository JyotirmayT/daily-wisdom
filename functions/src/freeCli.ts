import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  GEMINI_RESEARCH_MODEL,
  HISTORY_LOOKBACK_DAYS,
  IMAGE_RETENTION_DAYS,
  MAX_SLOT_ATTEMPTS,
  getThemesForDate,
  getTodayISTDateString,
  shiftDateString,
} from './config.js';
import {
  checkDuplicateCandidate,
  normalizeAuthor,
  normalizeText,
} from './services/deduplication.js';
import { fetchUnsplashFallback } from './services/imageGenerator.js';
import { lookupAuthorPortraitUrl } from './services/portraitLookup.js';
import { validateCandidateSchema } from './services/verification.js';
import { verifyQuoteOnWikiquote } from './services/wikiquoteVerify.js';
import {
  CandidateQuote,
  DoNotRepeatEntry,
  QuoteFingerprintRecord,
  QuoteRecord,
  QuoteTheme,
} from './types.js';

interface FreeHistoryFile {
  fingerprints: QuoteFingerprintRecord[];
  recent: Array<DoNotRepeatEntry & { date: string }>;
}

interface FreeDailyOutput {
  date: string;
  generatedAt: string;
  quotes: QuoteRecord[];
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
    sourceUrl: String(
      parsed.sourceUrl ?? 'https://en.wikiquote.org/wiki/Main_Page'
    ).trim(),
  };
}

function buildFreePrompt(params: {
  date: string;
  theme: QuoteTheme;
  slotIndex: number;
  preferIndianThinker: boolean;
  doNotRepeat: readonly DoNotRepeatEntry[];
  rejectedReasons: readonly string[];
  failedAuthors: readonly string[];
}): string {
  const {
    date,
    theme,
    slotIndex,
    preferIndianThinker,
    doNotRepeat,
    rejectedReasons,
    failedAuthors,
  } = params;

  const recentList = doNotRepeat
    .slice(0, 450)
    .map((e) => `- ${e.author}: "${e.quote}"`)
    .join('\n');

  const regionalGuidance = preferIndianThinker
    ? 'For this slot, choose a well-documented Indian thinker with an English Wikiquote page (e.g., Swami Vivekananda, Rabindranath Tagore, A. P. J. Abdul Kalam, Mahatma Gandhi, Chanakya, Sri Aurobindo, Sarvepalli Radhakrishnan).'
    : 'Choose a famous historical or modern thinker with an English Wikiquote page from diverse eras and regions (e.g., Marcus Aurelius, Seneca the Younger, Epictetus, Aristotle, Marie Curie, Ralph Waldo Emerson, Henry David Thoreau, Rumi, Confucius, Albert Einstein, Eleanor Roosevelt, Helen Keller, Nelson Mandela).';

  const failedAuthorsNote =
    failedAuthors.length > 0
      ? `\nDO NOT use any of these authors for this slot (their previous candidates failed verification): ${failedAuthors.join(
          ', '
        )}. Pick a completely DIFFERENT author.\n`
      : '';

  const rejectionNote =
    rejectedReasons.length > 0
      ? `\nPrevious attempts for this slot failed verification:\n${rejectedReasons
          .map((r) => `- ${r}`)
          .join('\n')}\n${failedAuthorsNote}Pick a different, unmistakably authentic quote documented verbatim on en.wikiquote.org.\n`
      : '';

  return `Select ONE authentic, famous quote for ${date}, slot ${
    slotIndex + 1
  } of 5, theme: "${theme}".

RULES:
1. ${regionalGuidance}
2. The quote MUST match the exact wording documented on the author's English Wikiquote page (https://en.wikiquote.org/wiki/...). Do not paraphrase or invent quotes.
3. "meaning" must be 2-3 clear plain-language sentences explaining the insight.
4. "application" must be a single string with 3 concrete, specific actions someone can do today, formatted on 3 lines:
1. ...
2. ...
3. ...
5. "mood" must be one of: calm, serene, reflective, energetic, grounded, hopeful, disciplined, warm.
6. NEVER repeat any author or quote from the forbidden list below.
${rejectionNote}
FORBIDDEN DO-NOT-REPEAT LIST (last 90 days + today's picks):
${recentList || '(none yet)'}

Return ONLY a valid JSON object:
{
  "author": "string",
  "authorRole": "string",
  "quote": "string",
  "meaning": "string",
  "application": "1. ...\\n2. ...\\n3. ...",
  "mood": "calm|serene|reflective|energetic|grounded|hopeful|disciplined|warm",
  "sourceUrl": "https://en.wikiquote.org/wiki/..."
}`;
}

async function readHistory(historyPath: string): Promise<FreeHistoryFile> {
  try {
    const raw = await readFile(historyPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<FreeHistoryFile>;
    return {
      fingerprints: Array.isArray(parsed.fingerprints) ? parsed.fingerprints : [],
      recent: Array.isArray(parsed.recent) ? parsed.recent : [],
    };
  } catch {
    return { fingerprints: [], recent: [] };
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await readFile(filePath, 'utf8');
    return true;
  } catch {
    return false;
  }
}

async function cleanupOldDailyJsonFiles(
  dailyDir: string,
  referenceDate: string
): Promise<void> {
  const cutoff = shiftDateString(referenceDate, -IMAGE_RETENTION_DAYS);
  const files = await readdir(dailyDir);
  for (const name of files) {
    const match = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(name);
    if (match && match[1] < cutoff) {
      await unlink(path.join(dailyDir, name)).catch(() => {});
    }
  }
}

async function main() {
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!geminiApiKey) {
    throw new Error('GEMINI_API_KEY environment variable is required.');
  }

  const unsplashAccessKey = process.env.UNSPLASH_ACCESS_KEY?.trim() ?? '';
  const targetDate = process.env.TARGET_DATE?.trim() || getTodayISTDateString();
  const force = process.env.FORCE === 'true';
  const docsDir = path.resolve(
    process.env.DOCS_DIR?.trim() || path.resolve(process.cwd(), '../docs')
  );

  const dailyDir = path.join(docsDir, 'daily');
  const historyDir = path.join(docsDir, 'history');
  const targetJsonPath = path.join(dailyDir, `${targetDate}.json`);
  const todayJsonPath = path.join(dailyDir, 'today.json');
  const historyPath = path.join(historyDir, 'fingerprints.json');

  await mkdir(dailyDir, { recursive: true });
  await mkdir(historyDir, { recursive: true });

  if (!force && (await fileExists(targetJsonPath))) {
    console.log(`Daily quotes for ${targetDate} already exist. Skipping.`);
    return;
  }

  const ai = new GoogleGenAI({ apiKey: geminiApiKey });
  const rawHistory = await readHistory(historyPath);
  const history: FreeHistoryFile = force
    ? {
        fingerprints: rawHistory.fingerprints.filter((f) => f.date !== targetDate),
        recent: rawHistory.recent.filter((r) => r.date !== targetDate),
      }
    : rawHistory;
  const cutoff90d = shiftDateString(targetDate, -HISTORY_LOOKBACK_DAYS);

  const knownFingerprints = new Set(history.fingerprints.map((f) => f.hash));
  const recentEntries: DoNotRepeatEntry[] = history.recent
    .filter((r) => r.date >= cutoff90d && r.date < targetDate)
    .map((r) => ({ author: r.author, quote: r.quote }));

  const themes = getThemesForDate(targetDate);
  const acceptedToday: DoNotRepeatEntry[] = [];
  const quotes: QuoteRecord[] = [];
  const newFingerprints: QuoteFingerprintRecord[] = [];

  for (let i = 0; i < themes.length; i++) {
    const theme = themes[i];
    const preferIndianThinker = i === 1 || i === 3;
    const rejectedReasons: string[] = [];
    const failedAuthors = new Set<string>();
    const combinedDoNotRepeat = [...acceptedToday, ...recentEntries];
    let accepted = false;

    for (let attempt = 1; attempt <= MAX_SLOT_ATTEMPTS; attempt++) {
      try {
        const prompt = buildFreePrompt({
          date: targetDate,
          theme,
          slotIndex: i,
          preferIndianThinker,
          doNotRepeat: combinedDoNotRepeat,
          rejectedReasons,
          failedAuthors: Array.from(failedAuthors),
        });

        const response = await ai.models.generateContent({
          model: GEMINI_RESEARCH_MODEL,
          contents: prompt,
          config: { temperature: 0.75 },
        });

        const candidate = extractJsonObject(response.text ?? '');
        const schemaCheck = validateCandidateSchema(candidate);
        if (!schemaCheck.valid) {
          rejectedReasons.push(schemaCheck.reason ?? 'Schema invalid');
          if (candidate.author) failedAuthors.add(candidate.author);
          continue;
        }

        const wikiquoteCheck = await verifyQuoteOnWikiquote(
          candidate.author,
          candidate.quote
        );
        if (!wikiquoteCheck.verified || !wikiquoteCheck.sourceUrl) {
          rejectedReasons.push(
            wikiquoteCheck.reason ?? 'Could not verify on Wikiquote'
          );
          if (candidate.author) failedAuthors.add(candidate.author);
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
          rejectedReasons.push(dedupe.reason ?? 'Duplicate quote');
          combinedDoNotRepeat.unshift({
            author: candidate.author,
            quote: candidate.quote,
          });
          continue;
        }

        const slotId = `${targetDate}-${theme}-${i}`;
        const [authorImageUrl, bg] = await Promise.all([
          lookupAuthorPortraitUrl(candidate.author),
          fetchUnsplashFallback(candidate.mood, unsplashAccessKey, slotId),
        ]);

        knownFingerprints.add(dedupe.fingerprint);
        acceptedToday.push({
          author: candidate.author,
          quote: candidate.quote,
        });

        quotes.push({
          id: slotId,
          date: targetDate,
          theme,
          author: candidate.author,
          authorRole: candidate.authorRole,
          authorImageUrl,
          quote: candidate.quote,
          meaning: candidate.meaning,
          application: candidate.application,
          mood: candidate.mood,
          imageUrl: bg.imageUrl,
          imageCredit: bg.imageCredit,
          sourceUrl: wikiquoteCheck.sourceUrl,
        });

        newFingerprints.push({
          hash: dedupe.fingerprint,
          author: candidate.author,
          authorNormalized: normalizeAuthor(candidate.author),
          quoteNormalized: normalizeText(candidate.quote),
          quoteSnippet: candidate.quote.slice(0, 120),
          date: targetDate,
          createdAt: new Date().toISOString(),
        });

        accepted = true;
        console.log(
          `[${i + 1}/5] Verified ${theme}: ${candidate.author} (${wikiquoteCheck.sourceUrl})`
        );
        break;
      } catch (err) {
        rejectedReasons.push(err instanceof Error ? err.message : String(err));
      }
    }

    if (!accepted) {
      throw new Error(
        `Failed slot ${i + 1} (${theme}) for ${targetDate}: ${rejectedReasons.join(
          ' | '
        )}`
      );
    }
  }

  const output: FreeDailyOutput = {
    date: targetDate,
    generatedAt: new Date().toISOString(),
    quotes,
  };

  const updatedHistory: FreeHistoryFile = {
    fingerprints: [...history.fingerprints, ...newFingerprints],
    recent: [
      ...history.recent.filter((r) => r.date >= cutoff90d),
      ...quotes.map((q) => ({
        date: targetDate,
        author: q.author,
        quote: q.quote,
      })),
    ],
  };

  await Promise.all([
    writeFile(targetJsonPath, JSON.stringify(output, null, 2), 'utf8'),
    writeFile(todayJsonPath, JSON.stringify(output, null, 2), 'utf8'),
    writeFile(historyPath, JSON.stringify(updatedHistory, null, 2), 'utf8'),
  ]);

  await cleanupOldDailyJsonFiles(dailyDir, targetDate);
  console.log(`Saved 5 verified quotes for ${targetDate} to ${docsDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

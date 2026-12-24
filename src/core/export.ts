import { z } from 'zod';
import { articleSchema, UserError, wordSchema, type Article, type Word } from './schema';

const backupSchema = z.object({ app: z.literal('clearpage'), version: z.literal(1), exportedAt: z.string(), articles: z.array(articleSchema), words: z.array(wordSchema) });

export function makeBackup(articles: Article[], words: Word[], now: number): string {
  return JSON.stringify({ app: 'clearpage', version: 1, exportedAt: new Date(now).toISOString(), articles, words });
}
export function readBackup(text: string): { articles: Article[]; words: Word[] } {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new UserError('This file is not a ClearPage backup.'); }
  const r = backupSchema.safeParse(json);
  if (r.success) return r.data;
  const app = z.object({ app: z.literal('clearpage'), version: z.number() }).safeParse(json);
  if (app.success && app.data.version > 1) throw new UserError('This backup was made by a newer version of ClearPage. Update ClearPage and try again.');
  throw new UserError(app.success ? 'This backup is damaged, so nothing was added.' : 'This file is not a ClearPage backup.');
}

/** A cell that starts with = + - or @ would run as a formula in a spreadsheet, so it gets a leading apostrophe. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
/** Opens in spreadsheets, and imports into flashcard apps such as Anki. */
export function wordsCsv(words: Word[]): string {
  const rows = words.map((w) => [w.word, w.definition, w.sentence, w.articleTitle, w.articleUrl, w.learned ? 'yes' : 'no']);
  return `\uFEFF${[['Word', 'Definition', 'Sentence', 'Article', 'Link', 'Learned'], ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}

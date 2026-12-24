const words = new Intl.Segmenter(undefined, { granularity: 'word' });
const WORDS_PER_MINUTE = 220;

/** Counts words in any language, including ones written without spaces. */
export function countWords(text: string | null): number {
  let n = 0;
  for (const s of words.segment(text ?? '')) if (s.isWordLike) n++;
  return n;
}
export function minutesLeft(count: number, progress = 0): number {
  return Math.max(1, Math.round((count * (1 - progress)) / WORDS_PER_MINUTE));
}

/** Splits text into sentences, as positions in the original string without the space around them. */
export function sentences(text: string, lang = ''): { start: number; end: number }[] {
  let splitter: Intl.Segmenter;
  try { splitter = new Intl.Segmenter(lang || undefined, { granularity: 'sentence' }); } catch { splitter = new Intl.Segmenter(undefined, { granularity: 'sentence' }); }
  const out: { start: number; end: number }[] = [];
  for (const { segment, index } of splitter.segment(text)) {
    const body = segment.trim();
    if (!/[\p{L}\p{N}]/u.test(body)) continue;
    const start = index + segment.indexOf(body);
    out.push({ start, end: start + body.length });
  }
  return out;
}

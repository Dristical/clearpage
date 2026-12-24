import 'fake-indexeddb/auto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { baseForms, cleanWord, lookup, type Shard } from '../src/core/dictionary';
import { makeBackup, readBackup, wordsCsv } from '../src/core/export';
import type { Extracted } from '../src/core/extract';
import { articleSchema, DEFAULTS, settingsSchema, type Word } from '../src/core/schema';
import { countWords, minutesLeft, sentences } from '../src/core/text';
import { addCapture, cleanUp, deleteArticle, getArticle, getCapture, importBackup, listArticles, listWords, openArticle, patchArticle, saveWord } from '../src/data/db';

// The real dictionary that ships with the extension. "npm run dictionary" makes it.
const load = (name: string): Promise<Shard> => {
  const file = `public/dictionary/${name}.json`;
  return Promise.resolve(existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Shard) : {});
};
const words = async (text: string) => (await lookup(text, load)).map((f) => f.word);

describe('dictionary', () => {
  it.each([
    ['Rivers,', 'river'], ['“meandered”', 'meander'], ['cities', 'city'], ['stopped', 'stop'], ['making', 'make'], ['went', 'go'], ['children', 'child'], ['wolves', 'wolf'],
    ['boxes', 'box'], ['happiest', 'happy'], ['studied', 'study'], ['mill’s', 'mill'], ['phenomena', 'phenomenon'], ['took', 'take'], ['ubiquitous', 'ubiquitous'], ['running', 'run'], ['calling', 'call'], ['was', 'be'], ['ice cream', 'ice cream'],
  ])('finds %s as %s', async (text, word) => expect(await words(text)).toContain(word));
  it('does not reduce whole words to pieces', async () => {
    expect(await words('bring')).toEqual(['bring']);
    expect(await words('need')).toEqual(['need']);
    expect(await words('river')).toEqual(['river']);
  });
  it('returns nothing for unknown words and other alphabets', async () => {
    for (const w of ['qzxv', 'Привет', '', '…', '42', 'constructor2', 'hasownproperty']) expect(await words(w)).toEqual([]);
  });
  it('has a definition for every sense', async () => {
    const [f] = await lookup('ephemeral', load);
    expect(f!.entries.length).toBeGreaterThan(0);
    for (const [, ...senses] of f!.entries) for (const [definition] of senses) expect(definition.length).toBeGreaterThan(3);
  });
  it('cleans and reduces words', () => {
    expect(cleanWord(' “Don’t!” ')).toBe("don't");
    expect(baseForms('stopped')).toContain('stop');
  });
});

describe('text', () => {
  it('counts words in languages with and without spaces', () => {
    expect(countWords("It's a fine day, isn't it?")).toBe(6);
    expect(countWords('今日はいい天気です')).toBeGreaterThan(2);
    expect(countWords(null)).toBe(0);
  });
  it('estimates time left', () => {
    expect(minutesLeft(2200)).toBe(10);
    expect(minutesLeft(2200, 0.5)).toBe(5);
    expect(minutesLeft(3)).toBe(1);
  });
  it('splits sentences and ignores bare punctuation', () => {
    const t = 'One here.  Two here? ***';
    expect(sentences(t, 'en').map((s) => t.slice(s.start, s.end))).toEqual(['One here.', 'Two here?']);
    expect(sentences(t, 'not a language')).toHaveLength(2);
  });
});

describe('settings', () => {
  it('replaces only the damaged values', () => {
    expect(settingsSchema.parse({ size: 9999, theme: 'sepia', font: 'comic' })).toEqual({ ...DEFAULTS, theme: 'sepia' });
  });
});

const extracted: Extracted = { title: 'T', byline: '', site: 's', lang: 'en', dir: '', html: '<p>x</p>', excerpt: '', words: 200, partial: false, unsure: true };
const url = 'https://a.test/1';
const word: Word = { id: 'mill', word: 'mill', definition: 'a "plant"', sentence: '=1+1', articleTitle: 'T', articleUrl: url, learned: false, addedAt: 5 };
const capture = { url, base: url, title: 'T', html: '', selection: '' };

describe('storage', () => {
  it('opening a page again keeps the place and the saved mark', async () => {
    const first = await openArticle(await addCapture(capture), url, extracted, 1000);
    await patchArticle(first.id, { savedAt: 1000, progress: 0.4, block: 7 });
    const id = await addCapture(capture);
    const again = await openArticle(id, url, { ...extracted, title: 'New title' }, 2000);
    expect(again).toMatchObject({ id: first.id, title: 'New title', progress: 0.4, block: 7, savedAt: 1000, openedAt: 2000 });
    expect(await getCapture(id)).toBeUndefined();
    const part = await openArticle(await addCapture(capture), url, { ...extracted, partial: true }, 2000);
    expect(part.id).not.toBe(first.id);
    expect(await listArticles()).toHaveLength(2);
  });
  it('removes only old articles that were never saved', async () => {
    await cleanUp(2000 + 8 * 86_400_000);
    expect((await listArticles()).map((a) => a.savedAt)).toEqual([1000]);
  });
  it('undoes a deletion', async () => {
    const [a] = await listArticles();
    const undo = await deleteArticle(a!.id);
    expect(await getArticle(a!.id)).toBeUndefined();
    await undo();
    expect(await getArticle(a!.id)).toEqual(a);
  });
  it('adds a backup without changing what is there', async () => {
    await saveWord({ ...word, learned: true });
    const backup = readBackup(makeBackup([articleSchema.parse({ ...(await listArticles())[0], id: 'other', url: 'https://b.test/' })], [word, { ...word, id: 'weir', word: 'weir' }], 1));
    expect(await importBackup(backup)).toEqual({ articles: 1, words: 1 });
    expect((await listWords()).find((w) => w.id === 'mill')!.learned).toBe(true);
    expect(await importBackup(backup)).toEqual({ articles: 0, words: 0 });
  });
});

describe('export', () => {
  it('explains what is wrong with a backup', () => {
    expect(() => readBackup('nope')).toThrow('not a ClearPage backup');
    expect(() => readBackup('{"app":"clearpage","version":9}')).toThrow('newer version');
    expect(() => readBackup('{"app":"clearpage","version":1,"articles":3}')).toThrow('damaged');
    expect(() => readBackup(makeBackup([{ ...articleSchema.parse({ id: 'a', url, title: '', byline: '', site: '', lang: '', dir: '', html: '', excerpt: '', words: 0, partial: false, savedAt: null, openedAt: 0, progress: 0, block: 0 }), url: 'javascript:alert(1)' }], [], 1))).toThrow('damaged');
  });
  it('writes a table that cannot run formulas', () => {
    const row = wordsCsv([word]).split('\r\n')[1];
    expect(row).toBe(`"mill","a ""plant""","'=1+1","T","${url}","no"`);
  });
});

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Capture, Extracted } from '../core/extract';
import { articleSchema, wordSchema, type Article, type Word } from '../core/schema';

interface Schema extends DBSchema {
  /** Pages copied by the service worker, waiting for the reader to open them. */
  captures: { key: string; value: Capture & { id: string; at: number } };
  articles: { key: string; value: Article; indexes: { byUrl: string } };
  words: { key: string; value: Word };
}
const DAY = 86_400_000;
export const KEEP_UNSAVED_DAYS = 7;

let opened: Promise<IDBPDatabase<Schema>> | null = null;
function db(): Promise<IDBPDatabase<Schema>> {
  opened ??= openDB<Schema>('clearpage', 1, {
    upgrade(d) {
      d.createObjectStore('captures', { keyPath: 'id' });
      d.createObjectStore('articles', { keyPath: 'id' }).createIndex('byUrl', 'url');
      d.createObjectStore('words', { keyPath: 'id' });
    },
    blocking: () => { void opened?.then((d) => d.close()); opened = null; },
    terminated: () => { opened = null; },
  });
  return opened;
}

const channel = new BroadcastChannel('clearpage');
const local = new Set<() => void>();
function changed() {
  channel.postMessage('changed');
  local.forEach((f) => f());
}
export function onChange(listener: () => void): () => void {
  channel.addEventListener('message', listener);
  local.add(listener);
  return () => { channel.removeEventListener('message', listener); local.delete(listener); };
}

export async function addCapture(capture: Capture, now = Date.now()): Promise<string> {
  const id = crypto.randomUUID();
  await (await db()).put('captures', { ...capture, id, at: now });
  return id;
}
export async function getCapture(id: string): Promise<Capture | undefined> {
  return (await db()).get('captures', id);
}

/** Stores an article under the id of its capture. Opening the same page again refreshes the text and keeps the place. */
export async function openArticle(captureId: string, url: string, e: Extracted, now = Date.now()): Promise<Article> {
  const tx = (await db()).transaction(['articles', 'captures'], 'readwrite');
  const articles = tx.objectStore('articles');
  const before = e.partial ? undefined : (await articles.index('byUrl').getAll(url)).find((a) => !a.partial);
  const { unsure: _, ...rest } = e;
  const article = articleSchema.parse({ savedAt: null, progress: 0, block: 0, ...before, ...rest, id: before?.id ?? captureId, url, openedAt: now });
  await articles.put(article);
  await tx.objectStore('captures').delete(captureId);
  await tx.done;
  changed();
  return article;
}
export async function getArticle(id: string): Promise<Article | undefined> {
  return (await db()).get('articles', id);
}
export async function listArticles(): Promise<Article[]> {
  return (await (await db()).getAll('articles')).sort((a, b) => b.openedAt - a.openedAt);
}
export async function patchArticle(id: string, patch: Partial<Pick<Article, 'savedAt' | 'progress' | 'block' | 'openedAt'>>): Promise<void> {
  const tx = (await db()).transaction('articles', 'readwrite');
  const a = await tx.store.get(id);
  if (a) await tx.store.put(articleSchema.parse({ ...a, ...patch }));
  await tx.done;
  changed();
}
/** Deletes an article and returns a function that puts it back. */
export async function deleteArticle(id: string): Promise<() => Promise<void>> {
  const d = await db();
  const a = await d.get('articles', id);
  await d.delete('articles', id);
  changed();
  return async () => { if (a) await (await db()).put('articles', a); changed(); };
}

/** Removes articles that were opened but never saved, and leftover captures. */
export async function cleanUp(now = Date.now()): Promise<void> {
  const tx = (await db()).transaction(['articles', 'captures'], 'readwrite');
  for (const a of await tx.objectStore('articles').getAll()) if (a.savedAt === null && now - a.openedAt > KEEP_UNSAVED_DAYS * DAY) await tx.objectStore('articles').delete(a.id);
  for (const c of await tx.objectStore('captures').getAll()) if (now - c.at > DAY) await tx.objectStore('captures').delete(c.id);
  await tx.done;
}

export async function listWords(): Promise<Word[]> {
  return (await (await db()).getAll('words')).sort((a, b) => b.addedAt - a.addedAt);
}
export async function getWord(id: string): Promise<Word | undefined> {
  return (await db()).get('words', id);
}
export async function saveWord(word: Word): Promise<void> {
  await (await db()).put('words', wordSchema.parse(word));
  changed();
}
export async function deleteWord(id: string): Promise<() => Promise<void>> {
  const d = await db();
  const w = await d.get('words', id);
  await d.delete('words', id);
  changed();
  return async () => { if (w) await (await db()).put('words', w); changed(); };
}

/** Adds what is missing. Anything already here stays as it is. */
export async function importBackup(data: { articles: Article[]; words: Word[] }): Promise<{ articles: number; words: number }> {
  const tx = (await db()).transaction(['articles', 'words'], 'readwrite');
  const added = { articles: 0, words: 0 };
  for (const a of data.articles) if (!(await tx.objectStore('articles').get(a.id))) { await tx.objectStore('articles').put(a); added.articles++; }
  for (const w of data.words) if (!(await tx.objectStore('words').get(w.id))) { await tx.objectStore('words').put(w); added.words++; }
  await tx.done;
  changed();
  return added;
}

import { useCallback, useEffect, useState } from 'react';
import { cleanWord, POS_NAMES, type Found } from '../core/dictionary';
import type { Article } from '../core/schema';
import { deleteWord, getWord, saveWord } from '../data/db';
import { define } from '../ui/dictionary';
import { useData } from '../ui/useData';

export interface Query {
  text: string;
  /** The sentence it was found in, if it came from the article. */
  sentence: string;
}

export function DictionaryPanel({ query, setQuery, article }: { query: Query; setQuery: (q: Query) => void; article: Article }) {
  const [draft, setDraft] = useState(query.text);
  const [result, setResult] = useState<{ text: string; found: Found[] } | null>(null);
  useEffect(() => {
    let alive = true;
    if (query.text.trim()) void define(query.text).then((found) => { if (alive) setResult({ text: query.text, found }); });
    return () => { alive = false; };
  }, [query.text]);
  const [shown, setShown] = useState(query.text);
  if (shown !== query.text) { setShown(query.text); setDraft(query.text); }
  const current = result?.text === query.text ? result : null;
  return (
    <div className="stack">
      <form onSubmit={(e) => { e.preventDefault(); setQuery({ text: draft, sentence: '' }); }}>
        <label className="field"><span>Word</span><input value={draft} maxLength={60} autoComplete="off" spellCheck={false} onChange={(e) => setDraft(e.target.value)} /></label>
        <button className="btn" type="submit">Look up</button>
      </form>
      <div aria-live="polite" className="stack">
        {!query.text.trim() && <p className="muted">Double-click a word in the article, or type one here.</p>}
        {current?.found.map((f) => <Definition key={f.word} found={f} query={query} article={article} />)}
        {current?.found.length === 0 && <p>“{cleanWord(query.text) || query.text}” is not in the dictionary. It covers English words, and few names.</p>}
      </div>
      <p className="muted small">Definitions from WordNet, Princeton University. They work offline.</p>
    </div>
  );
}

function Definition({ found, query, article }: { found: Found; query: Query; article: Article }) {
  const id = found.word;
  const { data: saved } = useData(useCallback(() => getWord(id).then((w) => w ?? null), [id]));
  const save = () => saveWord({ id, word: found.word, definition: found.entries[0]![1]![0], sentence: query.sentence, articleTitle: article.title, articleUrl: article.url, learned: false, addedAt: Date.now() });
  return (
    <section className="definition">
      <div className="row"><h3 className="grow">{found.word}</h3>
        {saved !== undefined && <button className="btn" aria-pressed={!!saved} onClick={() => void (saved ? deleteWord(id) : save())}>{saved ? 'Saved' : 'Save word'}</button>}
      </div>
      {found.entries.map(([pos, ...senses], i) => (
        <div key={i}>
          <h4>{POS_NAMES[pos]}</h4>
          <ol>{senses.map(([definition, example], j) => <li key={j}>{definition}{example && <q>{example}</q>}</li>)}</ol>
        </div>
      ))}
    </section>
  );
}

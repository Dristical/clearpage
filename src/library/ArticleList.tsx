import { Bookmark, BookmarkCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Article } from '../core/schema';
import { minutesLeft } from '../core/text';
import { cleanUp, deleteArticle, KEEP_UNSAVED_DAYS, listArticles, patchArticle } from '../data/db';
import { useData } from '../ui/useData';
import type { Toast } from './main';

const load = async () => { await cleanUp(); return listArticles(); };
const matches = (a: Article, q: string) => `${a.title} ${a.byline} ${a.site}`.toLowerCase().includes(q);

export function ArticleList({ setToast }: { setToast: (t: Toast) => void }) {
  const { data, failed } = useData(load);
  const [search, setSearch] = useState('');
  if (failed) return <p className="error" role="alert">Your articles could not be opened. Close other ClearPage tabs and reload this page.</p>;
  if (!data) return <div className="skeleton" role="status">Loading…</div>;
  const q = search.trim().toLowerCase();
  const shown = data.filter((a) => matches(a, q));
  const saved = shown.filter((a) => a.savedAt !== null);
  const recent = shown.filter((a) => a.savedAt === null);
  const remove = (a: Article) => void deleteArticle(a.id).then((undo) => setToast({ text: 'Article deleted', undo }));
  return (
    <>
      <div className="top"><h1>Reading list</h1>
        {data.length > 0 && <input type="search" aria-label="Search articles" placeholder="Search titles, authors and sites" value={search} onChange={(e) => setSearch(e.target.value)} />}
      </div>
      {data.length === 0 && <div className="empty"><h2>Nothing here yet</h2><p>Open an article on any website and click the ClearPage icon, or press Alt+Shift+R. Save it to keep it here.</p></div>}
      {data.length > 0 && shown.length === 0 && <p>No article matches “{search}”.</p>}
      {saved.length > 0 && <ul className="articles" aria-label="Saved articles">{saved.map((a) => <Row key={a.id} a={a} remove={remove} />)}</ul>}
      {recent.length > 0 && (
        <section aria-labelledby="recent">
          <h2 id="recent">Opened but not saved</h2>
          <p className="muted">These are removed {KEEP_UNSAVED_DAYS} days after you last opened them.</p>
          <ul className="articles">{recent.map((a) => <Row key={a.id} a={a} remove={remove} />)}</ul>
        </section>
      )}
    </>
  );
}

function Row({ a, remove }: { a: Article; remove: (a: Article) => void }) {
  const percent = Math.round(a.progress * 100);
  return (
    <li>
      <span className="mark" style={{ '--read': a.progress } as React.CSSProperties} aria-hidden />
      <div className="grow">
        <h3><a href={`reader.html?id=${a.id}`}>{a.title}</a></h3>
        <p className="muted small">{a.byline ? `${a.byline}, ${a.site}` : a.site}{a.partial && ' (selection)'}</p>
        <p className="muted small">{percent >= 100 ? 'Finished' : percent > 0 ? `${percent}% read, about ${minutesLeft(a.words, a.progress)} min left` : `About ${minutesLeft(a.words)} min`}</p>
      </div>
      <button className="btn quiet icon" aria-pressed={a.savedAt !== null} aria-label={`${a.savedAt === null ? 'Save' : 'Remove from saved'}: ${a.title}`} onClick={() => void patchArticle(a.id, { savedAt: a.savedAt === null ? Date.now() : null, openedAt: Date.now() })}>{a.savedAt === null ? <Bookmark size={18} /> : <BookmarkCheck size={18} />}</button>
      <button className="btn quiet icon" aria-label={`Delete: ${a.title}`} onClick={() => remove(a)}><Trash2 size={18} /></button>
    </li>
  );
}

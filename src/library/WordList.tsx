import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { wordsCsv } from '../core/export';
import type { Word } from '../core/schema';
import { deleteWord, listWords, saveWord } from '../data/db';
import { useData } from '../ui/useData';
import { download, fileDate } from './download';
import type { Toast } from './main';

export function WordList({ setToast }: { setToast: (t: Toast) => void }) {
  const { data, failed } = useData(listWords);
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<'learning' | 'learned' | 'all'>('learning');
  const [hidden, setHidden] = useState(false);
  const [revealed, setRevealed] = useState<string[]>([]);
  if (failed) return <p className="error" role="alert">Your words could not be opened. Close other ClearPage tabs and reload this page.</p>;
  if (!data) return <div className="skeleton" role="status">Loading…</div>;
  const q = search.trim().toLowerCase();
  const list = data.filter((w) => (show === 'all' || w.learned === (show === 'learned')) && `${w.word} ${w.definition}`.toLowerCase().includes(q));
  const remove = (w: Word) => void deleteWord(w.id).then((undo) => setToast({ text: `“${w.word}” deleted`, undo }));
  return (
    <>
      <div className="top"><h1>Words</h1>{data.length > 0 && <input type="search" aria-label="Search words" placeholder="Search words and meanings" value={search} onChange={(e) => setSearch(e.target.value)} />}</div>
      {data.length === 0 ? <div className="empty"><h2>No words yet</h2><p>While reading, double-click a word you do not know and choose “Save word”. The sentence is kept with it.</p></div> : (
        <>
          <div className="row wrap tools">
            <label className="row">Show<select value={show} onChange={(e) => setShow(e.target.value as typeof show)}><option value="learning">Still learning</option><option value="learned">Learned</option><option value="all">All words</option></select></label>
            <label className="row"><input type="checkbox" checked={hidden} onChange={(e) => { setHidden(e.target.checked); setRevealed([]); }} />Hide meanings to test yourself</label>
            <span className="grow" />
            <button className="btn" onClick={() => download(`clearpage-words-${fileDate()}.csv`, wordsCsv(data), 'text/csv')}>Export for flashcards</button>
          </div>
          {list.length === 0 && <p>{q ? `No word matches “${search}”.` : 'No words in this list.'}</p>}
          <ul className="words">
            {list.map((w) => (
              <li key={w.id}>
                <h2>{w.word}</h2>
                <div className="grow">
                  {hidden && !revealed.includes(w.id) ? <button className="btn" aria-label={`Show the meaning of ${w.word}`} onClick={() => setRevealed((r) => [...r, w.id])}>Show meaning</button> : <p>{w.definition}</p>}
                  {w.sentence && <blockquote>{w.sentence}</blockquote>}
                  {w.articleUrl && <p className="muted small">From <a href={w.articleUrl} target="_blank" rel="noopener noreferrer">{w.articleTitle || w.articleUrl}</a></p>}
                </div>
                <label className="row"><input type="checkbox" checked={w.learned} aria-label={`Learned: ${w.word}`} onChange={() => void saveWord({ ...w, learned: !w.learned })} />Learned</label>
                <button className="btn quiet icon" aria-label={`Delete: ${w.word}`} onClick={() => remove(w)}><Trash2 size={18} /></button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

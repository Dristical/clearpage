import { BookA, Bookmark, BookmarkCheck, Headphones, Library, Type, X } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { safeHtml } from '../core/extract';
import { THEMES, type Article } from '../core/schema';
import { minutesLeft } from '../core/text';
import { getArticle, patchArticle } from '../data/db';
import { getSettings, updateSettings, useSettings } from '../ui/settings';
import { useData } from '../ui/useData';
import { AppearancePanel } from './AppearancePanel';
import { DictionaryPanel, type Query } from './DictionaryPanel';
import { ListenBar } from './ListenBar';
import { findSentences, sentenceAt } from './spoken';
import { useProgress } from './useProgress';
import { useSpeech, useVoices } from './useSpeech';

/** Memoised so that highlighting, scrolling and panels never rebuild the article. */
const Body = memo(function Body({ html, lang, dir, ref }: { html: string; lang: string; dir: string; ref: React.Ref<HTMLDivElement> }) {
  return <div className="text" ref={ref} lang={lang || undefined} dir={dir || undefined} dangerouslySetInnerHTML={{ __html: html }} />;
});

const KEYS = [['L', 'Read aloud, or pause'], ['[ and ]', 'Previous or next sentence'], ['D', 'Look up the selected word'], ['A', 'Appearance'], ['+ and −', 'Text size'], ['T', 'Next theme'], ['S', 'Save for later'], ['Esc', 'Close a panel'], ['?', 'This list']];

export function Reader({ article, unsure }: { article: Article; unsure: boolean }) {
  const [settings] = useSettings();
  const [panel, setPanel] = useState<'appearance' | 'dictionary' | 'keys' | null>(null);
  const [query, setQuery] = useState<Query>({ text: '', sentence: '' });
  const [notice, setNotice] = useState('');
  const text = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const html = useMemo(() => safeHtml(article.html, article.url, settings.images), [article, settings.images]);
  const { data: live } = useData(useCallback(() => getArticle(article.id), [article.id]));
  const saved = (live ?? article).savedAt !== null;
  const progress = useProgress(article, text);

  const voices = useVoices(article.lang);
  const cache = useRef<{ html: string; list: Range[] }>({ html: '', list: [] });
  const getSentences = useCallback(() => {
    if (cache.current.html !== html && text.current) cache.current = { html, list: findSentences(text.current, article.lang) };
    return cache.current.list;
  }, [html, article.lang]);
  const speech = useSpeech(getSentences, voices, settings);

  const listen = useCallback(() => {
    if (!voices.length) setNotice('No voices were found on this computer. You can add one in its speech settings.');
    else speech.toggle();
  }, [voices.length, speech]);
  const save = useCallback(() => patchArticle(article.id, { savedAt: saved ? null : Date.now() }), [article.id, saved]);
  const open = useCallback((p: NonNullable<typeof panel>) => {
    opener.current = document.activeElement;
    setPanel((now) => (now === p ? null : p));
  }, []);
  const close = useCallback(() => {
    setPanel(null);
    if (opener.current instanceof HTMLElement) opener.current.focus();
  }, []);
  /** Looks up the selected text if it is short enough to be a word. */
  const lookUp = useCallback(() => {
    const s = getSelection();
    const word = s?.toString().trim() ?? '';
    if (!s?.anchorNode || !word || word.length > 60 || word.split(/\s+/).length > 4 || !text.current?.contains(s.anchorNode)) return false;
    const range = s.getRangeAt(0);
    setQuery({ text: word, sentence: sentenceAt(getSentences(), range.startContainer, range.startOffset) });
    setPanel('dictionary');
    return true;
  }, [getSentences]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (panel) close(); return; }
      const target = e.target as HTMLElement;
      if (!settings.shortcuts || e.ctrlKey || e.metaKey || e.altKey || target.matches('input:not([type=checkbox], [type=radio]), textarea, select')) return;
      const s = getSettings();
      const actions: Record<string, () => unknown> = {
        l: listen, '[': () => speech.skip(-1), ']': () => speech.skip(1),
        d: () => lookUp() || open('dictionary'), a: () => open('appearance'), '?': () => open('keys'), s: save,
        '+': () => updateSettings({ size: Math.min(34, s.size + 1) }), '=': () => updateSettings({ size: Math.min(34, s.size + 1) }), '-': () => updateSettings({ size: Math.max(14, s.size - 1) }),
        t: () => updateSettings({ theme: THEMES[(THEMES.indexOf(s.theme) + 1) % THEMES.length]! }),
      };
      const action = actions[e.key.toLowerCase()];
      if (!action) return;
      e.preventDefault();
      action();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [panel, settings.shortcuts, listen, speech, lookUp, open, close, save]);

  const percent = Math.round(progress * 100);
  return (
    <>
      <header className="bar">
        <a className="btn quiet" href="library.html"><Library size={18} /><span className="label">Reading list</span></a>
        <span className="grow" />
        <button className="btn quiet" onClick={listen} aria-pressed={speech.state !== 'off'}><Headphones size={18} /><span className="label">Listen</span></button>
        <button className="btn quiet" onClick={() => open('dictionary')} aria-expanded={panel === 'dictionary'}><BookA size={18} /><span className="label">Dictionary</span></button>
        <button className="btn quiet" onClick={() => open('appearance')} aria-expanded={panel === 'appearance'}><Type size={18} /><span className="label">Appearance</span></button>
        <button className="btn" onClick={() => void save()} aria-pressed={saved}>{saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}<span className="label">{saved ? 'Saved' : 'Save for later'}</span></button>
      </header>
      <div className="layout" data-panel={panel !== null}>
        <main>
          <div className="ribbon" role="progressbar" aria-label="Reading progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} style={{ '--read': progress } as React.CSSProperties} />
          <article onDoubleClick={lookUp}>
            <div className="head">
              <p className="muted"><a href={article.url} target="_blank" rel="noopener noreferrer">{article.site}</a></p>
              <h1 lang={article.lang || undefined} dir={article.dir || undefined}>{article.title}</h1>
              {article.byline && <p>{article.byline}</p>}
              <p className="muted">{percent >= 100 ? 'Finished' : percent > 0 ? `${percent}% read, about ${minutesLeft(article.words, progress)} min left` : `About ${minutesLeft(article.words)} min to read`}</p>
              {article.partial && <p className="hint">This is only the part of the page you selected.</p>}
              {unsure && <p className="hint">This page is not laid out like an article, so parts may be missing. <a href={article.url} target="_blank" rel="noopener noreferrer">Open the original</a></p>}
            </div>
            <Body ref={text} html={html} lang={article.lang} dir={article.dir} />
          </article>
        </main>
        {panel && (
          <aside className="panel" aria-label={{ appearance: 'Appearance', dictionary: 'Dictionary', keys: 'Keyboard shortcuts' }[panel]}>
            <div className="row"><h2 className="grow">{{ appearance: 'Appearance', dictionary: 'Dictionary', keys: 'Keyboard shortcuts' }[panel]}</h2><button className="btn quiet icon" aria-label="Close panel" onClick={close}><X size={18} /></button></div>
            {panel === 'appearance' && <><AppearancePanel /><button className="btn quiet" onClick={() => setPanel('keys')}>Keyboard shortcuts</button></>}
            {panel === 'dictionary' && <DictionaryPanel query={query} setQuery={setQuery} article={article} />}
            {panel === 'keys' && <dl className="keys">{KEYS.map(([k, what]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{what}</dd></div>)}</dl>}
          </aside>
        )}
      </div>
      {speech.state !== 'off' && <ListenBar speech={speech} voices={voices} />}
      {notice && <div className="toast" role="alert">{notice}<button className="btn" onClick={() => setNotice('')}>OK</button></div>}
    </>
  );
}

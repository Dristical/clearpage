import '@fontsource-variable/literata';
import '@fontsource-variable/literata/wght-italic.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/400-italic.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/opendyslexic/400.css';
import '@fontsource/opendyslexic/400-italic.css';
import '@fontsource/opendyslexic/700.css';
import { use, Suspense } from 'react';
import { extract } from '../core/extract';
import type { Article } from '../core/schema';
import { getArticle, getCapture, openArticle, patchArticle } from '../data/db';
import { mount } from '../ui/mount';
import { Reader } from './Reader';
import './reader.css';

type Loaded = { article: Article; unsure: boolean } | { problem: keyof typeof PROBLEMS; url?: string };

const PROBLEMS = {
  browser: ['This page belongs to the browser', 'Chrome does not let extensions read its own pages or the Web Store. Open an article on a website and try again.'],
  blocked: ['This page could not be read', 'Chrome or the website did not allow it, or the page is very large. PDF files are not supported either.'],
  none: ['No article was found', 'This page has too little text, or its text is laid out in a way ClearPage cannot follow. You can still select the part you want, right-click it and choose “Read selection in ClearPage”.'],
  gone: ['This article is no longer here', 'Articles you do not save are removed after a week.'],
} as const;

async function load(): Promise<Loaded> {
  const params = new URLSearchParams(location.search);
  const captureId = params.get('capture');
  if (captureId) {
    const capture = await getCapture(captureId);
    if (!capture) return { problem: 'gone' };
    const found = extract(capture);
    if (!found) return { problem: 'none', url: capture.url };
    const article = await openArticle(captureId, capture.url, found);
    // So that reloading or bookmarking this page opens the stored article.
    history.replaceState(null, '', `reader.html?id=${article.id}`);
    return { article, unsure: found.unsure };
  }
  const id = params.get('id');
  if (id) {
    const article = await getArticle(id);
    if (!article) return { problem: 'gone' };
    await patchArticle(id, { openedAt: Date.now() });
    return { article, unsure: false };
  }
  return { problem: params.get('problem') === 'browser' ? 'browser' : params.get('problem') === 'blocked' ? 'blocked' : 'gone' };
}

const loading = load();
function Page() {
  const result = use(loading);
  if ('article' in result) {
    return <><title>{`${result.article.title} | ClearPage`}</title><Reader {...result} /></>;
  }
  const [title, text] = PROBLEMS[result.problem];
  return (
    <main className="problem">
      <title>ClearPage</title>
      <h1>{title}</h1>
      <p>{text}</p>
      <div className="row wrap">
        {result.url && <a className="btn primary" href={result.url}>Open the original</a>}
        <a className="btn" href="library.html">Go to your reading list</a>
      </div>
    </main>
  );
}
mount(<Suspense fallback={<div className="skeleton" role="status">Preparing the article…</div>}><Page /></Suspense>);

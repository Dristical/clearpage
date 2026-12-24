import { isProbablyReaderable, Readability } from '@mozilla/readability';
import DOMPurify from 'dompurify';
import { countWords } from './text';

/** What the service worker copies out of a tab. */
export interface Capture {
  url: string;
  base: string;
  title: string;
  html: string;
  /** Set when some text was selected. */
  selection: string;
}
export interface Extracted {
  title: string;
  byline: string;
  site: string;
  lang: string;
  dir: '' | 'ltr' | 'rtl' | 'auto';
  html: string;
  excerpt: string;
  words: number;
  partial: boolean;
  /** The page was not laid out like an article, so parts may be missing. */
  unsure: boolean;
}

const MIN_WORDS = 80;
const DIRECTIONS = ['ltr', 'rtl', 'auto'] as const;
const clip = (s: string | null | undefined, max: number) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Relative links are resolved by a <base> element. The manifest has to allow it with `base-uri`, because parsed pages inherit that rule. */
function parse(html: string, base: string): Document {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('base').forEach((b) => b.remove());
  const el = doc.createElement('base');
  el.href = base;
  doc.head.prepend(el);
  return doc;
}

/** Embedded players cannot run here, so they become a plain link to the original. */
function linkEmbeds(doc: Document) {
  for (const frame of doc.querySelectorAll('iframe[src]')) {
    const url = URL.parse(frame.getAttribute('src') ?? '', doc.baseURI);
    if (!url || !/(^|\.)(youtube(-nocookie)?\.com|vimeo\.com|ted\.com|dailymotion\.com)$/.test(url.hostname)) continue;
    const p = doc.createElement('p');
    const a = p.appendChild(doc.createElement('a'));
    a.href = url.href;
    a.textContent = `Watch the video: ${clip(frame.getAttribute('title'), 200) || url.hostname}`;
    frame.replaceWith(p);
  }
}

/** Finds the article in a page. Returns null when there is not enough text to be one. */
export function extract(page: Capture): Extracted | null {
  if (page.selection.trim()) {
    const doc = parse(page.selection, page.base);
    absolute(doc);
    const words = countWords(doc.body.textContent);
    if (!words) return null;
    return { title: clip(page.title, 1000), byline: '', site: new URL(page.url).hostname, lang: '', dir: '', html: doc.body.innerHTML, excerpt: clip(doc.body.textContent, 300), words, partial: true, unsure: false };
  }
  const doc = parse(page.html, page.base);
  const unsure = !isProbablyReaderable(doc);
  linkEmbeds(doc);
  const lang = doc.documentElement.lang;
  const found = new Readability(doc, { keepClasses: false }).parse();
  const words = countWords(found?.textContent ?? '');
  if (!found?.content || words < MIN_WORDS) return null;
  return {
    title: clip(found.title || page.title, 1000) || page.url,
    byline: clip(found.byline, 500),
    site: clip(found.siteName, 300) || new URL(page.url).hostname,
    lang: clip(found.lang || lang, 35),
    dir: DIRECTIONS.find((d) => d === found.dir) ?? '',
    html: found.content,
    excerpt: clip(found.excerpt, 300),
    words,
    partial: false,
    unsure,
  };
}

function absolute(doc: Document) {
  for (const a of doc.querySelectorAll('a[href]')) a.setAttribute('href', URL.parse(a.getAttribute('href')!, doc.baseURI)?.href ?? '');
  for (const i of doc.querySelectorAll('img[src]')) i.setAttribute('src', URL.parse(i.getAttribute('src')!, doc.baseURI)?.href ?? '');
}

const TAGS = 'a abbr b bdi bdo blockquote br caption cite code col colgroup dd del details dfn div dl dt em figcaption figure h1 h2 h3 h4 h5 h6 hr i img ins kbd li mark ol p picture pre q rp rt ruby s samp section small source span strong sub summary sup table tbody td tfoot th thead time tr u ul var wbr'.split(' ');
const ATTRS = 'alt cite colspan datetime dir href id lang rowspan scope sizes src srcset start title width height'.split(' ');

/**
 * The only way article HTML reaches the screen. It runs every time an article is shown,
 * so an imported backup is treated with the same suspicion as a web page.
 */
export function safeHtml(html: string, url: string, images: boolean): string {
  const body = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: images ? TAGS : TAGS.filter((t) => !['img', 'picture', 'source'].includes(t)),
    ALLOWED_ATTR: ATTRS,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    // DOMPurify also lets pictures use data: addresses. Nothing inside a picture can run, not even in an SVG.
    ALLOWED_URI_REGEXP: /^(https?:|mailto:|#)/i,
    SANITIZE_NAMED_PROPS: true,
    RETURN_DOM: true,
  }) as HTMLElement;
  const doc = body.ownerDocument;
  const page = url.split('#')[0]!;
  for (const a of body.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href')!;
    const hash = href.startsWith('#') ? href : href.startsWith(`${page}#`) ? href.slice(page.length) : '';
    if (hash.length > 1) a.setAttribute('href', `#user-content-${hash.slice(1)}`);
    else {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
  }
  for (const img of body.querySelectorAll('img')) {
    if (!img.getAttribute('src') && !img.getAttribute('srcset')) { img.remove(); continue; }
    if (!img.hasAttribute('alt')) img.setAttribute('alt', '');
    img.setAttribute('loading', 'lazy');
    img.setAttribute('referrerpolicy', 'no-referrer');
  }
  // Wide content scrolls inside its own box, which has to be reachable with the keyboard.
  for (const wide of body.querySelectorAll('table, pre')) {
    if (wide.parentElement?.closest('table, pre')) continue;
    const box = doc.createElement('div');
    box.className = 'wide';
    box.tabIndex = 0;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', wide.tagName === 'PRE' ? 'Code' : 'Table');
    wide.replaceWith(box);
    box.append(wide);
  }
  return body.innerHTML;
}

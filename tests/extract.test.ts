// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { extract, safeHtml, type Capture } from '../src/core/extract';
import { findSentences, rangeText, sentenceAt } from '../src/reader/spoken';

const para = 'The river moved past the old mill, and the children, who had never seen it so high, stood on the bridge and counted the branches that went by. ';
const page = (body: string, extra: Partial<Capture> = {}): Capture => ({
  url: 'https://news.test/a/story', base: 'https://news.test/a/story', title: 'Story | News', selection: '',
  html: `<html lang="en-GB"><head><title>Story | News</title><meta property="og:site_name" content="The News"><meta name="author" content="Dana Price"></head><body>${body}</body></html>`, ...extra,
});
const article = `<nav><a href="/1">Home</a><a href="/2">Sport</a></nav><div class="ad-banner">BUY NOW</div><article><h1>Story</h1>${`<p>${para.repeat(3)}</p>`.repeat(5)}<p>See <a href="../b">this</a> and <a href="#note">note</a>.</p><img src="/pic.jpg" alt="A mill"><iframe src="https://www.youtube.com/embed/x" title="Mill film"></iframe><p id="note">${para}</p></article><footer>Cookie settings</footer>`;

describe('extract', () => {
  it('keeps the article and leaves the clutter', () => {
    const r = extract(page(article))!;
    expect(r).toMatchObject({ byline: 'Dana Price', site: 'The News', lang: 'en-GB', partial: false, unsure: false });
    expect(r.title).toContain('Story');
    expect(r.html).toContain('counted the branches');
    for (const junk of ['BUY NOW', 'Cookie settings', 'Sport']) expect(r.html).not.toContain(junk);
    expect(r.html).toContain('https://news.test/pic.jpg');
    expect(r.html).toContain('https://news.test/b');
    expect(r.html).toContain('Watch the video: Mill film');
    expect(r.words).toBeGreaterThan(300);
  });
  it('says no to pages without an article', () => {
    expect(extract(page(''))).toBeNull();
    expect(extract(page('<form><input><button>Log in</button></form>'))).toBeNull();
    expect(extract(page('<p>Loading…</p><script>app()</script>'))).toBeNull();
  });
  it('uses the site address when the page does not name itself, and never a guessed author', () => {
    const r = extract({ ...page(''), html: `<title>T</title><body><article>${`<p>${para.repeat(3)}</p>`.repeat(5)}</article>` })!;
    expect(r.site).toBe('news.test');
    expect(r.byline).toBe('');
  });
  it('reads only the selection when there is one', () => {
    const r = extract(page('', { html: '', selection: '<p>Just <a href="/x">this</a> bit.</p>' }))!;
    expect(r).toMatchObject({ partial: true, words: 3, title: 'Story | News' });
    expect(r.html).toContain('https://news.test/x');
  });
});

describe('safeHtml', () => {
  const url = 'https://news.test/a';
  it.each([
    ['<script>alert(1)</script>', /script|alert/],
    ['<img src=x onerror=alert(1)>', /onerror/],
    ['<a href="javascript:alert(1)">x</a>', /javascript/],
    ['<iframe src="https://evil.test"></iframe>', /iframe/],
    ['<svg><script>alert(1)</script></svg>', /svg|script/],
    ['<form action="https://evil.test"><input name=q></form>', /form|input/],
    ['<style>body{display:none}</style><p style="position:fixed">x</p>', /style/],
    ['<a href="data:text/html,<script>alert(1)</script>">x</a>', /data:/],
    ['<math><mtext><table><mglyph><style><img src onerror=alert(1)>', /onerror|style/],
    ['<p class="bar" data-x="1">x</p>', /class="bar"|data-x/],
  ])('removes %s', (html, bad) => expect(safeHtml(html, url, true)).not.toMatch(bad));
  it('opens links in a new tab without telling the site, and keeps footnotes inside the page', () => {
    const out = safeHtml('<a href="https://b.test/">b</a><a href="https://news.test/a#n1">1</a><p id="n1">Note</p>', url, true);
    expect(out).toMatch(/<a href="https:\/\/b\.test\/" target="_blank" rel="noopener noreferrer">/);
    expect(out).toContain('<a href="#user-content-n1">1</a>');
    expect(out).toContain('id="user-content-n1"');
  });
  it('can leave pictures out, and never sends a referrer for them', () => {
    const html = '<figure><img src="https://b.test/p.jpg"><figcaption>Mill</figcaption></figure>';
    expect(safeHtml(html, url, true)).toMatch(/alt="".*referrerpolicy="no-referrer"/);
    expect(safeHtml(html, url, false)).not.toContain('<img');
  });
  it('gives wide content a box that can be reached with the keyboard', () => {
    expect(safeHtml('<table><tbody><tr><td>1</td></tr></tbody></table>', url, true)).toMatch(/<div class="wide" tabindex="0" role="group" aria-label="Table"><table>/);
  });
});

describe('sentences in the page', () => {
  it('finds each one across formatting, in order, and skips code', () => {
    document.body.innerHTML = '<div id="r"><h2>A title</h2><p>First <b>bold</b> one. Second one!</p><pre>let x = 1.</pre><ul><li>Item</li></ul></div>';
    const root = document.getElementById('r')!;
    const list = findSentences(root, 'en');
    expect(list.map(rangeText)).toEqual(['A title', 'First bold one.', 'Second one!', 'Item']);
    expect(sentenceAt(list, root.querySelector('b')!.firstChild!, 1)).toBe('First bold one.');
  });
});

// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { it } from 'vitest';
import { extract, safeHtml } from '../src/core/extract';
it('x', { timeout: 60000 }, () => {
  const out = ['https://en.wikipedia.org/wiki/Watermill', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview', 'https://www.nasa.gov/history/apollo-11-mission-overview/', 'https://example.com', 'https://www.gutenberg.org/'].map((url, i) => {
    const html = readFileSync(`C:/Users/User/AppData/Local/Temp/claude/s/774188582348/scratchpad/real${i + 1}.html`, 'utf8');
    const r = extract({ url, base: url, title: 'tab', html, selection: '' });
    return `${url} raw=${html.length} ` + (r ? `${r.title} | ${r.byline} | ${r.site} | ${r.words} words | unsure ${r.unsure} | safe ${safeHtml(r.html, url, true).length}` : 'no article');
  });
  throw new Error(out.join('\n'));
});

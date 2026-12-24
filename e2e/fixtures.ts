import { test as base, chromium, type BrowserContext, type Page } from '@playwright/test';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ARTICLE, PLAIN } from './sample';

const PAGES: Record<string, string> = { '/article': ARTICLE, '/plain': PLAIN, '/login': '<title>Log in</title><form><input aria-label="Name"><button>Log in</button></form>' };

export interface Extension {
  context: BrowserContext;
  library: () => Promise<Page>;
  site: (path: string) => Promise<Page>;
  /** What clicking the toolbar icon on `page` does, or choosing "Read selection". Returns the tab that opens. */
  read: (page: Page, how?: 'icon' | 'selection') => Promise<Page>;
  restart: () => Promise<void>;
  /** How often the test site was asked for its picture. */
  pictures: () => { count: number; referrers: (string | undefined)[] };
}

/** Clicking the toolbar grants access to one tab. A test cannot click it, so a copy of the manifest gets access to the test site. */
export const test = base.extend<{ ext: Extension }>({
  // eslint-disable-next-line no-empty-pattern
  ext: async ({}, use) => {
    const temp = await mkdtemp(join(tmpdir(), 'clearpage-'));
    const dist = join(temp, 'extension');
    await cp('dist', dist, { recursive: true });
    const manifest = JSON.parse(await readFile(`${dist}/manifest.json`, 'utf8')) as Record<string, unknown>;
    await writeFile(`${dist}/manifest.json`, JSON.stringify({ ...manifest, host_permissions: ['http://*.test/*'] }));
    const pictures = { count: 0, referrers: [] as (string | undefined)[] };
    const server = createServer((req, res) => {
      const path = new URL(req.url!, 'http://x').pathname;
      if (path === '/mill.svg') {
        pictures.count++;
        pictures.referrers.push(req.headers.referer);
        res.setHeader('content-type', 'image/svg+xml').end('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="360"><rect width="800" height="360" fill="#a9c5cf"/><path d="M0 250h800v110H0z" fill="#5f8a99"/><path d="M300 90l110-60 110 60v170H300z" fill="#8b5a4a"/><circle cx="560" cy="215" r="62" fill="none" stroke="#4a3029" stroke-width="14"/></svg>');
      } else res.setHeader('content-type', 'text/html; charset=utf-8').end(PAGES[path] ?? '');
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const port = (server.address() as AddressInfo).port;
    let context!: BrowserContext;
    let id = '';
    const launch = async () => {
      context = await chromium.launchPersistentContext(join(temp, 'profile'), {
        channel: 'chromium', viewport: { width: 1360, height: 900 }, args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--host-resolver-rules=MAP *.test 127.0.0.1'],
      });
      id = new URL((context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))).url()).host;
    };
    await launch();
    const open = async (path: string) => {
      const page = await context.newPage();
      await page.goto(path);
      return page;
    };
    await use({
      get context() { return context; },
      library: () => open(`chrome-extension://${id}/library.html`),
      site: (path) => open(`http://daily.test:${port}${path}`),
      read: async (page, how = 'icon') => {
        const url = page.url();
        const opened = context.waitForEvent('page');
        await context.serviceWorkers()[0]!.evaluate(async ([target, kind]) => {
          const tab = (await chrome.tabs.query({})).find((t) => t.url === target) ?? (await chrome.tabs.query({})).findLast((t) => !t.url)!;
          type Dispatch = { dispatch: (...a: unknown[]) => void };
          if (kind === 'icon') (chrome.action.onClicked as unknown as Dispatch).dispatch(tab);
          else (chrome.contextMenus.onClicked as unknown as Dispatch).dispatch({ menuItemId: 'selection' }, tab);
        }, [url, how] as const);
        const reader = await opened;
        await reader.getByRole('heading', { level: 1 }).waitFor();
        return reader;
      },
      pictures: () => pictures,
      restart: async () => { await context.close(); await launch(); },
    });
    await context.close();
    server.close();
    await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  },
});
export { expect } from '@playwright/test';

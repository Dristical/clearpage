import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { expect, test } from './fixtures';

const css = (page: Page, selector: string, property: string) => page.locator(selector).first().evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), property);

test('turns a cluttered page into an article, and remembers the place after a restart', async ({ ext }) => {
  let page = await ext.read(await ext.site('/article'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The woman who listens to a river');
  await expect(page).toHaveTitle('The woman who listens to a river | ClearPage');
  await expect(page.getByText('Tomas Reed')).toBeVisible();
  for (const junk of ['HUGE SALE', 'Sport', 'Subscribe', 'Cookie settings']) await expect(page.getByText(junk)).toHaveCount(0);
  expect(await page.locator('[onclick], .text script').count()).toBe(0);
  await expect(page.getByRole('link', { name: 'kept at the library' })).toHaveAttribute('href', /^http:\/\/daily\.test:\d+\/notes$/);
  await page.getByRole('button', { name: 'Save for later' }).click();
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();
  const target = page.locator('.text p').nth(8);
  await target.evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 72));
  await expect(page.getByText(/% read, about/)).toBeAttached();
  const url = page.url();
  await page.waitForTimeout(700);
  await ext.restart();

  const library = await ext.library();
  await expect(library.getByRole('list', { name: 'Saved articles' }).getByText(/% read, about/)).toBeVisible();
  await library.getByRole('link', { name: 'The woman who listens to a river' }).click();
  page = library;
  expect(page.url()).toBe(url);
  await expect.poll(async () => Math.round((await page.locator('.text p').nth(8).boundingBox())!.y)).toBeLessThan(110);
  expect((await page.locator('.text p').nth(8).boundingBox())!.y).toBeGreaterThan(20);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('reading settings change the page, last, and reach other open tabs', async ({ ext }) => {
  const page = await ext.read(await ext.site('/article'));
  const other = await ext.library();
  await page.bringToFront();
  await page.getByRole('button', { name: 'Appearance' }).click();
  await page.getByText('Sepia').click();
  await page.getByText('OpenDyslexic').click();
  await page.getByLabel('Text size').fill('28');
  await page.getByLabel('Line spacing').fill('2');
  await page.getByLabel('Line length').fill('45');
  expect(await css(page, '.text p', 'font-size')).toBe('28px');
  expect(await css(page, '.text p', 'line-height')).toBe('56px');
  expect(await css(page, '.text p', 'font-family')).toContain('OpenDyslexic');
  expect(await page.evaluate(() => document.fonts.check('28px OpenDyslexic'))).toBe(true);
  expect(await css(page, 'body', 'background-color')).toBe('rgb(247, 237, 216)');
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'sepia');
  await page.reload();
  expect(await css(page, '.text p', 'font-size')).toBe('28px');
  // Damaged settings must not break the page.
  await page.evaluate(() => localStorage.setItem('settings', '{"size":"big","theme":"dark"'));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await css(page, '.text p', 'font-size')).toBe('20px');
});

test('pictures come without a referrer and can be switched off', async ({ ext }) => {
  const site = await ext.site('/article');
  const before = ext.pictures().count;
  const page = await ext.read(site);
  await expect(page.getByAltText('A mill beside high water')).toBeVisible();
  await expect.poll(() => ext.pictures().count).toBeGreaterThan(before);
  expect(ext.pictures().referrers.at(-1)).toBeUndefined();
  await page.getByRole('button', { name: 'Appearance' }).click();
  await page.getByLabel('Show pictures').uncheck();
  await expect(page.locator('.text img')).toHaveCount(0);
  await expect(page.getByText('The mill at Harrow Weir in spring.')).toBeVisible();
});

test('a double-clicked word is defined offline and saved with its sentence', async ({ ext }) => {
  const page = await ext.read(await ext.site('/article'));
  await page.locator('.text em').first().dblclick();
  await expect(page.getByRole('heading', { name: 'meticulous' })).toBeVisible();
  await expect(page.locator('.definition li').first()).toContainText('precise');
  await page.getByRole('button', { name: 'Save word' }).click();
  await expect(page.locator('.definition').getByRole('button', { name: 'Saved' })).toBeVisible();
  await page.getByLabel('Word').fill('habits');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'habit', exact: true })).toBeVisible();
  await page.getByLabel('Word').fill('zzxq');
  await page.keyboard.press('Enter');
  await expect(page.getByText('“zzxq” is not in the dictionary')).toBeVisible();

  const library = await ext.library();
  await library.getByRole('button', { name: 'Words' }).click();
  await expect(library.getByRole('listitem')).toContainText('In the last week of March the water rises by the height of a door');
  await library.getByLabel('Hide meanings to test yourself').check();
  await expect(library.getByText(/marked by precise/)).toHaveCount(0);
  await library.getByRole('button', { name: 'Show the meaning of meticulous' }).click();
  await expect(library.getByText(/marked by precise/)).toBeVisible();
  const download = library.waitForEvent('download');
  await library.getByRole('button', { name: 'Export for flashcards' }).click();
  expect(await readFile(await (await download).path(), 'utf8')).toContain('"meticulous"');
  await library.getByLabel('Learned: meticulous').click();
  await expect(library.getByText('No words in this list.')).toBeVisible();
  await library.getByLabel('Show').selectOption('learned');
  await library.getByRole('button', { name: 'Delete: meticulous' }).click();
  await expect(library.getByText('No words yet')).toBeVisible();
  await library.getByRole('button', { name: 'Undo' }).click();
  await expect(library.getByRole('heading', { name: 'meticulous' })).toBeVisible();
});

/** Real voices differ between computers and make sound, so a silent one stands in. */
const fakeVoice = () => {
  const spoken: string[] = [];
  let current: SpeechSynthesisUtterance | null = null;
  const voices = [{ name: 'Cloud', lang: 'en-US', voiceURI: 'cloud', localService: false, default: false }, { name: 'Local', lang: 'en-US', voiceURI: 'local', localService: true, default: true }];
  const fake = Object.assign(new EventTarget(), { getVoices: () => voices, speak: (u: SpeechSynthesisUtterance & { text: string }) => { spoken.push(u.text); current = u; }, cancel: () => { current = null; } });
  Object.defineProperty(window, 'speechSynthesis', { value: fake });
  Object.assign(window, {
    SpeechSynthesisUtterance: class { constructor(public text: string) {} },
    spoken,
    finish: () => { current?.onend?.(new Event('end') as SpeechSynthesisEvent); },
  });
};
type Fake = Window & { spoken: string[]; finish: () => void };

test('reads aloud sentence by sentence, with a voice on this computer by default', async ({ ext }) => {
  await ext.context.addInitScript(fakeVoice);
  const page = await ext.read(await ext.site('/article'));
  const last = () => page.evaluate(() => (window as unknown as Fake).spoken.at(-1));
  const marked = () => page.evaluate(() => [...(CSS.highlights.get('spoken') ?? [])].map(String).join(''));
  await page.getByRole('button', { name: 'Listen' }).click();
  await expect(page.getByLabel('Voice')).toHaveValue('local');
  expect(await last()).toContain('For most of the year');
  await page.evaluate(() => (window as unknown as Fake).finish());
  expect(await last()).toMatch(/^It slides past the mill/);
  expect(await marked()).toMatch(/^It slides past the mill/);
  await page.keyboard.press(']');
  expect(await last()).toMatch(/^Then the snow melts/);
  await page.keyboard.press('[');
  expect(await last()).toMatch(/^It slides past/);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.evaluate(() => (window as unknown as Fake).finish());
  expect(await last()).toMatch(/^It slides past/);
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByLabel('Voice').selectOption('cloud');
  await expect(page.getByText('sends the article’s text to its maker')).toBeVisible();
  await page.getByRole('button', { name: 'Stop reading aloud' }).click();
  expect(await marked()).toBe('');
});

test('explains itself on pages it cannot read', async ({ ext }) => {
  const login = await ext.read(await ext.site('/login'));
  await expect(login.getByRole('heading', { name: 'No article was found' })).toBeVisible();
  await expect(login.getByRole('link', { name: 'Open the original' })).toHaveAttribute('href', /\/login$/);
  const internal = await ext.context.newPage();
  await internal.goto('chrome://version');
  await expect((await ext.read(internal)).getByRole('heading', { name: 'This page belongs to the browser' })).toBeVisible();
  const gone = await ext.library();
  await gone.goto(gone.url().replace('library.html', 'reader.html?id=nope'));
  await expect(gone.getByText('Articles you do not save are removed after a week.')).toBeVisible();
  await expect((await ext.read(await ext.site('/plain'))).getByText('not laid out like an article')).toBeVisible();
});

test('reads only the selected part of a page', async ({ ext }) => {
  const site = await ext.site('/article');
  await site.locator('article p').nth(2).selectText();
  const page = await ext.read(site, 'selection');
  await expect(page.getByText('only the part of the page you selected')).toBeVisible();
  await expect(page.locator('.text')).toContainText('Ines Falk');
  await expect(page.locator('.text')).not.toContainText('snow melts');
});

test('backups move articles and words, and a hostile one is harmless', async ({ ext }) => {
  const page = await ext.read(await ext.site('/article'));
  await page.keyboard.press('s');
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();
  const library = await ext.library();
  await library.getByRole('button', { name: 'Backup and theme' }).click();
  const download = library.waitForEvent('download');
  await library.getByRole('button', { name: 'Save a backup' }).click();
  const backup = JSON.parse(await readFile(await (await download).path(), 'utf8')) as { articles: Record<string, unknown>[] };
  expect(backup.articles).toHaveLength(1);
  const upload = (text: string) => library.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await upload('{"hello":1}');
  await expect(library.getByRole('alert')).toHaveText('This file is not a ClearPage backup.');
  backup.articles = [{ ...backup.articles[0], id: 'evil', title: 'Evil', html: '<p>Hello</p><img src=x onerror="window.hacked=1"><script>window.hacked=1</script>' }];
  await upload(JSON.stringify(backup));
  await expect(library.getByText('Done. Added 1 article and 0 words.')).toBeVisible();
  await library.getByRole('button', { name: 'Close' }).click();
  await library.getByRole('link', { name: 'Evil' }).click();
  await expect(library.getByText('Hello')).toBeVisible();
  expect(await library.evaluate(() => 'hacked' in window)).toBe(false);
});

test('works from the keyboard, and single-key shortcuts can be switched off', async ({ ext }) => {
  const page = await ext.read(await ext.site('/article'));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('+');
  expect(await css(page, '.text p', 'font-size')).toBe('21px');
  await page.keyboard.press('d');
  await page.getByLabel('Word').fill('sad');
  expect(await page.getByLabel('Word').inputValue()).toBe('sad');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('complementary')).toHaveCount(0);
  await page.keyboard.press('?');
  await expect(page.getByRole('heading', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('a');
  await page.getByLabel('Single-key shortcuts').uncheck();
  await page.keyboard.press('Escape');
  await page.keyboard.press('+');
  expect(await css(page, '.text p', 'font-size')).toBe('21px');
});

for (const theme of ['light', 'sepia', 'dark']) test(`accessible in the ${theme} theme, and fits a narrow window`, async ({ ext }) => {
  const page = await ext.read(await ext.site('/article'));
  await page.locator('.text em').first().dblclick();
  await page.getByRole('button', { name: 'Save word' }).click();
  await page.keyboard.press('s');
  const library = await ext.library();
  for (const target of [page, library]) {
    await target.evaluate((t) => { localStorage.setItem('settings', JSON.stringify({ theme: t })); }, theme);
    await target.reload();
    await expect(target.getByRole('heading', { level: 1 })).toBeVisible();
  }
  for (const panel of ['Dictionary', 'Appearance']) {
    await page.getByRole('button', { name: panel }).click();
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => [theme, panel, v.id, v.nodes[0]?.html])).toEqual([]);
  }
  await library.getByRole('button', { name: 'Words' }).click();
  expect((await new AxeBuilder({ page: library }).analyze()).violations.map((v) => [theme, v.id, v.nodes[0]?.html])).toEqual([]);
  for (const target of [page, library]) {
    await target.setViewportSize({ width: 360, height: 700 });
    expect(await target.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});

test('screenshots', async ({ ext }) => {
  test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1 to update the pictures in docs');
  await ext.context.addInitScript(fakeVoice);
  const page = await ext.read(await ext.site('/article'));
  await page.keyboard.press('s');
  await page.locator('.text em').first().dblclick();
  await page.getByRole('button', { name: 'Save word' }).click();
  // Colour changes fade in, so the page needs a moment before each picture.
  const shot = async (name: string, p = page) => { await p.waitForTimeout(300); await p.screenshot({ path: `docs/screenshots/${name}.png` }); };
  await page.evaluate(() => { getSelection()?.removeAllRanges(); });
  await shot('dictionary');
  await page.evaluate(() => scrollTo(0, 700));
  await page.getByRole('button', { name: 'Appearance' }).click();
  await page.getByText('Sepia').click();
  await shot('sepia');
  await page.getByText('Dark', { exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Listen' }).click();
  await shot('dark-listen');
  const library = await ext.library();
  await library.evaluate(() => { localStorage.setItem('settings', '{"theme":"light"}'); });
  await library.reload();
  await library.getByRole('button', { name: 'Words' }).click();
  await expect(library.getByRole('heading', { name: 'meticulous' })).toBeVisible();
  await library.evaluate(() => document.fonts.ready.then(() => undefined));
  await library.setViewportSize({ width: 1100, height: 420 });
  await shot('words', library);
});

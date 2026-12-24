import type { Capture } from '../core/extract';
import { addCapture, cleanUp } from '../data/db';

/** Runs inside the web page, so it can use nothing from this file. */
function collect(wantSelection: boolean) {
  let selection = '';
  const s = getSelection();
  if (wantSelection && s && !s.isCollapsed) {
    const box = document.createElement('div');
    for (let i = 0; i < s.rangeCount; i++) box.append(s.getRangeAt(i).cloneContents());
    selection = box.innerHTML;
  }
  return { base: document.baseURI, title: document.title, html: selection ? '' : document.documentElement.outerHTML, selection };
}
const MAX_PAGE = 15_000_000;

function openTab(path: string, tab?: chrome.tabs.Tab) {
  // Next to the original page, and "back" to it when the reader is closed.
  return chrome.tabs.create({ url: chrome.runtime.getURL(path), ...(tab?.id === undefined ? {} : { index: tab.index + 1, openerTabId: tab.id }) });
}

/** Works only on the tab the person just used ClearPage on (`activeTab`). */
async function read(tab: chrome.tabs.Tab | undefined, selection = false): Promise<void> {
  if (tab?.id === undefined || !tab.url || !/^https?:/.test(tab.url)) {
    // Chrome hides the address of its own pages. On ClearPage's pages the button leads to the reading list.
    await openTab(tab?.url?.startsWith(chrome.runtime.getURL('')) ? 'library.html' : 'reader.html?problem=browser', tab);
    return;
  }
  let id: string;
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: collect, args: [selection] });
    const page = r?.result;
    if (!page || page.html.length + page.selection.length > MAX_PAGE) throw new Error('empty or too large');
    id = await addCapture({ ...page, url: tab.url } satisfies Capture);
  } catch (e) {
    console.warn('ClearPage could not read the page:', e);
    await openTab('reader.html?problem=blocked', tab);
    return;
  }
  await openTab(`reader.html?capture=${id}`, tab);
}

chrome.action.onClicked.addListener((tab) => void read(tab));
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'page', title: 'Read in ClearPage', contexts: ['page'] });
    chrome.contextMenus.create({ id: 'selection', title: 'Read selection in ClearPage', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'library', title: 'Reading list and words', contexts: ['action'] });
  });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'library') void openTab('library.html', tab);
  else void read(tab, info.menuItemId === 'selection');
});
chrome.runtime.onStartup.addListener(() => void cleanUp());

# How ClearPage works

1. The service worker copies the page's HTML when you click the icon, and stores it in IndexedDB.
2. A reader tab opens, finds the article with Readability, and stores the result. The copy is deleted.
3. The article is cleaned with DOMPurify each time it is shown.

- `src/core`: extraction, dictionary, text, export and data shapes. No browser extension APIs.
- `src/data`: IndexedDB.
- `src/reader`, `src/library`: React pages.
- `scripts/dictionary.mjs`: turns WordNet into 541 small files. Looking up a word loads one of them.

## Decisions

**A separate tab, not a changed page.** Rewriting the page in place would let its scripts and styles interfere. A separate page also gives articles an address that can be reloaded and bookmarked.

**Clean on display, not only on arrival.** Articles also come from backup files, which anyone can edit. `safeHtml` is the only way article HTML reaches the screen. The content security policy blocks scripts as a second layer.

**`base-uri` in the manifest.** Relative links are resolved with a `<base>` element in a parsed copy of the page. Parsed documents inherit the extension's security policy, so `base-uri 'none'` silently broke every relative picture. Only a test in a real browser showed it.

**Say when it fails.** Below 80 words the page is reported as "no article". If Readability's own check doubts the page, the reader shows a warning above the text.

**Place by paragraph.** The place is stored as a paragraph number, not a scroll distance, so it survives a change of font or window size.

**One sentence per utterance.** Chrome can cut off long speech and is unreliable at pausing. Speaking one sentence at a time avoids both, and makes marking and skipping simple.

**Settings in localStorage.** It is synchronous, so a page opens in the right theme without a flash. Each value is checked on its own, so one damaged value does not reset the others.

# ClearPage

A Chrome extension that turns a cluttered article into a calm page you can adjust. It reads aloud, explains words offline, and keeps your new vocabulary with the sentence you found it in.

![An article in ClearPage, with the dictionary explaining a word](docs/screenshots/dictionary.png)

| Sepia, with appearance settings | Dark, reading aloud |
|---|---|
| ![Sepia theme](docs/screenshots/sepia.png) | ![Dark theme](docs/screenshots/dark-listen.png) |

![The word list](docs/screenshots/words.png)

The article and people in the screenshots are invented.

## Features

- **Clean articles** from most news sites, blogs and reference pages. If a page has no article, ClearPage says so. You can also open just the part you select.
- **Your way of reading**: four typefaces (including Atkinson Hyperlegible and OpenDyslexic), text size, line spacing, line length, and light, sepia and dark themes.
- **Offline dictionary** with about 147,000 English words and phrases. Double-click a word to look it up. It understands forms such as "went" and "wolves".
- **Word list** with the meaning, sentence and article. You can test yourself, mark words as learned, and export to flashcard apps such as Anki.
- **Read aloud**, sentence by sentence, with the voices on your computer. The current sentence is marked.
- **Reading list** that remembers the paragraph you were on. A ribbon in the margin grows as you read.
- **Keyboard shortcuts** for everything. Press <kbd>?</kbd> to see them. Single-key shortcuts can be switched off.

## Install

ClearPage is not in the Chrome Web Store yet.

1. Install [Node.js](https://nodejs.org) 22 or newer.
2. Run `npm install`, then `npm run build`.
3. Open `chrome://extensions`, switch on **Developer mode**, choose **Load unpacked** and pick the `dist` folder.

It needs Chrome 126 or newer. Click the icon on an article, or press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>.

## Permissions

| Permission | Why |
|---|---|
| `activeTab`, `scripting` | Copy the page you are on, only when you ask |
| `contextMenus` | The right-click menu |
| `unlimitedStorage` | Keep a long reading list from being cleared by Chrome |

See [Privacy](docs/PRIVACY.md) for the two things that can reach the internet: pictures, and online voices if you choose one.

## Limits

- It does not work on every website. Pages that draw their text as pictures, use closed components, or load only while you scroll can come out incomplete or empty.
- It shows what your browser received. It does not get around paywalls or logins.
- PDFs, Chrome's own pages and the Web Store cannot be opened.
- The dictionary is English only and has few names.
- Pictures are not stored, so they need a connection.

## Development

```
npm run dev        rebuild on every change (run "npm run dictionary" once first)
npm run check      dictionary, types, lint, unit tests, build
npm run test:e2e   browser tests on the built extension (first: npx playwright install chromium --no-shell)
```

Built with TypeScript, React, Vite, [Readability](https://github.com/mozilla/readability), DOMPurify, IndexedDB, Zod, Vitest and Playwright. [How it works](docs/ARCHITECTURE.md).

Browser tests open a cluttered test page in Chromium and check the result, settings, dictionary, word list, backups, restarts, narrow windows and accessibility in every theme. Tests use a silent stand-in for the voice, and send the toolbar click as an event, because a test cannot click Chrome's toolbar.

## Roadmap

- Chrome Web Store release
- Highlights and notes in articles
- Dictionaries for other languages

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md).

Developed with AI assistance (Claude Code). [MIT license](LICENSE). Definitions come from [WordNet](https://wordnet.princeton.edu/) by Princeton University, under the licence included in the `dictionary` folder of the build. The bundled fonts use the SIL Open Font License.

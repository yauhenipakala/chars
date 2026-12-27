# AGENTS.md

Working spec for this repository. It describes how the app behaves today and the rules to keep when changing it.

Maintenance rule: any change to behavior, structure, build or deployment must update this file in the same change. User-facing behavior is also described in [`README.md`](README.md), so keep both aligned.

## Overview

A single-page, browser-only tool that reveals invisible and non-printable Unicode characters in pasted text. Live at <https://ypakala.com/chars/>.

- Plain JavaScript (ES modules), HTML and CSS. No framework, no TypeScript.
- Vite builds it and Vitest tests it. All dependencies are `devDependencies`; nothing from npm ships to the browser.

## Principles

- **Private:** no network requests at runtime, cookies, storage, analytics, or third-party scripts or fonts. The page and README promise this to users.
- **Safe rendering:** user text reaches the DOM only through `textContent`. Never use `innerHTML` for it.
- **No runtime dependencies** without a strong reason.

## Commands

Node version is set in [`mise.toml`](mise.toml). CI uses the same major version.

```sh
npm install
npm run dev        # dev server
npm test           # all tests, once
npm run build      # production bundle in dist/
npm run preview    # serve dist/ locally
```

Run `npm test` and `npm run build` before committing code changes. There is no linter; follow [`.editorconfig`](.editorconfig) and the surrounding style.

[`.mcp.json`](.mcp.json) adds the Chrome DevTools MCP server, for checking the page in a real browser. It needs Chrome, uses a temporary profile, and has usage statistics and CrUX lookups turned off. Start `npm run dev` first, then open the URL it prints. Use it to check visual and interaction changes, which the tests do not cover.

## Structure

| Path | Role |
| --- | --- |
| `src/index.html` | Page markup and legend, plus the links (collapsed by default) and the privacy note (open by default), both in `<details>` |
| `src/style.css` | All styles; colors are CSS variables with light and dark values; keep text contrast at 4.5:1 or higher. Up to 640px wide, the page drops the card design and uses the full width |
| `src/js/viewChars.js` | Pure logic: classify characters, build tokens, count, clean text. No DOM access |
| `src/js/render.js` | Turns results into DOM nodes and text (summary, findings list, output); calculates how far to move a tooltip to keep it on screen |
| `src/js/main.js` | Wires the page together: demo text, input events, Clear button, counts, textarea auto-grow, tooltip position |
| `test/viewChars.test.js` | Logic tests, run in Node |
| `test/render.test.js` | DOM tests, run in jsdom through a per-file `@vitest-environment` comment |

Data flow: input text → `analyze()` → tokens, counts and findings → `renderTokens()`, `summaryText()` and `renderFindings()` → `#output`, `#summary` and `#findings`. Input is debounced by 100 ms.

Keep `viewChars.js` free of DOM code so that it stays testable in Node.

## Behavior

### Page order

The page answers one question: is anything hidden in this text? After the input come the marked text, the counts, the summary, the list of what was found and the color legend. Keep anything new from pushing these down on a phone.

- The input is the most prominent element: accent-colored frame, larger text. The result under it has a small label ("What's really in your text:") and a thin gray border, so that it is not mistaken for a second input.
- The input starts at 5 lines, grows with its content up to about a third of the screen height, then scrolls.
- The findings list has one row per kind of character, in order of first appearance: badge, readable name, code point (unless the badge shows it) and count. It shows at most 8 kinds and says how many are left.
- **Copy clean text** puts a cleaned copy on the clipboard and leaves the input unchanged. It is shown only when cleaning would change the text. It is the only filled button on the page.
- Clear empties the input and focuses it. It is not shown when the input is empty.

### Characters

Text is processed by Unicode code point, not by UTF-16 unit or grapheme. An emoji stored as a surrogate pair is one character; a letter followed by a combining accent is two.

`categoryOf()` picks the category, which sets the color. The checks run in this order, and the first match wins:

| Category | Matches |
| --- | --- |
| `linebreak` | CR, LF, `Zl`, `Zp` |
| `whitespace` | Tab, `Zs` (space, no-break space, thin space, ...), and letters and symbols that draw nothing (`BLANK`: Hangul fillers, U+2800, U+1D159) |
| `mark` | `Mn`, `Me` |
| `printable` | `L`, `M`, `N`, `P`, `S` |
| `format` | `Cf` (zero-width characters, BOM, bidi marks, ...) |
| `control` | `Cc` |
| `other` | Everything else |

`whitespace` must stay before `printable`, because `BLANK` characters are `L` or `S`. A test checks that nothing Unicode calls default-ignorable is ever `printable`.

`mark` must stay before `printable`, because `Mn` and `Me` are part of `M`. Spacing marks (`Mc`) are deliberately printable.

`charInfo()` picks the label:

| Character | Label |
| --- | --- |
| CR, LF | `CR`, `LF` |
| Tab | `⟶` |
| Space | `·`, faint and without a badge |
| Combining mark | The mark on a dotted circle (U+25CC) |
| Printable | The character itself |
| Anything else | `0xNN` up to U+00FF, `U+XXXX` above |

Tooltips show the name (if any), `U+XXXX`, the decimal code point and the category. Names come from the `NAMES` map, with a fallback for each category. A tooltip is centered on its character and moved sideways when it would be cut off at the edge of the screen.

Long output wraps between characters, never inside a badge such as `U+200B`. Badges are inline blocks for this, because Safari does not break lines between inline elements with `white-space: nowrap`. Letters stay inline, so that right-to-left words keep their order. Check layout changes in Safari as well as Chrome.

### Line breaks

CRLF, a lone CR and a lone LF each show their badges and then break the line exactly once. U+2028 and U+2029 are coloured as line breaks but do not break the line.

In the page itself only LF occurs, because a browser's textarea turns pasted CR and CRLF into LF. The CR handling applies to `analyze()` when it is called directly.

### Counts

- **Characters:** code points.
- **Hidden** (the summary): every character that is not `printable`, except ordinary spaces (U+0020) and line feeds, which are expected in any text.
- **Bytes:** UTF-8 length.

### Cleaning

`cleanText()` must never damage visible text.

- **Removed:** format and control characters, blank characters without width, tag characters outside regional flags, and all general combining marks (`MARK_RANGES`) on a letter that has more than 3 of them ("Zalgo" text). A real accent on such a letter is lost too.
- **Trimmed:** blank lines before and after the text. The first line's indent and the last line's trailing spaces stay.
- **Replaced:** unusual spaces, and blank characters that take up space (U+2800, U+3164, U+FFA0), become an ordinary space; vertical tab, form feed, U+0085, U+2028 and U+2029 become a line feed.
- **Kept:** tabs, CR, LF, up to 3 general combining marks on a letter, marks of specific scripts (Hebrew, Thai and others), variation selectors, visible Arabic number signs, and zero-width joiners inside emoji or in scripts that need them for spelling (Arabic, Devanagari and others). Blank characters stay inside Braille, Old Korean syllables and musical notation. Unassigned and private-use characters are kept too, because their meaning is unknown.

So a text can still have hidden characters after cleaning, for example combining marks.

## Common changes

**Name a character:** add its code point to `NAMES` in `viewChars.js`.

**Add or rename a category:**

1. `categoryOf()`, `CATEGORY_LABEL` and `FALLBACK_NAME` in `viewChars.js`
2. `--cat-*` variables, light and dark, plus the `.swatch` and `.char` rules in `style.css`
3. The legend in `index.html`
4. Tests, this file and the README

In source and tests, write invisible characters as explicit code points (`String.fromCodePoint(0x200b)`) or escapes, never as literal characters.

## Build and deployment

- The Vite root is `src/`; output goes to `dist/` in the project root. Vitest's root is set back to the project root in [`vite.config.js`](vite.config.js).
- `base: './'` keeps asset URLs relative, because the site is served from a subfolder. Do not add root-absolute URLs such as `/assets/...`.

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) tests, builds and uploads the site on every push to `main`, except pushes that change only Markdown or `.vscode/`. **Pushing to `main` publishes to the live site.**

- Upload uses `lftp` over FTP with TLS. The host rejects unencrypted connections, so keep `ftp:ssl-force` on.
- Files go to the FTP account's login directory. That account must open in this app's own folder, or the upload would overwrite another site's `index.html`.
- Old files are not deleted from the server, so hashed assets from earlier builds remain.
- `FTP_SERVER`, `FTP_USERNAME` and `FTP_PASSWORD` are secrets of the `ypakala.com` GitHub environment. Never commit or print them.

## Licence

MIT. Keep both copyright lines in [`LICENSE`](LICENSE): the project was inspired by [BurninLeo/see-non-printable-characters](https://github.com/BurninLeo/see-non-printable-characters).

# Is something hidden in your text?

A pure-JavaScript, browser-only tool that reveals invisible / non-printable
Unicode characters hidden in a string — non-breaking spaces, zero-width spaces,
BOMs, control characters, and the like. Useful for diagnosing text bugs where a
copy-pasted string behaves unexpectedly.

Inspired by [BurninLeo/see-non-printable-characters](https://github.com/BurninLeo/see-non-printable-characters).

## Features

- **Clear answer** — says how many hidden characters the text has and lists
  each kind by name. Ordinary spaces and line feeds are not counted.
- **Copy clean text** — copies your text without invisible characters and
  piled-up accents ("Zalgo" text), without blank lines around it, and with
  ordinary spaces. Normal accents, emoji and joiners that some scripts need are
  kept.
- **Reveals invisible characters** — walks the input one Unicode code point at a
  time and shows control characters, tabs, spaces, and other non-printables as
  labelled badges, while printable characters render as themselves.
- **Details on hover** — each character has a tooltip with its decimal code point
  and hex/`\u` form; a line below the output reports the character count (code points) and
  byte count (UTF-8).
- **Live rendering** — the output updates as you type; there is no submit button.
- **Intuitive newlines** — every CR, LF, or CRLF shows its badge and breaks the
  line exactly once (the original PHP tool deferred the break by one newline).
- **Private** — fully client-side with no backend and no runtime network
  requests. Text you paste is analyzed in your browser and is never uploaded,
  transmitted, logged, or stored; no cookies, analytics, or third-party scripts.
- **Works offline** — once the page has loaded it needs no connection, and the
  built app is just static HTML, CSS, and JS you can host anywhere.

## How it works

Each character is shown as:

| Character | Shown as |
|-----------|----------|
| Carriage return (U+000D) | `CR` badge + line break |
| Line feed (U+000A) | `LF` badge + line break |
| Tab (U+0009) | arrow badge |
| Space (U+0020) | faint middle dot |
| Printable (letter, mark, number, punctuation, symbol) | the glyph itself |
| Anything else | hex badge (`0xNN` or `U+XXXX`) |

## Development

Requires Node (see `mise.toml`).

```sh
npm install        # install dependencies
npm run dev        # start the Vite dev server
npm test           # run the unit + render tests once
npm run build      # build a production bundle into dist/
npm run preview    # serve the production build locally
```


---
&copy; 2026 [Yauheni Pakala](https://ypakala.com) | MIT

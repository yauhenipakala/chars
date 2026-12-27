import { describe, it, expect } from 'vitest';
import { codePointHex, charInfo, analyze, cleanText } from '../src/js/viewChars.js';

const NBSP = String.fromCodePoint(0x00a0);
const ELLIPSIS = String.fromCodePoint(0x2026);
const ZWSP = String.fromCodePoint(0x200b);
const BOM = String.fromCodePoint(0xfeff);
const EMOJI = String.fromCodePoint(0x1f600); // astral, encodes as a surrogate pair
const ARROW = String.fromCodePoint(0x27f6);
const MIDDLE_DOT = String.fromCodePoint(0x00b7);
const ESC = String.fromCodePoint(0x1b); // C0 control
const COMBINING_ACUTE = String.fromCodePoint(0x0301); // non-spacing mark
const DOTTED_CIRCLE = String.fromCodePoint(0x25cc);

const countBreaks = (tokens) => tokens.filter((t) => t.type === 'break').length;
const kinds = (tokens) => tokens.filter((t) => t.type === 'char').map((t) => t.info.kind);

describe('codePointHex', () => {
  it('formats single-byte code points as 0xNN', () => {
    expect(codePointHex(0x1b)).toBe('0x1B');
    expect(codePointHex(0x00a0)).toBe('0xA0');
    expect(codePointHex(0x09)).toBe('0x09');
  });

  it('formats larger code points as U+XXXX', () => {
    expect(codePointHex(0x200b)).toBe('U+200B');
    expect(codePointHex(0xfeff)).toBe('U+FEFF');
    expect(codePointHex(0x1f600)).toBe('U+1F600');
  });
});

describe('charInfo classification', () => {
  it('classifies carriage return and line feed as line breaks', () => {
    expect(charInfo('\r')).toMatchObject({ kind: 'cr', label: 'CR', category: 'linebreak' });
    expect(charInfo('\n')).toMatchObject({ kind: 'lf', label: 'LF', category: 'linebreak' });
  });

  it('classifies tab and space as whitespace with placeholder glyphs', () => {
    expect(charInfo('\t')).toMatchObject({ kind: 'tab', label: ARROW, category: 'whitespace' });
    expect(charInfo(' ')).toMatchObject({
      kind: 'space',
      label: MIDDLE_DOT,
      category: 'whitespace',
    });
  });

  it('shows printable characters as themselves', () => {
    expect(charInfo('A')).toMatchObject({ kind: 'printable', label: 'A', category: 'printable' });
    expect(charInfo(ELLIPSIS)).toMatchObject({ kind: 'printable', label: ELLIPSIS });
    // Emoji are Unicode symbols, so they are printable and kept as one code point.
    expect(charInfo(EMOJI)).toMatchObject({ kind: 'printable', label: EMOJI, codePoint: 0x1f600 });
  });

  it('classifies invisible characters as hex badges by category', () => {
    // NBSP is a space separator -> whitespace.
    expect(charInfo(NBSP)).toMatchObject({ kind: 'hex', label: '0xA0', category: 'whitespace' });
    // Zero-width space and BOM are format characters.
    expect(charInfo(ZWSP)).toMatchObject({ kind: 'hex', label: 'U+200B', category: 'format' });
    expect(charInfo(BOM)).toMatchObject({ kind: 'hex', label: 'U+FEFF', category: 'format' });
    // A bare C0 control code.
    expect(charInfo(ESC)).toMatchObject({ kind: 'hex', label: '0x1B', category: 'control' });
  });

  it('flags combining marks and renders them on a dotted circle', () => {
    const info = charInfo(COMBINING_ACUTE);
    expect(info.kind).toBe('mark');
    expect(info.category).toBe('mark');
    expect(info.label).toBe(DOTTED_CIRCLE + COMBINING_ACUTE);
    expect(info.tooltip.category).toBe('Combining mark');
  });

  it('classifies letters and symbols that draw nothing as whitespace', () => {
    const blanks = {
      '\u115f': 'HANGUL CHOSEONG FILLER',
      '\u1160': 'HANGUL JUNGSEONG FILLER',
      '\u2800': 'BRAILLE PATTERN BLANK',
      '\u3164': 'HANGUL FILLER',
      '\uffa0': 'HALFWIDTH HANGUL FILLER',
      '\u{1d159}': 'MUSICAL SYMBOL NULL NOTEHEAD',
    };
    for (const [char, name] of Object.entries(blanks)) {
      expect(charInfo(char)).toMatchObject({ kind: 'hex', category: 'whitespace', name });
    }
    expect(charInfo('\u3164').label).toBe('U+3164');
  });

  it('never treats a character that Unicode calls ignorable as printable', () => {
    const missed = [];
    for (let cp = 0; cp <= 0x10ffff; cp++) {
      const char = String.fromCodePoint(cp);
      if (/^\p{Default_Ignorable_Code_Point}$/u.test(char) && charInfo(char).category === 'printable') {
        missed.push(cp.toString(16));
      }
    }
    expect(missed).toEqual([]);
  });

  it('resolves Unicode names for known characters', () => {
    expect(charInfo(ZWSP).name).toBe('ZERO WIDTH SPACE');
    expect(charInfo(NBSP).name).toBe('NO-BREAK SPACE');
    expect(charInfo(ESC).name).toBe('ESCAPE');
  });

  it('exposes name, code, decimal and category for the tooltip', () => {
    expect(charInfo(ZWSP).tooltip).toEqual({
      name: 'ZERO WIDTH SPACE',
      code: 'U+200B',
      decimal: '8203',
      category: 'Format',
    });
  });
});

describe('analyze counts', () => {
  it('counts ASCII by code point and byte identically', () => {
    const { charCount, byteCount } = analyze('AB');
    expect(charCount).toBe(2);
    expect(byteCount).toBe(2);
  });

  it('counts a non-breaking space as 1 char / 2 bytes', () => {
    const { charCount, byteCount } = analyze(NBSP);
    expect(charCount).toBe(1);
    expect(byteCount).toBe(2);
  });

  it('counts an astral emoji as 1 char / 4 bytes', () => {
    const { charCount, byteCount } = analyze(EMOJI);
    expect(charCount).toBe(1);
    expect(byteCount).toBe(4);
  });

  it('splits stacked combining marks out and counts them as hidden', () => {
    // A base letter with three stacked combining marks (Zalgo-style).
    const zalgo = 'a' + COMBINING_ACUTE + String.fromCodePoint(0x0323, 0x0342);
    const { charCount, hiddenCount } = analyze(zalgo);
    expect(charCount).toBe(4); // base + 3 marks, each its own code point
    expect(hiddenCount).toBe(3); // the marks are flagged, the base letter is not
  });
});

describe('analyze findings', () => {
  it('does not count ordinary spaces and line feeds as hidden', () => {
    const { hiddenCount, findings } = analyze('two words\nnext line');
    expect(hiddenCount).toBe(0);
    expect(findings).toEqual([]);
  });

  it('counts tabs, carriage returns and unusual spaces as hidden', () => {
    expect(analyze('a\tb\r\n' + NBSP).hiddenCount).toBe(3);
  });

  it('groups hidden characters by code point in order of first appearance', () => {
    const { findings } = analyze(ZWSP + 'a' + NBSP + 'b' + ZWSP);
    expect(findings.map((f) => [f.info.codePoint, f.count])).toEqual([
      [0x200b, 2],
      [0x00a0, 1],
    ]);
  });
});

describe('cleanText', () => {
  it('removes zero-width, bidi and control characters', () => {
    expect(cleanText(BOM + 'be' + ZWSP + 'hind\u00ad\u202e\u2060' + ESC)).toBe('behind');
  });

  it('replaces unusual spaces with ordinary ones', () => {
    expect(cleanText('a' + NBSP + 'b\u2009c\u3000d')).toBe('a b c d');
  });

  it('replaces unusual line separators with a line feed', () => {
    expect(cleanText('a\u2028b\u2029c\u0085d\u000be')).toBe('a\nb\nc\nd\ne');
  });

  it('keeps ordinary text, tabs, line breaks and accents as they are', () => {
    const text = 'Two words,\ta tab\r\n\r\nand cafe' + COMBINING_ACUTE;
    expect(cleanText(text)).toBe(text);
  });

  it('removes blank lines around the text, but not inside it', () => {
    expect(cleanText('\n\nSee' + NBSP + 'it\n\n\n')).toBe('See it');
    expect(cleanText('\r\n \t\r\na\n\nb\r\n\t\r\n')).toBe('a\n\nb');
    expect(cleanText(ZWSP + '\na\n' + BOM)).toBe('a');
    expect(cleanText('\n\n')).toBe('');
  });

  it('keeps the indent of the first line and spaces after the last one', () => {
    expect(cleanText('\n    indented\nend  \n')).toBe('    indented\nend  ');
    expect(cleanText('  a  ')).toBe('  a  ');
  });

  it('keeps joiners inside emoji but removes stray ones', () => {
    const family = '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}';
    const rainbowFlag = '\u{1f3f3}\ufe0f\u200d\u{1f308}';
    const technologist = '\u{1f469}\u{1f3fd}\u200d\u{1f4bb}';
    expect(cleanText(family + rainbowFlag + technologist)).toBe(family + rainbowFlag + technologist);
    expect(cleanText('a\u200db' + EMOJI + '\u200d')).toBe('ab' + EMOJI);
  });

  it('keeps joiners in scripts that need them for spelling', () => {
    const persian = '\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645';
    const hindi = '\u0915\u094d\u200d\u0937';
    expect(cleanText(persian)).toBe(persian);
    expect(cleanText(hindi)).toBe(hindi);
  });

  it('keeps regional flags but removes text hidden in tag characters', () => {
    const scotland = '\u{1f3f4}\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}';
    expect(cleanText(scotland)).toBe(scotland);
    expect(cleanText('hi\u{e0068}\u{e0065}\u{e0079}')).toBe('hi');
  });

  it('replaces blank characters that take up space and removes the others', () => {
    expect(cleanText('a\u3164b\uffa0c\u2800d')).toBe('a b c d');
    expect(cleanText('a\u115f\u1160b\u{1d159}c')).toBe('abc');
  });

  it('keeps blanks that are part of Braille, Old Korean or musical text', () => {
    const braille = '\u2813\u2811\u2800\u2800\u2801';
    const oldKorean = '\u1100\u1160 \u115f\u1161';
    const music = '\u{1d159}\u{1d165}';
    expect(cleanText(braille)).toBe(braille);
    expect(cleanText(oldKorean)).toBe(oldKorean);
    expect(cleanText(music)).toBe(music);
  });

  it('removes marks piled up on a letter (Zalgo text)', () => {
    const piled =
      'k\u0336\u031d\u032d\u0314\u0303\u0300\u031a' +
      'i\u0337\u0317\u0316\u0318\u0303\u0311\u0302' +
      'n\u0334\u0327\u031c\u032c\u0306\u0307\u0310' +
      's\u0335\u0328\u0324\u031e\u0314\u0311\u030d' +
      'k\u0336\u031e\u031c\u0300\u0305\u030d\u031a' +
      'i\u0337\u0321\u0319\u0331\u030a\u0303\u0302';
    expect(cleanText(piled + ' is common')).toBe('kinski is common');
    expect(cleanText(piled.normalize('NFC') + ' is common')).toBe('kinski is common');
    // Zero-width characters between the marks must not hide the pile.
    expect(cleanText('a\u0300\u0301\u200b\u0302\u0303b')).toBe('ab');
    expect(cleanText('a\u0300\u0301\u0489\u0302b')).toBe('ab');
  });

  it('keeps up to three marks on a letter, and marks of other scripts', () => {
    const texts = [
      'Vi\u1ec7t \u1ebf',
      '\u1fa7 \u1f87 \u0390',
      'o\u0323\u0300 e\u0323\u0301',
      '\u01d8 caf\u00e9',
      '\u05d1\u05bc\u05b0\u05e8\u05b5\u05d0\u05e9\u05c1\u05b4\u0596\u05d9\u05ea',
      '\u0e17\u0e35\u0e48',
      '1\ufe0f\u20e3',
    ];
    for (const text of texts) {
      expect(cleanText(text)).toBe(text);
      expect(cleanText(text.normalize('NFD'))).toBe(text.normalize('NFD'));
    }
  });

  it('keeps visible Arabic number signs', () => {
    expect(cleanText('\u0600\u0661 \u06dd')).toBe('\u0600\u0661 \u06dd');
  });
});

describe('analyze newline handling (fixed / intuitive)', () => {
  it('renders CRLF as CR badge + LF badge + exactly one break', () => {
    const { tokens } = analyze('\r\n');
    expect(kinds(tokens)).toEqual(['cr', 'lf']);
    expect(countBreaks(tokens)).toBe(1);
    // The break must come after both badges, not between them.
    expect(tokens.map((t) => t.type)).toEqual(['char', 'char', 'break']);
  });

  it('renders a lone LF as one badge + one break', () => {
    const { tokens } = analyze('\n');
    expect(kinds(tokens)).toEqual(['lf']);
    expect(countBreaks(tokens)).toBe(1);
  });

  it('renders a lone CR as one badge + one break', () => {
    const { tokens } = analyze('\r');
    expect(kinds(tokens)).toEqual(['cr']);
    expect(countBreaks(tokens)).toBe(1);
  });

  it('breaks a single newline between surrounding text', () => {
    const { tokens } = analyze('a\nb');
    expect(tokens.map((t) => t.type)).toEqual(['char', 'char', 'break', 'char']);
    expect(countBreaks(tokens)).toBe(1);
  });

  it('renders two CRs as two separate breaks', () => {
    const { tokens } = analyze('\r\r');
    expect(kinds(tokens)).toEqual(['cr', 'cr']);
    expect(countBreaks(tokens)).toBe(2);
  });
});

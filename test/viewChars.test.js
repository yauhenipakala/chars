import { describe, it, expect } from 'vitest';
import { codePointHex, charInfo, analyze } from '../src/js/viewChars.js';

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

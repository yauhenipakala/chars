import { describe, it, expect } from 'vitest';
import { codePointHex, charInfo, analyze } from '../src/js/viewChars.js';

const NBSP = String.fromCodePoint(0x00a0);
const ELLIPSIS = String.fromCodePoint(0x2026);
const ZWSP = String.fromCodePoint(0x200b);
const BOM = String.fromCodePoint(0xfeff);
const EMOJI = String.fromCodePoint(0x1f600); // astral, encodes as a surrogate pair
const ARROW = String.fromCodePoint(0x27f6);
const MIDDLE_DOT = String.fromCodePoint(0x00b7);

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
  it('classifies carriage return and line feed as symbols', () => {
    expect(charInfo('\r')).toMatchObject({ kind: 'cr', label: 'CR', cssClass: 'symbol' });
    expect(charInfo('\n')).toMatchObject({ kind: 'lf', label: 'LF', cssClass: 'symbol' });
  });

  it('classifies tab and space with their placeholder glyphs', () => {
    expect(charInfo('\t')).toMatchObject({ kind: 'tab', label: ARROW, cssClass: 'symbol' });
    expect(charInfo(' ')).toMatchObject({ kind: 'space', label: MIDDLE_DOT, cssClass: 'white' });
  });

  it('shows printable characters as themselves', () => {
    expect(charInfo('A')).toMatchObject({ kind: 'printable', label: 'A', cssClass: 'printable' });
    expect(charInfo(ELLIPSIS)).toMatchObject({ kind: 'printable', label: ELLIPSIS });
    // Emoji are Unicode symbols, so they are printable and kept as one code point.
    expect(charInfo(EMOJI)).toMatchObject({ kind: 'printable', label: EMOJI, codePoint: 0x1f600 });
  });

  it('shows invisible characters as hex badges', () => {
    expect(charInfo(NBSP)).toMatchObject({ kind: 'hex', label: '0xA0', cssClass: 'hex' });
    expect(charInfo(ZWSP)).toMatchObject({ kind: 'hex', label: 'U+200B', cssClass: 'hex' });
    expect(charInfo(BOM)).toMatchObject({ kind: 'hex', label: 'U+FEFF', cssClass: 'hex' });
  });

  it('exposes decimal and escape strings for the tooltip', () => {
    expect(charInfo(ZWSP).tooltip).toEqual({ decimal: '8203', escape: 'U+200B' });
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

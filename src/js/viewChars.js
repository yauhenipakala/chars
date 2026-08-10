/**
 * Pure, DOM-free logic for revealing non-printable Unicode characters.
 *
 * Ported from the original PHP tool (BurninLeo/see-non-printable-characters).
 * Everything here returns plain data so it can be unit-tested without a browser.
 */

// A character is considered "printable" (shown as its own glyph) when it is a
// letter, mark, number, punctuation, or symbol. Everything else that is not a
// special-cased whitespace char is rendered as a hex badge.
const PRINTABLE = /^[\p{L}\p{M}\p{N}\p{P}\p{S}]$/u;

const CR = '\r';
const LF = '\n';
const TAB = '\t';
const SPACE = ' ';

/**
 * Format a code point as a hex badge label.
 * Single-byte range (<= 0xFF) uses `0xNN`, everything else uses `U+XXXX`.
 * @param {number} cp
 * @returns {string}
 */
export function codePointHex(cp) {
  const hex = cp.toString(16).toUpperCase();
  if (cp <= 0xff) {
    return '0x' + hex.padStart(2, '0');
  }
  return 'U+' + hex.padStart(4, '0');
}

/**
 * Classify a single character (which may be a surrogate pair / astral code point).
 * @param {string} char - exactly one Unicode code point
 * @returns {{
 *   kind: 'cr'|'lf'|'tab'|'space'|'printable'|'hex',
 *   label: string,
 *   cssClass: string,
 *   codePoint: number,
 *   tooltip: { decimal: string, escape: string },
 * }}
 */
export function charInfo(char) {
  const cp = char.codePointAt(0);
  const tooltip = {
    decimal: String(cp),
    escape: codePointHex(cp),
  };

  if (char === CR) {
    return { kind: 'cr', label: 'CR', cssClass: 'symbol', codePoint: cp, tooltip };
  }
  if (char === LF) {
    return { kind: 'lf', label: 'LF', cssClass: 'symbol', codePoint: cp, tooltip };
  }
  if (char === TAB) {
    const label = String.fromCodePoint(0x27f6); // long rightwards arrow
    return { kind: 'tab', label, cssClass: 'symbol', codePoint: cp, tooltip };
  }
  if (char === SPACE) {
    const label = String.fromCodePoint(0x00b7); // middle dot
    return { kind: 'space', label, cssClass: 'white', codePoint: cp, tooltip };
  }
  if (PRINTABLE.test(char)) {
    return { kind: 'printable', label: char, cssClass: 'printable', codePoint: cp, tooltip };
  }
  return { kind: 'hex', label: codePointHex(cp), cssClass: 'hex', codePoint: cp, tooltip };
}

/**
 * Analyze a string into an ordered list of render tokens plus counts.
 *
 * Newline handling (fixed / intuitive, unlike the original's deferred break):
 *   - CR: emit a CR badge, then break the line unless the next char is LF.
 *   - LF: emit an LF badge, then break the line.
 * So `\r\n` -> CR badge + LF badge + one break; a lone `\r` or `\n` -> badge + one break.
 *
 * @param {string} str
 * @returns {{
 *   tokens: Array<{ type: 'char', info: ReturnType<typeof charInfo> } | { type: 'break' }>,
 *   charCount: number,
 *   byteCount: number,
 * }}
 */
export function analyze(str) {
  const chars = [...str]; // iterate by code point (surrogate pairs count as one)
  const tokens = [];

  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    const info = charInfo(char);
    tokens.push({ type: 'char', info });

    if (char === CR) {
      if (chars[i + 1] !== LF) {
        tokens.push({ type: 'break' });
      }
    } else if (char === LF) {
      tokens.push({ type: 'break' });
    }
  }

  return {
    tokens,
    charCount: chars.length,
    byteCount: new TextEncoder().encode(str).length,
  };
}

/**
 * Pure, DOM-free logic for revealing non-printable Unicode characters.
 *
 * Inspired by the original PHP tool (BurninLeo/see-non-printable-characters).
 * Everything here returns plain data so it can be unit-tested without a browser.
 */

// A character is considered "printable" (shown as its own glyph) when it is a
// letter, mark, number, punctuation, or symbol. Everything else that is not a
// special-cased whitespace char is rendered as a hex badge.
const PRINTABLE = /^[\p{L}\p{M}\p{N}\p{P}\p{S}]$/u;
const SPACE_SEPARATOR = /^\p{Zs}$/u; // includes NBSP, thin space, etc.
// Letters and symbols by category, but nothing is drawn for them: the Hangul
// fillers, the empty Braille cell and the empty musical notehead.
const BLANK = /^[\u115f\u1160\u2800\u3164\uffa0\u{1d159}]$/u;
const LINE_SEPARATOR = /^[\p{Zl}\p{Zp}]$/u; // U+2028 / U+2029
const FORMAT = /^\p{Cf}$/u; // zero-width, BOM, bidi marks, ...
const CONTROL = /^\p{Cc}$/u; // C0 / C1 control codes
// Non-spacing (Mn) and enclosing (Me) marks stack on a base glyph with zero
// advance width -- the building blocks of "Zalgo" text. Spacing marks (Mc),
// which take their own width, are left as printable.
const COMBINING_MARK = /^[\p{Mn}\p{Me}]$/u;

const DOTTED_CIRCLE = String.fromCodePoint(0x25cc); // base to render lone marks on

const CR = '\r';
const LF = '\n';
const TAB = '\t';
const SPACE = ' ';

// Expected in any text, so they are shown in the output but not reported as hidden.
// (A textarea turns CR and CRLF into LF, so every line break in the page is an LF.)
const ORDINARY = new Set([SPACE, LF]);

// Human-readable names for the characters people actually come here to find:
// the C0 controls plus the common invisible / whitespace / format code points.
const NAMES = {
  0x00: 'NULL',
  0x01: 'START OF HEADING',
  0x02: 'START OF TEXT',
  0x03: 'END OF TEXT',
  0x04: 'END OF TRANSMISSION',
  0x05: 'ENQUIRY',
  0x06: 'ACKNOWLEDGE',
  0x07: 'BELL',
  0x08: 'BACKSPACE',
  0x09: 'CHARACTER TABULATION',
  0x0a: 'LINE FEED',
  0x0b: 'LINE TABULATION',
  0x0c: 'FORM FEED',
  0x0d: 'CARRIAGE RETURN',
  0x0e: 'SHIFT OUT',
  0x0f: 'SHIFT IN',
  0x10: 'DATA LINK ESCAPE',
  0x11: 'DEVICE CONTROL ONE',
  0x12: 'DEVICE CONTROL TWO',
  0x13: 'DEVICE CONTROL THREE',
  0x14: 'DEVICE CONTROL FOUR',
  0x15: 'NEGATIVE ACKNOWLEDGE',
  0x16: 'SYNCHRONOUS IDLE',
  0x17: 'END OF TRANSMISSION BLOCK',
  0x18: 'CANCEL',
  0x19: 'END OF MEDIUM',
  0x1a: 'SUBSTITUTE',
  0x1b: 'ESCAPE',
  0x1c: 'INFORMATION SEPARATOR FOUR',
  0x1d: 'INFORMATION SEPARATOR THREE',
  0x1e: 'INFORMATION SEPARATOR TWO',
  0x1f: 'INFORMATION SEPARATOR ONE',
  0x20: 'SPACE',
  0x7f: 'DELETE',
  0xa0: 'NO-BREAK SPACE',
  0xad: 'SOFT HYPHEN',
  0x115f: 'HANGUL CHOSEONG FILLER',
  0x1160: 'HANGUL JUNGSEONG FILLER',
  0x1680: 'OGHAM SPACE MARK',
  0x2000: 'EN QUAD',
  0x2001: 'EM QUAD',
  0x2002: 'EN SPACE',
  0x2003: 'EM SPACE',
  0x2004: 'THREE-PER-EM SPACE',
  0x2005: 'FOUR-PER-EM SPACE',
  0x2006: 'SIX-PER-EM SPACE',
  0x2007: 'FIGURE SPACE',
  0x2008: 'PUNCTUATION SPACE',
  0x2009: 'THIN SPACE',
  0x200a: 'HAIR SPACE',
  0x200b: 'ZERO WIDTH SPACE',
  0x200c: 'ZERO WIDTH NON-JOINER',
  0x200d: 'ZERO WIDTH JOINER',
  0x200e: 'LEFT-TO-RIGHT MARK',
  0x200f: 'RIGHT-TO-LEFT MARK',
  0x2028: 'LINE SEPARATOR',
  0x2029: 'PARAGRAPH SEPARATOR',
  0x202a: 'LEFT-TO-RIGHT EMBEDDING',
  0x202b: 'RIGHT-TO-LEFT EMBEDDING',
  0x202c: 'POP DIRECTIONAL FORMATTING',
  0x202d: 'LEFT-TO-RIGHT OVERRIDE',
  0x202e: 'RIGHT-TO-LEFT OVERRIDE',
  0x202f: 'NARROW NO-BREAK SPACE',
  0x205f: 'MEDIUM MATHEMATICAL SPACE',
  0x2060: 'WORD JOINER',
  0x2061: 'FUNCTION APPLICATION',
  0x2062: 'INVISIBLE TIMES',
  0x2063: 'INVISIBLE SEPARATOR',
  0x2064: 'INVISIBLE PLUS',
  0x2066: 'LEFT-TO-RIGHT ISOLATE',
  0x2067: 'RIGHT-TO-LEFT ISOLATE',
  0x2068: 'FIRST STRONG ISOLATE',
  0x2069: 'POP DIRECTIONAL ISOLATE',
  0x2800: 'BRAILLE PATTERN BLANK',
  0x3000: 'IDEOGRAPHIC SPACE',
  0x3164: 'HANGUL FILLER',
  0xfeff: 'ZERO WIDTH NO-BREAK SPACE (BOM)',
  0xffa0: 'HALFWIDTH HANGUL FILLER',
  0xfffc: 'OBJECT REPLACEMENT CHARACTER',
  0xfffd: 'REPLACEMENT CHARACTER',
  0x1d159: 'MUSICAL SYMBOL NULL NOTEHEAD',
};

// Display label + fallback name for each category the UI colors by.
const CATEGORY_LABEL = {
  linebreak: 'Line break',
  whitespace: 'Whitespace',
  mark: 'Combining mark',
  format: 'Format',
  control: 'Control',
  printable: 'Printable',
  other: 'Other',
};

const FALLBACK_NAME = {
  linebreak: 'Line separator',
  whitespace: 'Whitespace character',
  mark: 'Combining mark',
  format: 'Format character',
  control: 'Control character',
  other: 'Unassigned or special character',
  printable: '',
};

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
 * Canonical `U+XXXX` label (always, regardless of range) for tooltips.
 * @param {number} cp
 * @returns {string}
 */
export function codePointLabel(cp) {
  return 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * The coarse category used for coloring.
 * @param {string} char
 * @param {number} cp
 * @returns {'linebreak'|'whitespace'|'format'|'control'|'printable'|'other'}
 */
export function categoryOf(char, cp) {
  if (cp === 0x0d || cp === 0x0a || LINE_SEPARATOR.test(char)) return 'linebreak';
  if (cp === 0x09 || SPACE_SEPARATOR.test(char)) return 'whitespace';
  // Blanks are letters or symbols, so this must be checked before printable.
  if (BLANK.test(char)) return 'whitespace';
  // Marks are a subset of the printable set, so this must be checked first.
  if (COMBINING_MARK.test(char)) return 'mark';
  if (PRINTABLE.test(char)) return 'printable';
  if (FORMAT.test(char)) return 'format';
  if (CONTROL.test(char)) return 'control';
  return 'other';
}

/**
 * Classify a single character (which may be a surrogate pair / astral code point).
 * @param {string} char - exactly one Unicode code point
 * @returns {{
 *   kind: 'cr'|'lf'|'tab'|'space'|'mark'|'printable'|'hex',
 *   label: string,
 *   category: ReturnType<typeof categoryOf>,
 *   codePoint: number,
 *   name: string,
 *   tooltip: { name: string, code: string, decimal: string, category: string },
 * }}
 */
export function charInfo(char) {
  const cp = char.codePointAt(0);
  const category = categoryOf(char, cp);
  const name = NAMES[cp] ?? FALLBACK_NAME[category];

  let kind;
  let label;
  if (char === CR) {
    kind = 'cr';
    label = 'CR';
  } else if (char === LF) {
    kind = 'lf';
    label = 'LF';
  } else if (char === TAB) {
    kind = 'tab';
    label = String.fromCodePoint(0x27f6); // long rightwards arrow
  } else if (char === SPACE) {
    kind = 'space';
    label = String.fromCodePoint(0x00b7); // middle dot
  } else if (category === 'mark') {
    // Render the lone combining mark on a dotted circle so it is visible.
    kind = 'mark';
    label = DOTTED_CIRCLE + char;
  } else if (category === 'printable') {
    kind = 'printable';
    label = char;
  } else {
    kind = 'hex';
    label = codePointHex(cp);
  }

  return {
    kind,
    label,
    category,
    codePoint: cp,
    name,
    tooltip: {
      name,
      code: codePointLabel(cp),
      decimal: String(cp),
      category: CATEGORY_LABEL[category],
    },
  };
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
 *   hiddenCount: number,
 *   findings: Array<{ info: ReturnType<typeof charInfo>, count: number }>,
 * }}
 * `findings` groups the hidden characters by code point, in order of first appearance.
 */
export function analyze(str) {
  const chars = [...str]; // iterate by code point (surrogate pairs count as one)
  const tokens = [];
  const findings = new Map();
  let hiddenCount = 0;

  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    const info = charInfo(char);
    tokens.push({ type: 'char', info });
    if (info.category !== 'printable' && !ORDINARY.has(char)) {
      hiddenCount++;
      const finding = findings.get(info.codePoint) ?? { info, count: 0 };
      finding.count++;
      findings.set(info.codePoint, finding);
    }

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
    hiddenCount,
    findings: [...findings.values()],
  };
}

const JOINER = /^[\u200c\u200d]$/;
const PICTOGRAPH = /^\p{Extended_Pictographic}$/u;
// What can come right before a joiner inside an emoji: a pictograph, a skin
// tone or the emoji variation selector.
const EMOJI_PART = /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f]$/u;
// Scripts whose spelling relies on zero-width joiners and non-joiners.
const JOINING_SCRIPT = new RegExp(
  '^[' +
    [
      'Arabic', 'Syriac', 'Nko', 'Mongolian', 'Devanagari', 'Bengali', 'Gurmukhi', 'Gujarati',
      'Oriya', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala', 'Khmer', 'Myanmar',
    ]
      .map((script) => `\\p{Script=${script}}`)
      .join('') +
    ']$',
  'u',
);
// Format characters that are drawn, such as the Arabic number sign.
const VISIBLE_FORMAT = /^[\u0600-\u0605\u06dd\u070f\u0890\u0891\u08e2\u{110bd}\u{110cd}]$/u;
// Vertical tab, form feed, next line, line and paragraph separators.
const UNUSUAL_BREAK = /^[\u000b\u000c\u0085\u2028\u2029]$/;
// Tag characters are valid only in regional flags (Scotland, Wales, ...).
// Anywhere else they are a way to hide text.
const FLAG_OR_TAG =
  /(\u{1f3f4}[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{3,6}\u{e007f})|[\u{e0000}-\u{e007f}]/gu;
const TAG = /^[\u{e0020}-\u{e007f}]$/u;

// What a blank character becomes. Some take up space, others have no width.
// They stay where they belong: in Braille, Old Korean syllables and music.
function cleanBlank(char, prev = '', next = '', hasBraille) {
  switch (char) {
    case '\u2800':
      return hasBraille ? char : SPACE;
    case '\u115f': // stands in for a missing leading consonant
      return /^[\u1161-\u11a7\ud7b0-\ud7c6]$/.test(next) ? char : '';
    case '\u1160': // stands in for a missing vowel
      return /^[\u1100-\u115e\ua960-\ua97c]$/.test(prev) ? char : '';
    case '\u{1d159}':
      return /^\p{M}$/u.test(next) ? char : '';
    default:
      return SPACE;
  }
}

function isMeaningfulJoiner(prev = '', next = '') {
  return JOINING_SCRIPT.test(prev) || (EMOJI_PART.test(prev) && PICTOGRAPH.test(next));
}

// Combining marks that are not tied to one script. "Zalgo" text piles them up
// on a letter; real spelling needs three at most (Ancient Greek).
const MARK_RANGES = '\\u0300-\\u036f\\u0488\\u0489\\u1ab0-\\u1aff\\u1dc0-\\u1dff\\u20d0-\\u20ff\\ufe20-\\ufe2f';
const GENERAL_MARK = new RegExp(`[${MARK_RANGES}]`, 'g');
const MARKED_LETTER = new RegExp(`\\P{M}?[${MARK_RANGES}]+`, 'gu');
const MAX_MARKS = 3;

// A piled-up letter loses all its marks: nothing tells which of them is real.
function removePiledMarks(str) {
  return str.replace(MARKED_LETTER, (letter) => {
    // Split merged letters such as U+00E9, so that their accents count too.
    const split = letter.normalize('NFD');
    const markCount = split.match(GENERAL_MARK)?.length ?? 0;
    return markCount > MAX_MARKS ? split.replace(GENERAL_MARK, '').normalize('NFC') : letter;
  });
}

// Copied text often comes with blank lines around it. The indent of the first
// line and spaces at the end of the last one are kept.
function trimBlankLines(str) {
  const indent = str.slice(0, str.length - str.trimStart().length);
  const start = Math.max(indent.lastIndexOf(LF), indent.lastIndexOf(CR)) + 1;
  const text = str.slice(start);
  const end = text.trimEnd().length;
  const firstBreak = text.slice(end).search(/[\r\n]/);
  return firstBreak === -1 ? text : text.slice(0, end + firstBreak);
}

/**
 * Remove invisible characters, piled-up combining marks and blank lines around
 * the text, and replace unusual spaces and line separators with ordinary ones.
 * Anything that visible text depends on is kept: tabs, line breaks, ordinary
 * accents, and joiners in emoji and in scripts that need them.
 *
 * @param {string} str
 * @returns {string}
 */
export function cleanText(str) {
  const chars = [...str.replace(FLAG_OR_TAG, (_, flag) => flag ?? '')];
  const hasBraille = /[\u2801-\u28ff]/.test(str);
  const visible = chars
    .map((char, i) => {
      if (SPACE_SEPARATOR.test(char)) return SPACE;
      if (BLANK.test(char)) return cleanBlank(char, chars[i - 1], chars[i + 1], hasBraille);
      if (UNUSUAL_BREAK.test(char)) return LF;
      if (char === TAB || char === LF || char === CR) return char;
      if (JOINER.test(char)) return isMeaningfulJoiner(chars[i - 1], chars[i + 1]) ? char : '';
      if (TAG.test(char) || VISIBLE_FORMAT.test(char)) return char;
      return FORMAT.test(char) || CONTROL.test(char) ? '' : char;
    })
    .join('');
  return trimBlankLines(removePiledMarks(visible));
}

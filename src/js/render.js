/**
 * Turn analyze() results into DOM nodes and display text.
 *
 * All text is always set via `textContent`, never innerHTML,
 * so characters like `<`, `>` and `&` (which are punctuation/symbols and would
 * otherwise be injected as raw markup) render safely and correctly.
 */

const SEP = ' ' + String.fromCodePoint(0x00b7) + ' '; // " middle-dot "
const TIMES = String.fromCodePoint(0x00d7); // multiplication sign

/**
 * @param {string} className
 * @param {string} text
 * @returns {HTMLSpanElement}
 */
function textSpan(className, text) {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}

/**
 * The colored badge (or plain glyph) for one character, without a tooltip.
 * @param {ReturnType<import('./viewChars.js').charInfo>} info
 * @returns {HTMLSpanElement}
 */
function renderBadge(info) {
  const anchor = document.createElement('span');
  anchor.className = `char ${info.category}`;
  if (info.kind === 'space') {
    anchor.classList.add('plain');
  }
  anchor.appendChild(textSpan('glyph', info.label));
  return anchor;
}

/**
 * @param {ReturnType<import('./viewChars.js').charInfo>} info
 * @returns {HTMLSpanElement}
 */
function renderChar(info) {
  const anchor = renderBadge(info);

  const tooltip = document.createElement('span');
  tooltip.className = 'tooltip';
  if (info.tooltip.name) {
    tooltip.appendChild(textSpan('tooltip-name', info.tooltip.name));
  }
  const meta = [info.tooltip.code, info.tooltip.decimal, info.tooltip.category].join(SEP);
  tooltip.appendChild(textSpan('tooltip-meta', meta));

  anchor.appendChild(tooltip);
  return anchor;
}

/**
 * @param {ReturnType<import('./viewChars.js').analyze>['tokens']} tokens
 * @returns {DocumentFragment}
 */
export function renderTokens(tokens) {
  const fragment = document.createDocumentFragment();
  for (const token of tokens) {
    if (token.type === 'break') {
      fragment.appendChild(document.createElement('br'));
    } else {
      fragment.appendChild(renderChar(token.info));
    }
  }
  return fragment;
}

/**
 * The headline answer: is anything hidden in the text?
 * @param {number} hiddenCount
 * @param {number} charCount
 * @returns {string}
 */
export function summaryText(hiddenCount, charCount) {
  if (charCount === 0) return 'Paste some text to check it';
  if (hiddenCount === 0) return 'No hidden characters found';
  return `${hiddenCount} hidden character${hiddenCount === 1 ? '' : 's'}`;
}

// Unicode names are all capitals; use sentence case where people read them as text.
function readableName(info) {
  if (info.kind === 'tab') return 'Tab';
  const name = info.name.toLowerCase().replace('(bom)', '(BOM)');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

const MAX_FINDINGS = 8; // keeps the list short when a text has many different ones

/**
 * List items for the hidden characters that were found, one per kind.
 * @param {ReturnType<import('./viewChars.js').analyze>['findings']} findings
 * @returns {DocumentFragment}
 */
export function renderFindings(findings) {
  const fragment = document.createDocumentFragment();
  for (const { info, count } of findings.slice(0, MAX_FINDINGS)) {
    const item = document.createElement('li');
    item.appendChild(renderBadge(info));
    item.appendChild(textSpan('finding-name', readableName(info)));
    if (info.label !== info.tooltip.code) {
      item.appendChild(textSpan('finding-code', info.tooltip.code));
    }
    item.appendChild(textSpan('finding-count', TIMES + count));
    fragment.appendChild(item);
  }

  const rest = findings.length - MAX_FINDINGS;
  if (rest > 0) {
    const item = document.createElement('li');
    item.className = 'findings-rest';
    item.textContent = `and ${rest} more kind${rest === 1 ? '' : 's'}, marked above`;
    fragment.appendChild(item);
  }
  return fragment;
}

const TOOLTIP_MARGIN = 8; // minimum gap to the viewport edge, in px

/**
 * How far to move a tooltip horizontally so it stays inside the viewport.
 * If it is wider than the viewport, its start is kept visible.
 * @param {number} left - left edge of the centered tooltip
 * @param {number} right - right edge of the centered tooltip
 * @param {number} viewportWidth
 * @returns {number} offset in px, 0 when the tooltip already fits
 */
export function tooltipShift(left, right, viewportWidth) {
  const toRight = TOOLTIP_MARGIN - left;
  const toLeft = viewportWidth - TOOLTIP_MARGIN - right;
  return Math.max(toRight, Math.min(toLeft, 0));
}

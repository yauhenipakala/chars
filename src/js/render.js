/**
 * Turn analyze() tokens into DOM nodes.
 *
 * The glyph and tooltip text are always set via `textContent`, never innerHTML,
 * so characters like `<`, `>` and `&` (which are punctuation/symbols and would
 * otherwise be injected as raw markup) render safely and correctly.
 */

const SEP = ' ' + String.fromCodePoint(0x00b7) + ' '; // " middle-dot "

/**
 * @param {ReturnType<import('./viewChars.js').charInfo>} info
 * @returns {HTMLSpanElement}
 */
function renderChar(info) {
  const anchor = document.createElement('span');
  anchor.className = `char ${info.category}`;

  const glyph = document.createElement('span');
  glyph.className = 'glyph';
  glyph.textContent = info.label;
  anchor.appendChild(glyph);

  const tooltip = document.createElement('span');
  tooltip.className = 'tooltip';

  if (info.tooltip.name) {
    const name = document.createElement('span');
    name.className = 'tooltip-name';
    name.textContent = info.tooltip.name;
    tooltip.appendChild(name);
  }

  const meta = document.createElement('span');
  meta.className = 'tooltip-meta';
  meta.textContent = [info.tooltip.code, info.tooltip.decimal, info.tooltip.category].join(SEP);
  tooltip.appendChild(meta);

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

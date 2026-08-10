/**
 * Turn analyze() tokens into DOM nodes.
 *
 * The glyph and tooltip text are always set via `textContent`, never innerHTML,
 * so characters like `<`, `>` and `&` (which are punctuation/symbols and would
 * otherwise be injected as raw markup) render safely and correctly.
 */

/**
 * @param {ReturnType<import('./viewChars.js').charInfo>} info
 * @returns {HTMLSpanElement}
 */
function renderChar(info) {
  const anchor = document.createElement('span');
  anchor.className = 'char';
  if (info.cssClass) {
    anchor.classList.add(info.cssClass);
  }

  const glyph = document.createElement('span');
  glyph.className = 'glyph';
  glyph.textContent = info.label;
  anchor.appendChild(glyph);

  const tooltip = document.createElement('span');
  tooltip.className = 'tooltip';
  tooltip.textContent = `${info.tooltip.decimal}  ${info.tooltip.escape}`;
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

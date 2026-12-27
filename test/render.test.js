// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { analyze } from '../src/js/viewChars.js';
import { renderTokens, tooltipShift } from '../src/js/render.js';

function renderString(str) {
  const host = document.createElement('div');
  host.appendChild(renderTokens(analyze(str).tokens));
  return host;
}

describe('renderTokens', () => {
  it('renders characters that look like markup as text, not HTML', () => {
    const host = renderString('<b>&');
    // No stray elements were injected: only our own .char spans plus their children.
    expect(host.querySelectorAll('b')).toHaveLength(0);
    const glyphs = [...host.querySelectorAll('.char > .glyph')].map((g) => g.textContent);
    expect(glyphs).toEqual(['<', 'b', '>', '&']);
  });

  it('emits a char span per code point and a <br> per break', () => {
    const host = renderString('a\nb');
    // 'a', the LF badge and 'b' are all char spans; the newline adds one <br>.
    expect(host.querySelectorAll('.char')).toHaveLength(3);
    expect(host.querySelectorAll('br')).toHaveLength(1);
  });

  it('attaches a tooltip with code point, decimal and category to each character', () => {
    const host = renderString('A');
    const tooltip = host.querySelector('.char > .tooltip');
    expect(tooltip.textContent).toContain('U+0041');
    expect(tooltip.textContent).toContain('65');
    expect(tooltip.textContent).toContain('Printable');
  });

  it('shows the Unicode name for a known invisible character', () => {
    const host = renderString(String.fromCodePoint(0x200b)); // zero-width space
    expect(host.querySelector('.char > .tooltip > .tooltip-name').textContent).toBe(
      'ZERO WIDTH SPACE',
    );
  });
});

describe('tooltipShift', () => {
  // Arguments: left edge, right edge, viewport width. The margin is 8px.
  it('leaves a tooltip that already fits where it is', () => {
    expect(tooltipShift(100, 300, 390)).toBe(0);
    expect(tooltipShift(8, 382, 390)).toBe(0);
  });

  it('moves a tooltip right when it runs past the left edge', () => {
    expect(tooltipShift(-40, 160, 390)).toBe(48);
  });

  it('moves a tooltip left when it runs past the right edge', () => {
    expect(tooltipShift(250, 450, 390)).toBe(-68);
  });

  it('keeps the start visible when the tooltip is wider than the viewport', () => {
    expect(tooltipShift(-50, 350, 320)).toBe(58);
  });
});

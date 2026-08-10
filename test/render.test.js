// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { analyze } from '../src/js/viewChars.js';
import { renderTokens } from '../src/js/render.js';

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

  it('attaches a tooltip with decimal and escape to each character', () => {
    const host = renderString('A');
    const tooltip = host.querySelector('.char > .tooltip');
    expect(tooltip.textContent).toContain('65');
    expect(tooltip.textContent).toContain('0x41');
  });
});

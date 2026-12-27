// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { analyze } from '../src/js/viewChars.js';
import { renderFindings, renderTokens, summaryText, tooltipShift } from '../src/js/render.js';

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

  it('marks only the ordinary space as plain', () => {
    const host = renderString(' \t' + String.fromCodePoint(0x00a0));
    const plain = [...host.querySelectorAll('.char')].map((c) => c.classList.contains('plain'));
    expect(plain).toEqual([true, false, false]);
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

describe('summaryText', () => {
  it('states the result in words', () => {
    expect(summaryText(4, 45)).toBe('4 hidden characters');
    expect(summaryText(1, 45)).toBe('1 hidden character');
    expect(summaryText(0, 45)).toBe('No hidden characters found');
    expect(summaryText(0, 0)).toBe('Paste some text to check it');
  });
});

describe('renderFindings', () => {
  function renderList(str) {
    const list = document.createElement('ul');
    list.appendChild(renderFindings(analyze(str).findings));
    return list;
  }

  it('shows the badge, a readable name and the count', () => {
    const zwsp = String.fromCodePoint(0x200b);
    const item = renderList(zwsp + 'a' + zwsp).querySelector('li');
    expect(item.querySelector('.char.format > .glyph').textContent).toBe('U+200B');
    expect(item.querySelector('.finding-name').textContent).toBe('Zero width space');
    expect(item.querySelector('.finding-count').textContent).toBe(String.fromCodePoint(0xd7) + '2');
  });

  it('adds the code point only when the badge does not already show it', () => {
    expect(renderList('\t').querySelector('.finding-code').textContent).toBe('U+0009');
    expect(renderList(String.fromCodePoint(0x200b)).querySelector('.finding-code')).toBeNull();
  });

  it('uses short names for tab and keeps BOM in capitals', () => {
    const names = [...renderList('\t' + String.fromCodePoint(0xfeff)).querySelectorAll('.finding-name')];
    expect(names.map((n) => n.textContent)).toEqual(['Tab', 'Zero width no-break space (BOM)']);
  });

  it('limits a long list and says how many kinds are left', () => {
    const marks = Array.from({ length: 20 }, (_, i) => String.fromCodePoint(0x0300 + i)).join('');
    const items = renderList('a' + marks).querySelectorAll('li');
    expect(items).toHaveLength(9);
    expect(items[8].textContent).toBe('and 12 more kinds, marked above');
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

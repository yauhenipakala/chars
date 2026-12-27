import '../style.css';
import { analyze } from './viewChars.js';
import { renderTokens, tooltipShift } from './render.js';

// Demo string carried over from the original tool. Built from explicit code
// points so the invisible characters are unambiguous in source:
//   U+00A0 non-breaking space, U+2026 horizontal ellipsis, U+0009 tab,
//   U+200B zero-width space, U+FEFF byte-order mark.
const DEMO =
  'See' + String.fromCodePoint(0x00a0) +
  'what\'s hidden in your string' + String.fromCodePoint(0x2026) +
  '\tor be' + String.fromCodePoint(0x200b) +
  'hind' + String.fromCodePoint(0xfeff);

const input = document.querySelector('#input');
const output = document.querySelector('#output');
const counts = document.querySelector('#counts');

const SEP = ' ' + String.fromCodePoint(0x00b7) + ' '; // " middle-dot "

function update() {
  const { tokens, charCount, byteCount, hiddenCount } = analyze(input.value);
  output.replaceChildren(renderTokens(tokens));
  const parts = [`${charCount} characters`];
  if (hiddenCount > 0) {
    parts.push(`${hiddenCount} hidden`);
  }
  parts.push(`${byteCount} bytes`);
  counts.textContent = parts.join(SEP);
}

// Grow the textarea to fit its content so nothing is hidden behind a scrollbar.
function autoGrow() {
  input.style.height = 'auto';
  input.style.height = `${input.scrollHeight}px`;
}

function debounce(fn, delay) {
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(fn, delay);
  };
}

const debouncedUpdate = debounce(update, 100);
input.addEventListener('input', () => {
  autoGrow();
  debouncedUpdate();
});

// Tooltips are centered on their character; nudge those that would be cut off
// at the edge of the screen. CSS shows the tooltip on hover, so it has a size here.
output.addEventListener('mouseover', (event) => {
  const tooltip = event.target.closest('.char')?.querySelector('.tooltip');
  if (!tooltip) return;
  tooltip.style.setProperty('--shift', '0px');
  const { left, right } = tooltip.getBoundingClientRect();
  const shift = tooltipShift(left, right, document.documentElement.clientWidth);
  tooltip.style.setProperty('--shift', `${shift}px`);
});

input.value = DEMO;
autoGrow();
update();

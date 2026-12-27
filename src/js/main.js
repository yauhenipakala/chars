import '../style.css';
import { analyze, cleanText } from './viewChars.js';
import { renderFindings, renderTokens, summaryText, tooltipShift } from './render.js';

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
const clear = document.querySelector('#clear');
const summary = document.querySelector('#summary');
const copy = document.querySelector('#copy');
const findingsList = document.querySelector('#findings');
const output = document.querySelector('#output');
const counts = document.querySelector('#counts');

const SEP = ' ' + String.fromCodePoint(0x00b7) + ' '; // " middle-dot "

function update() {
  const { tokens, charCount, byteCount, hiddenCount, findings } = analyze(input.value);
  const text = summaryText(hiddenCount, charCount);
  // Screen readers announce every write, so only write when the answer changes.
  if (summary.textContent !== text) {
    summary.textContent = text;
  }
  findingsList.replaceChildren(renderFindings(findings));
  output.replaceChildren(renderTokens(tokens));
  counts.textContent = charCount ? `${charCount} characters${SEP}${byteCount} bytes` : '';
  clear.hidden = charCount === 0;
  // Nothing to offer when cleaning would not change the text.
  copy.hidden = cleanText(input.value) === input.value;
}

// Grow the textarea to fit its content, up to the max-height set in CSS.
function autoGrow() {
  input.style.height = 'auto';
  const borders = input.offsetHeight - input.clientHeight;
  input.style.height = `${input.scrollHeight + borders}px`;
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

clear.addEventListener('click', () => {
  input.value = '';
  autoGrow();
  update();
  input.focus();
});

const COPY_LABEL = 'Copy clean text';
let copyTimer;
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(cleanText(input.value));
    copy.textContent = 'Copied';
  } catch {
    copy.textContent = 'Could not copy';
  }
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copy.textContent = COPY_LABEL;
  }, 2000);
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
// Safari can run this script before the styles apply, so measure again after that.
window.addEventListener('load', autoGrow);

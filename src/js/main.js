import '../style.css';
import { analyze } from './viewChars.js';
import { renderTokens } from './render.js';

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

function update() {
  const { tokens, charCount, byteCount } = analyze(input.value);
  output.replaceChildren(renderTokens(tokens));
  counts.textContent = `${charCount} characters, ${byteCount} bytes`;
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

input.value = DEMO;
autoGrow();
update();

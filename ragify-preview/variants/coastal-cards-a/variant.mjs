import { mountArcStory } from './arc-story.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: { 'coast.skip': 'Skip to content' },
  fr: { 'coast.skip': 'Aller au contenu' },
});
document.querySelector('.skip')?.setAttribute('data-i18n', 'coast.skip');

// The ten example documents of the current landing page, each with a pastel tint and a drawn "image".
const DOCS = [
  ['PDF', 1, 'peach', 'sun'], ['DOCX', 2, 'lilac', 'ripple'], ['MD', 3, 'butter', 'dune'],
  ['PDF', 4, 'sky', 'blob'], ['TXT', 5, 'mint', 'dune'], ['PDF', 6, 'rose', 'dots'],
  ['DOCX', 7, 'sky', 'sun'], ['MD', 8, 'mint', 'ripple'], ['PDF', 9, 'butter', 'blob'], ['TXT', 10, 'lilac', 'dots'],
];

function card([kind, n, tint, art]) {
  const el = document.createElement('div');
  el.className = `card t-${tint}`;
  el.innerHTML = `<i class="card-art art-${art}"></i><span class="card-kind">${kind}</span>`
    + `<span class="card-title" data-i18n="cover.${n}"></span><i class="card-lines"></i><span class="card-cite">[1]</span>`;
  return el;
}

const STEP = 12; // degrees between cards: 30 cards close the circle, about seven are above the fold
const wheel = document.querySelector('[data-wheel]');
const cards = Array.from({ length: 360 / STEP }, (_, i) => wheel.appendChild(card(DOCS[i % DOCS.length])));

const mini = document.querySelector('[data-mini-fan]');
[2, 5, 0, 7, 3].forEach((d, i) => {
  const el = mini.appendChild(card(DOCS[d]));
  el.style.setProperty('--a', String((i - 2) * 11));
  el.style.setProperty('--lift', i === 2 ? '1' : '0');
  el.style.zIndex = String(5 - Math.abs(i - 2));
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
mountArcStory(document.getElementById('story-stage'));

// The hand turns slowly; the card passing the top rises like the retrieved candidate and shows its citation.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const SPEED = 1.5; // degrees per second, so a new card reaches the top every eight seconds
let angle = STEP / 2 - 2;
let frame = 0;
let last = 0;
let visible = true;

const place = () => {
  cards.forEach((el, i) => {
    const a = ((i * STEP + angle) % 360 + 540) % 360 - 180;
    el.style.setProperty('--a', a.toFixed(2));
    el.style.setProperty('--lift', Math.exp(-((a / 6.5) ** 2)).toFixed(3));
    el.style.zIndex = String(200 - Math.round(Math.abs(a)));
  });
};
const loop = time => {
  frame = 0;
  angle -= SPEED * Math.min((time - (last || time)) / 1000, 0.05);
  last = time;
  place();
  start();
};
function start() {
  if (!frame && visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(loop);
}
const stop = () => { cancelAnimationFrame(frame); frame = 0; last = 0; };

place();
start();
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; visible ? start() : stop(); }).observe(wheel.parentElement);
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
reduced.addEventListener('change', () => { stop(); start(); });

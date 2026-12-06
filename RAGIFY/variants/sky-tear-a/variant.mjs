// Sky-tear landing page: shared story, i18n and logo modules, plus the torn-paper sky.
import { initStory, example, GRAPH, PATH, RERANK, QUERY, RADIUS } from '../../js/story.mjs';
import { typeColor } from '../../js/graph.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

// Hero strings: the worked example from the story (question, answer, the cited contract passages).
addStrings({
  en: {
    'sky.skip': 'Skip to content',
    'sky.q': 'Why were Lisbon deliveries delayed in September?',
    'sky.a1': 'Lisbon deliveries slipped 9 days after the Porto warehouse switched to RouteOne',
    'sky.a2': ', and Nortrans missed two shipments in September',
    'sky.a3': '. Clause 7 gives Nortrans a 5-day grace period before penalties apply',
    'sky.doc': 'Supplier contract.docx',
    'sky.c4': 'Nortrans supplies pallets to the Porto warehouse every Monday morning.',
    'sky.c5': 'In September, Nortrans missed two shipments because of a strike.',
    'sky.c6': 'Clause 7: late shipments get a 5-day grace period before penalties apply.',
    'sky.e1': 'Porto warehouse', 'sky.e2': 'Nortrans', 'sky.e3': 'Lisbon', 'sky.e4': 'Clause 7',
    'sky.rel1': 'supplies', 'sky.rel2': 'covers',
  },
  fr: {
    'sky.skip': 'Aller au contenu',
    'sky.q': 'Pourquoi les livraisons à Lisbonne ont-elles été retardées en septembre ?',
    'sky.a1': 'Les livraisons à Lisbonne ont pris 9 jours de retard après le passage de l’entrepôt de Porto à RouteOne',
    'sky.a2': ', et Nortrans a manqué deux expéditions en septembre',
    'sky.a3': '. La clause 7 accorde à Nortrans un délai de grâce de 5 jours avant pénalités',
    'sky.doc': 'Contrat fournisseur.docx',
    'sky.c4': 'Nortrans livre des palettes à l’entrepôt de Porto chaque lundi matin.',
    'sky.c5': 'En septembre, Nortrans a manqué deux expéditions à cause d’une grève.',
    'sky.c6': 'Clause 7 : les expéditions en retard bénéficient d’un délai de grâce de 5 jours avant pénalités.',
    'sky.e1': 'Entrepôt de Porto', 'sky.e2': 'Nortrans', 'sky.e3': 'Lisbonne', 'sky.e4': 'Clause 7',
    'sky.rel1': 'approvisionne', 'sky.rel2': 'couvre',
  },
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(svg => mountLogo(svg));

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const SVG = 'http://www.w3.org/2000/svg';
const clamp01 = v => Math.min(1, Math.max(0, v));
const f = n => n.toFixed(4);

/** Seeded generator, so every tear keeps the same ragged outline between visits. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Tears in the sky ---------- */

const N = 150;
// One ragged ring per layer: a shared slow wobble (so rim and hole track), plus its own fine jag.
function makeTear(el) {
  const rand = rng(Number(el.dataset.seed));
  const phase = [rand() * 6.3, rand() * 6.3, rand() * 6.3];
  const wobble = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2;
    return .06 * Math.sin(2 * a + phase[0]) + .04 * Math.sin(3 * a + phase[1]) + .025 * Math.sin(7 * a + phase[2]);
  });
  // Mostly small fibres, with the occasional deeper bite, so the edge reads as torn rather than cut.
  const jag = amount => Array.from({ length: N }, () => (rand() - .3) * amount * (rand() < .12 ? 2.4 : 1));
  const layers = { hole: jag(.03), fibre: jag(.04), rim: jag(.055) };
  const grow = { hole: 1, fibre: 1.035, rim: 1.085 };
  const rx = Number(el.dataset.rx), ry = Number(el.dataset.ry);

  const ring = (name, s) => {
    let d = '';
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = s * (1 + wobble[i]) * (grow[name] + layers[name][i]);
      d += `${i ? 'L' : 'M'}${f(clamp01(.5 + Math.cos(a) * rx * r))} ${f(clamp01(.5 + Math.sin(a) * ry * r))}`;
    }
    return `${d}Z`;
  };

  const id = `hole-${el.dataset.seed}`;
  const clip = document.createElementNS(SVG, 'clipPath');
  clip.id = id;
  clip.setAttribute('clipPathUnits', 'objectBoundingBox');
  const clipPath = document.createElementNS(SVG, 'path');
  clip.append(clipPath);
  document.querySelector('.defs defs').append(clip);
  const hole = el.querySelector('[data-hole]');
  hole.style.clipPath = `url(#${id})`;
  const rim = el.querySelector('[data-rim]');
  const fibre = el.querySelector('[data-fibre]');
  const shade = el.querySelector('[data-shade]');

  return s => {
    const h = ring('hole', s);
    clipPath.setAttribute('d', h);
    shade.setAttribute('d', h);
    fibre.setAttribute('d', ring('fibre', s));
    rim.setAttribute('d', ring('rim', s));
  };
}

/* ---------- Torn paper edges and sheets ---------- */

function tornEdge(svg) {
  const rand = rng(Number(svg.dataset.seed));
  const top = svg.dataset.edge === 'top';
  const pts = [];
  for (let x = 0; x <= 1000; x += 8 + rand() * 14) pts.push([x, 22 + Math.sin(x / 90 + rand()) * 6 + (rand() - .5) * 12]);
  pts.push([1000, 26]);
  // The pale paper ends in the jagged line; a white rim of torn fibres shows just beyond it.
  const line = (lift) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${(top ? 60 - y + lift : y - lift + (i % 2 ? rand() * 3 : 0)).toFixed(1)}`).join('');
  const close = top ? 'L1000 0L0 0Z' : 'L1000 60L0 60Z';
  svg.querySelector('.edge-rim').setAttribute('d', `${line(top ? -7 : 7)}${close}`);
  svg.querySelector('.edge-paper').setAttribute('d', `${line(0)}${close}`);
}

function tornRect(svg) {
  const rand = rng(Number(svg.dataset.seed));
  const j = Number(svg.dataset.jag || .02);
  const side = (from, to, steps) => Array.from({ length: steps }, (_, i) => {
    const k = i / steps;
    const x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k;
    const n = (rand() - .5) * j * 2;
    return from[0] === to[0] ? [x + n, y] : [x, y + n];
  });
  const m = j * 1.2;
  const pts = [
    ...side([m, m], [1 - m, m], 40), ...side([1 - m, m], [1 - m, 1 - m], 40),
    ...side([1 - m, 1 - m], [m, 1 - m], 40), ...side([m, 1 - m], [m, m], 40),
  ];
  svg.querySelector('path').setAttribute('d', `${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}Z`);
}

document.querySelectorAll('[data-edge]').forEach(tornEdge);
document.querySelectorAll('[data-torn-rect]').forEach(tornRect);

/* ---------- Hero: open the tear, widen it on scroll, parallax with the pointer ---------- */

const sky = document.querySelector('[data-sky]');
const collage = sky.querySelector('.collage');
const tears = [...sky.querySelectorAll('[data-tear]')].map(makeTear);
const movers = [...document.querySelectorAll('[data-parallax]')];
const clouds = [...sky.querySelectorAll('.cloud[data-depth]')];
const cite = sky.querySelector('[data-cite]');
const cited = sky.querySelector('[data-cited]');
const thread = sky.querySelector('[data-thread]');
const threadPath = thread.querySelector('path');
const threadDot = thread.querySelector('circle');

const OPEN_MS = 1100;
const easeOut = x => 1 - Math.pow(1 - x, 4);
let openStart = 0;
let pointer = { x: 0, y: 0 };
let eased = { x: 0, y: 0 };
let frame = 0;

function drawThread() {
  if (getComputedStyle(thread).display === 'none') return;
  const base = collage.getBoundingClientRect();
  const a = cite.getBoundingClientRect();
  const b = cited.getBoundingClientRect();
  const x1 = a.left + a.width / 2 - base.left, y1 = a.bottom - base.top + 2;
  const x2 = b.left + Math.min(40, b.width / 3) - base.left, y2 = b.top - base.top + 4;
  threadPath.setAttribute('d', `M${x1} ${y1}C${x1 + 10} ${y1 + 50},${x2 - 40} ${y2 - 60},${x2} ${y2}`);
  threadDot.setAttribute('cx', x2);
  threadDot.setAttribute('cy', y2);
}

function render(now) {
  const open = reduced.matches ? 1 : easeOut(clamp01((now - openStart) / OPEN_MS));
  const scrolled = reduced.matches ? 0 : clamp01(window.scrollY / sky.offsetHeight);
  const s = (.06 + .94 * open) * (1 + .1 * scrolled);
  tears.forEach(draw => draw(s));
  if (!reduced.matches) {
    eased.x += (pointer.x - eased.x) * .08;
    eased.y += (pointer.y - eased.y) * .08;
    movers.forEach(el => {
      const k = Number(el.dataset.parallax);
      el.style.setProperty('--px', `${(eased.x * k).toFixed(2)}px`);
      el.style.setProperty('--py', `${(eased.y * k + scrolled * k * 3).toFixed(2)}px`);
    });
    clouds.forEach(el => {
      const k = Number(el.dataset.depth) * 24;
      el.style.setProperty('--px', `${(-eased.x * k).toFixed(2)}px`);
      el.style.setProperty('--py', `${(-eased.y * k - scrolled * k * 4).toFixed(2)}px`);
    });
  }
  drawThread();
  const settling = open < 1 || Math.abs(pointer.x - eased.x) + Math.abs(pointer.y - eased.y) > .002;
  frame = settling ? requestAnimationFrame(render) : 0;
}
const kick = () => { if (!frame) frame = requestAnimationFrame(render); };

openStart = performance.now();
cited.style.setProperty('--ink-run', reduced.matches ? '100%' : '0%');
requestAnimationFrame(() => requestAnimationFrame(() => cited.style.setProperty('--ink-run', '100%')));
kick();

addEventListener('scroll', () => { if (window.scrollY < sky.offsetHeight * 1.2) kick(); }, { passive: true });
addEventListener('resize', kick);
document.addEventListener('langchange', () => requestAnimationFrame(kick));
reduced.addEventListener('change', kick);
sky.addEventListener('pointermove', event => {
  if (reduced.matches || event.pointerType === 'touch') return;
  const box = sky.getBoundingClientRect();
  pointer = { x: (event.clientX - box.left) / box.width - .5, y: (event.clientY - box.top) / box.height - .5 };
  kick();
});
sky.addEventListener('pointerleave', () => { pointer = { x: 0, y: 0 }; kick(); });

/* ---------- Header turns to paper once the sky has scrolled past ---------- */

const header = document.querySelector('[data-header]');
new IntersectionObserver(([entry]) => header.classList.toggle('solid', !entry.isIntersecting), { rootMargin: '-60px 0px 0px 0px' }).observe(sky);

/* ---------- How it works: the worked example as torn paper on the sky ----------
   Every element is a pure function of T = stage + local (0..11), so scrolling scrubs the scene both ways
   and Present plays each step on the controller's clock. Positions are in design units of a fixed
   "world" (wide or tall), scaled to fit the stage. */

const TOPIC = ['#f0643f', '#7b5cff', '#0f9f94'];
const SIG = { meaning: '#4f73f5', keywords: '#e8a613', graph: '#23a865' };
const smooth = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const ramp = (T, a, b) => smooth(clamp01((T - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;
const fillIn = (template, vars) => template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

// Keyframes [[T, [x, y, opacity, scale, rotate]], ...], eased between neighbours, held outside.
export function keyframes(T, keys) {
  if (T <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (T < keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const k = smooth((T - t0) / (keys[i][0] - t0));
      return v0.map((v, j) => lerp(v, keys[i][1][j], k));
    }
  }
  return keys[keys.length - 1][1];
}

/** The two worlds: wide (desktop, Present) and tall (phones). Design units, not pixels. */
function geometry(kind) {
  if (kind === 'wide') {
    const g = { kind, W: 1000, H: 680, R: RADIUS * 1.3, hh: 40, sw: 300, sh: 90 };
    g.emb = (x, y) => [40 + (x - 130) * 1.3, 120 + (y - 200) * 1.3];
    g.doc = d => ({ x: 30 + d * 320, y: 64, w: 300, h: 412 });
    g.rel = k => [0, 40 + k * 90];
    g.spread = (d, k) => [30 + d * 320 + [-4, 6, -3, 4][k], 114 + k * 116, [-1.2, .9, -.6, 1.1][k]];
    g.pinned = d => [[-6, 40, -4], [4, 14, 2.5], [14, 46, -2]][d];
    g.vec = { x: 560, y: 56, w: 420, h: 250 };
    g.stub = i => [g.vec.x + 16 + (i % 4) * 100, g.vec.y + 52 + Math.floor(i / 4) * 62];
    g.stubW = 88; g.stubH = 50;
    g.kw = { x: 560, y: 326, w: 420, h: 330 };
    g.kwRow = r => [g.kw.x + 16, g.kw.y + 52 + r * 38];
    g.ent = [[910, 74], [720, 118], [900, 196], [770, 238], [604, 290]];
    g.q = { x: 40, y: 20, w: 470 };
    g.row = r => [580, 350 + r * 48]; g.rowW = 400; g.rowH = 42; g.head = [580, 316];
    g.ans = { x: 560, y: 34, w: 420 };
    g.src = k => [580, 290 + k * 120]; g.srcW = 400; g.srcH = 88;
    g.stubAt = [30, 26];
    g.notes = { 1: [40, 520], 2: [110, 14], 3: [600, 430], 4: [40, 30], 5: [640, 330], 6: [250, 172], 7: [380, 106], 8: [300, 612], 9: [690, 282], 10: [600, 250] };
    g.nearest = [.42, .93];
    return g;
  }
  const g = { kind, W: 520, H: 760, R: RADIUS * .9, hh: 34, sw: 240, sh: 96 };
  g.emb = (x, y) => [260 + (x - 310) * .9, 116 + (y - 215) * .9];
  g.doc = d => ({ x: 20, y: 8 + d * 250, w: 480, h: 232 });
  g.rel = k => [(k % 2) * 240, 34 + Math.floor(k / 2) * 96];
  g.spread = (d, k) => [14 + (k % 2) * 252 + [-2, 3, 2, -3][k], 8 + d * 250 + 40 + Math.floor(k / 2) * 102, [-1, .8, .6, -.9][k]];
  g.pinned = d => [[10, 10, -3], [-8, 6, 2], [6, 0, -1.5]][d];
  g.vec = { x: 10, y: 440, w: 245, h: 310 };
  g.stub = i => [g.vec.x + 10 + (i % 4) * 58, g.vec.y + 50 + Math.floor(i / 4) * 84];
  g.stubW = 52; g.stubH = 70;
  g.kw = { x: 265, y: 440, w: 245, h: 310 };
  g.kwRow = r => [g.kw.x + 10, g.kw.y + 50 + r * 36];
  g.ent = [[440, 458], [250, 462], [440, 514], [90, 508], [280, 518]];
  g.q = { x: 16, y: 14, w: 488 };
  g.row = r => [76, 570 + r * 30 + (r >= 3 ? 10 : 0)]; g.rowW = 428; g.rowH = 28; g.head = [16, 542];
  g.ans = { x: 16, y: 106, w: 488 };
  g.src = k => [34, 452 + k * 102]; g.srcW = 470; g.srcH = 94;
  g.stubAt = [96, -76];
  g.notes = { 1: [230, 196], 2: [290, 232], 3: [30, 470], 4: [30, 40], 5: [30, 40], 6: [270, 184], 7: [290, 102], 8: [300, 396], 9: [230, 514], 10: [40, 402] };
  g.nearest = [.3, .97];
  return g;
}

/* Paper shapes, seeded so they never change between frames or visits. */
function jagPolygon(rand, amp = 2.2, n = 12) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(`${(i / n * 100).toFixed(1)}% ${(rand() * amp).toFixed(2)}%`);
  for (let i = 1; i <= n / 2; i++) pts.push(`${(100 - rand() * amp * .6).toFixed(2)}% ${(i / (n / 2) * 100).toFixed(1)}%`);
  for (let i = n - 1; i >= 0; i--) pts.push(`${(i / n * 100).toFixed(1)}% ${(100 - rand() * amp).toFixed(2)}%`);
  for (let i = n / 2 - 1; i > 0; i--) pts.push(`${(rand() * amp * .6).toFixed(2)}% ${(i / (n / 2) * 100).toFixed(1)}%`);
  return `polygon(${pts.join(',')})`;
}
function raggedRing(rand, r, jag, n = 64) {
  const ph = [rand() * 6.3, rand() * 6.3];
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + .05 * Math.sin(2 * a + ph[0]) + .03 * Math.sin(5 * a + ph[1]) + (rand() - .4) * jag * (rand() < .15 ? 2.2 : 1));
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * rr).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)}`;
  }
  return `${d}Z`;
}
// A thread hangs between two points: a quadratic curve that sags a little.
const sag = (a, b, k = .14) => {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + Math.hypot(b[0] - a[0], b[1] - a[1]) * k;
  return `Q${mx.toFixed(1)} ${my.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
};
const threadD = (points, k) => `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}${points.slice(1).map((p, i) => sag(points[i], p, k)).join('')}`;

// Two nearest neighbours of each passage in the embedding space: the links of the vector index.
function neighbourEdges(chunks) {
  const pairs = new Set();
  chunks.forEach(a => chunks.filter(b => b !== a).sort((b, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(a.x - c.x, a.y - c.y))
    .slice(0, 2).forEach(b => pairs.add(`${Math.min(a.i, b.i)}:${Math.max(a.i, b.i)}`)));
  return [...pairs].map(p => p.split(':').map(Number));
}

function createScene(host) {
  const world = host.querySelector('.tale-world');
  let G = null, built = '', bounds = null, lastT = NaN, lastState = null;
  let items = [];
  // Labels are measured to place leaders and threads. On phones the scene's text can settle to its final
  // size after the first build, so a probe word inside the world is watched and the scene rebuilt if it changes.
  const probe = document.createElement('span');
  probe.className = 'tale-probe';
  probe.textContent = 'Mmmm';
  let probeW = 0;
  new ResizeObserver(() => {
    const w = probe.offsetWidth;
    if (w && w !== probeW) { probeW = w; built = ''; if (lastState) scene.render(lastState); }
  }).observe(probe);

  const el = (tag, cls, parent, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    parent?.append(node);
    return node;
  };
  const svgEl = (tag, attrs, parent) => {
    const node = document.createElementNS(SVG, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    parent?.append(node);
    return node;
  };
  // Writers: each keeps its last value and touches the DOM only when the value changes.
  const pose = (node, f) => items.push({ node, last: '', write(T) {
    const [x, y, o, s, r] = f(T);
    const v = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})|${o.toFixed(3)}`;
    if (v === this.last) return;
    this.last = v;
    node.style.transform = v.split('|')[0];
    node.style.opacity = o.toFixed(3);
    node.style.visibility = o < .005 ? 'hidden' : '';
  } });
  const fade = (node, f) => items.push({ node, last: '', write(T) {
    const o = f(T).toFixed(3);
    if (o === this.last) return;
    this.last = o;
    node.style.opacity = o;
    node.style.visibility = Number(o) < .005 ? 'hidden' : '';
  } });
  const cssVar = (node, name, f) => items.push({ last: '', write(T) {
    const v = String(f(T));
    if (v === this.last) return;
    this.last = v;
    node.style.setProperty(name, v);
  } });
  const attr = (node, name, f) => items.push({ last: '', write(T) {
    const v = String(f(T));
    if (v === this.last) return;
    this.last = v;
    node.setAttribute(name, v);
  } });
  // A thread drawn to fraction f of its length; hidden at 0 so round caps leave no dot behind.
  const draw = (path, f) => items.push({ last: '', write(T) {
    const k = f(T).toFixed(4);
    if (k === this.last) return;
    this.last = k;
    path.setAttribute('stroke-dasharray', `${k} 2`);
    path.style.visibility = Number(k) > 0 ? '' : 'hidden';
  } });
  // A step's annotation shows late in its own step and leaves as the next one starts.
  const noteIn = (n, T) => ramp(T, n + .62, n + .74) * (n < 10 ? 1 - ramp(T, n + 1, n + 1.06) : 1);

  function build(lang) {
    const data = example(lang);
    const { l, chunks, text } = data;
    const g = G;
    const rand = rng(1337);
    items = [];
    world.replaceChildren();
    world.style.width = `${g.W}px`;
    world.style.height = `${g.H}px`;
    world.dataset.kind = g.kind;
    const tagFor = c => `#${c.i + 1}, ${l.page} ${c.page}`;
    const P = chunks.map(c => g.emb(c.x, c.y));
    const Q = g.emb(QUERY.x, QUERY.y);
    const rerankAt = i => RERANK.findIndex(([id]) => id === i);

    /* Layers, back to front. */
    const under = svgEl('svg', { class: 'tale-under', viewBox: `0 0 ${g.W} ${g.H}`, width: g.W, height: g.H }, world);
    const layer = name => el('div', `tale-layer ${name}`, world);
    const lDocs = layer('l-docs'), lTags = layer('l-tags'), lIndex = layer('l-index'), lGraph = layer('l-graph');
    const lAsk = layer('l-ask'), lAnswer = layer('l-answer');
    const over = svgEl('svg', { class: 'tale-over', viewBox: `0 0 ${g.W} ${g.H}`, width: g.W, height: g.H }, world);
    const lLabels = layer('l-labels');

    /* 0-1 Documents pinned on the sky; read, the scan through an OCR tear. */
    const block = (c, parent) => {
      const b = el('div', 'blk', parent);
      const [rx, ry] = g.rel(c.k);
      b.style.cssText = `left:${rx}px;top:${ry - g.hh}px;width:${g.sw}px;height:${g.sh}px`;
      el('p', 'tx', b, c.text);
      return b;
    };
    const ocrBadge = [];
    text.docs.forEach((name, d) => {
      const D = g.doc(d);
      const [px, py, pr] = g.pinned(d);
      const sheet = el('div', `doc${d === 0 ? ' doc-scan' : ''}`, lDocs);
      sheet.style.cssText = `width:${D.w}px;height:${D.h}px;--c:${TOPIC[d]}`;
      el('i', 'tape doc-tape', sheet);
      const head = el('div', 'doc-head', sheet);
      head.style.height = `${g.hh}px`;
      el('span', 'kind', head, text.kinds[d]).style.background = TOPIC[d];
      el('span', 'doc-name', head, name);
      if (d === 0) ocrBadge.push(el('span', 'ocr', head, l.scan));
      const body = el('div', 'doc-body', sheet);
      body.style.height = `${D.h - g.hh}px`;
      const below = el('div', 'layer below', body);
      const read = el('div', 'layer read', body);
      chunks.filter(c => c.doc === d).forEach(c => { block(c, below); block(c, read); });
      const H = D.h - g.hh;
      const q = T => ramp(T, 1.38 + d * .1, 1.7 + d * .1);
      cssVar(sheet, '--paper', T => (1 - ramp(T, 2.02, 2.14)).toFixed(3));
      if (d === 0) {
        // The scan is a picture of text; the tear runs down it and leaves recognised text behind.
        const jag = Array.from({ length: 21 }, () => (rand() - .5) * 12);
        const rim = svgEl('svg', { class: 'ocr-rim', width: D.w, height: 24, viewBox: `0 -12 ${D.w} 24` }, body);
        const pts = jag.map((j, i) => `${(i / 20 * D.w).toFixed(1)},${j.toFixed(1)}`).join(' ');
        svgEl('polyline', { points: pts, class: 'rim-a' }, rim);
        svgEl('polyline', { points: pts, class: 'rim-b' }, rim);
        attr(read, 'style', T => {
          const y = q(T) * (H + 16) - 8;
          return `clip-path:polygon(0 0,100% 0,${jag.map((j, i) => `${(100 - i * 5)}% ${(y + jag[20 - i]).toFixed(1)}px`).join(',')})`;
        });
        attr(rim, 'style', T => `transform:translateY(${(q(T) * (H + 16) - 8).toFixed(1)}px);opacity:${q(T) > 0 && q(T) < 1 ? 1 : 0}`);
        items.push({ last: '', write(T) { const v = q(T) >= .999 ? l.ocr : l.scan; if (v !== this.last) { this.last = v; ocrBadge[0].textContent = v; ocrBadge[0].classList.toggle('done', v === l.ocr); } } });
      } else {
        const bar = el('i', 'scanbar', body);
        attr(read, 'style', T => `clip-path:inset(0 0 ${((1 - q(T)) * 100).toFixed(2)}% 0)`);
        attr(bar, 'style', T => `transform:translateY(${(q(T) * H).toFixed(1)}px);opacity:${q(T) > 0 && q(T) < 1 ? 1 : 0}`);
      }
      const pinnedPose = [D.x + px, D.y + py, 1, .9, pr];
      pose(sheet, T => keyframes(T, [[1.05, pinnedPose], [1.4, [D.x, D.y, 1, 1, 0]], [3.0, [D.x, D.y, 1, 1, 0]], [3.2, [D.x, D.y - 12, 0, 1, 0]]]));
    });

    /* 2 Split: each document rips along passage boundaries into strips, each with its page. */
    chunks.forEach(c => {
      const D = g.doc(c.doc);
      const [rx, ry] = g.rel(c.k);
      const [sx, sy, sr] = g.spread(c.doc, c.k);
      const strip = el('div', 'strip', lDocs);
      strip.style.cssText = `width:${g.sw}px;height:${g.sh}px;--c:${TOPIC[c.doc]}`;
      const paper = el('div', 'paper', strip);
      paper.style.clipPath = jagPolygon(rand);
      el('p', 'tx', paper, c.text);
      el('span', 'pg', paper, tagFor(c));
      const cx = D.x + rx, cy = D.y + ry;
      const tx = P[c.i][0] - g.sw / 2, ty = P[c.i][1] - g.sh / 2;
      const lag = c.i * .012;
      pose(strip, T => keyframes(T, [[2.02, [cx, cy, 0, 1, 0]], [2.12, [cx, cy, 1, 1, 0]], [2.25 + c.k * .03, [cx, cy, 1, 1, 0]],
        [2.65 + c.k * .03, [sx, sy, 1, 1, sr]], [3.05 + lag, [sx, sy, 1, 1, sr]], [3.48 + lag, [tx, ty, 1, .3, 0]], [3.6 + lag, [tx, ty, 0, .2, 0]]]));
    });
    cssVar(world, '--pg', T => ramp(T, 2.55, 2.75).toFixed(3));

    /* 3 Embed: strips fold into points at sky heights by topic. */
    const edges = neighbourEdges(chunks);
    const gEdges = svgEl('g', { class: 'nn' }, under);
    fade(gEdges, T => 1 - ramp(T, 5.0, 5.15));
    edges.forEach(([a, b], j) => draw(svgEl('line', { x1: P[a][0], y1: P[a][1], x2: P[b][0], y2: P[b][1], pathLength: 1 }, gEdges), T => ramp(T, 4.05 + j * .02, 4.35 + j * .02)));

    // Tears in the sky behind the found passages; the big one opens around the question.
    const tear = (cx, cy, r, cls, show) => {
      const gT = svgEl('g', { class: `tear-mark ${cls}` }, under);
      svgEl('path', { d: raggedRing(rand, r * 1.14, .1), class: 'rim' }, gT);
      svgEl('path', { d: raggedRing(rand, r * 1.06, .08), class: 'fibre' }, gT);
      svgEl('path', { d: raggedRing(rand, r, .06), class: 'hole' }, gT);
      attr(gT, 'transform', T => `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${Math.max(.001, show(T)).toFixed(3)})`);
      fade(gT, T => (show(T) > .01 ? 1 : 0));
    };
    tear(Q[0], Q[1], g.R, 'meaning', T => ramp(T, 7.05, 7.35));
    const small = g.kind === 'wide' ? 30 : 26;
    data.sparseRank.filter(i => !data.dense.includes(i)).forEach(i => tear(P[i][0], P[i][1], small, 'keywords', T => ramp(T, 7.5, 7.65)));
    GRAPH.forEach(i => tear(P[i][0], P[i][1], small, 'graph', T => ramp(T, 8.6, 8.75)));

    // Entity-to-passage stitches (step 5) sit under the paper.
    const gFrom = svgEl('g', { class: 'from' }, under);
    fade(gFrom, T => ramp(T, 5.3, 5.5) * (1 - ramp(T, 6.0, 6.1)));
    data.entities.forEach((e, n) => e.from.forEach(i => svgEl('line', { x1: g.ent[n][0], y1: g.ent[n][1], x2: P[i][0], y2: P[i][1] }, gFrom)));

    const hybrid = new Set(data.hybrid);
    chunks.forEach(c => {
      const [x, y] = P[c.i];
      const wrap = el('div', 'pt', lTags);
      const tag = el('div', 'tag', wrap);
      tag.style.setProperty('--c', TOPIC[c.doc]);
      el('b', '', tag, `#${c.i + 1}`);
      const sigs = el('span', 'sigs', tag);
      if (data.dense.includes(c.i)) fade(el('i', 'sig sig-meaning', sigs), T => ramp(T, 7.25, 7.4));
      if (data.sparseRank.includes(c.i)) fade(el('i', 'sig sig-keywords', sigs), T => ramp(T, 7.5, 7.65));
      if (GRAPH.includes(c.i)) fade(el('i', 'sig sig-graph', sigs), T => ramp(T, 8.6, 8.75));
      const lag = c.i * .012;
      const keys = [[3.4 + lag, [x, y, 0, .6, 0]], [3.62 + lag, [x, y, 1, 1, 0]]];
      if (hybrid.has(c.i)) keys.push([7.25, [x, y, 1, 1, 0]], [7.4, [x, y, 1, 1.1, 0]]);
      else keys.push([7.15, [x, y, 1, 1, 0]], [7.3, [x, y, .45, 1, 0]]);
      if (GRAPH.includes(c.i)) keys.push([8.6, [x, y, .45, 1, 0]], [8.74, [x, y, 1, 1.12, 0]]);
      pose(wrap, T => keyframes(T, keys));
    });

    // One passage shows what its point is made of.
    const v = chunks[1];
    const stubPos = [P[1][0] + g.stubAt[0], P[1][1] + g.stubAt[1]];
    const vec = el('div', 'vecstub', lTags);
    el('b', '', vec, l.vector);
    el('span', '', vec, l.numbers);
    const vecShow = T => ramp(T, 3.65, 3.8) * (1 - ramp(T, 4.0, 4.12));
    pose(vec, T => [stubPos[0], stubPos[1], vecShow(T), 1, -1.5]);
    const vecLine = svgEl('line', { x1: P[v.i][0], y1: P[v.i][1], x2: stubPos[0] + 10, y2: stubPos[1] + 6, class: 'stitch' }, under);
    fade(vecLine, vecShow);

    data.clusters.forEach((cl, n) => {
      const pts = cl.members.map(i => P[i]);
      const x = pts.reduce((s, p) => s + p[0], 0) / pts.length;
      const y = Math.min(...pts.map(p => p[1])) - (g.kind === 'wide' ? 30 : 26);
      const wrap = el('div', 'pt', lTags);
      const lab = el('span', 'cluster', wrap, cl.name);
      lab.style.setProperty('--c', TOPIC[n]);
      const r = [-2, 1.5, -1][n];
      pose(wrap, T => [x, y, ramp(T, 3.6 + n * .05, 3.78 + n * .05) * (1 - ramp(T, 6.0, 6.12)), 1, r]);
    });

    /* 4 Index: a vector ledger receives a stub per passage; a keyword ledger lists terms and passages. */
    const ledger = (box, title, t0) => {
      const node = el('div', 'ledger', lIndex);
      node.style.cssText = `width:${box.w}px;height:${box.h}px`;
      el('i', 'tape ledger-tape', node);
      el('h3', '', node, title);
      pose(node, T => keyframes(T, [[t0, [box.x, box.y + 24, 0, 1, 0]], [t0 + .18, [box.x, box.y, 1, 1, 0]], [5.0, [box.x, box.y, 1, 1, 0]], [5.18, [box.x + 30, box.y, 0, .96, 0]]]));
      return node;
    };
    ledger(g.vec, l.vectorIndex, 4.0);
    chunks.forEach(c => {
      const stub = el('div', 'stub', lIndex);
      stub.style.cssText = `width:${g.stubW}px;height:${g.stubH}px;--c:${TOPIC[c.doc]}`;
      stub.style.clipPath = jagPolygon(rand, 4, 6);
      el('b', '', stub, `#${c.i + 1}`);
      const bars = el('span', 'bars', stub);
      for (let j = 0; j < 9; j++) {
        const val = Math.sin(c.i * 12.9898 + j * 78.233) * .5 + Math.sin(c.i * 3.1 + j * 1.7) * .5;
        const bar = el('i', val < 0 ? 'neg' : '', bars);
        bar.style.height = `${(12 + Math.abs(val) * 88).toFixed(0)}%`;
      }
      const [sx, sy] = g.stub(c.i);
      const fx = P[c.i][0] - g.stubW / 2, fy = P[c.i][1] - g.stubH / 2;
      const t0 = 4.18 + c.i * .025;
      pose(stub, T => keyframes(T, [[t0, [fx, fy, 0, .6, 0]], [t0 + .04, [fx, fy, 1, .6, 0]], [t0 + .3, [sx, sy, 1, 1, 0]], [5.0, [sx, sy, 1, 1, 0]], [5.18, [sx + 30, sy, 0, .96, 0]]]));
    });
    const kwl = ledger(g.kw, l.keywordIndex, 4.38);
    data.keywords.forEach(([term, ids], r) => {
      const row = el('div', 'kwrow', kwl);
      row.style.top = `${g.kwRow(r)[1] - g.kw.y}px`;
      el('span', 'term', row, term);
      const list = el('span', 'ids', row);
      ids.forEach(i => { const chip = el('b', '', list, `#${i + 1}`); chip.style.setProperty('--c', TOPIC[chunks[i].doc]); });
      fade(row, T => ramp(T, 4.55 + r * .04, 4.65 + r * .04));
    });

    /* 5 Link: entities on paper tags, stitched to each other by the thread and to their passages. */
    const entityShow = (n, T) => {
      const o = keyframes(T, [[5.12 + n * .05, [0]], [5.32 + n * .05, [1]], [6.0, [1]], [6.15, [.4]], [8.0, [.4]], [8.12, [1]], [9.0, [1]], [9.15, [.14]], [10.0, [.14]], [10.1, [0]]])[0];
      return o;
    };
    data.entities.forEach((e, n) => {
      const [x, y] = g.ent[n];
      const wrap = el('div', 'pt', lGraph);
      const tag = el('div', 'entity', wrap);
      tag.style.setProperty('--c', typeColor(e.type));
      el('i', 'dot', tag);
      el('b', '', tag, e.name);
      el('small', '', tag, text.types[e.type]);
      const k = PATH.findIndex(step => step.entity === n);
      if (k >= 0) fade(el('i', 'ring', tag), T => ramp(T, 8.1 + (k - 1) * .13, 8.2 + (k - 1) * .13) * (1 - ramp(T, 9.0, 9.15)));
      pose(wrap, T => [x, y, entityShow(n, T), lerp(.7, 1, ramp(T, 5.12 + n * .05, 5.32 + n * .05)), 0]);
    });
    const gRel = svgEl('g', { class: 'rel' }, under);
    fade(gRel, T => (T < 9 ? lerp(1, .35, ramp(T, 6.0, 6.15)) : lerp(.35, .15, ramp(T, 9.0, 9.15))) * (1 - ramp(T, 10.0, 10.1)));
    data.relations.forEach(([a, b, name], r) => {
      const A = g.ent[a], B = g.ent[b];
      draw(svgEl('path', { d: threadD([A, B], .12), pathLength: 1, class: 'thread' }, gRel), T => ramp(T, 5.45 + r * .08, 5.7 + r * .08));
      const wrap = el('div', 'pt', lLabels);
      el('span', 'relname', wrap, name);
      const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2 + Math.hypot(B[0] - A[0], B[1] - A[1]) * .06;
      pose(wrap, T => [mx, my, ramp(T, 5.6 + r * .06, 5.75 + r * .06) * (1 - ramp(T, 6.0, 6.1)), 1, 0]);
    });

    /* 6 Ask: the question strip is taped into the sky; its point drops into the same space. */
    const qs = el('div', 'qstrip', lAsk);
    qs.style.width = `${g.q.w}px`;
    el('i', 'tape q-tape', qs);
    const qText = el('p', '', qs);
    // Underline the question's search terms (step 7) where they occur in the sentence.
    const marks = text.terms.map(term => [text.question.toLowerCase().indexOf(term.toLowerCase()), term.length]).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0]);
    let at = 0;
    marks.forEach(([from, len]) => {
      qText.append(text.question.slice(at, from));
      el('u', '', qText, text.question.slice(from, from + len));
      at = from + len;
    });
    qText.append(text.question.slice(at));
    pose(qs, T => keyframes(T, [[6.05, [g.q.x, g.q.y - 40, 0, 1, -4]], [6.32, [g.q.x, g.q.y, 1, 1, -.8]]]));
    cssVar(world, '--u', T => ramp(T, 7.4, 7.55).toFixed(3));

    const pin = el('div', 'pt', lAsk);
    el('i', 'pin', pin);
    const pinLabel = el('span', 'pin-label', pin, l.question);
    fade(pinLabel, T => ramp(T, 6.68, 6.8) * (1 - ramp(T, 7.02, 7.12)));
    const drop = svgEl('line', { x1: Q[0], y1: g.q.y + 40, x2: Q[0], y2: Q[1], pathLength: 1, class: 'drop' }, over);
    draw(drop, T => ramp(T, 6.42, 6.7));
    fade(drop, T => 1 - ramp(T, 7.0, 7.1));

    const nearest = el('div', 'pt', lLabels);
    el('span', 'flag flag-meaning', nearest, l.nearest);
    const nx = Q[0] + g.R * g.nearest[0], ny = Q[1] + g.R * g.nearest[1];
    pose(nearest, T => [nx, ny, ramp(T, 7.32, 7.45) * (1 - ramp(T, 10.0, 10.1)), 1, -2]);

    /* 7-9 Candidates: torn rows in fused order, then reranked; the weakest peel off. */
    const header = text => {
      const node = el('p', 'list-head', lAnswer, text);
      node.style.cssText = `left:${g.head[0]}px;top:${g.head[1]}px`;
      return node;
    };
    const h1 = header(fillIn(l.fused, { n: data.hybrid.length }));
    const h2 = header(fillIn(l.graphAdds, { g: GRAPH.length, n: data.fusion.length }));
    fade(h1, T => ramp(T, 7.85, 7.98) * (1 - ramp(T, 8.78, 8.86)));
    fade(h2, T => ramp(T, 8.82, 8.92) * (1 - ramp(T, 10.0, 10.1)));
    cssVar(world, '--run', T => ramp(T, 9.05, 9.3).toFixed(3));
    data.fusion.forEach((i, r) => {
      const c = chunks[i];
      const q = rerankAt(i);
      const score = RERANK[q][1];
      const row = el('div', 'row', lAnswer);
      row.style.cssText = `width:${g.rowW}px;height:${g.rowH}px;--c:${TOPIC[c.doc]};--score:${score}`;
      row.style.clipPath = jagPolygon(rand, 5, 10);
      const sigs = el('span', 'sigs', row);
      if (data.dense.includes(i)) el('i', 'sig sig-meaning', sigs);
      if (data.sparseRank.includes(i)) el('i', 'sig sig-keywords', sigs);
      if (GRAPH.includes(i)) el('i', 'sig sig-graph', sigs);
      el('b', 'rtag', row, tagFor(c));
      el('span', 'rtx', row, c.text);
      const sc = el('span', 'score', row);
      el('i', 'bar', sc);
      el('b', '', sc, score.toFixed(2));
      const [fx, fy] = [P[i][0] - g.rowW / 2, P[i][1] - g.rowH / 2];
      const [ax, ay] = g.row(r), [bx, by] = g.row(q);
      const t0 = GRAPH.includes(i) ? 8.66 : 7.56 + r * .035;
      const keys = [[t0, [fx, fy, 0, .3, 0]], [t0 + .05, [fx, fy, 1, .35, 0]], [t0 + .2, [ax, ay, 1, 1, 0]],
        [9.3 + q * .03, [ax, ay, 1, 1, 0]], [9.55 + q * .03, [bx, by, 1, 1, 0]]];
      if (q >= 3) {
        const t1 = 9.65 + (q - 3) * .05;
        const peeled = [bx + 16, by + 2, .5, 1, q % 2 ? 1.4 : -1.2];
        keys.push([t1, [bx, by, 1, 1, 0]], [t1 + .17, peeled], [10.0, peeled], [10.12, [peeled[0], peeled[1] + 10, 0, 1, peeled[4]]]);
      } else {
        fade(el('i', 'tape row-tape', row), T => ramp(T, 9.7 + q * .03, 9.82 + q * .03));
        keys.push([10.15, [bx, by, 1, 1, 0]], [10.3, [bx, by, 0, 1, 0]]);
      }
      pose(row, T => keyframes(T, keys));
    });
    const cut = el('div', 'cutline', lAnswer);
    const cutY = (g.row(2)[1] + g.rowH + g.row(3)[1]) / 2;
    cut.style.cssText = `left:${g.row(0)[0]}px;top:${cutY}px;width:${g.rowW}px`;
    el('span', 'kept', cut, l.kept);
    el('span', 'dropped', cut, l.dropped);
    fade(cut, T => ramp(T, 9.6, 9.72) * (1 - ramp(T, 10.0, 10.1)));

    // The thread of step 8: from passage 1 through entities to the clause no search found.
    const route = PATH.map(step => ('chunk' in step ? P[step.chunk] : g.ent[step.entity]));
    const path = svgEl('path', { d: threadD(route, .1), pathLength: 1, class: 'thread thread-main' }, under);
    draw(path, T => ramp(T, 8.1, 8.58));
    fade(path, T => (T < 9 ? 1 : 1 - .7 * ramp(T, 9.0, 9.15)) * (1 - ramp(T, 10.0, 10.1)));

    /* 10 Answer: a note with citations; each citation's thread pulls its source open. */
    const sources = data.kept.map((i, k) => {
      const c = chunks[i];
      const [x, y] = g.src(k);
      const card = el('div', 'source-card', lAnswer);
      card.style.cssText = `width:${g.srcW}px;height:${g.srcH}px;--c:${TOPIC[c.doc]}`;
      const paper = el('div', 'paper', card);
      paper.style.clipPath = jagPolygon(rand, 3, 12);
      const top = el('p', 'src-head', paper);
      el('span', 'cite', top, String(k + 1));
      el('b', '', top, tagFor(c));
      el('span', 'src-doc', top, text.docs[c.doc]);
      const mk = el('p', 'src-tx', paper);
      el('mark', '', mk, c.text);
      const t0 = 10.3 + k * .12;
      pose(card, T => [x, y, ramp(T, t0 + .1, t0 + .18), 1, [-.6, .5, -.3][k]]);
      cssVar(card, '--open', T => lerp(.15, 1, ramp(T, t0 + .1, t0 + .24)).toFixed(3));
      cssVar(card, '--mark', T => `${(ramp(T, t0 + .18, t0 + .36) * 100).toFixed(1)}%`);
      return { card, x, y, t0 };
    });

    // Citation threads run behind the answer note and out along the left edge to each source.
    const citeSvg = svgEl('svg', { class: 'tale-cite', viewBox: `0 0 ${g.W} ${g.H}`, width: g.W, height: g.H }, lAnswer);
    const ans = el('div', 'answer', lAnswer);
    ans.style.width = `${g.ans.w}px`;
    el('i', 'tape ans-tape', ans);
    el('p', 'ans-q', ans, text.question);
    const ansP = el('p', 'ans-t', ans);
    const chips = [];
    text.answer.forEach(([sentence, n]) => {
      ansP.append(sentence);
      if (n) chips[n - 1] = el('span', 'cite', ansP, String(n));
    });
    pose(ans, T => keyframes(T, [[10.05, [g.ans.x, g.ans.y + 20, 0, 1, 1.5]], [10.28, [g.ans.x, g.ans.y, 1, 1, -.6]]]));
    /* Annotations: yellow tape labels with an ink leader to what they explain. */
    const notes = Object.entries(g.notes).map(([n, [x, y]]) => {
      const wrap = el('div', 'note', lLabels, text.notes[n]);
      wrap.style.cssText = `left:${x}px;top:${y}px`;
      return { n: Number(n), wrap, x, y };
    });

    // Positions that depend on rendered text (chips, terms, label widths) are measured once per build.
    const qh = qs.offsetHeight;
    drop.setAttribute('y1', g.q.y + qh - 4);
    pose(pin, T => keyframes(T, [[6.35, [Q[0], g.q.y + qh - 4, 0, .5, 0]], [6.42, [Q[0], g.q.y + qh - 4, 1, 1, 0]], [6.7, [Q[0], Q[1], 1, 1, 0]]]));
    const firstTerm = qText.querySelector('u');
    const termAt = firstTerm ? [g.q.x + qText.offsetLeft + firstTerm.offsetLeft + firstTerm.offsetWidth / 2, g.q.y + qText.offsetTop + firstTerm.offsetTop + firstTerm.offsetHeight] : [g.q.x + 60, g.q.y + qh];
    const chipAt = chips.map(chip => [g.ans.x + chip.offsetLeft + chip.offsetWidth / 2, g.ans.y + chip.offsetTop + chip.offsetHeight]);
    const ansBottom = g.ans.y + ans.offsetHeight;
    chipAt.forEach((a, k) => {
      const s = sources[k];
      const gx = s.x - 9 - k * 5;
      const route = [a, [g.ans.x + 30 + k * 10, ansBottom - 10], [gx, ansBottom + 18], [gx, s.y + 10], [s.x + 22, s.y + 16]];
      draw(svgEl('path', { d: threadD(route, .04), pathLength: 1, class: 'thread' }, citeSvg), T => ramp(T, s.t0, s.t0 + .12));
    });
    const D0 = g.doc(0);
    const [s1x, s1y] = g.spread(0, 1);
    const cl1 = data.clusters[1].members.map(i => P[i]);
    const e0 = edges.find(([a, b]) => chunks[a].doc === 0 && chunks[b].doc === 0) || edges[0];
    const from4 = data.entities[4].from[0];
    const anchors = {
      1: [D0.x + D0.w * .5, D0.y + D0.h - 24],
      2: [s1x + g.sw - 34, s1y + g.sh - 10],
      3: [cl1.reduce((s, p) => s + p[0], 0) / 4, cl1.reduce((s, p) => s + p[1], 0) / 4],
      4: [(P[e0[0]][0] + P[e0[1]][0]) / 2, (P[e0[0]][1] + P[e0[1]][1]) / 2],
      5: [(g.ent[4][0] + P[from4][0]) / 2, (g.ent[4][1] + P[from4][1]) / 2],
      6: Q,
      7: termAt,
      8: P[GRAPH[0]],
      9: [g.row(0)[0] + g.rowW - (g.kind === 'wide' ? 70 : 56), g.row(0)[1] + 2],
      10: chipAt[2] || chipAt[0],
    };
    const gLead = svgEl('g', { class: 'leaders' }, over);
    notes.forEach(({ n, wrap, x, y }) => {
      const [ax, ay] = anchors[n];
      // Long labels (French, tall world) stay inside the world: shift left, then wrap if still too wide.
      if (wrap.offsetWidth > g.W - 12) { wrap.style.whiteSpace = 'normal'; wrap.style.width = `${g.W - 12}px`; }
      x = Math.max(6, Math.min(x, g.W - 6 - wrap.offsetWidth));
      wrap.style.left = `${x}px`;
      const w = wrap.offsetWidth, h = wrap.offsetHeight;
      const sx = Math.max(x + 8, Math.min(ax, x + w - 8));
      const sy = ay < y ? y : ay > y + h ? y + h : y + h / 2;
      const gl = svgEl('g', {}, gLead);
      svgEl('line', { x1: sx, y1: sy, x2: ax, y2: ay }, gl);
      svgEl('circle', { cx: ax, cy: ay, r: 3.6 }, gl);
      fade(gl, T => noteIn(n, T));
      fade(wrap, T => noteIn(n, T));
    });
    world.append(probe);
    probeW = probe.offsetWidth;
    built = `${lang}|${g.kind}`;
    lastT = NaN;
  }

  function fit() {
    if (!bounds || !G) return;
    const s = Math.min(bounds.width / G.W, bounds.height / G.H);
    const ox = (bounds.width - G.W * s) / 2;
    const oy = (bounds.height - G.H * s) / 2;
    world.style.transform = `translate(${ox.toFixed(1)}px,${oy.toFixed(1)}px) scale(${s.toFixed(4)})`;
  }

  const scene = {
    resize(box) {
      bounds = box;
      const kind = box.width < 560 || box.width / Math.max(1, box.height) < .9 ? 'tall' : 'wide';
      if (!G || G.kind !== kind) G = geometry(kind);
      fit();
    },
    render(state) {
      lastState = state;
      const { stage, local, lang, reduced } = state;
      if (!G) G = geometry('wide');
      if (built !== `${lang}|${G.kind}`) {
        build(lang);
        fit();
      }
      // Stage 0 is a still intro; under reduced motion every step shows its finished state.
      const T = stage === 0 ? 0 : stage + (reduced ? .999 : Math.min(local, 1) * .999);
      if (T === lastT) return;
      lastT = T;
      host.dataset.t = T.toFixed(3);
      items.forEach(item => item.write(T));
    },
  };
  return scene;
}

const storyStage = document.getElementById('story-stage');
initStory(storyStage, createScene(storyStage));

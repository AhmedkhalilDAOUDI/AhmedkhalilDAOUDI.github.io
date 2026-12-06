import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory, example, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';

addStrings({
  en: {
    'zoom.kicker': 'FROM CORPUS TO CITATION', 'zoom.source': 'SOURCE PASSAGE', 'zoom.corpus': 'CORPUS',
    'zoom.sentence': 'SENTENCE', 'zoom.chapter': '01 / THE EVIDENCE PATH',
    'zoom.intro': 'Move closer to the source. Then follow it back to the answer.',
    'zoom.start': 'One question. An exact source.', 'zoom.chapter2': '02 / CHOOSE A ROUTE',
    'zoom.chapter3': '03 / YOUR DOCUMENTS', 'zoom.back': 'Back to top ↑',
    'zoom.vectorIndex': 'Vector index', 'zoom.keywordIndex': 'Keyword index · BM25',
    'zoom.rerank': 'Example reranker scores', 'zoom.answer': 'Answer',
  },
  fr: {
    'zoom.kicker': 'DU CORPUS À LA CITATION', 'zoom.source': 'PASSAGE SOURCE', 'zoom.corpus': 'CORPUS',
    'zoom.sentence': 'PHRASE', 'zoom.chapter': '01 / LE CHEMIN DES PREUVES',
    'zoom.intro': 'Approchez-vous de la source. Puis revenez à la réponse.',
    'zoom.start': 'Une question. Une source précise.', 'zoom.chapter2': '02 / CHOISIR UN PARCOURS',
    'zoom.chapter3': '03 / VOS DOCUMENTS', 'zoom.back': 'Retour en haut ↑',
    'zoom.vectorIndex': 'Index vectoriel', 'zoom.keywordIndex': 'Index lexical · BM25',
    'zoom.rerank': 'Scores du reclasseur dans cet exemple', 'zoom.answer': 'Réponse',
  },
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
const title = () => { document.title = `RAGIFY — ${t('hero.title')}`; };
title();
document.addEventListener('langchange', title);

/* ---------- Geometry: one world, a camera that frames one level at a time ---------- */

const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const seg = (x, a, b) => ease(clamp01((x - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const SVGNS = 'http://www.w3.org/2000/svg';

const DOC_X = [480, 800, 1120];
const DOC = { y: 355, w: 220, h: 290 };
const TOPIC = ['#7fb0ff', '#c3a6ff', '#5fd3c0'];
const RINGS = [180, 300, 460, 680, 980, 1400, 2000];
// Vector space: the story's own 2D example positions, scaled uniformly so distances keep their meaning.
const field = c => ({ x: 1.4 * c.x + 380, y: 1.4 * c.y - 50 });
const QUERY_W = { x: 1.4 * 265 + 380, y: 1.4 * 330 - 50 };
const RADIUS_W = 1.4 * 108;
const ENT = [[1200, 300], [1330, 430], [1470, 300], [1330, 610], [1180, 720]];
const ROW = { x: 670, y: 300, w: 300, h: 46, gap: 64 };

// Camera framing per stage: world rect [cx, cy, w, h]; `card` keeps room for a callout beside the lens.
const FRAMES = [
  { r: [800, 500, 1300, 800] },
  { r: [480, 500, 340, 380] },
  { r: [500, 502, 300, 320], card: true },
  { r: [814, 492, 620, 560] },
  { r: [1000, 500, 1000, 640] },
  { r: [1020, 500, 1000, 640] },
  { r: [745, 420, 420, 360], card: true },
  { r: [790, 470, 520, 480], card: true },
  null, // stage 8 travels the graph path, see pathFrames()
  { r: [845, 483, 560, 460] },
  { r: [800, 500, 3200, 2000] },
];

const stageEl = document.querySelector('#story-stage');
const pin = stageEl.closest('.hero-pin');
let size = { w: 1, h: 1 };
let vps = []; // per stage: { full, lens, card } screen rects

const dataNow = () => example(getLang());

function viewport(stage) {
  const base = stageEl.getBoundingClientRect();
  const narrow = base.width < 760;
  const cap = pin.querySelector('.captions article.active') || pin.querySelector('.captions');
  const steps = pin.querySelector('.steps');
  const bar = document.body.classList.contains('presenting') ? 70 : 0;
  const c = cap.getBoundingClientRect();
  const s = steps.getBoundingClientRect();
  const pad = narrow ? 10 : 28;
  let full;
  if (narrow) {
    const top = Math.max(c.bottom, s.bottom) - base.top + 8;
    full = { x: pad, y: top, w: base.width - 2 * pad, h: base.height - top - pad - bar };
  } else {
    const left = c.right - base.left + 32;
    const top = s.bottom - base.top + 16;
    full = { x: left, y: top, w: base.width - left - pad, h: base.height - top - pad - bar };
  }
  full.h = Math.max(full.h, 160);
  const f = FRAMES[stage] || { card: true };
  if (!f.card) return { full, lens: full, card: null };
  if (full.w >= 640) {
    const lw = full.w * .55;
    return { full, lens: { ...full, w: lw }, card: { x: full.x + lw + 24, y: full.y, w: full.w - lw - 24, h: full.h } };
  }
  const lh = full.h * .5;
  return { full, lens: { ...full, h: lh }, card: { x: full.x, y: full.y + lh + 8, w: full.w, h: full.h - lh - 8 } };
}

const camFor = (r, lens) => ({ x: r[0], y: r[1], s: Math.min(lens.w / r[2], lens.h / r[3]), vx: lens.x + lens.w / 2, vy: lens.y + lens.h / 2 });

function pathFrames(data, lens) {
  const pts = PATH.map(n => (n.chunk != null ? (() => { const f = field(data.chunks[n.chunk]); return [f.x, f.y]; })() : ENT[n.entity]));
  return pts.map(([x, y], i) => camFor([x, y, i === pts.length - 1 ? 360 : 420, i === pts.length - 1 ? 300 : 360], lens));
}
const camEnd = stage => (stage === 8 ? pathFrames(dataNow(), vps[8].lens).at(-1) : camFor(FRAMES[stage].r, vps[stage].lens));
const mixCam = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), k)), vx: lerp(a.vx, b.vx, k), vy: lerp(a.vy, b.vy, k) });
function camera(stage, local) {
  const from = camEnd(Math.max(0, stage - 1));
  if (stage !== 8) return mixCam(from, camEnd(stage), ease(local));
  // Stage 8 rides the graph path node by node, ending on the clause.
  const keys = [from, ...pathFrames(dataNow(), vps[8].lens)];
  const x = clamp01(local) * (keys.length - 1);
  const i = Math.min(keys.length - 2, Math.floor(x));
  return mixCam(keys[i], keys[i + 1], ease(x - i));
}

/* ---------- Scene state per stage (world coordinates) ---------- */

const rerankIndex = id => RERANK.findIndex(([c]) => c === id);
const rowRect = (r, dropped) => ({ x: ROW.x + (dropped ? 50 : 0), y: ROW.y + r * ROW.gap, w: ROW.w, h: ROW.h, r: 8 });
let cardTargets = []; // stage 10: world rects for the three kept passages

function passage(data, i, stage, local) {
  const c = data.chunks[i];
  const X = DOC_X[c.doc];
  const dot = () => { const f = field(c); return { x: f.x - 13, y: f.y - 13, w: 26, h: 26, r: 13, o: 1 }; };
  if (stage <= 1) return { x: X - 85, y: 410 + c.k * 52, w: 170, h: 22, r: 4, o: stage };
  if (stage === 2) return { x: X - 80, y: 374 + c.k * 68, w: 200, h: 50, r: 8, o: 1 };
  if (stage <= 8) return dot();
  const fi = data.fusion.indexOf(i);
  if (fi < 0) return { ...dot(), o: stage === 9 ? .12 : 0 };
  const ri = rerankIndex(i);
  const b = stage === 9 ? seg(local, .5, 1) : 1;
  const a = rowRect(fi, false), z = rowRect(ri, ri >= data.kept.length);
  const row = { x: lerp(a.x, z.x, b), y: lerp(a.y, z.y, b), w: ROW.w, h: ROW.h, r: 8, o: ri >= data.kept.length ? lerp(1, .4, b) : 1 };
  if (stage === 9) return row;
  const k = data.kept.indexOf(i);
  return k >= 0 && cardTargets[k] ? { ...cardTargets[k], r: 10, o: 1 } : { ...row, o: 0 };
}
const MODE = ['line', 'line', 'chip', 'dot', 'dot', 'dot', 'dot', 'dot', 'dot', 'chip', 'card'];

function flags(data, i, stage) {
  const lit = [];
  if (stage === 7 || stage === 8) {
    if (data.dense.includes(i)) lit.push('lit');
    if (data.sparseRank.includes(i)) lit.push('kw');
  }
  if (stage === 8 && GRAPH.includes(i)) lit.push('graph');
  if (stage === 2 && i === 1) lit.push('focus');
  if (stage >= 9 && data.kept.includes(i)) lit.push('kept');
  const tag = (stage === 2 && data.chunks[i].doc === 0) || (stage === 7 && data.hybrid.includes(i))
    || (stage === 8 && (i === PATH[0].chunk || GRAPH.includes(i))) || (stage === 9 && data.fusion.includes(i)) || (stage === 10 && data.kept.includes(i));
  return { lit, tag };
}

/* ---------- DOM: built once per language ---------- */

let dom = null;
function build(data) {
  stageEl.innerHTML = '';
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('class', 'z-lines');
  svg.setAttribute('aria-hidden', 'true');
  const mk = (tag, cls) => { const n = document.createElementNS(SVGNS, tag); n.setAttribute('class', cls); svg.append(n); return n; };
  const rings = RINGS.map(() => mk('circle', 'z-ring'));
  const radius = mk('circle', 'z-radius');
  const knn = mk('path', 'z-knn');
  const from = mk('path', 'z-from');
  const rel = mk('path', 'z-rel');
  const path = mk('path', 'z-path');
  const callout = mk('path', 'z-callout');
  const cites = [0, 1, 2].map(k => mk('path', `z-cite z-cite-${k}`));
  const world = document.createElement('div');
  world.className = 'z-world';
  world.setAttribute('aria-hidden', 'true');
  const div = (cls, html = '') => { const n = document.createElement('div'); n.className = cls; n.innerHTML = html; world.append(n); return n; };
  const docs = DOC_X.map(() => div('z-doc'));
  const scan = div('z-scan');
  const keyDots = data.keywords.flatMap(([, ids], row) => ids.map((id, j) => ({ el: div('z-kdot'), row, j, id })));
  const ents = data.entities.map(() => div('z-ent'));
  const query = div('z-query');
  const ps = data.chunks.map(c => { const n = div(`z-p topic-${c.doc}`, '<b class="z-tag"></b><span class="z-txt"></span>'); n.querySelector('.z-txt').textContent = c.text; return n; });
  const labels = document.createElement('div');
  labels.className = 'z-labels';
  stageEl.append(svg, world, labels);
  // Nearest-neighbour links of the vector index, from the same 2D positions.
  const pts = data.chunks.map(field);
  const pairs = new Set();
  pts.forEach((a, i) => pts.map((b, j) => [j, Math.hypot(a.x - b.x, a.y - b.y)]).filter(([j]) => j !== i).sort((u, v) => u[1] - v[1]).slice(0, 2)
    .forEach(([j]) => pairs.add(`${Math.min(i, j)}:${Math.max(i, j)}`)));
  const edges = [...pairs].map(p => p.split(':').map(Number));
  dom = { lang: data.lang, svg, rings, radius, knn, from, rel, path, callout, cites, docs, scan, keyDots, ents, query, ps, labels, edges, stage: -1, items: [] };
}

/* ---------- Labels per stage: anchored to world points, never scaled ---------- */

function labelsFor(data, stage) {
  const L = [];
  const lab = (html, at, o = {}) => L.push({ html, at, dx: 0, dy: 0, align: 'c', ...o });
  const name = i => esc(data.text.docs[i]);
  const tagOf = i => `#${i + 1} · ${esc(data.l.page)} ${data.chunks[i].page}`;
  const narrow = stageEl.clientWidth < 760;
  const cardHtml = (inner, cls = '') => ({ card: true, html: `<div class="z-card ${cls}">${inner}</div>` });
  if (stage === 0) DOC_X.forEach((x, d) => { lab(name(d), [x, DOC.y + DOC.h], { dy: 18 + (narrow && d === 1 ? 30 : 0), cls: 'z-doclabel' }); lab(esc(data.text.kinds[d]), [x, DOC.y + DOC.h / 2], { cls: 'z-kind' }); });
  if (stage === 1) { lab(name(0), [DOC_X[0], DOC.y], { dy: -16 }); lab(esc(data.text.notes[1]), [DOC_X[0], DOC.y + DOC.h], { dy: 18, cls: 'z-note' }); }
  if (stage === 2) {
    const c = data.chunks[1];
    L.push({ ...cardHtml(`<p class="z-ctag">${tagOf(1)} · ${name(c.doc)}</p><p class="z-sentence">${esc(c.text)}</p><p class="z-cnote">${esc(data.text.notes[2])}</p>`), anchor: { p: 1 } });
  }
  if (stage === 3) {
    data.clusters.forEach((cl, n) => {
      const m = cl.members.map(i => field(data.chunks[i]));
      const cx = m.reduce((s, p) => s + p.x, 0) / m.length, top = Math.min(...m.map(p => p.y));
      lab(esc(cl.name), [cx, top], { dy: -26, cls: `z-topic topic-${n}` });
    });
    const p = field(data.chunks[3]);
    lab(`<span class="z-mono">${esc(data.l.vector)}</span> · ${esc(data.l.numbers)}`, narrow ? [814, 251] : [p.x, p.y], narrow ? { dy: -56, cls: 'z-vec' } : { dx: 22, align: 'l', cls: 'z-vec' });
    lab(esc(data.text.notes[3]), [814, 760], { cls: 'z-note' });
  }
  if (stage === 4) {
    lab(esc(t('zoom.vectorIndex')), [814, 230], { cls: 'z-head' });
    lab(esc(t('zoom.keywordIndex')), [1150, 300], { dy: -10, align: 'l', cls: 'z-head' });
    data.keywords.forEach(([term], r) => lab(esc(term), [1210, 340 + r * 50], { align: 'l', cls: 'z-mono z-term' }));
  }
  if (stage === 5) {
    data.entities.forEach((e, i) => lab(esc(e.name), ENT[i], { dy: 24, cls: 'z-entlabel' }));
    // Narrow screens keep the relation lines but drop their labels, which would sit on the entity names.
    if (!narrow) data.relations.forEach(([a, b, r]) => lab(esc(r), [(ENT[a][0] + ENT[b][0]) / 2, (ENT[a][1] + ENT[b][1]) / 2], { cls: 'z-rellabel' }));
  }
  if (stage === 6) {
    L.push({ ...cardHtml(`<p class="z-ctag">${esc(data.l.question)}</p><p class="z-sentence">${esc(data.text.question)}</p><p class="z-mono z-cvec">${esc(data.l.vector)}</p><p class="z-cnote">${esc(data.text.notes[6])}</p>`), anchor: { q: 1 } });
  }
  if (stage === 7) {
    const chips = ids => ids.map(i => `<span class="z-chip">#${i + 1}</span>`).join('');
    L.push({ ...cardHtml(`<p class="z-cq">${esc(data.text.question)}</p>
      <p class="z-row"><span class="z-key lit">${esc(data.l.meaning)}</span>${chips(data.dense)}</p>
      <p class="z-row"><span class="z-key kw">${esc(data.l.keywords)}</span>${data.text.terms.map(term => `<u>${esc(term)}</u>`).join(' ')}</p>
      <p class="z-row z-fused">${esc(data.l.fused.replace('{n}', data.hybrid.length))}</p><p class="z-row">${chips(data.hybrid)}</p>`), anchor: { q: 1 } });
  }
  if (stage === 8) {
    PATH.filter(n => n.entity != null).forEach(n => lab(esc(data.entities[n.entity].name), ENT[n.entity], { dy: 24, cls: 'z-entlabel' }));
    const g = GRAPH[0], c = data.chunks[g];
    L.push({ ...cardHtml(`<p class="z-ctag">${tagOf(g)} · ${name(c.doc)}</p><p class="z-sentence">${esc(c.text)}</p><p class="z-cnote">${esc(data.text.notes[8])}</p>`, 'graph'), anchor: { p: g } });
  }
  if (stage === 9) {
    lab(esc(t('zoom.rerank')), [ROW.x, ROW.y], { dy: -22, align: 'l', cls: 'z-head' });
    lab(esc(data.l.kept), [ROW.x + ROW.w, ROW.y + ROW.gap + ROW.h / 2], { dx: 18, align: 'l', cls: 'z-keptlabel' });
    lab(esc(data.l.dropped), [ROW.x + ROW.w + 50, ROW.y + 4 * ROW.gap + ROW.h / 2], { dx: 18, align: 'l', cls: 'z-droplabel' });
  }
  if (stage === 10) {
    let n = 0;
    const answer = data.text.answer.map(([part, cite]) => (cite ? `<span class="z-asent">${esc(part)}<sup class="z-sup z-sup-${cite - 1}" data-cite="${cite - 1}">${cite}</sup></span>` : esc(part))).join('');
    const slots = data.kept.map((id, k) => `<div class="z-slot" data-slot="${k}"><b class="z-tag">${tagOf(id)}</b><span class="z-txt">${esc(data.chunks[id].text)}</span><i class="z-num z-sup-${k}">${k + 1}</i></div>`).join('');
    L.push({ block: true, html: `<div class="z-answer"><p class="z-ctag">${esc(t('zoom.answer'))}</p><p class="z-atext">${answer}</p><p class="z-cnote">${esc(data.text.notes[10])}</p></div><div class="z-slots">${slots}</div>` });
    n += 1;
  }
  return L;
}

function placeLabels(data, stage) {
  dom.labels.innerHTML = '';
  dom.items = labelsFor(data, stage).map(item => {
    const n = document.createElement('div');
    n.className = item.block ? 'z-block' : item.card ? 'z-cardwrap' : `z-l ${item.cls || ''}`;
    n.innerHTML = item.html;
    dom.labels.append(n);
    return { ...item, el: n, w: n.offsetWidth };
  });
  measureStatic(stage);
}

// Fixed-position pieces (callout cards, the answer block) are laid out once per stage and on resize.
function measureStatic(stage) {
  const vp = vps[stage];
  cardTargets = [];
  dom.items.forEach(item => {
    if (item.card) {
      const box = vp.card;
      item.el.style.width = `${Math.min(box.w, 420)}px`;
      const h = item.el.offsetHeight;
      item.el.style.transform = `translate(${box.x + (box.w - item.el.offsetWidth) / 2}px, ${box.y + Math.max(0, (box.h - h) / 2)}px)`;
    }
    if (item.block) {
      const f = vp.full;
      const gutter = f.w < 640 ? 18 : 44;
      const w = Math.min(f.w - gutter, 760);
      item.el.style.width = `${w}px`;
      const x = f.x + (f.w - gutter - w) / 2;
      const y = f.y + Math.max(0, (f.h - item.el.offsetHeight) / 2);
      item.el.style.transform = `translate(${x}px, ${y}px)`;
      const base = stageEl.getBoundingClientRect();
      const cam = camEnd(10);
      const rel = r => ({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
      item.slots = [...item.el.querySelectorAll('.z-slot')].map(s => rel(s.getBoundingClientRect()));
      item.sups = [...item.el.querySelectorAll('.z-sup')].map(s => rel(s.getBoundingClientRect()));
      item.right = x + w;
      cardTargets = item.slots.map(r => ({ x: cam.x + (r.x - cam.vx) / cam.s, y: cam.y + (r.y - cam.vy) / cam.s, w: r.w / cam.s, h: r.h / cam.s }));
    }
  });
}

/* ---------- Render ---------- */

function render({ stage, local, lang, data, reduced }) {
  if (!dom || dom.lang !== lang) { build(data); dom.stage = -1; }
  if (dom.stage !== stage) {
    size = { w: stageEl.clientWidth, h: stageEl.clientHeight };
    vps = Array.from({ length: STAGE_COUNT + 1 }, (_, s) => viewport(s));
    dom.stage = stage;
    data.chunks.forEach((c, i) => {
      const el = dom.ps[i];
      el.dataset.mode = MODE[stage];
      const f = flags(data, i, stage);
      el.className = `z-p topic-${c.doc} ${f.lit.join(' ')} ${f.tag ? 'tagged' : ''}`;
      const ri = rerankIndex(i);
      el.querySelector('.z-tag').textContent = `#${i + 1} · ${data.l.page} ${c.page}${stage === 9 && ri >= 0 ? ` · ${RERANK[ri][1].toFixed(2)}` : ''}`;
    });
    pin.dataset.zoom = String(stage);
    // Keep the scene out from under the caption and the step buttons; the lens stays full-bleed elsewhere.
    const f = vps[stage].full, narrow = stageEl.clientWidth < 760;
    const mask = narrow ? `linear-gradient(180deg, transparent ${f.y - 20}px, #000 ${f.y}px)`
      : `linear-gradient(90deg, transparent ${f.x - 60}px, #000 ${f.x - 8}px), linear-gradient(180deg, transparent ${f.y - 24}px, #000 ${f.y}px)`;
    stageEl.style.maskImage = mask;
    stageEl.style.maskComposite = 'intersect';
    placeLabels(data, stage);
  }
  const k = reduced ? 1 : clamp01(local);
  const e = ease(k);
  const cam = camera(stage, k);
  const P = (x, y) => [cam.vx + (x - cam.x) * cam.s, cam.vy + (y - cam.y) * cam.s];
  const box = (el, r) => {
    const [x, y] = P(r.x, r.y);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    el.style.width = `${(r.w * cam.s).toFixed(1)}px`;
    el.style.height = `${(r.h * cam.s).toFixed(1)}px`;
    if (r.r != null) el.style.borderRadius = `${Math.min(r.r * cam.s, r.w * cam.s / 2)}px`;
  };
  const prev = Math.max(0, stage - 1);
  const fade = (a, b) => lerp(a, b, e);
  const on = (s, list) => (list.includes(s) ? 1 : 0);

  // Rings: the hero's concentric field, scaled by the camera, so every level change is a visible zoom.
  dom.rings.forEach((c, i) => { const [x, y] = P(800, 500); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', Math.max(0, RINGS[i] * cam.s)); });

  // Documents
  const docO = [1, 1, .35, 0, 0, 0, 0, 0, 0, 0, 0];
  dom.docs.forEach((el, d) => { box(el, { x: DOC_X[d] - DOC.w / 2, y: DOC.y, w: DOC.w, h: DOC.h, r: 10 }); el.style.opacity = fade(docO[prev], docO[stage]); });
  const scanY = DOC.y + 20 + (DOC.h - 40) * (stage === 1 ? k : 1);
  box(dom.scan, { x: DOC_X[0] - DOC.w / 2 + 6, y: scanY - 3, w: DOC.w - 12, h: 6 });
  dom.scan.style.opacity = stage === 1 && !reduced ? Math.sin(Math.PI * k) : 0;

  // Passages: one persistent set of twelve objects.
  const pos = data.chunks.map((_, i) => {
    const a = passage(data, i, prev, 1), b = passage(data, i, stage, k);
    const r = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: lerp(a.w, b.w, e), h: lerp(a.h, b.h, e), r: lerp(a.r, b.r, e), o: lerp(a.o, b.o, e) };
    box(dom.ps[i], r);
    dom.ps[i].style.opacity = r.o.toFixed(3);
    return r;
  });
  const center = i => P(pos[i].x + pos[i].w / 2, pos[i].y + pos[i].h / 2);

  // Keyword index postings (stage 4)
  const kO = fade(on(prev, [4]), on(stage, [4]));
  dom.keyDots.forEach(({ el, row, j }) => { box(el, { x: 1150 + j * 26, y: 331 + row * 50, w: 18, h: 18, r: 9 }); el.style.opacity = kO; });
  dom.keyDots.forEach(({ el, id }) => { el.className = `z-kdot topic-${data.chunks[id].doc}`; });

  // Entities and the graph
  const entO = [0, 0, 0, 0, 0, 1, .35, .35, 1, .15, 0];
  const eo = fade(entO[prev], entO[stage]);
  dom.ents.forEach((el, i) => { box(el, { x: ENT[i][0] - 14, y: ENT[i][1] - 14, w: 28, h: 28, r: 14 }); el.style.opacity = eo; el.classList.toggle('onpath', stage === 8 && PATH.some(n => n.entity === i)); });
  const line = pts => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  dom.rel.setAttribute('d', data.relations.map(([a, b]) => line([P(...ENT[a]), P(...ENT[b])])).join(''));
  dom.rel.style.opacity = eo;
  dom.from.setAttribute('d', data.entities.flatMap((en, i) => en.from.map(c => line([P(...ENT[i]), center(c)]))).join(''));
  dom.from.style.opacity = fade(on(prev, [5]), on(stage, [5])) * .9;
  dom.knn.setAttribute('d', dom.edges.map(([a, b]) => line([center(a), center(b)])).join(''));
  dom.knn.style.opacity = fade(on(prev, [4, 5]) * (prev === 5 ? .4 : 1), on(stage, [4, 5]) * (stage === 5 ? .4 : 1));
  const pathPts = PATH.map(n => (n.chunk != null ? center(n.chunk) : P(...ENT[n.entity])));
  dom.path.setAttribute('d', line(pathPts));
  const pathLen = pathPts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pathPts[i - 1][0], p[1] - pathPts[i - 1][1]) : 0), 0);
  dom.path.style.strokeDasharray = `${pathLen}`;
  dom.path.style.strokeDashoffset = `${stage === 8 ? pathLen * (1 - k) : 0}`;
  dom.path.style.opacity = stage === 8 ? 1 : 0;

  // Question point and search radius
  const qO = fade(on(prev, [6, 7, 8]), on(stage, [6, 7, 8]));
  box(dom.query, { x: QUERY_W.x - 15, y: QUERY_W.y - 15, w: 30, h: 30 });
  dom.query.style.opacity = qO;
  const [qx, qy] = P(QUERY_W.x, QUERY_W.y);
  dom.radius.setAttribute('cx', qx); dom.radius.setAttribute('cy', qy);
  dom.radius.setAttribute('r', RADIUS_W * cam.s * (stage === 7 ? seg(k, 0, .5) : 1));
  dom.radius.style.opacity = stage === 7 ? 1 : stage === 8 ? .35 : 0;

  // Labels, callouts and citations
  const lo = reduced || stage === 0 ? 1 : seg(k, .55, .9);
  let calloutD = '';
  dom.items.forEach(item => {
    if (item.block) {
      item.el.style.opacity = lo;
      const vis = reduced ? 1 : seg(k, .75, 1);
      dom.cites.forEach((c, n) => {
        const s = item.sups[n], slot = item.slots[n];
        if (!s || !slot) return;
        const gx = item.right + 14 + n * 8;
        const sy = s.y + s.h / 2, ty = slot.y + slot.h / 2;
        c.setAttribute('d', `M${s.x + s.w + 2} ${sy}L${gx} ${sy}L${gx} ${ty}L${slot.x + slot.w + 2} ${ty}`);
        c.style.opacity = vis;
      });
      return;
    }
    if (item.card) {
      item.el.style.opacity = lo;
      const a = item.anchor.q ? [qx, qy] : center(item.anchor.p);
      const r = item.el.getBoundingClientRect(), base = stageEl.getBoundingClientRect();
      const tx = vps[stage].card.w >= vps[stage].card.h ? r.left - base.left : r.left - base.left + r.width / 2;
      const ty = vps[stage].card.w >= vps[stage].card.h ? r.top - base.top + r.height / 2 : r.top - base.top;
      if (lo > 0) calloutD = `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}`;
      return;
    }
    const [x, y] = P(...item.at);
    const left = x + item.dx - (item.align === 'l' ? 0 : item.align === 'r' ? item.w : item.w / 2);
    const clamped = Math.max(6, Math.min(size.w - item.w - 6, left));
    item.el.style.transform = `translate(${clamped.toFixed(1)}px, ${(y + item.dy).toFixed(1)}px) translate(0, -50%)`;
    item.el.style.opacity = lo;
  });
  if (stage !== 10) dom.cites.forEach(c => { c.style.opacity = 0; });
  dom.callout.setAttribute('d', calloutD);
  dom.callout.style.opacity = lo;
}

initStory(stageEl, {
  render,
  resize: () => { if (dom) dom.stage = -1; },
});

if (STAGE_COUNT !== 10 || example('en').fusion.length !== RERANK.length || example('en').kept.some(id => rerankIndex(id) > 2)) {
  throw new Error('Story example and zoom renderer disagree');
}

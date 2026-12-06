// Book Library, Director's Cut: the Book Library story with the Director's Cut writing (step copy, detailed
// walkthrough, Go deeper layer and presenter notes).
// The shared controller (js/story.mjs) owns scroll, Present, keys and steps; this file only draws its state.
import { initStory, example, GRAPH, PATH, RERANK, QUERY, RADIUS } from '../../js/story.mjs';
import { initShelf } from '../../js/shelf.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { typeColor } from '../../js/graph.mjs';
// One source for the writing: both Director's Cuts tell the same worked example with the same steps.
import { STEPS, UI } from '../infinity-zoom-directors-cut/copy.mjs';
import { DETAIL } from '../infinity-zoom-directors-cut/detail.mjs';

addStrings(UI);
addStrings({
  en: { 'blc.intro': 'We follow a single question through RAGIFY: “Why were Lisbon deliveries delayed in September?” It starts with three books on a desk, follows their pages as they are cut into passages, indexed and searched, and ends with each cited passage back in its book at its page. The documents, passages and scores are a small worked example built to explain the pipeline; they are not measurements.' },
  fr: { 'blc.intro': 'Nous suivons une seule question dans RAGIFY : « Pourquoi les livraisons à Lisbonne ont-elles été retardées en septembre ? » Tout commence avec trois livres sur un bureau ; leurs pages sont découpées en passages, indexées et interrogées, et chaque passage cité finit par retrouver sa page dans son livre. Les documents, passages et scores forment un petit exemple construit pour expliquer le pipeline ; ce ne sont pas des mesures.' },
});
addStrings({
  en: { 'bl.scores': 'Reranker scores in this example', 'bl.read': 'reading…' },
  fr: { 'bl.scores': 'Scores du reclassement dans cet exemple', 'bl.read': 'lecture…' },
});

/* ---------- Geometry: one landscape and one portrait desk, in design pixels ---------- */

const DOC = ['var(--coral)', 'var(--violet)', 'var(--teal)'];
const ART = ['art-bars', 'art-lines', 'art-dots'];
const TILT = [-4, 3, -2];

export function layout(portrait) {
  if (portrait) {
    return {
      portrait, W: 560, H: 920, CW: 170, CH: 100, TH: 24, angle: 100, head: 44,
      page: d => ({ x: 14 + d * 182, y: 120, w: 170, h: 44 + 400 + 10 }),
      grid: (d, k) => ({ x: 14 + d * 182, y: 150 + k * 124 }),
      sp: (x, y) => ({ x: 40 + (x - 150) * 1.3, y: 160 + (y - 215) * 1.3 }), k: 1.3,
      kw: { x: 20, y: 640, w: 520 },
      ent: (x, y) => ({ x: 70 + (x - 690) * 1.9, y: 690 + (y - 215) * .64 }),
      row: r => ({ x: 20, y: 160 + r * 122, s: 1.08 }),
      slip: { x: 20, y: 20, w: 520 },
      answer: { x: 20, y: 18, w: 520 },
      cite: k => ({ x: 160, y: 300 + k * 204, w: 240, h: 205 }), citeS: 1.3, citeDy: 70,
      notes: { 1: [20, 610], 2: [20, 660], 3: [20, 660], 4: [20, 70], 5: [20, 70], 6: [20, 640], 7: [20, 640], 8: [20, 640], 9: [20, 884], 10: [20, 262] },
      labels: { docs: [14, 70], fused: [40, 640] },
    };
  }
  return {
    portrait, W: 1000, H: 640, CW: 230, CH: 70, TH: 20, angle: 118, head: 40,
    page: d => ({ x: 105 + d * 310, y: 104, w: 230, h: 40 + 4 * 70 + 10 }),
    grid: (d, k) => ({ x: 105 + d * 310, y: 120 + k * 88 }),
    sp: (x, y) => ({ x: 60 + (x - 150) * 1.2, y: 150 + (y - 215) * 1.2 }), k: 1.2,
    kw: { x: 560, y: 130, w: 410 },
    ent: (x, y) => ({ x: 570 + (x - 690) * 1.6, y: 160 + (y - 215) * 1.1 }),
    row: r => ({ x: 560, y: 72 + r * 94, s: 1.06 }),
    slip: { x: 40, y: 22, w: 470 },
    answer: { x: 40, y: 20, w: 920 },
    cite: k => ({ x: 140 + k * 300, y: 300, w: 240, h: 150 }), citeS: 1, citeDy: 64,
    notes: { 1: [105, 470], 2: [105, 500], 3: [560, 210], 4: [60, 600], 5: [560, 560], 6: [560, 580], 7: [560, 580], 8: [560, 580], 9: [40, 590], 10: [140, 500] },
    labels: { docs: [105, 52], fused: [60, 606] },
  };
}

/* ---------- Timing helpers: every value is a function of (stage, local) ---------- */

const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const seg = (v, a, b) => smooth(clamp01((v - a) / (b - a)));
const mix = (a, b, u) => a + (b - a) * u;
const mixP = (p, q, u) => ({ x: mix(p.x, q.x, u), y: mix(p.y, q.y, u), s: mix(p.s ?? 1, q.s ?? 1, u) });
// t[s]: 1 for steps already played, `local` for the current one, 0 for the ones ahead.
export const timeline = (stage, local) => Array.from({ length: 12 }, (_, s) => (s < stage ? 1 : s === stage ? local : 0));

// Two nearest neighbours of each passage in the example's vector space: the vector index links.
const neighbours = chunks => {
  const pairs = new Set();
  chunks.forEach(a => chunks.filter(b => b !== a).sort((b, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(a.x - c.x, a.y - c.y))
    .slice(0, 2).forEach(b => pairs.add(`${Math.min(a.i, b.i)}:${Math.max(a.i, b.i)}`)));
  return [...pairs].map(p => p.split(':').map(Number));
};
// Deterministic bar heights: a picture of "a list of numbers", labelled as such, not real embeddings.
const bars = i => Array.from({ length: 22 }, (_, j) => Math.sin(i * 12.9898 + j * 78.233) * .5 + Math.sin(i * 3.1 + j * 1.7) * .5);

const SVGNS = 'http://www.w3.org/2000/svg';
const h = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};
const s = (tag, attrs) => {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};
const fmt = (template, vars) => template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

/* ---------- Building the desk (once per language and orientation) ---------- */

function build(stage, data, L) {
  stage.replaceChildren();
  stage.classList.toggle('portrait', L.portrait);
  stage.style.width = `${L.W}px`;
  stage.style.height = `${L.H}px`;
  const { l, text, chunks, entities, relations } = data;
  const tag = c => `#${c.i + 1}`;
  const P = c => L.sp(c.x, c.y);
  const E = e => L.ent(e.x, e.y);
  const Q = L.sp(QUERY.x, QUERY.y);

  const svg = s('svg', { class: 'bl-lines', viewBox: `0 0 ${L.W} ${L.H}`, width: L.W, height: L.H });
  const sp = { x: L.sp(130, 0).x, y: L.sp(0, 185).y };
  const spEnd = L.sp(490, 585);
  const frame = s('rect', { class: 'bl-frame', x: sp.x, y: sp.y, width: spEnd.x - sp.x, height: spEnd.y - sp.y, rx: 14 });
  const nn = neighbours(chunks).map(([a, b]) => s('line', { class: 'bl-nn', x1: P(chunks[a]).x, y1: P(chunks[a]).y, x2: P(chunks[b]).x, y2: P(chunks[b]).y, pathLength: 1 }));
  const ring = s('circle', { class: 'bl-ring', cx: Q.x, cy: Q.y, r: RADIUS * L.k, pathLength: 1 });
  const prov = entities.flatMap((e, n) => e.from.map(i => ({ n, el: s('line', { class: 'bl-prov', x1: E(e).x, y1: E(e).y, x2: P(chunks[i]).x, y2: P(chunks[i]).y }) })));
  const rels = relations.map(([a, b, name]) => {
    const A = E(entities[a]), B = E(entities[b]);
    const g = s('g', { class: 'bl-rel' });
    g.append(s('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y }));
    const label = s('text', { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 - 6, 'text-anchor': 'middle' });
    label.textContent = name;
    g.append(label);
    return g;
  });
  const pts = PATH.map(step => ('chunk' in step ? P(chunks[step.chunk]) : E(entities[step.entity])));
  const path = s('polyline', { class: 'bl-path', points: pts.map(p => `${p.x},${p.y}`).join(' '), pathLength: 1 });
  svg.append(frame, ...nn, ring, ...prov.map(p => p.el), ...rels, path);
  stage.append(svg);

  const put = (el, x, y) => { el.style.left = `${x}px`; el.style.top = `${y}px`; return el; };
  const label = (cls, value, x, y) => { const el = put(h('p', `bl-label ${cls}`, value), x, y); stage.append(el); return el; };

  // Books: a page with a cover hinged on its left edge.
  const book = (d, rect, head, n) => {
    const el = put(h('div', 'bl-book'), rect.x, rect.y);
    el.style.width = `${rect.w}px`;
    el.style.height = `${rect.h}px`;
    el.style.setProperty('--doc', DOC[d]);
    el.style.zIndex = String(3 - Math.min(2, n)); // a swung-open cover slides behind the book to its left
    const page = h('div', 'bl-page');
    const top = h('p', 'bl-page-head');
    top.append(h('b', '', text.kinds[d]), h('span', '', head));
    page.append(top);
    const cover = h('div', `bl-cover ${ART[d]}`);
    const front = h('div', 'bl-cover-front');
    front.append(h('span', 'cover-kind', text.kinds[d]), h('i', 'cover-art'), h('span', 'cover-title', text.docs[d]));
    cover.append(front, h('div', 'bl-cover-back'));
    el.append(page, cover);
    stage.append(el);
    return { el, cover, page, rect };
  };
  const books = text.docs.map((name, d) => book(d, L.page(d), name, d));
  const scan = h('i', 'bl-scan');
  books[0].page.append(scan);
  const ocr = h('span', 'bl-ocr', l.scan);
  books[0].page.querySelector('.bl-page-head').append(ocr);
  const cites = data.kept.map((i, k) => book(chunks[i].doc, L.cite(k), `${l.page} ${chunks[i].page} · ${text.docs[chunks[i].doc]}`, k));

  // Keyword index: each term with the tabs of the passages that contain it.
  const kw = put(h('div', 'bl-kw'), L.kw.x, L.kw.y);
  kw.style.width = `${L.kw.w}px`;
  const kwHead = h('p', 'bl-kw-head');
  kwHead.append(h('b', '', l.keywordIndex), h('span', '', 'BM25'));
  kw.append(kwHead);
  const kwRows = data.keywords.map(([term, ids]) => {
    const row = h('p', 'bl-kw-row');
    row.append(h('span', '', term), ...ids.map(id => {
      const chip = h('i', '', `#${id + 1}`);
      chip.style.setProperty('--doc', DOC[chunks[id].doc]);
      return chip;
    }));
    kw.append(row);
    return row;
  });
  stage.append(kw);

  const ents = entities.map(e => {
    const el = h('div', 'bl-ent');
    const dot = h('i');
    dot.style.background = typeColor(e.type);
    el.append(dot, h('span', '', e.name), h('small', '', text.types[e.type]));
    const p = E(e);
    put(el, p.x, p.y);
    stage.append(el);
    return el;
  });

  // Question slip: words appear one by one; the searched terms get underlined.
  const slip = put(h('div', 'bl-slip'), L.slip.x, L.slip.y);
  slip.style.width = `${L.slip.w}px`;
  const slipTab = h('span', 'bl-slip-tab', l.question);
  const words = text.question.split(' ').map(word => {
    const term = text.terms.some(term => word.toLowerCase().startsWith(term.toLowerCase()));
    return h('span', term ? 'w term' : 'w', `${word} `);
  });
  const q = h('p', 'bl-q');
  q.append(...words);
  slip.append(slipTab, q);
  stage.append(slip);
  const qdot = h('i', 'bl-qdot');
  stage.append(qdot);

  const clusters = data.clusters.map((c, d) => {
    const members = c.members.map(i => chunks[i]);
    const minX = Math.min(...members.map(m => m.x)), maxY = Math.max(...members.map(m => m.y));
    const p = L.sp(minX, maxY);
    const el = label('bl-cluster', c.name, p.x - 12, p.y + 14);
    el.style.color = DOC[d];
    return el;
  });
  const docsLabel = label('bl-docs', l.yourDocs, ...L.labels.docs);
  const vecLabel = label('bl-veclabel', l.vectorIndex, sp.x + 14, sp.y + 10);
  const nearest = label('bl-nearest', l.nearest, Q.x + RADIUS * L.k * .45, Q.y + RADIUS * L.k * .92);
  const fused = label('bl-fused', fmt(l.fused, { n: data.hybrid.length }), ...L.labels.fused);
  const graphAdds = label('bl-fused', fmt(l.graphAdds, { g: GRAPH.length, n: data.fusion.length }), ...L.labels.fused);
  const scores = label('bl-scores', t('bl.scores'), L.row(0).x, L.row(0).y - L.TH - 30);
  const cut = put(h('div', 'bl-cut'), L.row(0).x - 8, L.row(3).y - L.TH / 2 - 9);
  cut.style.width = `${L.CW * L.row(0).s + 90}px`;
  cut.append(h('span', 'kept', l.kept), h('span', 'dropped', l.dropped));
  stage.append(cut);
  const scoreEls = RERANK.map(([, score], r) => label('bl-score', score.toFixed(2), L.row(r).x + L.CW * L.row(r).s + 52, L.row(r).y + L.CH * L.row(r).s / 2 - 12));

  // Passage cards with their page tabs.
  const cards = chunks.map(c => {
    const el = h('div', 'bl-card');
    el.style.setProperty('--doc', DOC[c.doc]);
    el.style.width = `${L.CW}px`;
    el.style.height = `${L.CH}px`;
    const vec = h('div', 'bl-vec');
    const graph = s('svg', { viewBox: '0 0 22 2', preserveAspectRatio: 'none' });
    bars(c.i).forEach((v, j) => graph.append(s('rect', { x: j + .15, y: v >= 0 ? 1 - v : 1, width: .7, height: Math.max(.04, Math.abs(v)), class: v >= 0 ? 'up' : 'down' })));
    vec.append(graph, h('code', '', l.vector), h('span', '', l.numbers));
    el.append(h('p', 'bl-text', c.text), vec, h('i', 'bl-fill'));
    const tabEl = h('div', 'bl-tab');
    tabEl.style.setProperty('--doc', DOC[c.doc]);
    tabEl.append(h('b', '', tag(c)), h('span', 'pg', `${l.page}${c.page}`), h('i', 'sig sig-meaning'), h('i', 'sig sig-keywords'), h('i', 'sig sig-graph'), h('em', 'rank'), h('strong', 'cite'));
    stage.append(el, tabEl);
    return { c, el, tab: tabEl, rank: tabEl.querySelector('.rank'), cite: tabEl.querySelector('.cite') };
  });

  // The answer card, with citation chips.
  const answer = put(h('div', 'bl-answer'), L.answer.x, L.answer.y);
  answer.style.width = `${L.answer.w}px`;
  const ask = h('p', 'bl-answer-q', text.question);
  const prose = h('p', 'bl-answer-text');
  const sentences = text.answer.map(([value, n]) => {
    const part = h('span', 'sent', value);
    if (n) part.append(h('sup', 'chip', String(n)));
    prose.append(part);
    return part;
  });
  answer.append(ask, prose);
  stage.append(answer);

  const note = h('p', 'bl-note');
  stage.append(note);

  return { L, books, cites, scan, ocr, kw, kwRows, ents, slip, words, qdot, Q, clusters, docsLabel, vecLabel, nearest, fused, graphAdds,
    scores, cut, scoreEls, cards, answer, sentences, note, frame, nn, ring, prov, rels, path };
}

/* ---------- Drawing one state ---------- */

const op = (el, v) => { el.style.opacity = v < .005 ? '0' : v.toFixed(3); el.style.visibility = v < .005 ? 'hidden' : ''; };
const move = (el, p, extra = '') => { el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${(p.s ?? 1).toFixed(3)})${extra}`; };
const dash = (el, v) => { el.style.strokeDashoffset = (1 - v).toFixed(3); };

function draw(D, data, stage, local, reduced) {
  const { L } = D;
  const T = timeline(stage, local);
  const [, t1, t2, t3, t4, t5, t6, t7, t8, t9, t10] = T;
  const { chunks } = data;
  const fusion = data.fusion;
  const rerankOrder = RERANK.map(([i]) => i);
  const kept = data.kept;
  const noteText = stage ? data.text.notes[stage] : '';

  /* Books: closed on the desk, covers swing open, the scanned PDF is read line by line, then they close and leave. */
  const opened = D.books.map((b, d) => seg(t1, d * .08, .35 + d * .08) * (1 - seg(t2, .55, .85)));
  const scan = seg(t1, .45, .85);
  D.books.forEach((b, d) => {
    const leave = seg(t2, .7, 1);
    op(b.el, 1 - leave);
    b.el.style.transform = `translateY(${(leave * -24).toFixed(1)}px) rotate(${(TILT[d] * (1 - seg(t1, 0, .3))).toFixed(2)}deg)`;
    b.cover.style.transform = `rotateY(${(-opened[d] * L.angle).toFixed(1)}deg)`;
    if (L.portrait) op(b.cover, 1 - seg(opened[d], .75, .95));
  });
  D.scan.style.transform = `translateY(${(L.head + scan * 4 * L.CH).toFixed(1)}px)`;
  op(D.scan, scan > 0 && scan < 1 ? 1 : 0);
  D.ocr.textContent = scan >= 1 ? data.l.ocr : data.l.scan;
  D.ocr.classList.toggle('done', scan >= 1);
  op(D.docsLabel, 1 - seg(t2, .5, .8));

  /* Vector space, index, graph. */
  const dim9 = 1 - seg(t9, 0, .25);
  const spaceOn = seg(t4, 0, .2) * dim9;
  op(D.frame, spaceOn);
  op(D.vecLabel, spaceOn);
  D.nn.forEach((line, e) => { dash(line, seg(t4, .05 + e * .012, .35 + e * .012)); op(line, dim9); });
  op(D.kw, seg(t4, .2, .35) * (1 - seg(t5, 0, .2)));
  D.kwRows.forEach((row, r) => op(row, seg(t4, .3 + r * .065, .45 + r * .065)));
  const entOn = e => seg(t5, .1 + e * .1, .3 + e * .1) * dim9;
  const onPath = e => PATH.some(p => p.entity === e);
  const pathRun = seg(t8, .1, .75);
  D.ents.forEach((el, e) => {
    op(el, entOn(e));
    el.classList.toggle('lit', onPath(e) && pathRun > PATH.findIndex(p => p.entity === e) / (PATH.length - 1));
  });
  D.prov.forEach(({ n, el }) => op(el, seg(t5, .2 + n * .1, .4 + n * .1) * (1 - .55 * seg(t5, .7, .9)) * entOn(n)));
  D.rels.forEach((g, r) => op(g, seg(t5, .55 + r * .07, .72 + r * .07) * entOn(0)));
  dash(D.path, pathRun);
  op(D.path, seg(t8, 0, .1) * dim9);
  D.clusters.forEach(el => op(el, seg(t3, .75, .95) * (1 - seg(t6, 0, .2))));

  /* The question: a slip, its words, then a point dropped into the same space. */
  op(D.slip, seg(t6, 0, .15) * (1 - seg(t10, 0, .15)));
  const shown = Math.round(D.words.length * seg(t6, .05, .45));
  D.words.forEach((w, n) => { w.classList.toggle('on', n < shown); w.classList.toggle('marked', w.classList.contains('term') && t7 > .45); });
  const drop = seg(t6, .55, .85);
  const from = { x: L.slip.x + 40, y: L.slip.y + 60 };
  move(D.qdot, { x: mix(from.x, D.Q.x, drop), y: mix(from.y, D.Q.y, drop) });
  op(D.qdot, seg(t6, .5, .6) * dim9);
  op(D.ring, seg(t7, 0, .25) * (1 - seg(t8, 0, .2)));
  dash(D.ring, seg(t7, 0, .3));
  op(D.nearest, seg(t7, .3, .45) * (1 - seg(t8, 0, .2)));
  op(D.fused, seg(t7, .78, .9) * (1 - seg(t8, .75, .85)));
  op(D.graphAdds, seg(t8, .8, .92) * (1 - seg(t9, 0, .2)));

  /* Rerank: candidates leave the space as full cards, line up, reorder by score; three stay above the cut. */
  const lineUp = seg(t9, .05, .4);
  const reorder = seg(t9, .45, .7);
  const scored = seg(t9, .5, .75);
  const dropped = seg(t9, .8, .95);
  op(D.scores, scored * (1 - seg(t10, 0, .15)));
  op(D.cut, seg(t9, .75, .85) * (1 - seg(t10, 0, .15)));
  D.scoreEls.forEach((el, r) => op(el, scored * (r < 3 ? 1 : 1 - .5 * dropped) * (1 - seg(t10, 0, .15))));

  /* Answer: covers reopen at each cited passage, then the cited answer is written. */
  D.cites.forEach((b, k) => {
    op(b.el, seg(t10, k * .08, .15 + k * .08));
    b.cover.style.transform = `rotateY(${(-seg(t10, .05 + k * .1, .3 + k * .1) * L.angle).toFixed(1)}deg)`;
    if (L.portrait) op(b.cover, 1 - seg(t10, .2 + k * .1, .32 + k * .1));
  });
  op(D.answer, seg(t10, .4, .55));
  const sentOn = j => seg(t10, .5 + j * .12, .62 + j * .12);
  D.sentences.forEach((el, j) => op(el, sentOn(j)));

  D.cards.forEach(({ c, el, tab, rank, cite }) => {
    const { i, doc: d, k } = c;
    const page = L.page(d);
    let p = { x: page.x, y: page.y + L.head + k * L.CH, s: 1 };
    let o = seg(opened[d], .45, .9);
    if (d === 0 && t2 <= 0) o *= seg(scan, k * .25, k * .25 + .12);
    const cutV = seg(t2, .05 + k * .05, .3 + k * .05);
    p = mixP(p, { ...L.grid(d, k), s: 1 }, seg(t2, .3 + d * .05 + k * .03, .75 + d * .05 + k * .03));
    if (t2 > .3) o = 1;
    const face = seg(t3, .05 + i * .01, .3 + i * .01);
    const fly = seg(t3, .35 + i * .025, .7 + i * .025);
    const pt = L.sp(c.x, c.y);
    const small = .14;
    p = mixP(p, { x: pt.x - L.CW * small / 2, y: pt.y - L.CH * small / 2, s: small }, fly);

    const cand = fusion.indexOf(i);
    const isCand = cand >= 0;
    const r9 = rerankOrder.indexOf(i);
    let faceV = face;
    let fill = fly;
    if (isCand) {
      p = mixP(p, L.row(cand), lineUp);
      p = mixP(p, L.row(r9), reorder);
      faceV *= 1 - lineUp;
      fill *= 1 - lineUp;
      if (r9 >= 3) { p.x += 40 * dropped; o *= 1 - .6 * dropped; }
    } else o *= 1 - (L.portrait ? .9 : .8) * seg(t9, 0, .25);
    const k10 = kept.indexOf(i);
    if (k10 >= 0) {
      const b = L.cite(k10);
      p = mixP(p, { x: b.x + 5, y: b.y + L.citeDy, s: L.citeS }, seg(t10, .15 + k10 * .1, .42 + k10 * .1));
    } else o *= 1 - seg(t10, 0, .15);

    move(el, p);
    op(el, o);
    el.style.setProperty('--cut', cutV.toFixed(3));
    el.style.setProperty('--face', faceV.toFixed(3));
    el.style.setProperty('--fill', fill.toFixed(3));
    const isCited = k10 >= 0 && sentOn(k10) > .5;
    el.classList.toggle('cited', isCited);

    // Tabs: pulled up when a search finds the passage; the graph pulls one from another book.
    const dense = data.dense.indexOf(i), sparse = data.sparseRank.indexOf(i);
    const mOn = dense >= 0 ? seg(t7, .2 + dense * .05, .35 + dense * .05) : 0;
    const kOn = sparse >= 0 ? seg(t7, .5 + sparse * .04, .62 + sparse * .04) : 0;
    const gOn = GRAPH.includes(i) ? seg(t8, .72, .88) : 0;
    const settle = 1 - seg(t9, 0, .3);
    const lift = (Math.max(mOn, kOn) * 12 + gOn * 26) * settle;
    tab.classList.toggle('m', mOn > .5);
    tab.classList.toggle('k', kOn > .5);
    tab.classList.toggle('g', gOn > .5);
    tab.classList.toggle('pulled', lift > 6);
    const hy = data.hybrid.indexOf(i);
    const rankText = t9 > .4 ? '' : hy >= 0 && t7 > .8 ? String(hy + 1) : gOn > .5 ? '+' : '';
    if (rank.textContent !== rankText) rank.textContent = rankText;
    const citeText = isCited ? `[${k10 + 1}]` : '';
    if (cite.textContent !== citeText) cite.textContent = citeText;
    tab.classList.toggle('is-cited', isCited);
    const s2 = Math.max(p.s, 1);
    move(tab, { x: p.x + 8 * p.s, y: p.y - L.TH * s2 + 2 - lift, s: s2 });
    op(tab, o * cutV);
  });

  // One margin note per step, late in the step (immediately when there is no motion).
  const noteOn = stage ? (reduced ? 1 : seg(local, .45, .6)) : 0;
  if (D.note.textContent !== noteText) D.note.textContent = noteText;
  const [nx, ny] = L.notes[stage] || [0, 0];
  D.note.style.transform = `translate(${nx}px,${ny}px)`;
  op(D.note, noteOn);
}


/* ---------- Writing: captions, Go deeper layer and the written walkthrough ---------- */

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (v, lang) => v.toFixed(2).replace('.', lang === 'fr' ? ',' : '.');
const quote = (s, lang) => (lang === 'fr' ? `« ${s} »` : `“${s}”`);
const tagOf = (data, i) => `#${i + 1} · ${data.l.page} ${data.chunks[i].page}`;
function fill(text, data) {
  return text
    .replace('{p2}', `${tagOf(data, 1)} · ${data.text.docs[0]}: ${quote(data.chunks[1].text, data.lang)}`)
    .replace('{scores}', RERANK.map(([id, v]) => `#${id + 1} ${num(v, data.lang)}`).join(', '));
}
function ioList(step) {
  if (!step.io) return '';
  const [i, d, o, w] = step.io;
  return `<dl class="cap-io"><div><dt>${esc(t('dc.in'))}</dt><dd>${esc(i)}</dd></div><div><dt>${esc(t('dc.does'))}</dt><dd>${esc(d)}</dd></div><div><dt>${esc(t('dc.out'))}</dt><dd>${esc(o)}</dd></div><div><dt>${esc(t('dc.why'))}</dt><dd>${esc(w)}</dd></div></dl>`;
}
function list(tag, cls, head, items) {
  if (!items || !items.length) return '';
  return `<div class="${cls}"><p class="cap-sub">${esc(t(head))}</p><${tag}>${items.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}></div>`;
}
function renderCopy(pin) {
  const lang = getLang();
  const data = example(lang);
  const steps = STEPS[lang] || STEPS.en;
  const detail = DETAIL[lang] || DETAIL.en;
  const wide = matchMedia('(min-width: 901px)').matches;
  pin.querySelectorAll('.captions article').forEach(article => {
    const n = Number(article.dataset.step);
    const s = steps[n];
    const d = detail[n - 1] || {};
    const body = n === 0 ? t('blc.intro') : s.body;
    article.innerHTML = `<p class="cap-kicker">${esc(s.kicker)}</p><h2>${n ? `<span class="caption-n">${n}</span>` : ''}<span>${esc(s.title)}</span></h2><p class="cap-body">${esc(body)}</p>
      <p class="cap-example"><span>${esc(t('dc.example'))}</span>${esc(fill(s.example, data))}</p>${list('ol', 'cap-how', 'dc.how', d.how)}${ioList(s)}
      <div class="cap-deeper"><p class="cap-deeper-h">${esc(t('dc.deeper'))}</p><p>${esc(fill(s.deeper, data))}</p>${list('ul', 'cap-list', 'dc.demo', d.demo)}${list('ul', 'cap-list', 'dc.real', d.real)}${list('ul', 'cap-list', 'dc.limits', d.limits)}</div>`;
  });
  pin.querySelectorAll('.steps [data-step]').forEach(b => b.setAttribute('aria-label', steps[Number(b.dataset.step)].title));
  document.querySelector('[data-walk]').innerHTML = steps.slice(1).map((s, i) => `<li class="walk-step"><p class="cap-kicker">${esc(s.kicker)}</p><h3>${esc(s.title)}</h3>
    <p class="walk-body">${esc(s.body)}</p>${list('ol', 'cap-how', 'dc.how', detail[i].how)}${ioList(s)}<p class="cap-example"><span>${esc(t('dc.example'))}</span>${esc(fill(s.example, data))}</p>
    ${list('ul', 'cap-list walk-demo', 'dc.demo', detail[i].demo)}<div class="walk-pair">${list('ul', 'cap-list', 'dc.real', detail[i].real)}${list('ul', 'cap-list', 'dc.limits', detail[i].limits)}</div>
    <details${wide ? ' open' : ''}><summary>${esc(t('dc.tech'))}</summary><p>${esc(fill(s.deeper, data))}</p></details></li>`).join('');
}
function mountCopy(stage) {
  const pin = stage.closest('.hero-pin');
  const toggle = pin.querySelector('[data-deeper]');
  const sync = () => {
    toggle.setAttribute('aria-pressed', String(pin.classList.contains('deep')));
    const narrow = !matchMedia('(min-width: 901px)').matches;
    toggle.querySelector('[data-deeper-label]').textContent = document.body.classList.contains('presenting') ? t('dc.notes') : narrow ? t('dc.more') : t('dc.deeper');
    toggle.title = t('dc.deeperHint');
  };
  const setDeep = on => { pin.classList.toggle('deep', on); sync(); };
  toggle.addEventListener('click', () => setDeep(!pin.classList.contains('deep')));
  document.addEventListener('keydown', event => {
    if (!document.body.classList.contains('presenting') || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'n' || event.key === 'N') { setDeep(!pin.classList.contains('deep')); event.preventDefault(); }
  });
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const render = () => { renderCopy(pin); sync(); };
  document.addEventListener('langchange', render);
  render();
}

/* ---------- Page ---------- */

function mount() {
  document.documentElement.lang = getLang();
  applyI18n();
  mountLangSwitch(document.querySelector('[data-lang-switch]'));
  mountLangSwitch(document.querySelector('[data-present-lang]'));
  document.querySelectorAll('[data-logo]').forEach(svg => mountLogo(svg));
  initShelf(document.querySelector('[data-shelf]'));

  const stage = document.getElementById('story-stage');
  mountCopy(stage);
  const desk = h('div', 'bl-desk');
  stage.append(desk);
  let built = null;
  let key = '';
  let last = '';
  initStory(stage, {
    resize: () => { last = ''; },
    render: ({ stage: n, local, lang, data, reduced }) => {
      // #story-stage fills the art box; the desk inside it is drawn in design pixels and scaled to fit.
      const width = stage.clientWidth, height = stage.clientHeight;
      if (!width || !height) return;
      const portrait = height > width * 1.15;
      const L = layout(portrait);
      const k = `${lang}|${portrait}`;
      if (k !== key) { built = build(desk, data, L); key = k; last = ''; }
      const frame = `${n}|${local.toFixed(4)}|${width}|${height}|${reduced}`;
      if (frame === last) return;
      last = frame;
      const scale = Math.min(width / L.W, height / L.H);
      const ox = (width - L.W * scale) / 2;
      const oy = portrait ? 0 : (height - L.H * scale) / 2;
      desk.style.transform = `translate(${ox.toFixed(1)}px,${oy.toFixed(1)}px) scale(${scale.toFixed(4)})`;
      draw(built, data, n, local, reduced);
    },
  });
}

if (globalThis.document) mount();

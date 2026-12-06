import { initStory, example, GRAPH, PATH, RERANK, QUERY, RADIUS } from '../../js/story.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'forge.eyebrow': 'A DOCUMENT HAS MORE TO SAY', 'forge.chapter1': 'Upload', 'forge.chapter2': 'Retrieve', 'forge.chapter3': 'Answer',
    'forge.scroll': 'SCROLL TO OPEN THE CHAPTERS', 'forge.story': 'Three gates to a sourced answer',
    'forge.storyIntro': 'Each chapter opens when its evidence is ready.', 'forge.modesEyebrow': 'CHOOSE A RETRIEVAL ROUTE',
    'forge.ctaEyebrow': 'THE LAST GATE IS YOURS', 'forge.ctaText': 'Open the workspace and trace every answer to its passage.',
    'forge.footer': 'Evidence you can open.',
  },
  fr: {
    'forge.eyebrow': 'UN DOCUMENT A ENCORE À DIRE', 'forge.chapter1': 'Importer', 'forge.chapter2': 'Rechercher', 'forge.chapter3': 'Répondre',
    'forge.scroll': 'DÉFILER POUR OUVRIR LES CHAPITRES', 'forge.story': 'Trois portes vers une réponse sourcée',
    'forge.storyIntro': 'Chaque chapitre s’ouvre quand sa preuve est prête.', 'forge.modesEyebrow': 'CHOISISSEZ UNE VOIE DE RECHERCHE',
    'forge.ctaEyebrow': 'LA DERNIÈRE PORTE EST À VOUS', 'forge.ctaText': 'Ouvrez l’espace de travail et remontez de chaque réponse à son passage.',
    'forge.footer': 'Des preuves à consulter.',
  },
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
const meta = document.querySelector('meta[name="description"]');
if (meta) meta.content = t('meta.description');
document.addEventListener('langchange', () => { if (meta) meta.content = t('meta.description'); });


/* ---------- How it works: three gates ----------
   One scene, built once per language and shape. Every object is a pure function of T = stage + local, so
   scrolling scrubs it both ways and Present plays each step on the controller's clock. A pair of gate doors
   covers the chamber; each chapter's gate parts only once its artifact exists (passages, candidate evidence,
   cited answer) and closes between chapters while the chamber is rearranged behind it. Twelve passage tiles
   persist from step 2 to step 10. Positions are design units of a fixed world, scaled to fit the stage. */

const labels = {
  en: { chapter: 'Chapter', building: 'Gate closed', scores: 'Example reranker scores', answer: 'Cited answer',
    ready: ['Passages ready', 'Candidate evidence ready', 'Cited answer ready'],
    waits: ['Opens when the passages exist', 'Opens when the candidate evidence exists', 'Opens when the cited answer exists'],
    cite: 'Show source' },
  fr: { chapter: 'Chapitre', building: 'Porte fermée', scores: 'Scores du reclasseur dans cet exemple', answer: 'Réponse citée',
    ready: ['Passages prêts', 'Preuves candidates prêtes', 'Réponse citée prête'],
    waits: ['S’ouvre quand les passages existent', 'S’ouvre quand les preuves candidates existent', 'S’ouvre quand la réponse citée existe'],
    cite: 'Voir la source' },
};
const CHAPTER_KEYS = ['forge.chapter1', 'forge.chapter2', 'forge.chapter3'];
const SVGNS = 'http://www.w3.org/2000/svg';
const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const ramp = (T, a, b) => smooth(clamp01((T - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;
const fillIn = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
// Keyframes [[T, [values...]], ...], eased between neighbours, held outside.
function keyframes(T, keys) {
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
// Door opening: chapter 1 parts once text is extracted, then closes and reopens at each chapter change.
export function gateOpen(T) {
  if (T < 6) return ramp(T, 1.4, 1.75);
  if (T < 6.3) return 1 - ramp(T, 6, 6.2);
  if (T < 10) return ramp(T, 6.45, 6.8);
  if (T < 10.3) return 1 - ramp(T, 10, 10.2);
  return ramp(T, 10.45, 10.8);
}
export const chapterAt = T => (T < 6.2 ? 0 : T < 10.2 ? 1 : 2);

/** Two worlds: wide (desktop, Present) and tall (phones). */
function geometry(kind) {
  if (kind === 'wide') {
    const g = { kind, W: 1000, H: 660, ch: { x: 40, y: 60, w: 920, h: 590 }, tile: [60, 50], ctile: [50, 38] };
    g.docIn = d => [70 + d * 300, 480, 260, 110];
    g.doc = d => [70 + d * 300, 100, 260, 300];
    g.docHead = d => [70 + d * 300, 76, 260, 44];
    g.split = (d, k) => [85 + d * 300 + (k % 2) * 125, 136 + Math.floor(k / 2) * 64];
    g.zoom = [70, 290, 860];
    g.map1 = (x, y) => [70 + (x - 150) * 1.2, 110 + (y - 215) * 1.15];
    g.m2 = [.85, .85];
    g.map2 = (x, y) => [70 + (x - 150) * g.m2[0], 104 + (y - 215) * g.m2[1]];
    g.vec = [590, 110, 340];
    g.legend = n => [590, 250 + n * 44];
    g.vHead = [70, 72];
    g.kHead = [590, 72];
    g.kw = r => [590, 108 + r * 40];
    g.ent = [[570, 150], [680, 255], [790, 150], [610, 385], [770, 455]];
    g.relLabels = true;
    g.rackHead = [600, 72, 330];
    g.rack = r => [600, 112 + r * 54];
    g.q = [560, 450, 370];
    g.path = [[70, 478], [270, 478], [430, 478]];
    g.clause = [560, 440, 370];
    g.rr = r => [600, 112 + r * 54];
    g.bar = [670, 210];
    g.scoreHead = [600, 72, 330];
    g.answer = [70, 84, 860];
    g.src = k => [70 + k * 290, 290, 270];
    return g;
  }
  const g = { kind, W: 520, H: 700, ch: { x: 12, y: 52, w: 496, h: 640 }, tile: [58, 52], ctile: [50, 40] };
  g.docIn = d => [30, 410 + d * 92, 460, 80];
  g.doc = d => [30, 76 + d * 125, 460, 112];
  g.docHead = d => [30, 64 + d * 140, 460, 38];
  g.split = (d, k) => [30 + k * 118, 108 + d * 140];
  g.zoom = [30, 482, 460];
  g.map1 = (x, y) => [30 + (x - 150) * 1.25, 84 + (y - 215) * 1.2];
  g.m2 = [.8, .9];
  g.map2 = (x, y) => [24 + (x - 150) * g.m2[0], 72 + (y - 215) * g.m2[1]];
  g.vec = [30, 550, 460];
  g.legend = n => [30 + (n % 2) * 240, 640 + Math.floor(n / 2) * 28];
  g.vHead = [30, 58];
  g.kHead = [30, 562];
  g.kw = r => [30 + (r % 2) * 240, 596 + Math.floor(r / 2) * 24];
  g.ent = [[30, 570], [150, 570], [370, 570], [60, 632], [270, 632]];
  g.relLabels = false;
  g.rackHead = [300, 62, 196];
  g.rack = r => [400, 152 + r * 44];
  g.q = [24, 440, 472];
  g.path = [[24, 444], [200, 444], [372, 444]];
  g.clause = [24, 540, 472];
  g.rr = r => [24, 446 + r * 40];
  g.bar = [90, 300];
  g.scoreHead = [24, 412, 472];
  g.answer = [24, 66, 472];
  g.src = k => [24, 312 + k * 126, 472];
  return g;
}

function createScene(host) {
  const world = document.createElement('div');
  world.className = 'gw';
  host.replaceChildren(world);
  let G = null, built = '', items = [], selected = null;

  const el = (tag, cls, parent, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    parent?.append(n);
    return n;
  };
  const svgEl = (tag, attrs, parent) => {
    const n = document.createElementNS(SVGNS, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    parent?.append(n);
    return n;
  };
  // Writers keep their last value and touch the DOM only when it changes.
  const put = (node, f) => items.push({ last: '', write(T) {
    const [x, y, o = 1, w, h] = f(T);
    const v = `${x.toFixed(1)}|${y.toFixed(1)}|${o.toFixed(3)}|${w == null ? '' : w.toFixed(1)}|${h == null ? '' : h.toFixed(1)}`;
    if (v === this.last) return;
    this.last = v;
    node.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    node.style.opacity = o.toFixed(3);
    node.style.visibility = o < .005 ? 'hidden' : '';
    if (w != null) node.style.width = `${w.toFixed(1)}px`;
    if (h != null) node.style.height = `${h.toFixed(1)}px`;
  } });
  const at = (node, [x, y, w], o) => put(node, T => [x, y, o(T), w]);
  const fade = (node, f) => items.push({ last: '', write(T) {
    const o = f(T).toFixed(3);
    if (o === this.last) return;
    this.last = o;
    node.style.opacity = o;
    node.style.visibility = Number(o) < .005 ? 'hidden' : '';
  } });
  const flag = (node, name, f) => items.push({ last: null, write(T) {
    const v = Boolean(f(T));
    if (v === this.last) return;
    this.last = v;
    node.classList.toggle(name, v);
  } });
  const text = (node, f) => items.push({ last: null, write(T) { const v = f(T); if (v !== this.last) { this.last = v; node.textContent = v; } } });
  // A line drawn to fraction f of its length (pathLength = 1).
  const draw = (path, f) => items.push({ last: '', write(T) {
    const k = f(T).toFixed(4);
    if (k === this.last) return;
    this.last = k;
    path.style.strokeDasharray = `${k} 2`;
    path.style.visibility = Number(k) > 0 ? '' : 'hidden';
  } });
  const win = (T, a, b, c, d) => ramp(T, a, b) * (1 - ramp(T, c, d));

  function build(lang) {
    const g = G;
    const data = example(lang);
    const { chunks, text: tx, l: dl } = data;
    const L = labels[lang] || labels.en;
    items = [];
    world.replaceChildren();
    world.dataset.kind = g.kind;
    world.style.width = `${g.W}px`;
    world.style.height = `${g.H}px`;
    const { ch } = g;
    const [tw, th] = g.tile, [cw, chh] = g.ctile;
    const tag = c => `#${c.i + 1}`;
    const centre1 = c => { const [x, y] = g.map1(c.x, c.y); return [x + tw / 2, y + th / 2]; };
    const rerankAt = i => RERANK.findIndex(([id]) => id === i);
    const kept = i => data.kept.includes(i);

    /* Lintel: chapter, three pips, gate status. */
    const lintel = el('div', 'gw-lintel', world);
    lintel.style.cssText = `left:${ch.x}px;width:${ch.w}px;height:${ch.y - 10}px`;
    const chapterLabel = el('span', 'gw-chapter', lintel);
    const pips = el('span', 'gw-pips', lintel);
    const pipEls = [0, 1, 2].map(n => el('i', '', pips));
    const status = el('span', 'gw-status', lintel);
    text(chapterLabel, T => `${L.chapter} 0${chapterAt(T) + 1} / 03 · ${t(CHAPTER_KEYS[chapterAt(T)])}`);
    text(status, T => (gateOpen(T) > .95 ? L.ready[chapterAt(T)] : L.building));
    flag(status, 'is-open', T => gateOpen(T) > .95);
    pipEls.forEach((p, n) => { flag(p, 'on', T => chapterAt(T) === n); flag(p, 'done', T => chapterAt(T) > n || (chapterAt(T) === n && gateOpen(T) > .95)); });

    /* The chamber: everything behind the gate, clipped to the gate's opening. */
    const chamber = el('div', 'gw-chamber', world);
    chamber.style.clipPath = `inset(${ch.y}px ${g.W - ch.x - ch.w}px ${g.H - ch.y - ch.h}px ${ch.x}px)`;
    const floor = el('div', 'gw-floor', chamber);
    floor.style.cssText = `left:${ch.x}px;top:${ch.y}px;width:${ch.w}px;height:${ch.h}px`;
    const under = svgEl('svg', { class: 'gw-lines', viewBox: `0 0 ${g.W} ${g.H}`, width: g.W, height: g.H, 'aria-hidden': 'true' }, chamber);
    const layer = name => el('div', `gw-layer ${name}`, chamber);
    const lCards = layer('l-cards'), lTiles = layer('l-tiles'), lTop = layer('l-top');

    /* 2 Split: the zoomed passage, with its sentence. */
    const z = chunks[1];
    const zoom = el('div', 'gw-card gw-zoom', lCards);
    el('span', 'gw-tag', zoom, `${tag(z)} · ${tx.docs[z.doc]} · ${dl.page} ${z.page}`);
    el('p', 'gw-sentence', zoom, z.text);
    at(zoom, g.zoom, T => win(T, 2.5, 2.75, 3.0, 3.2));

    /* 3 Embed: one passage's vector, and the three topics. */
    const vec = el('div', 'gw-card gw-vec', lCards);
    el('span', 'gw-tag', vec, `${tag(z)} → ${dl.numbers}`);
    el('code', '', vec, dl.vector);
    at(vec, g.vec, T => win(T, 3.55, 3.8, 4.0, 4.2));
    tx.clusters.forEach((name, n) => {
      const item = el('div', `gw-legend t${n}`, lCards);
      el('i', '', item);
      el('span', '', item, name);
      put(item, T => [...g.legend(n), win(T, 3.6 + n * .06, 3.85 + n * .06, 4.0, 4.15)]);
    });

    /* 4 Index: neighbour links of the vector index, and keyword postings (BM25). */
    const edges = new Set();
    chunks.forEach(a => chunks.filter(b => b !== a).sort((b, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(a.x - c.x, a.y - c.y))
      .slice(0, 2).forEach(b => edges.add(`${Math.min(a.i, b.i)}:${Math.max(a.i, b.i)}`)));
    [...edges].forEach((pair, n) => {
      const [a, b] = pair.split(':').map(Number);
      const [x1, y1] = centre1(chunks[a]), [x2, y2] = centre1(chunks[b]);
      const line = svgEl('path', { d: `M${x1} ${y1}L${x2} ${y2}`, pathLength: 1, class: 'gw-edge' }, under);
      draw(line, T => ramp(T, 4.15 + n * .012, 4.45 + n * .012) * (1 - ramp(T, 5, 5.15)));
    });
    const vHead = el('span', 'gw-head', lCards, dl.vectorIndex);
    at(vHead, g.vHead, T => win(T, 4.1, 4.3, 5, 5.15));
    const kHead = el('span', 'gw-head', lCards, `${dl.keywordIndex} (BM25)`);
    at(kHead, g.kHead, T => win(T, 4.25, 4.45, 5, 5.15));
    data.keywords.forEach(([term, ids], r) => {
      const row = el('div', 'gw-kw', lCards);
      el('b', '', row, term);
      el('span', '', row, ids.map(i => `#${i + 1}`).join(' '));
      put(row, T => [...g.kw(r), win(T, 4.3 + r * .04, 4.55 + r * .04, 5, 5.15)]);
    });

    /* 5 Link: entities, their relations, and a dashed line to each passage that states them. */
    const entOpacity = (T, e) => win(T, 5.15 + e * .05, 5.4 + e * .05, 6.12, 6.2);
    data.entities.forEach((ent, e) => put(el('span', 'gw-entity', lTop, ent.name), T => [...g.ent[e], entOpacity(T, e)]));
    const entCentre = e => [g.ent[e][0] + 8 + data.entities[e].name.length * 4.2, g.ent[e][1] + 16];
    data.entities.forEach((ent, e) => ent.from.forEach(i => {
      const [x1, y1] = entCentre(e), [x2, y2] = centre1(chunks[i]);
      const line = svgEl('path', { d: `M${x1} ${y1}L${x2} ${y2}`, pathLength: 1, class: 'gw-source' }, under);
      draw(line, T => ramp(T, 5.4 + e * .05, 5.7 + e * .05) * (1 - ramp(T, 6.12, 6.2)));
    }));
    data.relations.forEach(([a, b, name], r) => {
      const [x1, y1] = entCentre(a), [x2, y2] = entCentre(b);
      const line = svgEl('path', { d: `M${x1} ${y1}L${x2} ${y2}`, pathLength: 1, class: 'gw-rel' }, under);
      draw(line, T => ramp(T, 5.35 + r * .05, 5.6 + r * .05) * (1 - ramp(T, 6.12, 6.2)));
      if (!g.relLabels) return;
      const lab = el('span', 'gw-rel-label', lTop, name);
      put(lab, T => [(x1 + x2) / 2 - name.length * 3.6, (y1 + y2) / 2 - 10, win(T, 5.5, 5.7, 6.12, 6.2)]);
    });

    /* 6 Ask: the question card, then its point and search radius in the compact map. */
    const q = el('div', 'gw-card gw-question', lCards);
    el('p', 'gw-q', q, tx.question);
    const terms = el('div', 'gw-terms', q);
    tx.terms.forEach(term => el('span', '', terms, term));
    at(q, g.q, T => win(T, 6.5, 6.75, 8.0, 8.15));
    fade(terms, T => ramp(T, 7.05, 7.3));
    const [qx, qy] = g.map2(QUERY.x, QUERY.y);
    const qc = [qx + cw / 2, qy + chh / 2];
    const ring = svgEl('ellipse', { cx: qc[0], cy: qc[1], rx: RADIUS * g.m2[0], ry: RADIUS * g.m2[1], class: 'gw-ring' }, under);
    fade(ring, T => win(T, 6.75, 7.0, 9.0, 9.15));
    const qline = svgEl('path', { d: `M${g.q[0] + 20} ${g.q[1]}L${qc[0]} ${qc[1]}`, pathLength: 1, class: 'gw-qline' }, under);
    draw(qline, T => ramp(T, 6.6, 6.9) * (1 - ramp(T, 7.4, 7.6)));
    const qdot = svgEl('circle', { cx: qc[0], cy: qc[1], r: 9, class: 'gw-qdot' }, under);
    fade(qdot, T => win(T, 6.8, 6.95, 9.0, 9.15));

    /* 7-8 Candidate rack: fused ranking, then the graph's addition. */
    const fusedHead = el('span', 'gw-head', lCards, fillIn(dl.fused, { n: data.hybrid.length }));
    at(fusedHead, g.rackHead, T => win(T, 7.7, 7.9, 8.3, 8.45));
    const graphHead = el('span', 'gw-head', lCards, fillIn(dl.graphAdds, { g: GRAPH.map(i => `#${i + 1}`).join(', '), n: data.fusion.length }));
    at(graphHead, g.rackHead, T => win(T, 8.45, 8.6, 9.0, 9.15));
    data.fusion.forEach((_, r) => {
      const n = el('span', 'gw-rank', lCards, String(r + 1));
      const [x, y] = g.rack(r);
      const from = r < data.hybrid.length ? 7.75 : 8.85;
      put(n, T => [x - 30, y + 8, win(T, from, from + .15, 9.0, 9.15)]);
    });

    // The graph walk: from the first candidate, through three entities, to the clause no search found.
    const pathNodes = PATH.slice(1, -1).map(n => n.entity);
    pathNodes.forEach((e, k) => {
      const chip = el('span', 'gw-entity on-path', lTop, data.entities[e].name);
      put(chip, T => [...g.path[k], win(T, 8.15 + k * .08, 8.35 + k * .08, 9.0, 9.15)]);
      if (!k) return;
      const before = pathNodes[k - 1];
      const rel = data.relations.find(([a, b]) => (a === before && b === e) || (a === e && b === before));
      if (!rel) return;
      const lab = el('span', 'gw-rel-label', lTop, rel[2]);
      put(lab, T => [(g.path[k - 1][0] + g.path[k][0]) / 2 + 10, g.path[k][1] + 40, win(T, 8.3 + k * .08, 8.5 + k * .08, 9.0, 9.15)]);
    });
    const [r0x, r0y] = g.rack(0);
    // The walk ends where the clause lands: the last slot of the candidate rack.
    const [r5x, r5y] = g.rack(data.fusion.indexOf(GRAPH[0]));
    const walk = [[r0x, r0y + chh / 2], ...g.path.map(([x, y]) => [x + 30, y + 16]), [r5x, r5y + chh / 2]];
    const walkLine = svgEl('path', { d: `M${walk.map(p => p.join(' ')).join('L')}`, pathLength: 1, class: 'gw-walk' }, under);
    draw(walkLine, T => ramp(T, 8.2, 8.6) * (1 - ramp(T, 9.0, 9.15)));
    const gc = chunks[GRAPH[0]];
    const clause = el('div', 'gw-card gw-clause', lCards);
    el('span', 'gw-tag', clause, `${tag(gc)} · ${tx.docs[gc.doc]} · ${dl.page} ${gc.page} · ${tx.notes[8]}`);
    el('p', 'gw-sentence', clause, gc.text);
    at(clause, g.clause, T => win(T, 8.5, 8.75, 9.0, 9.15));

    /* 9 Rerank: the example's reranker scores; the best three are kept. */
    const scoreHead = el('span', 'gw-head', lCards, L.scores);
    at(scoreHead, g.scoreHead, T => win(T, 9.15, 9.35, 10.0, 10.2));
    RERANK.forEach(([i, score], r) => {
      const [x, y] = g.rr(r);
      const bar = el('div', `gw-bar${kept(i) ? ' kept' : ''}`, lCards);
      const fill = el('i', '', bar);
      el('span', '', bar, score.toFixed(2));
      bar.style.width = `${g.bar[1] + 60}px`;
      put(bar, T => [g.bar[0] + (x - g.rr(0)[0]), y + (chh - 26) / 2, win(T, 9.5, 9.65, 10.0, 10.2)]);
      items.push({ last: '', write(T) { const v = (score * ramp(T, 9.55, 9.85) * 100).toFixed(1); if (v !== this.last) { this.last = v; fill.style.width = `${(Number(v) / 100 * g.bar[1]).toFixed(1)}px`; } } });
    });
    const cut = el('div', 'gw-cut', lCards);
    el('span', '', cut, dl.kept);
    el('span', '', cut, dl.dropped);
    const [cutX, cutY] = g.rr(3);
    cut.style.width = `${g.bar[1] + 60 + (g.bar[0] - cutX)}px`;
    put(cut, T => [cutX, cutY - 8, win(T, 9.7, 9.85, 10.0, 10.2)]);

    /* 10 Answer: written from the kept passages; each citation points to its source card. */
    const answer = el('div', 'gw-card gw-answer', lCards);
    el('span', 'gw-tag', answer, L.answer);
    const ap = el('p', 'gw-answer-text', answer);
    tx.answer.forEach(([sentence, n]) => {
      ap.append(sentence);
      if (!n) return;
      const b = el('button', 'gw-cite', ap, String(n));
      b.type = 'button';
      b.dataset.cite = String(n);
      b.setAttribute('aria-label', `${L.cite} ${n}`);
    });
    at(answer, g.answer, T => ramp(T, 10.4, 10.7));
    const srcCards = data.kept.map((i, k) => {
      const c = chunks[i];
      const card = el('div', 'gw-card gw-src', lCards);
      card.dataset.src = String(k + 1);
      el('b', 'gw-badge', card, String(k + 1));
      el('span', 'gw-tag', card, `${tx.docs[c.doc]} · ${dl.page} ${c.page}`);
      el('p', 'gw-sentence', card, c.text);
      at(card, g.src(k), T => ramp(T, 10.55 + k * .07, 10.85 + k * .07));
      return card;
    });
    const select = n => { selected = n; srcCards.forEach((card, k) => card.classList.toggle('selected', String(k + 1) === n)); };
    ap.addEventListener('click', e => { const b = e.target.closest('[data-cite]'); if (b) select(b.dataset.cite); });
    if (selected) select(selected);

    /* The twelve passage tiles: split out of their document, mapped by topic, indexed, searched, reranked, cited. */
    chunks.forEach(c => {
      const tile = el('div', `gw-tile t${c.doc}`, lTiles);
      el('b', '', tile, tag(c));
      el('span', '', tile, `${dl.page} ${c.page}`);
      const D = g.doc(c.doc);
      const sp = g.split(c.doc, c.k), m1 = g.map1(c.x, c.y), m2 = g.map2(c.x, c.y);
      const h = data.hybrid.indexOf(c.i), f = data.fusion.indexOf(c.i), rr = rerankAt(c.i), kk = data.kept.indexOf(c.i);
      const keys = [
        [2.0, [D[0] + c.k * 40, D[1] + 60 + c.k * 50, 0, tw, th]], [2.15, [D[0] + c.k * 40, D[1] + 60 + c.k * 50, 1, tw, th]],
        [2.5, [...sp, 1, tw, th]], [3.15, [...sp, 1, tw, th]], [3.6, [...m1, 1, tw, th]],
        [6.2, [...m1, 1, tw, th]], [6.3, [...m2, 1, cw, chh]],
      ];
      if (h >= 0) keys.push([7.45, [...m2, 1, cw, chh]], [7.85, [...g.rack(h), 1, cw, chh]]);
      else if (f >= 0) keys.push([8.55, [...m2, 1, cw, chh]], [8.9, [...g.rack(f), 1, cw, chh]]);
      else keys.push([7.85, [...m2, 1, cw, chh]], [8.0, [...m2, .55, cw, chh]]);
      const last = keys[keys.length - 1][1];
      if (rr >= 0) {
        keys.push([9.2, last], [9.6, [...g.rr(rr), 1, cw, chh]]);
        if (kk < 0) keys.push([9.75, [...g.rr(rr), .4, cw, chh]]);
      } else keys.push([9.1, last], [9.4, [last[0], last[1], 0, cw, chh]]);
      const done = keys[keys.length - 1][1];
      if (kk >= 0) { const [sx, sy] = g.src(kk); keys.push([10.2, done], [10.3, [sx + 14, sy + 14, 1, cw, chh]]); }
      else keys.push([10.2, done], [10.3, [done[0], done[1], 0, cw, chh]]);
      put(tile, T => keyframes(T, keys));
      flag(tile, 'compact', T => T >= 6.25);
      flag(tile, 'focus', T => c.i === 1 && T >= 2.4 && T < 3.25);
      flag(tile, 'hit-d', T => data.dense.includes(c.i) && T >= 7.1 && T < 9.2);
      flag(tile, 'hit-k', T => data.sparseRank.includes(c.i) && T >= 7.25 && T < 9.2);
      flag(tile, 'hit-g', T => GRAPH.includes(c.i) && T >= 8.5 && T < 9.6);
      flag(tile, 'kept', T => kk >= 0 && T >= 9.6);
      flag(tile, 'dropped', T => rr >= 0 && kk < 0 && T >= 9.7);
    });

    /* The doors. */
    const half = ch.w / 2;
    const doors = el('div', 'gw-doors', chamber);
    doors.setAttribute('aria-hidden', 'true');
    const doorL = el('div', 'gw-door left', doors), doorR = el('div', 'gw-door right', doors);
    doorL.style.cssText = `left:${ch.x}px;top:${ch.y}px;width:${half + 1}px;height:${ch.h}px`;
    doorR.style.cssText = `left:${ch.x + half}px;top:${ch.y}px;width:${half}px;height:${ch.h}px`;
    const num = el('span', 'gw-door-num', doorL), name = el('span', 'gw-door-name', doorL);
    const waits = el('span', 'gw-door-waits', doorR);
    text(num, T => `0${chapterAt(T) + 1}`);
    text(name, T => t(CHAPTER_KEYS[chapterAt(T)]));
    text(waits, T => L.waits[chapterAt(T)]);
    const travel = half - 14;
    items.push({ last: '', write(T) {
      const o = gateOpen(T).toFixed(4);
      if (o === this.last) return;
      this.last = o;
      doorL.style.transform = `translateX(${(-o * travel).toFixed(1)}px)`;
      doorR.style.transform = `translateX(${(o * travel).toFixed(1)}px)`;
      doors.style.visibility = Number(o) > .999 ? 'hidden' : '';
      world.dataset.open = Number(o) > .95 ? 'true' : 'false';
    } });

    /* Documents: they wait in front of the closed gate, are read, then pass into the chamber and split. */
    const lDocs = el('div', 'gw-layer l-docs', world);
    tx.docs.forEach((docName, d) => {
      const sheet = el('div', `gw-doc t${d}`, lDocs);
      const head = el('div', 'gw-doc-head', sheet);
      el('span', 'gw-kind', head, tx.kinds[d]);
      el('span', 'gw-doc-name', head, docName);
      if (d === 0) {
        const ocr = el('span', 'gw-ocr', head);
        text(ocr, T => (T >= 1.4 ? dl.ocr : dl.scan));
        flag(ocr, 'done', T => T >= 1.4);
      }
      const body = el('div', 'gw-doc-body', sheet);
      for (let k = 0; k < 4; k++) el('i', '', body);
      const scan = el('i', 'gw-scan', sheet);
      items.push({ last: '', write(T) {
        const k = ramp(T, 1.05 + d * .05, 1.35 + d * .05), v = k.toFixed(3);
        if (v === this.last) return;
        this.last = v;
        scan.style.top = `${(k * 100).toFixed(1)}%`;
        scan.style.opacity = k > 0 && k < 1 ? '1' : '0';
        body.style.setProperty('--read', `${(k * 100).toFixed(1)}%`);
      } });
      fade(body, T => 1 - ramp(T, 2.0, 2.25));
      // Box [x, y, w, h] plus opacity, keyed on T.
      const pose = (box, o) => [box[0], box[1], o, box[2], box[3]];
      const keys = [[1.5, pose(g.docIn(d), 1)], [1.85, pose(g.doc(d), 1)], [2.05, pose(g.doc(d), 1)], [2.4, pose(g.docHead(d), 1)],
        [3.0, pose(g.docHead(d), 1)], [3.2, pose(g.docHead(d), 0)]];
      put(sheet, T => keyframes(T, keys));
    });
  }

  return {
    render({ stage, local, lang, reduced, el: host2 }) {
      const T = stage + (reduced ? .999 : clamp01(local) * .999);
      const box = host2.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const kind = box.width / box.height >= .9 ? 'wide' : 'tall';
      if (!G || G.kind !== kind) G = geometry(kind);
      const key = `${lang}:${kind}`;
      if (key !== built) { build(lang); built = key; }
      const s = Math.min(box.width / G.W, box.height / G.H);
      const ox = (box.width - G.W * s) / 2, oy = kind === 'tall' ? 0 : (box.height - G.H * s) / 2;
      const tf = `translate(${ox.toFixed(1)}px,${oy.toFixed(1)}px) scale(${s.toFixed(4)})`;
      if (world.style.transform !== tf) world.style.transform = tf;
      items.forEach(item => item.write(T));
    },
  };
}

const scene = createScene(document.querySelector('#story-stage'));
let lastState = null;
initStory(document.querySelector('#story-stage'), {
  render: state => { lastState = state; scene.render(state); },
  resize: () => { if (lastState) scene.render(lastState); },
});

// Facet-glass landing page: language, logo, the shattered-page backdrop, and the story renderer.
// The story is "fracture + realign": the documents break into passage shards, the shards drift to depths
// by topic, the question is a beam, and the shards it finds turn to face it and realign into evidence.
import { initStory, example, GRAPH, PATH, RERANK, QUERY, RADIUS } from '../../js/story.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'fg.skip': 'Skip to content',
    'fg.scores': 'Reranker scores in this example',
    'fg.answer': 'Answer',
    'fg.keys': 'Arrow keys or space to step, Esc to exit',
  },
  fr: {
    'fg.skip': 'Aller au contenu',
    'fg.scores': 'Scores du reclasseur dans cet exemple',
    'fg.answer': 'Réponse',
    'fg.keys': 'Flèches ou espace pour avancer, Échap pour quitter',
  },
});

document.documentElement.lang = getLang();
applyI18n();
document.querySelectorAll('[data-lang-switch]').forEach(mountLangSwitch);
mountLogo(document.querySelector('[data-logo]'));

/* ---------- Story renderer ---------- */

const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const seg = (v, a, b) => smooth(clamp01((v - a) / (b - a)));
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
const TOPIC = ['#ff8a66', '#b29dff', '#3fd3c4'];
const VIA = { meaning: '#3fd3c4', keywords: '#ff8a66', graph: '#b29dff' };

// Two world geometries in logical px; the world is scaled to fit the art box.
const GEO = {
  wide: { W: 1200, H: 700, SW: 380, SH: 86, JAG: 10, gap: 16, cs: .42, colX: 780, pitch: 92,
    top: { 7: 104, 8: 104, 9: 96, 10: 104 }, dropGap: 28,
    space: (x, y) => ({ x: 60 + (x - 150) * 1.4, y: 118 + (y - 215) * 1.45 }), fx: 1.4, fy: 1.45 },
  tall: { W: 440, H: 680, SW: 420, SH: 70, JAG: 8, gap: 4, cs: .33, colX: 220, pitch: 73,
    top: { 7: 206, 8: 206, 9: 96, 10: 300 }, dropGap: 28,
    space: (x, y) => ({ x: 72 + (x - 150) * .92, y: 98 + (y - 215) * .74 }), fx: .92, fy: .74 },
};
const DEPTH = [1, .8, .9];
const JIT = [-10, 12, -6, 9];
const JR = [-2.5, 1.8, -1.4, 2.2];
const TILT = [24, -18, 12, -26, 20, -14, 28, -22, 16, -20, 26, -12];
const DEF = { x: 0, y: 0, r: 0, ox: 0, oy: 0, rx: 0, ry: 0, rs: 0, s: 1, o: 1, chip: 0, txt: 1, edge: 0, frost: 0, hl: 0, h: 0, z: 1 };
const KEYS = Object.keys(DEF).filter(k => k !== 'z');
const mix = (a, b, v) => {
  const out = { z: v < .5 ? a.z : b.z };
  for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * v;
  return out;
};
const hash = (...n) => { const v = Math.sin(n.reduce((a, b, i) => a + b * (i * 37.7 + 11.3), 0)) * 43758.5453; return v - Math.floor(v); };

function makeScene(stageEl) {
  const world = document.createElement('div');
  world.className = 'sx-world';
  stageEl.append(world);
  let L = null, G = null, lang = null, data = null, entries = [], lines = null, lastKey = '', measured = false;
  let chips = [];
  let scanBadge = null;
  const bounds = { width: 0, height: 0 };

  const el = (cls, html = '', tag = 'div') => {
    const node = document.createElement(tag);
    node.className = cls;
    node.innerHTML = html;
    world.append(node);
    return node;
  };
  const svgEl = (tag, attrs = {}, parent) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    parent.append(node);
    return node;
  };
  // Opacity of something shown from stage `from` through `to`, fading in during `from` and out after `to`.
  const vis = (s, lc, from, to = 10) => (s < from ? 0 : s === from ? seg(lc, .1, .5) : s <= to ? 1 : s === to + 1 ? 1 - seg(lc, 0, .3) : 0);
  const add = entry => { entry.last = {}; entries.push(entry); return entry; };

  /* Geometry helpers */
  const BH = () => G.SH + 2 * G.JAG;
  const spaceOf = i => G.space(data.chunks[i].x, data.chunks[i].y);
  const pageCenter = (d, s) => {
    if (L === 'wide') return s === 0 ? { x: 520 + d * 70, y: 330 + d * 26, r: (d - 1) * 5 } : { x: 200 + d * 400, y: 340, r: 0 };
    if (s === 0) return { x: 212 + d * 10, y: 300 + d * 46, r: (d - 1) * 4, k: .86 };
    return s === 1 ? { x: 220, y: 178 + d * 180, r: 0 } : { x: 220, y: 184 + d * 176, r: 0 };
  };
  const slotOf = (i, s) => {
    if (s === 7) { const j = data.hybrid.indexOf(i); return j < 0 ? null : j; }
    if (s === 8) { const j = data.fusion.indexOf(i); return j < 0 ? null : j; }
    if (s >= 9) { const j = RERANK.findIndex(([c]) => c === i); return j < 0 ? (data.fusion.includes(i) ? RERANK.length : null) : j; }
    return null;
  };
  const slotY = (slot, s) => G.top[s] + BH() / 2 + slot * G.pitch + (s >= 9 && slot >= 3 ? G.dropGap : 0);
  const dimOf = s => (L === 'wide' ? (s === 10 ? .12 : .35) : ({ 7: .15, 8: 0, 9: .1, 10: 0 })[s]);
  const planeRect = s => (L === 'wide' ? { x: 970, y: 130, w: 225, h: 490, skew: 6 }
    : s >= 8 ? { x: 10, y: 54, w: 420, h: 112, skew: 2 } : { x: 10, y: 374, w: 420, h: 300, skew: 3 });
  const entPos = (e, s) => {
    const geo = data.entities[e];
    const R = planeRect(s);
    const x = R.x + 34 + (geo.x - 690) / 220 * (R.w - 68);
    const y = R.y + 22 + (geo.y - 215) / 305 * (R.h - 52);
    return { x, y: y - (x - R.x) * Math.tan(R.skew * Math.PI / 180) };
  };
  const query = () => G.space(QUERY.x, QUERY.y);

  /* Shards */
  const boundary = (d, j) => {
    const { SW, SH, JAG } = G;
    const edge = j === 0 || j === 4;
    const xs = [0, SW * (.24 + .14 * hash(d, j, 1)), SW * (.58 + .14 * hash(d, j, 2)), SW];
    return xs.map((x, n) => [x, j * SH + (edge ? (hash(d, j, n, 3) - .5) * 3 : (hash(d, j, n, 4) - .5) * 2 * (JAG - 2))]);
  };
  const polygon = (d, k, inset) => {
    const top = k * G.SH - G.JAG;
    const pts = [...boundary(d, k), ...boundary(d, k + 1).reverse()];
    return `polygon(${pts.map(([x, y]) => `${(x - inset).toFixed(1)}px ${(y - top - inset).toFixed(1)}px`).join(',')})`;
  };
  const shardPose = (i, s) => {
    const c = data.chunks[i];
    const { doc: d, k } = c;
    if (s <= 2) {
      const P = pageCenter(d, s);
      const p = { ...DEF, x: P.x, y: P.y, r: P.r, oy: (k - 1.5) * G.SH * (P.k || 1), s: P.k || 1, txt: s ? 1 : 0, z: 2 + d };
      if (s === 2) Object.assign(p, { oy: (k - 1.5) * (G.SH + G.gap), ox: JIT[k] * (L === 'wide' ? 1 : .4), rs: JR[k] * (L === 'wide' ? 1 : .5), edge: 1 });
      return p;
    }
    const sp = spaceOf(i);
    const space = { ...DEF, x: sp.x, y: sp.y, s: G.cs * DEPTH[d], ry: TILT[i], rs: ((i * 53) % 7 - 3) * 1.5, chip: 1, edge: .7, z: 2 };
    if (s <= 6) return space;
    const slot = slotOf(i, s);
    if (slot === null) return { ...space, o: dimOf(s) };
    const p = { ...DEF, x: G.colX, y: slotY(slot, s), edge: 1, z: 6 };
    if (s >= 9 && slot >= 3) Object.assign(p, { frost: 1, s: .96, x: G.colX + (L === 'wide' ? 12 : 0), o: s === 10 ? 0 : 1 });
    if (s === 10 && slot >= 3) Object.assign(p, { y: slotY(slot, 9) });
    return p;
  };
  const shardTiming = (i, s, lc) => {
    const { doc: d, k } = data.chunks[i];
    if (s === 1) return seg(lc, d * .06, .4 + d * .06);
    if (s === 2) return seg(lc, .1 + k * .06 + d * .04, .6 + k * .06 + d * .04);
    if (s === 3) return seg(lc, .05 + i * .025, .55 + i * .025);
    if (s === 7) { const j = data.hybrid.indexOf(i); return j < 0 ? seg(lc, 0, .4) : seg(lc, .3 + j * .08, .62 + j * .08); }
    if (s === 8) return seg(lc, 0, .3);
    if (s === 9) return seg(lc, .1, .6);
    if (s === 10) return seg(lc, 0, .35);
    return seg(lc, 0, 1);
  };
  const scanQ = lc => clamp01((lc - .4) / .5);
  const shardCustom = (i, s, lc, pose) => {
    const { doc: d, k } = data.chunks[i];
    if (s === 1) pose.txt = d === 0 ? clamp01(scanQ(lc) * 4 - k) : seg(lc, .15, .4);
    if (s === 8 && GRAPH.includes(i)) {
      // The clause comes in from the graph plane: it rises at its entity, then swings round to face the beam.
      const ent = entPos(PATH.at(-2).entity, 8);
      const mid = { ...DEF, x: ent.x, y: ent.y + 30, s: .55, rx: 72, edge: 1, z: 6 };
      const a = seg(lc, .35, .62), b = seg(lc, .62, .95);
      return b > 0 ? mix(mid, shardPose(i, 8), b) : mix(shardPose(i, 7), mid, a);
    }
    if (s === 10) { const r = data.kept.indexOf(i); pose.hl = r < 0 ? 0 : seg(lc, .45 + r * .17, .57 + r * .17); }
    return pose;
  };
  const badgeOf = (i, s) => {
    if (s === 7 || s === 8) { const j = (s === 7 ? data.hybrid : data.fusion).indexOf(i); return j < 0 ? '' : `#${j + 1}`; }
    if (s === 9) { const hit = RERANK.find(([c]) => c === i); return hit ? (lang === 'fr' ? hit[1].toFixed(2).replace('.', ',') : hit[1].toFixed(2)) : ''; }
    if (s === 10) { const r = data.kept.indexOf(i); return r < 0 ? '' : `[${r + 1}]`; }
    return '';
  };
  const badgeOpacity = (i, s, lc) => {
    if (s === 7) { const j = data.hybrid.indexOf(i); return seg(lc, .55 + j * .06, .69 + j * .06); }
    if (s === 8) return GRAPH.includes(i) ? seg(lc, .9, 1) : 1;
    if (s === 9) return seg(lc, .55, .8);
    if (s === 10) { const r = data.kept.indexOf(i); return r < 0 ? 0 : seg(lc, .45 + r * .17, .57 + r * .17); }
    return 0;
  };
  const viaOf = i => [data.dense.includes(i) && 'meaning', data.sparseRank.includes(i) && 'keywords', GRAPH.includes(i) && 'graph'].filter(Boolean);
  const viaOpacity = (i, s, lc) => {
    if (s === 7) { const j = data.hybrid.indexOf(i); return j < 0 ? 0 : seg(lc, .55 + j * .06, .69 + j * .06); }
    if (s === 8) return data.fusion.includes(i) ? (GRAPH.includes(i) ? seg(lc, .9, 1) : 1) : 0;
    if (s === 9) return data.fusion.includes(i) ? 1 : 0;
    return 0;
  };

  function build() {
    world.innerHTML = '';
    entries = [];
    chips = [];
    measured = false;
    world.className = `sx-world ${L}`;
    world.style.width = `${G.W}px`;
    world.style.height = `${G.H}px`;
    const l = data.l;
    const termRe = new RegExp(`(${data.text.terms.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');

    /* SVG layer: index links, graph lines, the beam, the graph path and citation light */
    const svg = svgEl('svg', { class: 'sx-lines', viewBox: `0 0 ${G.W} ${G.H}`, width: G.W, height: G.H, 'aria-hidden': 'true' }, world);
    const defs = svgEl('defs', {}, svg);
    const grad = svgEl('linearGradient', { id: 'sx-beam', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
    svgEl('stop', { offset: 0, 'stop-color': '#fff6c8' }, grad);
    svgEl('stop', { offset: 1, 'stop-color': '#ffd84d' }, grad);
    const nn = svgEl('g', { class: 'sx-nn' }, svg);
    const pts = data.chunks.map(c => spaceOf(c.i));
    const pairs = new Set();
    pts.forEach((a, i) => pts.map((b, j) => [j, Math.hypot(a.x - b.x, a.y - b.y)]).filter(([j]) => j !== i)
      .sort((p, q) => p[1] - q[1]).slice(0, 2).forEach(([j]) => pairs.add([Math.min(i, j), Math.max(i, j)].join(':'))));
    [...pairs].forEach(pair => {
      const [a, b] = pair.split(':').map(Number);
      svgEl('line', { x1: pts[a].x, y1: pts[a].y, x2: pts[b].x, y2: pts[b].y }, nn);
    });
    const q = query();
    const ellipse = svgEl('ellipse', { class: 'sx-radius', cx: q.x, cy: q.y, rx: RADIUS * G.fx, ry: RADIUS * G.fy }, svg);
    const sources = svgEl('g', { class: 'sx-sources' }, svg);
    const srcLines = [];
    data.entities.forEach((ent, e) => ent.from.forEach(i => srcLines.push([e, i, svgEl('line', {}, sources)])));
    const rels = svgEl('g', { class: 'sx-rels' }, svg);
    const relLines = data.relations.map(([a, b, name]) => ({ a, b, line: svgEl('line', {}, rels), text: Object.assign(svgEl('text', { 'text-anchor': 'middle' }, rels), { textContent: name }) }));
    const beamA = svgEl('path', { class: 'sx-beam', pathLength: 1 }, svg);
    const beamB = svgEl('path', { class: 'sx-beam', pathLength: 1 }, svg);
    const path = svgEl('path', { class: 'sx-path', pathLength: 1 }, svg);
    const cites = data.kept.map(() => svgEl('path', { class: 'sx-cite', pathLength: 1 }, svg));
    lines = { svg, nn, ellipse, sources, srcLines, rels, relLines, beamA, beamB, path, cites };

    /* Graph plane and entities */
    const plane = el('sx-plane', '<div class="sheet"></div>');
    add({ el: plane, kind: 't', pose: s => {
      const R = planeRect(s);
      const o = L === 'wide' ? ({ 5: 1, 6: .6, 7: .5, 8: 1, 9: .2 })[s] ?? 0 : ({ 5: 1, 8: 1 })[s] ?? 0;
      return { ...DEF, x: R.x, y: R.y, h: R.h, o, z: 1 };
    }, timing: (s, lc) => (s === 8 && L === 'tall' ? seg(lc, 0, .3) : seg(lc, .05, .5)), plane: true });
    const ents = data.entities.map((ent, e) => {
      const node = el(`sx-entity${PATH.some(p => p.entity === e) ? ' path' : ''}`, `<i></i><b>${esc(ent.name)}</b><span>${esc(data.text.types[ent.type])}</span>`);
      return add({ el: node, kind: 'c', ent: e, pose: s => {
        const p = entPos(e, s);
        const o = L === 'wide' ? ({ 5: 1, 6: .7, 7: .55, 8: 1, 9: .25 })[s] ?? 0 : ({ 5: 1, 8: 1 })[s] ?? 0;
        return { ...DEF, x: p.x, y: p.y, o, z: 2 };
      }, timing: (s, lc) => (s === 5 ? seg(lc, .1 + e * .1, .4 + e * .1) : s === 8 && L === 'tall' ? seg(lc, 0, .3) : seg(lc, .05, .5)) });
    });
    lines.ents = ents;

    /* Keyword index ledger */
    const ledger = el('sx-ledger', `<h3>${esc(l.keywordIndex)} <small>BM25</small></h3><ul>${data.keywords.map(([w, ids]) =>
      `<li><span>${esc(w)}</span><em>${ids.map(i => `#${i + 1}`).join(' ')}</em></li>`).join('')}</ul>`);
    add({ el: ledger, kind: 't', pose: s => {
      const at = L === 'wide' ? { x: 590, y: 104 } : { x: 10, y: 374 };
      const o = L === 'wide' ? ({ 4: 1, 5: .45, 6: .45 })[s] ?? 0 : ({ 4: 1 })[s] ?? 0;
      return { ...DEF, ...at, o, z: 3 };
    } });

    /* Doc headers, pile label, OCR scan bar */
    data.text.docs.forEach((name, d) => {
      const head = el('sx-dochead', `<span class="kind" style="--c:${TOPIC[d]}">${esc(data.text.kinds[d])}</span><span class="name">${esc(name)}</span>${d === 0 ? `<span class="scan" data-scan>${esc(l.scan)}</span>` : ''}`);
      head.style.width = `${G.SW}px`;
      add({ el: head, kind: 'c', pose: s => {
        const P = pageCenter(d, Math.min(s, 2));
        return { ...DEF, x: P.x, y: P.y, r: P.r, oy: -(2 * G.SH + (s >= 2 ? 1.5 * G.gap + G.JAG : G.JAG) + 14) * (P.k || 1), s: P.k || 1, o: s <= 2 ? 1 : 0, z: 2 + d };
      }, timing: (s, lc) => (s === 1 ? seg(lc, d * .06, .4 + d * .06) : seg(lc, 0, .4)) });
    });
    scanBadge = world.querySelector('[data-scan]');
    const scanBar = el('sx-scanbar');
    scanBar.style.width = `${G.SW}px`;
    add({ el: scanBar, kind: 'c', custom: (s, lc) => {
      const P = pageCenter(0, 1);
      const qv = scanQ(lc);
      return { ...DEF, x: P.x, y: P.y, oy: -2 * G.SH + qv * 4 * G.SH, o: s === 1 ? seg(lc, .38, .42) * (1 - seg(lc, .9, .95)) : 0, z: 5 };
    } });
    const pile = el('sx-label', esc(l.yourDocs));
    add({ el: pile, kind: 't', pose: s => ({ ...DEF, ...(L === 'wide' ? { x: 40, y: 40 } : { x: 12, y: 12 }), o: s === 0 ? 1 : 0, z: 7 }) });

    /* Shards */
    data.chunks.forEach(c => {
      const { i, doc: d, k } = c;
      const text = esc(c.text);
      const marked = data.sparseRank.includes(i) ? text.replace(termRe, '<u class="kw">$1</u>') : text;
      const node = el('sx-shard', `
        <div class="edge" style="clip-path:${polygon(d, k, 0)}"></div>
        <div class="body" style="clip-path:${polygon(d, k, 1.5)}"><div class="frost"></div><div class="hl"></div>
          <p class="content"><span class="tag">${esc(data.text.kinds[d])} · ${esc(l.page)}${c.page}</span> ${marked}</p>
          <span class="cn">${i + 1}</span></div>
        <span class="via">${viaOf(i).map(v => `<i style="--c:${VIA[v]}"></i>`).join('')}</span><span class="badge"></span>`);
      node.style.cssText = `--c:${TOPIC[d]};width:${G.SW}px;height:${BH()}px`;
      add({ el: node, kind: 'c', shard: i, parts: {
        content: node.querySelector('.content'), cn: node.querySelector('.cn'), edge: node.querySelector('.edge'),
        frost: node.querySelector('.frost'), hl: node.querySelector('.hl'), badge: node.querySelector('.badge'), via: node.querySelector('.via') },
      pose: s => shardPose(i, s), timing: (s, lc) => shardTiming(i, s, lc), after: (s, lc, p) => shardCustom(i, s, lc, p) });
    });

    /* Space labels: clusters, the vector readout, the index name */
    data.clusters.forEach((cl, n) => {
      const ms = cl.members.map(i => ({ ...spaceOf(i), sc: G.cs * DEPTH[data.chunks[i].doc] }));
      const x = Math.max(4, Math.min(...ms.map(m => m.x - G.SW * m.sc / 2)));
      const y = Math.min(...ms.map(m => m.y - BH() * m.sc / 2)) - (L === 'wide' ? 28 : 24);
      add({ el: Object.assign(el('sx-label sx-cluster', esc(cl.name)), { style: `--c:${TOPIC[n]}` }), kind: 't',
        pose: s => ({ ...DEF, x, y, o: s >= 3 && s <= 6 ? 1 : 0, z: 7 }) });
    });
    const s1 = spaceOf(1);
    const readout = el('sx-readout', `<code>${esc(l.vector)}</code><span>${esc(l.numbers)}</span>`);
    add({ el: readout, kind: 't', pose: s => ({ ...DEF, x: Math.min(s1.x + G.SW * G.cs / 2 + 10, G.W - 215), y: s1.y - 22, o: s === 3 ? 1 : 0, z: 7 }),
      timing: (s, lc) => (s === 3 ? seg(lc, .55, .8) : seg(lc, 0, .3)) });
    const vlabel = el('sx-label', `${esc(l.vectorIndex)}`);
    add({ el: vlabel, kind: 't', pose: s => ({ ...DEF, ...(L === 'wide' ? { x: 300, y: 66 } : { x: 250, y: 360 }),
      o: L === 'wide' ? (s >= 4 && s <= 6 ? 1 : 0) : (s === 4 ? 1 : 0), z: 7 }) });

    /* Question: a glass bar, its point in the space, the beam */
    const qbar = el('sx-question', `<span>${esc(l.question)}</span>${esc(data.text.question)}`);
    add({ el: qbar, kind: 't', pose: s => ({ ...DEF, ...(L === 'wide' ? { x: 30, y: 10 } : { x: 10, y: 4 }), o: s >= 6 ? 1 : 0, z: 8 }),
      timing: (s, lc) => seg(lc, 0, .3) });
    const qdot = el('sx-qdot');
    add({ el: qdot, kind: 'c', pose: s => ({ ...DEF, x: q.x, y: q.y, s: s >= 6 ? 1 : .2, o: L === 'wide' ? (s >= 6 && s <= 9 ? 1 : 0) : (s >= 6 && s <= 7 ? 1 : 0), z: 5 }),
      timing: (s, lc) => seg(lc, .4, .7) });
    const nearest = el('sx-label sx-nearest', esc(l.nearest));
    add({ el: nearest, kind: 't', pose: s => ({ ...DEF, ...(L === 'wide' ? { x: q.x - 90, y: q.y + RADIUS * G.fy + 6 } : { x: 230, y: 56 }), o: s === 7 ? 1 : 0, z: 7 }),
      timing: (s, lc) => seg(lc, .1, .3) });

    /* Candidate column: header, kept / dropped labels */
    const head = el('sx-colhead');
    add({ el: head, kind: 't', colhead: true, pose: s => ({ ...DEF, x: L === 'wide' ? 590 : 10, y: s === 9 ? G.top[9] - 30 : G.top[7] - (L === 'wide' ? 52 : 46),
      o: s >= 7 && s <= 9 ? 1 : 0, z: 8 }), timing: (s, lc) => seg(lc, 0, .3) });
    const kept = el('sx-label sx-kept', esc(l.kept));
    const dropped = el('sx-label sx-dropped', esc(l.dropped));
    const keptRight = L === 'wide' ? 970 : 430;
    add({ el: kept, kind: 't', pose: s => ({ ...DEF, x: keptRight - 120, y: G.top[9] - 30, o: s === 9 ? 1 : 0, z: 8 }), timing: (s, lc) => seg(lc, .5, .8) });
    add({ el: dropped, kind: 't', pose: s => ({ ...DEF, x: G.colX - G.SW / 2 + 4, y: slotY(2, 9) + G.SH / 2 + 2, o: s === 9 ? 1 : 0, z: 8 }), timing: (s, lc) => seg(lc, .5, .8) });

    /* Answer card */
    const answer = el('sx-answer', `<h3>${esc(t('fg.answer'))}</h3><p>${data.text.answer.map(([txt, n]) =>
      `${esc(txt)}${n ? ` <span class="chip" data-n="${n}">${n}</span>` : ''}`).join('')}</p>`);
    chips = [...answer.querySelectorAll('.chip')];
    add({ el: answer, kind: 't', answer: true, pose: s => ({ ...DEF, ...(L === 'wide' ? { x: 30, y: 150 } : { x: 10, y: 56 }), oy: s === 10 ? 0 : 20, o: s === 10 ? 1 : 0, z: 8 }),
      timing: (s, lc) => seg(lc, .1, .45) });
    answer.style.width = `${L === 'wide' ? 540 : 420}px`;

    /* One note per step: the example's short label for what to look at */
    const note = el('sx-note');
    const notePos = s => (L === 'wide'
      ? (s === 1 ? { x: 10, y: 530 } : s === 2 ? { x: 10, y: 562 } : { x: 30, y: 656 })
      : ({ 1: { x: 10, y: 652 }, 2: { x: 10, y: 652 }, 3: { x: 10, y: 380 }, 4: { x: 10, y: 640 }, 5: { x: 10, y: 4 }, 6: { x: 10, y: 400 },
        7: { x: 10, y: 660 }, 8: { x: 10, y: 660 }, 9: { x: 10, y: 600 }, 10: { x: 10, y: 560 } })[s] || { x: 10, y: 646 });
    add({ el: note, kind: 't', note: true, custom: (s, lc) => ({ ...DEF, ...notePos(s), o: s ? seg(lc, .3, .6) : 0, z: 9 }) });
  }

  function measure() {
    const card = entries.find(e => e.answer);
    chips.forEach(chip => { chip.fgX = chip.offsetLeft + chip.offsetWidth / 2; chip.fgY = chip.offsetTop + chip.offsetHeight / 2; });
    if (card) { card.w = card.el.offsetWidth; card.hgt = card.el.offsetHeight; }
    measured = Boolean(card);
  }

  const write = (entry, p) => {
    const { el: node, last } = entry;
    const tr = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.r.toFixed(2)}deg) translate(${p.ox.toFixed(1)}px,${p.oy.toFixed(1)}px)`
      + (p.rx || p.ry ? ` perspective(900px) rotateX(${p.rx.toFixed(1)}deg) rotateY(${p.ry.toFixed(1)}deg)` : '')
      + ` rotate(${p.rs.toFixed(2)}deg) scale(${p.s.toFixed(3)})${entry.kind === 'c' ? ' translate(-50%,-50%)' : ''}`;
    if (tr !== last.tr) { node.style.transform = tr; last.tr = tr; }
    const o = p.o.toFixed(2);
    if (o !== last.o) { node.style.opacity = o; node.style.visibility = p.o < .01 ? 'hidden' : ''; last.o = o; }
    if (p.z !== last.z) { node.style.zIndex = p.z; last.z = p.z; }
    if (entry.plane) { const h = p.h.toFixed(0); if (h !== last.h) { node.style.height = `${h}px`; last.h = h; } }
    if (entry.parts) {
      const set = (name, v) => { const s = v.toFixed(2); if (last[name] !== s) { entry.parts[name].style.opacity = s; last[name] = s; } };
      set('content', (1 - p.chip) * p.txt);
      set('cn', p.chip);
      set('edge', .25 + .75 * p.edge);
      set('frost', p.frost);
      set('hl', p.hl);
    }
  };

  function render({ stage: s, local: lc, lang: lg, presenting }) {
    if (lg !== lang || !G) {
      lang = lg;
      data = example(lg);
      if (G) build();
    }
    if (!G) return;
    const key = `${s}|${lc.toFixed(4)}|${lang}|${L}|${presenting}`;
    if (key === lastKey) return;
    lastKey = key;
    world.classList.toggle('kw-on', s >= 7 && s <= 9);
    world.classList.toggle('compact', L === 'tall' && s >= 8);
    const poses = new Map();
    for (const entry of entries) {
      let p;
      if (entry.custom) p = entry.custom(s, lc);
      else {
        const to = entry.pose(s);
        p = s === 0 ? to : mix(entry.pose(s - 1), to, entry.timing ? entry.timing(s, lc) : seg(lc, .1, .6));
      }
      if (entry.after) p = entry.after(s, lc, p);
      poses.set(entry, p);
      write(entry, p);
      if (entry.parts) {
        const b = badgeOf(entry.shard, s);
        if (b !== entry.last.b) { entry.parts.badge.textContent = b; entry.last.b = b; }
        const bo = (b ? badgeOpacity(entry.shard, s, lc) : 0).toFixed(2);
        if (bo !== entry.last.bo) { entry.parts.badge.style.opacity = bo; entry.last.bo = bo; }
        const vo = viaOpacity(entry.shard, s, lc).toFixed(2);
        if (vo !== entry.last.vo) { entry.parts.via.style.opacity = vo; entry.last.vo = vo; }
        entry.el.classList.toggle('cited', s === 10 && data.kept.includes(entry.shard));
      }
      if (entry.note) {
        const txt = s ? data.text.notes[s] : '';
        if (entry.last.txt !== txt) { entry.el.textContent = txt; entry.last.txt = txt; }
      }
      if (entry.colhead) {
        const html = s === 9 ? esc(t('fg.scores'))
          : `${esc(s === 8 ? fill(data.l.graphAdds, { g: GRAPH.length, n: data.fusion.length }) : fill(data.l.fused, { n: data.hybrid.length }))}
            <span class="legend"><i style="--c:${VIA.meaning}"></i>${esc(data.l.meaning)} <i style="--c:${VIA.keywords}"></i>${esc(data.l.keywords)}${s === 8 ? ` <i style="--c:${VIA.graph}"></i>${esc(data.l.graph)}` : ''}</span>`;
        if (entry.last.html !== html) { entry.el.innerHTML = html; entry.last.html = html; }
      }
    }
    if (scanBadge) {
      const done = s > 1 || (s === 1 && scanQ(lc) >= 1);
      const txt = done ? data.l.ocr : data.l.scan;
      if (scanBadge.textContent !== txt) scanBadge.textContent = txt;
    }
    if (lines) drawLines(s, lc, poses);
  }

  function drawLines(s, lc, poses) {
    const { nn, ellipse, sources, srcLines, rels, relLines, beamA, beamB, path, cites, ents } = lines;
    const shardAt = i => poses.get(entries.find(e => e.shard === i));
    const entAt = e => poses.get(ents[e]);
    const op = (node, v) => { const s2 = v.toFixed(2); if (node.fgO !== s2) { node.style.opacity = s2; node.fgO = s2; } };
    op(nn, L === 'wide' ? vis(s, lc, 4, 6) * (s >= 5 ? .5 : 1) : vis(s, lc, 4, 4));
    op(ellipse, vis(s, lc, 7, 7));
    op(sources, s === 5 ? seg(lc, .5, .8) : s === 6 && L === 'wide' ? .35 * (1 - seg(lc, 0, .3)) : 0);
    srcLines.forEach(([e, i, line]) => {
      const a = entAt(e), b = shardAt(i);
      line.setAttribute('x1', a.x.toFixed(1)); line.setAttribute('y1', a.y.toFixed(1));
      line.setAttribute('x2', b.x.toFixed(1)); line.setAttribute('y2', b.y.toFixed(1));
    });
    op(rels, entAt(0).o);
    relLines.forEach(({ a, b, line, text }) => {
      const p = entAt(a), q2 = entAt(b);
      line.setAttribute('x1', p.x.toFixed(1)); line.setAttribute('y1', p.y.toFixed(1));
      line.setAttribute('x2', q2.x.toFixed(1)); line.setAttribute('y2', q2.y.toFixed(1));
      text.setAttribute('x', ((p.x + q2.x) / 2).toFixed(1)); text.setAttribute('y', ((p.y + q2.y) / 2 - 6).toFixed(1));
    });
    const q = query();
    const reveal = (node, v) => { const d = (1 - v).toFixed(3); if (node.fgD !== d) { node.style.strokeDashoffset = d; node.fgD = d; } };
    // Beam A: from the question bar down into the space, to the question's point.
    const barY = L === 'wide' ? 56 : 52;
    beamA.setAttribute('d', `M${q.x} ${barY}L${q.x} ${q.y}`);
    reveal(beamA, s < 6 ? 0 : s === 6 ? seg(lc, .15, .6) : 1);
    op(beamA, s < 6 ? 0 : s === 10 ? 1 - .7 * seg(lc, 0, .4) : L === 'tall' && s >= 8 ? .35 : 1);
    // Beam B: from the point to the realigned column of shards.
    const entry = L === 'wide' ? `L${G.colX - G.SW / 2} ${q.y}` : `L${G.colX} ${G.top[7]}`;
    beamB.setAttribute('d', `M${q.x} ${q.y}${entry}`);
    reveal(beamB, s < 7 ? 0 : s === 7 ? seg(lc, .05, .35) : 1);
    op(beamB, s < 7 ? 0 : s === 10 ? .3 * (1 - seg(lc, 0, .4)) : L === 'tall' && s >= 8 ? .35 : 1);
    // The graph path: passage -> entities -> the clause, refracted through the graph plane.
    const pp = PATH.map(step => (step.chunk !== undefined ? shardAt(step.chunk) : entAt(step.entity)));
    path.setAttribute('d', pp.map((p, n) => `${n ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(''));
    reveal(path, s < 8 ? 0 : s === 8 ? seg(lc, .05, .6) : 1);
    op(path, s < 8 ? 0 : s === 8 ? 1 : s === 9 ? 1 - .6 * seg(lc, 0, .3) : s === 10 ? .4 * (1 - seg(lc, 0, .3)) : 0);
    // Citation light: each chip in the answer to the shard it cites.
    if (s === 10 && !measured) measure();
    const cardEntry = entries.find(e => e.answer);
    const card = poses.get(cardEntry);
    cites.forEach((line, r) => {
      const chip = chips[r];
      const sh = shardAt(data.kept[r]);
      if (!chip || s < 10) { op(line, 0); return; }
      // The light leaves the card at the chip's line (wide) or below the chip (tall): the card sits above the lines.
      const x1 = L === 'wide' ? card.x + cardEntry.w : card.x + chip.fgX;
      const y1 = L === 'wide' ? card.y + card.oy + chip.fgY : card.y + card.oy + cardEntry.hgt;
      const x2 = L === 'wide' ? sh.x - G.SW / 2 + 6 : sh.x + G.SW / 2 - 28;
      const y2 = L === 'wide' ? sh.y : sh.y - G.SH / 2 + 4;
      const c = L === 'wide' ? `C${((x1 + x2) / 2).toFixed(1)} ${y1.toFixed(1)} ${((x1 + x2) / 2).toFixed(1)} ${y2.toFixed(1)}` : `C${x1.toFixed(1)} ${((y1 + y2) / 2).toFixed(1)} ${x2.toFixed(1)} ${((y1 + y2) / 2).toFixed(1)}`;
      line.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)}${c} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      const v = seg(lc, .45 + r * .17, .57 + r * .17);
      reveal(line, v);
      op(line, v > 0 ? 1 : 0);
      chip.classList.toggle('lit', v > .5);
    });
  }

  function resize(box) {
    if (!box.width || !box.height) return;
    bounds.width = box.width; bounds.height = box.height;
    const kw = Math.min(box.width / GEO.wide.W, box.height / GEO.wide.H);
    const next = kw >= .8 ? 'wide' : 'tall';
    const g = GEO[next];
    const k = Math.min(box.width / g.W, box.height / g.H);
    const ox = (box.width - g.W * k) / 2;
    const oy = next === 'wide' ? (box.height - g.H * k) / 2 : 0;
    world.style.transform = `translate(${ox.toFixed(1)}px,${oy.toFixed(1)}px) scale(${k.toFixed(4)})`;
    if (next !== L) {
      L = next; G = g;
      if (data) build();
    }
    measured = false;
    lastKey = '';
  }

  return { render, resize };
}

const stageEl = document.getElementById('story-stage');
if (stageEl) {
  const scene = makeScene(stageEl);
  initStory(stageEl, scene);
}

/* ---------- Page chrome and the glass backdrop ---------- */

const header = document.querySelector('[data-header]');
const onScrollHeader = () => header?.classList.toggle('scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScrollHeader, { passive: true });
onScrollHeader();

/* The glass: shards lean with the pointer (depth --d), open on arrival and spread as the hero scrolls away.
   Values are written as CSS custom properties on each backdrop; style.css turns them into transforms. */
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const crystals = [...document.querySelectorAll('[data-field]')].map(el => ({ el, mx: 0, my: 0, spread: 0 }));
const pointer = { x: 0, y: 0 };
const ENTRANCE_MS = 1600;
const born = performance.now();
let frame = 0;

const ease = x => 1 - (1 - x) ** 3;
const tick = now => {
  frame = 0;
  if (reduced.matches) return;
  const entrance = 1 - ease(Math.min(1, (now - born) / ENTRANCE_MS));
  let moving = entrance > 0;
  for (const c of crystals) {
    const box = c.el.getBoundingClientRect();
    if (box.bottom < -200 || box.top > window.innerHeight + 200) continue;
    // 0 while the crystal is centred in view, growing as it leaves upward
    const leave = Math.max(0, -box.top / Math.max(1, box.height));
    const goal = { mx: pointer.x * 14, my: pointer.y * 10, spread: entrance * 1.6 + leave * 1.4 };
    for (const key of ['mx', 'my', 'spread']) {
      const delta = goal[key] - c[key];
      c[key] += delta * .1;
      if (Math.abs(delta) > .01) moving = true;
    }
    c.el.style.setProperty('--mx', c.mx.toFixed(2));
    c.el.style.setProperty('--my', c.my.toFixed(2));
    c.el.style.setProperty('--spread', c.spread.toFixed(3));
  }
  if (moving && !document.hidden) frame = requestAnimationFrame(tick);
};
const wake = () => { if (!frame && !reduced.matches) frame = requestAnimationFrame(tick); };

window.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') return;
  pointer.x = event.clientX / window.innerWidth * 2 - 1;
  pointer.y = event.clientY / window.innerHeight * 2 - 1;
  wake();
}, { passive: true });
window.addEventListener('scroll', wake, { passive: true });
document.addEventListener('visibilitychange', wake);
reduced.addEventListener('change', () => {
  if (!reduced.matches) { wake(); return; }
  crystals.forEach(c => ['--mx', '--my', '--spread'].forEach(name => c.el.style.removeProperty(name)));
});
wake();

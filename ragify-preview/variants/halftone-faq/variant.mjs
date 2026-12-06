import { initStory, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';
import { addStrings, applyI18n, getLang, mountLangSwitch, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'faq.edition': 'THE EVIDENCE EDITION / NO. 01', 'faq.intro': 'Open the question. Follow the evidence.',
    'faq.introText': 'One worked example, printed as a sequence of questions. Each answer keeps its way back to the page.',
    'faq.issue': 'WORKED EXAMPLE / FAQ', 'faq.methods': 'THE METHODS INDEX', 'faq.next': 'YOUR NEXT QUESTION',
    'faq.closing': 'Open a document. Ask a question. Turn the answer over to see its source.', 'faq.back': 'Back to top ↑',
    'faq.vector': 'Example vector', 'faq.rerank': 'Example reranker scores',
    'faq.source': 'Open source', 'faq.close': 'Close source', 'faq.fold': 'Expand the worked example',
  },
  fr: {
    'faq.edition': 'ÉDITION PREUVES / NO 01', 'faq.intro': 'Ouvrez la question. Suivez les preuves.',
    'faq.introText': 'Un exemple complet, imprimé comme une suite de questions. Chaque réponse permet de remonter à sa page.',
    'faq.issue': 'EXEMPLE COMPLET / FAQ', 'faq.methods': 'INDEX DES MÉTHODES', 'faq.next': 'VOTRE PROCHAINE QUESTION',
    'faq.closing': 'Ouvrez un document. Posez une question. Retournez la réponse pour voir sa source.', 'faq.back': 'Retour en haut ↑',
    'faq.vector': 'Vecteur de l’exemple', 'faq.rerank': 'Scores du reclassement de l’exemple',
    'faq.source': 'Ouvrir la source', 'faq.close': 'Fermer la source', 'faq.fold': 'Déployer l’exemple complet',
  },
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);

/* ---------- How it works: one printed FAQ sheet ----------
   Every object is a pure function of (stage, local): its pose for the previous stage eases into its pose for
   this stage as `local` runs, so scrolling scrubs both ways and Present plays each step on the controller's
   clock. The same 12 passage slips persist from step 2 to step 10. Halftone dots (--d, dot radius in px)
   shrink to nothing as a label resolves into readable print. */

const SVG = 'http://www.w3.org/2000/svg';
const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const ramp = (l, a, b) => ease(clamp01((l - a) / (b - a)));
const mix = (a, b, k) => a.map((v, j) => v + (b[j] - v) * k);
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DOC_INK = ['var(--red)', 'var(--ink)', 'var(--ochre)'];
const PATH_ENT = PATH.filter(p1 => 'entity' in p1).map(p1 => p1.entity);
const CLAUSE = GRAPH[0];

const stageEl = document.querySelector('#story-stage');
const folio = document.querySelector('[data-folio]');
stageEl.innerHTML = `<div class="sheet-top" aria-hidden="true"><span>RAGIFY / FAQ</span><span data-sheet-folio>Q.00</span></div>
<button type="button" class="faq-row" data-story-start aria-expanded="false" aria-controls="faq-world"><span class="faq-q" aria-hidden="true">Q</span><span class="faq-text" data-faq-q></span><span class="faq-sign" aria-hidden="true"></span></button>
<div class="faq-body"><div class="faq-intro" aria-hidden="true"><div class="intro-q">Q<span>?</span></div></div><div class="world" id="faq-world"></div></div>
<p class="faq-band" data-band></p>`;
const world = stageEl.querySelector('.world');
const intro = stageEl.querySelector('.faq-intro');
const row = stageEl.querySelector('.faq-row');
const qText = stageEl.querySelector('[data-faq-q]');
const band = stageEl.querySelector('[data-band]');
const sheetFolio = stageEl.querySelector('[data-sheet-folio]');

let items = [];
let built = '';
let dirty = true;
let lastArgs = null;
let shown = -1;
let override = {};
let flapOpen = [];

const node = (tag, cls, parent, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  parent.append(n);
  return n;
};
const svgNode = (tag, attrs, parent) => {
  const n = document.createElementNS(SVG, tag);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
  parent.append(n);
  return n;
};
// Writers keep their last value and touch the DOM only when it changes.
const write = (n, prop, v, cache, key) => { if (cache[key] !== v) { cache[key] = v; if (prop) n.style.setProperty(prop, v); } return cache[key]; };
const tween = (fn, s, l, a, b) => (s === 0 ? fn(0) : mix(fn(s - 1), fn(s), ramp(l, a, b)));
// pose fn(s) -> [x, y, opacity, scale, rotate]
const pose = (n, fn, a = 0, b = .55) => {
  const c = {};
  items.push((s, l) => {
    const [x, y, o, k = 1, r = 0] = tween(fn, s, l, a, b);
    write(n, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${k.toFixed(3)})`, c, 't');
    write(n, 'opacity', o.toFixed(3), c, 'o');
    write(n, 'visibility', o < .01 ? 'hidden' : 'visible', c, 'v');
  });
};
const fade = (n, fn, a = 0, b = .55) => pose(n, s => [0, 0, fn(s)], a, b);
const cssVar = (n, name, f) => { const c = {}; items.push((s, l) => write(n, name, String(f(s, l)), c, 'v')); };
// Halftone: dots at full size before `at`, shrinking while step `at` plays, gone after it.
const resolve = (n, at, a = .1, b = .7) => cssVar(n, '--d', (s, l) => (s < at ? 3 : s > at ? 0 : 3 * (1 - ramp(l, a, b))).toFixed(2));
const draw = (path, f) => cssVar(path, 'stroke-dashoffset', (s, l) => (1 - f(s, l)).toFixed(3));

function geometry(BW, BH) {
  const wide = BW >= 560;
  const g = { BW, BH, wide, sw: wide ? 96 : 64, sh: wide ? 56 : 40 };
  const gap = wide ? 20 : 8;
  const leftW = wide ? BW * .5 : BW;
  g.gridTop = wide ? 34 : 28;
  g.grid = i => [(i % 4) * (leftW - g.sw) / 3, g.gridTop + Math.floor(i / 4) * (g.sh + gap)];
  g.gridBottom = g.gridTop + 3 * (g.sh + gap);
  g.act = wide ? { x: BW * .56, y: 0, w: BW * .44 } : { x: 0, y: g.gridBottom + 14, w: BW };
  g.head = wide ? 34 : 40;
  g.cand = r => (wide ? [g.act.x, g.act.y + g.head + r * (g.sh + 10)] : [(r % 3) * BW / 3, g.act.y + g.head + Math.floor(r / 3) * (g.sh + 14)]);
  g.low = wide ? { x: 0, y: g.gridBottom + 22, w: BW * .5 } : { x: 0, y: g.act.y + g.head + 2 * (g.sh + 14) + 6, w: BW };
  const dg = wide ? 20 : 8;
  g.dw = (BW - 2 * dg) / 3;
  g.dx = d => d * (g.dw + dg);
  g.dh = Math.min(BH * .66, wide ? 340 : 280);
  g.inDoc = (d, k) => [g.dx(d) + (g.dw - g.sw) / 2, 58 + k * (g.sh + (wide ? 12 : 8))];
  g.docBottom = 58 + 4 * (g.sh + (wide ? 12 : 8));
  const ex = (wide ? BW * .58 : BW) - g.sw, ey0 = 30, ey1 = (wide ? BH - 30 : Math.max(BH - 110, 300)) - g.sh;
  g.embBottom = ey1 + g.sh;
  g.emb = c => [(c.x - 150) / 320 * ex, ey0 + (c.y - 215) / 345 * (ey1 - ey0)];
  g.ent = e => (wide ? [g.act.x + (e.x - 690) / 220 * (g.act.w - 150), 46 + (e.y - 215) / 305 * 300]
    : [(e.x - 690) / 220 * (BW - 124), g.act.y + 6 + (e.y - 215) / 305 * 150]);
  return g;
}

// Topic positions keep their shape but are nudged apart until no two slips overlap.
export function separate(points, w, h, maxX, maxY) {
  const p = points.map(q => [...q]);
  for (let pass = 0; pass < 80; pass++) {
    let moved = false;
    for (let a = 0; a < p.length; a++) for (let b = a + 1; b < p.length; b++) {
      const dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1];
      const ox = w - Math.abs(dx), oy = h - Math.abs(dy);
      if (ox <= 0 || oy <= 0) continue;
      moved = true;
      // Push along the axis that needs the smaller move.
      if (ox / w < oy / h) { const m = (ox / 2 + .5) * (dx < 0 ? -1 : 1); p[a][0] -= m; p[b][0] += m; }
      else { const m = (oy / 2 + .5) * (dy < 0 ? -1 : 1); p[a][1] -= m; p[b][1] += m; }
    }
    p.forEach(q => { q[0] = Math.max(0, Math.min(maxX, q[0])); q[1] = Math.max(26, Math.min(maxY, q[1])); });
    if (!moved) break;
  }
  return p;
}

function questionHtml(data) {
  let html = esc(data.text.question);
  data.text.terms.forEach(term => { html = html.replace(new RegExp(`(${term})`, 'i'), '<mark>$1</mark>'); });
  return html;
}

function build(data, lang, BW, BH) {
  const g = geometry(BW, BH);
  const { l, chunks, text } = data;
  items = [];
  world.replaceChildren();
  world.dataset.kind = g.wide ? 'wide' : 'tall';
  qText.innerHTML = questionHtml(data);
  const M = { ent: [], chain: [], slot: [] };
  const fusionAt = i => data.fusion.indexOf(i);
  const rerankAt = i => RERANK.findIndex(([id]) => id === i);

  const under = svgNode('svg', { class: 'under', width: BW, height: BH, viewBox: `0 0 ${BW} ${BH}`, 'aria-hidden': 'true' }, world);

  /* 1 Upload: three printed documents; the scan's lines are halftone until OCR reads them. */
  const docs = text.docs.map((name, d) => {
    const doc = node('div', `doc${d === 0 ? ' doc-scan' : ''}`, world);
    doc.style.cssText = `width:${g.dw}px;height:${g.dh}px;--c:${DOC_INK[d]}`;
    node('div', 'doc-head', doc, `<b>${esc(text.kinds[d])}</b><span>${esc(name)}</span>`);
    const lines = node('div', `doc-lines${d === 0 ? ' ht' : ''}`, doc, '<i></i><i></i><i></i><i></i><i></i><i></i><i></i>');
    if (d === 0) {
      resolve(lines, 1, .15, .75);
      fade(node('span', 'ocr-stamp', doc, esc(l.ocr)), s => (s >= 1 ? 1 : 0), .7, .9);
    }
    pose(doc, s => [g.dx(d), s === 0 ? 14 : 0, s >= 1 && s <= 2 ? 1 : 0], .1, .5);
    cssVar(doc, '--fold', (s, lc) => (s < 2 ? 0 : s > 2 ? 1 : ramp(lc, 0, .45)).toFixed(3));
    return doc;
  });

  /* Headings, one per region and step. */
  const heading = (html, x, y, w, show) => {
    const h = node('p', 'w-head', world, html);
    h.style.width = `${w}px`;
    pose(h, s => [x, y, show(s)], .15, .55);
    return h;
  };
  heading(esc(l.vectorIndex), 0, g.gridTop - 26, g.wide ? BW * .5 : BW, s => (s >= 4 && s <= 6 ? 1 : s >= 7 && s <= 9 ? .55 : 0));
  heading(`${esc(l.keywordIndex)} · BM25`, g.act.x, g.act.y + (g.wide ? 8 : 0), g.act.w, s => (s === 4 ? 1 : 0));
  heading(`${esc(l.fused.replace('{n}', data.hybrid.length))}<span class="key"><i class="k-m"></i>${esc(l.meaning)}<i class="k-k"></i>${esc(l.keywords)}</span>`,
    g.act.x, g.act.y + (g.wide ? 0 : -4), g.act.w, s => (s === 7 ? 1 : 0));
  heading(esc(l.graphAdds.replace('{g}', GRAPH.length).replace('{n}', data.fusion.length)), g.act.x, g.act.y + (g.wide ? 8 : 0), g.act.w, s => (s === 8 ? 1 : 0));
  heading(esc(t('faq.rerank')), g.act.x, g.act.y + (g.wide ? 8 : 0), g.act.w, s => (s === 9 ? 1 : 0));

  /* 3 Embed: halftone discs behind each topic group, and the example vector. */
  const P = separate(chunks.map(c => g.emb(c)), g.sw + 6, g.sh + 6, (g.wide ? BW * .58 : BW) - g.sw, g.embBottom - g.sh);
  data.clusters.forEach((cluster, n) => {
    const pts = cluster.members.map(i => [P[i][0] + g.sw / 2, P[i][1] + g.sh / 2]);
    const cx = pts.reduce((a, p1) => a + p1[0], 0) / pts.length, cy = pts.reduce((a, p1) => a + p1[1], 0) / pts.length;
    const r = Math.max(...pts.map(p1 => Math.hypot(p1[0] - cx, p1[1] - cy))) + g.sw * .7;
    const disc = node('div', `disc disc-${n}`, world);
    disc.style.cssText = `width:${2 * r}px;height:${2 * r}px`;
    disc.setAttribute('aria-hidden', 'true');
    pose(disc, s => [cx - r, cy - r, s === 3 ? 1 : 0, s === 3 ? 1 : .6], .2, .7);
    const top = Math.min(...cluster.members.map(i => P[i][1]));
    const label = node('p', 'disc-label ht', world, `<span class="tx">${esc(cluster.name)}</span>`);
    label.style.left = `${Math.max(0, Math.min(cx - 80, (g.wide ? BW * .58 : BW) - 160))}px`;
    resolve(label, 3, .45, .85);
    pose(label, s => [0, Math.max(0, top - 24), s === 3 ? 1 : 0], .4, .7);
  });
  const vec = node('div', 'card vec ht', world, `<p class="tx card-k">${esc(t('faq.vector'))}</p><p class="tx vec-v">${esc(l.vector)}</p><p class="tx card-s">${esc(l.numbers)}</p>`);
  const vecPos = g.wide ? [BW * .64, BH * .34] : [0, g.embBottom + 14];
  vec.style.width = `${g.wide ? BW * .36 : BW}px`;
  resolve(vec, 3, .3, .85);
  pose(vec, s => [vecPos[0], vecPos[1] + (s === 3 ? 0 : 16), s === 3 ? 1 : 0], .25, .6);

  /* 4 Index: keyword ledger beside the vector index grid. */
  const ledger = node('div', 'ledger ht', world, data.keywords.map(([term, ids]) => `<p class="tx"><b>${esc(term)}</b><span>${ids.map(i => `#${i + 1}`).join(' ')}</span></p>`).join(''));
  ledger.style.width = `${g.wide ? g.act.w : BW}px`;
  resolve(ledger, 4, .25, .85);
  pose(ledger, s => [g.act.x, g.act.y + g.head + (g.wide ? 4 : -2) + (s === 4 ? 0 : 12), s === 4 ? 1 : 0], .2, .6);

  /* 5 Link: entity stamps, relations between them, dashed ties back to the passages that state them. */
  const gFrom = svgNode('g', { class: 'ties' }, under);
  const gRel = svgNode('g', { class: 'rels' }, under);
  fade(gFrom, s => (s === 5 ? 1 : 0), .35, .75);
  fade(gRel, s => (s === 5 ? 1 : 0), .2, .6);
  const relLabels = data.relations.map(([, , name]) => {
    const lab = node('span', 'rel-label', world, esc(name));
    return lab;
  });
  const ents = data.entities.map((e, n) => {
    const stamp = node('span', 'stamp ht', world, `<span class="tx">${esc(e.name)}</span>`);
    resolve(stamp, PATH_ENT.includes(n) ? 5 : 5, .1 + n * .05, .5 + n * .05);
    pose(stamp, s => {
      const at = g.ent(e);
      if (s === 8 && PATH_ENT.includes(n)) return [...(M.chain[n] || at), 1, 1, 0];
      return [...(s >= 8 && PATH_ENT.includes(n) ? (M.chain[n] || at) : at), s === 5 ? 1 : 0, s === 5 || s === 8 ? 1 : .9, 0];
    }, .1 + n * .04, .5 + n * .04);
    return stamp;
  });

  /* 6 Ask: the question drops off the FAQ row as a card and resolves into its vector. */
  const query = node('div', 'card query ht', world, `<p class="tx card-k"><b class="qb">Q</b>${esc(l.question)} →</p><p class="tx vec-v">${esc(l.vector)}</p><p class="tx card-s">${esc(l.numbers)}</p>`);
  query.style.width = `${g.wide ? g.act.w : BW}px`;
  resolve(query, 6, .3, .85);
  pose(query, s => [g.act.x, s < 6 ? -70 : g.act.y + (g.wide ? 40 : 0), s === 6 ? 1 : 0, 1, s < 6 ? -2 : 0], .05, .5);

  /* Proofs: one passage zoomed (step 2), the clause found only by the graph (step 8). */
  const proof = (i, cls) => node('div', `proof ${cls}`, world,
    `<p class="proof-k"><b>#${i + 1}</b> ${esc(text.docs[chunks[i].doc])} · ${esc(l.page)} ${chunks[i].page}</p><p class="proof-t">${esc(chunks[i].text)}</p>`);
  const proof2 = proof(1, 'proof-2');
  proof2.style.width = `${BW}px`;
  pose(proof2, s => [0, g.docBottom + 14, s === 2 ? 1 : 0], .3, .55);
  cssVar(proof2, '--open', (s, lc) => (s === 2 ? ramp(lc, .35, .8) : 0).toFixed(3));
  const leader = svgNode('path', { class: 'leader', pathLength: 1 }, under);
  const [lx, ly] = g.inDoc(0, 1);
  leader.setAttribute('d', `M${lx + g.sw / 2} ${ly + g.sh} L${lx + g.sw / 2} ${g.docBottom + 14}`);
  draw(leader, (s, lc) => (s === 2 ? ramp(lc, .3, .55) : 0));
  fade(leader, s => (s === 2 ? 1 : 0), 0, .1);

  const proof8 = proof(CLAUSE, 'proof-8');
  proof8.style.width = `${g.low.w}px`;
  cssVar(proof8, '--open', (s, lc) => (s === 8 ? ramp(lc, .55, .9) : 0).toFixed(3));
  const path8 = svgNode('path', { class: 'graph-path', pathLength: 1 }, under);
  draw(path8, (s, lc) => (s === 8 ? ramp(lc, .08, .55) : 0));
  fade(path8, s => (s === 8 ? 1 : 0), 0, .1);

  /* The 12 passage slips. */
  const slipAt = (i, s) => {
    const c = chunks[i];
    const inDoc = g.inDoc(c.doc, c.k);
    const tilt = [-3, 2, -1.5, 2.5][c.k];
    if (s <= 1) return [inDoc[0] + tilt * 2, inDoc[1] - 6, 0, .94, tilt];
    if (s === 2) return [...inDoc, 1, 1, 0];
    if (s === 3) return [...P[i], 1, 1, 0];
    if (s <= 6) return [...g.grid(i), 1, 1, 0];
    if (s === 7) return data.hybrid.includes(i) ? [...g.cand(data.hybrid.indexOf(i)), 1, 1, 0] : [...g.grid(i), .28, 1, 0];
    if (s === 8) return fusionAt(i) >= 0 ? [...g.cand(fusionAt(i)), 1, 1, 0] : [...g.grid(i), .28, 1, 0];
    const rr = rerankAt(i);
    if (s === 9) return rr >= 0 ? [...g.cand(rr), rr < 3 ? 1 : .55, 1, 0] : [...g.grid(i), .1, 1, 0];
    const kept = data.kept.indexOf(i);
    if (kept >= 0) return [...(M.slot[kept] || g.cand(rr)), 1, 1, 0];
    return rr >= 0 ? [...g.cand(rr), 0, 1, 0] : [...g.grid(i), 0, 1, 0];
  };
  const slips = chunks.map(c => {
    const i = c.i;
    const slip = node('div', 'slip ht', world, `<b class="tx">#${i + 1}</b><small class="tx">${esc(l.page)} ${c.page}</small>`);
    slip.style.cssText = `width:${g.sw}px;height:${g.sh}px;--c:${DOC_INK[c.doc]}`;
    if (data.dense.includes(i)) fade(node('i', 'mk mk-m', slip), s => (s >= 7 && s <= 9 ? 1 : 0), .15, .4);
    if (data.sparseRank.includes(i)) fade(node('i', 'mk mk-k', slip), s => (s >= 7 && s <= 9 ? 1 : 0), .3, .55);
    const rr = rerankAt(i);
    if (rr >= 0) {
      const score = node('span', 'score ht', slip, `<span class="tx">${RERANK[rr][1].toFixed(2)}</span>`);
      resolve(score, 9, .45, .9);
      fade(score, s => (s === 9 ? 1 : 0), .35, .5);
    }
    const lag = i * .018;
    // The clause waits for the graph path to reach it before it moves.
    const [a, b] = i === CLAUSE ? [.35, .8] : [lag, .5 + lag];
    pose(slip, s => slipAt(i, s), a, b);
    cssVar(slip, '--d', (s, lc) => {
      if (s < 2) return 3;
      if (s === 2) return (3 * (1 - ramp(lc, .1 + lag, .5 + lag))).toFixed(2);
      if (s >= 9 && rr >= 3) return (1.6 * (s === 9 ? ramp(lc, .4, .9) : 1)).toFixed(2);
      return 0;
    });
    const cls = {};
    items.push((s, lc) => {
      const red = i === CLAUSE && (s > 8 || (s === 8 && lc > .35));
      const kept = data.kept.includes(i) && s >= 9 && (s > 9 || lc > .4);
      const dropped = rr >= 3 && s >= 9;
      const key = `${red}${kept}${dropped}`;
      if (cls.k === key) return;
      cls.k = key;
      slip.classList.toggle('is-red', red);
      slip.classList.toggle('is-kept', kept);
      slip.classList.toggle('is-dropped', dropped);
    });
    return slip;
  });

  /* 10 Answer: halftone resolves into the answer; three source flaps open under [1] [2] [3]. */
  const ans = node('div', 'answer', world);
  ans.style.width = `${BW}px`;
  const answerText = data.text.answer.map(([part, cite]) => `${esc(part)}${cite ? `<button type="button" class="cite" data-cite="${cite}" aria-expanded="false" aria-controls="flap-${cite}">[${cite}]</button>` : ''}`).join('');
  const ansP = node('p', 'answer-text ht', ans, `<span class="tx">${answerText}</span>`);
  resolve(ansP, 10, .3, .75);
  const flaps = node('div', 'flaps', ans);
  const flapEls = data.kept.map((i, k) => {
    const n = k + 1;
    const c = chunks[i];
    const flap = node('section', 'flap', flaps, `<span class="slot" style="width:${g.sw}px;height:${g.sh}px"></span>
<button type="button" class="flap-btn" data-cite="${n}" aria-expanded="false" aria-controls="flap-${n}"><b>[${n}]</b> <span data-flap-label>${esc(t('faq.source'))}</span></button>
<div class="flap-body" id="flap-${n}"><p class="flap-doc">${esc(text.docs[c.doc])}</p><p class="flap-text">${esc(c.text)}</p><span class="flap-cover ht" aria-hidden="true"><span class="tx">[${n}]</span></span></div>`);
    flap.querySelector('.flap-cover').style.setProperty('--d', '2');
    return flap;
  });
  pose(ans, s => [0, s === 10 ? 0 : 18, s === 10 ? 1 : 0], .25, .5);
  items.push((s, lc) => {
    if (s !== 10) override = {};
    flapEls.forEach((flap, k) => {
      const n = k + 1;
      const auto = s < 10 ? 0 : ramp(lc, .62 + k * .1, .74 + k * .1);
      const open = n in override ? (override[n] ? 1 : 0) : auto;
      flapOpen[k] = open >= .5;
      if (flap._o === open) return;
      flap._o = open;
      flap.style.setProperty('--open', open.toFixed(3));
      const exp = String(open >= .5);
      stageEl.querySelectorAll(`[data-cite="${n}"]`).forEach(b1 => {
        if (b1.getAttribute('aria-expanded') !== exp) b1.setAttribute('aria-expanded', exp);
      });
      const label = flap.querySelector('[data-flap-label]');
      const txt = t(open >= .5 ? 'faq.close' : 'faq.source');
      if (label.textContent !== txt) label.textContent = txt;
    });
  });

  /* Measure what flows (stamp widths, flap slots), then lay out the graph geometry. */
  const wr = world.getBoundingClientRect();
  const ar = ans.getBoundingClientRect();
  flapEls.forEach((flap, k) => {
    const r = flap.querySelector('.slot').getBoundingClientRect();
    M.slot[k] = [r.left - ar.left, r.top - ar.top];
  });
  const size = ents.map(e => [e.offsetWidth, e.offsetHeight]);
  const center = (n, at) => [at[0] + size[n][0] / 2, at[1] + size[n][1] / 2];
  const chainW = PATH_ENT.reduce((a, n) => a + size[n][0], 0);
  const cgap = Math.min(36, (g.low.w - chainW) / (PATH_ENT.length - 1));
  let cx = g.low.x;
  PATH_ENT.forEach(n => { M.chain[n] = [cx, g.low.y]; cx += size[n][0] + cgap; });
  const stampH = Math.max(...size.map(z => z[1]));
  pose(proof8, s => [g.low.x, g.low.y + stampH + 16, s === 8 ? 1 : 0], .5, .7);
  const slipC = (i, s) => { const p1 = slipAt(i, s); return [p1[0] + g.sw / 2, p1[1] + g.sh / 2]; };
  const ec = PATH_ENT.map(n => center(n, M.chain[n]));
  const from = slipC(PATH[0].chunk, 8), to = slipC(CLAUSE, 8);
  // Wide sheet: run the path down the gutter between the index grid and the candidate column, never across slips.
  const gx = g.act.x - 22, above = g.low.y - 14;
  const pts = g.wide ? [from, [gx, from[1]], [gx, above], [ec[0][0], above], ...ec, [gx, ec.at(-1)[1]], [gx, to[1]], to] : [from, ...ec, to];
  path8.setAttribute('d', `M${pts.map(p1 => p1.map(v => v.toFixed(1)).join(' ')).join(' L')}`);
  data.entities.forEach((e, n) => e.from.forEach(i => {
    const [ex, ey] = center(n, g.ent(e));
    const [sx, sy] = slipC(i, 5);
    svgNode('line', { x1: ex, y1: ey, x2: sx, y2: sy }, gFrom);
  }));
  data.relations.forEach(([a, b], k) => {
    const pa = center(a, g.ent(data.entities[a])), pb = center(b, g.ent(data.entities[b]));
    svgNode('line', { x1: pa[0], y1: pa[1], x2: pb[0], y2: pb[1] }, gRel);
    const lab = relLabels[k];
    const mx = (pa[0] + pb[0]) / 2 - lab.offsetWidth / 2, my = (pa[1] + pb[1]) / 2 - lab.offsetHeight / 2;
    pose(lab, s => [Math.max(0, Math.min(BW - lab.offsetWidth, mx)), my, s === 5 ? 1 : 0], .45, .8);
  });
  void wr; void docs; void slips;
}

function sync(stage, data) {
  shown = stage;
  band.textContent = stage ? data.text.notes[stage] : '[1]   [2]   [3]';
  sheetFolio.textContent = `Q.${String(stage).padStart(2, '0')}`;
  if (folio) folio.textContent = `${String(stage).padStart(2, '0')} / ${STAGE_COUNT}`;
}

function render(args) {
  lastArgs = args;
  const { stage: s, local, lang, data, reduced } = args;
  const lc = reduced ? 1 : local;
  const BW = world.clientWidth, BH = world.clientHeight;
  const key = `${lang}:${BW}x${BH}`;
  if (BW && (dirty || key !== built)) {
    dirty = false;
    built = key;
    build(data, lang, BW, BH);
    shown = -1;
  }
  if (s !== shown || band.dataset.lang !== lang) { band.dataset.lang = lang; sync(s, data); }
  // The FAQ row unfolds as the story starts: the intro print folds away, the worked example opens below.
  const open = s === 0 ? 0 : s > 1 ? 1 : ramp(lc, 0, .3);
  stageEl.style.setProperty('--open', open.toFixed(3));
  stageEl.style.setProperty('--terms', (s === 7 ? ramp(lc, 0, .3) : s === 8 || s === 9 ? 1 : 0).toFixed(3));
  const exp = String(open > .5);
  if (row.getAttribute('aria-expanded') !== exp) row.setAttribute('aria-expanded', exp);
  intro.style.visibility = open > .99 ? 'hidden' : 'visible';
  world.style.visibility = open < .01 ? 'hidden' : 'visible';
  // On a phone the answer and its three flaps can outgrow the sheet: let step 10 scroll inside it.
  const scroll = s === 10 && world.dataset.kind === 'tall' ? 'auto' : 'hidden';
  if (world.style.overflowY !== scroll) { world.style.overflowY = scroll; if (scroll === 'hidden') world.scrollTop = 0; }
  items.forEach(w => w(s, lc));
}

stageEl.addEventListener('click', event => {
  const button = event.target.closest('[data-cite]');
  if (!button) return;
  const n = Number(button.dataset.cite);
  override[n] = !flapOpen[n - 1];
  if (lastArgs) render(lastArgs);
});
// Enter and Space operate the sheet's own buttons; Present must not also read them as "next step".
stageEl.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.closest('button')) event.stopPropagation();
});
document.querySelector('.present-bar').addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
});
new ResizeObserver(() => { dirty = true; if (lastArgs) render(lastArgs); }).observe(world);

initStory(stageEl, { render, resize: () => { dirty = true; } });
const meta = document.querySelector('meta[name="description"]');
document.addEventListener('langchange', () => { if (meta) meta.content = t('meta.description'); });

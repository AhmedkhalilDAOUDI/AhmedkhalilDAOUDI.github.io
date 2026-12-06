import { initStory, GRAPH, PATH, RERANK } from '../../js/story.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: { 'flow.skip':'Skip to content','flow.eyebrow':'A visible path from question to source','flow.trace':'EVIDENCE TRACE','flow.documents':'Documents','flow.index':'Indexing','flow.question':'Question','flow.retrieve':'Retrieval','flow.answer':'Answer','flow.compare':'COMPARE THE ROUTES','flow.finish':'THE SOURCE STAYS IN VIEW','flow.prev':'Previous','flow.next':'Next','flow.exit':'Exit','flow.example':'WORKED EXAMPLE','flow.graph':'Knowledge graph','flow.ranks':'The example’s reranker scores','flow.indexes':'Vector index + BM25 keyword index','flow.start':'Three documents become a cited answer' },
  fr: { 'flow.skip':'Aller au contenu','flow.eyebrow':'Un parcours visible de la question à la source','flow.trace':'PARCOURS DES PREUVES','flow.documents':'Documents','flow.index':'Indexation','flow.question':'Question','flow.retrieve':'Recherche','flow.answer':'Réponse','flow.compare':'COMPARER LES PARCOURS','flow.finish':'LA SOURCE RESTE VISIBLE','flow.prev':'Précédent','flow.next':'Suivant','flow.exit':'Quitter','flow.example':'EXEMPLE DÉTAILLÉ','flow.graph':'Graphe de connaissances','flow.ranks':'Scores de reclassement de l’exemple','flow.indexes':'Index vectoriel + index lexical BM25','flow.start':'Trois documents deviennent une réponse citée' }
});
document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);

/* How it works: five swimlanes (pipeline stages, top to bottom) and one persistent set of objects:
   3 documents, 12 passage tokens, the question token and the citations [1][2][3]. Every position is a
   function of (stage, local): the scene interpolates from the previous stage's layout to this stage's,
   so scrolling scrubs both ways, Present plays each step on its clock, and reduced motion shows the end. */

const SVG = 'http://www.w3.org/2000/svg';
const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const ramp = (k, a, b) => smooth(clamp01((k - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, n) => (n in v ? String(v[n]) : m));
const LANES = ['flow.documents', 'flow.index', 'flow.question', 'flow.retrieve', 'flow.answer'];
const ACTIVE = [-1, 0, 0, 1, 1, 1, 2, 3, 3, 3, 4];
const TOPIC = ['#f0c27a', '#7cc4e0', '#9ed6a5'];
// Relative lane heights per stage: the active lane opens up, the others narrow.
const WEIGHT = {
  wide: [[1, 1, 1, 1, 1], [2.6, .7, .7, .7, .7], [2.6, .7, .7, .7, .7], [.6, 2.6, .6, .6, .6], [.6, 2.6, .6, .6, .6], [.6, 2.6, .6, .6, .6],
    [.6, 1.6, 1.2, .6, .6], [.5, 1.5, .5, 2.1, .5], [.5, 1.4, .5, 1.9, 1.4], [.5, 1.4, .5, 2.2, .5], [.5, 1.2, .5, 1.1, 2.1]],
  tall: [[1, 1, 1, 1, 1], [3, .5, .5, .5, .5], [2, 1.7, .3, .3, .3], [.3, 3, .3, .3, .3], [.3, 3, .3, .3, .3], [.3, 3, .3, .3, .3],
    [.3, 2.4, 1.2, .3, .3], [.3, 2.2, .3, 2.2, .3], [.25, 2.4, .25, 2, 1.2], [.25, 2.1, .25, 2.3, .25], [.25, 1.3, .25, .8, 2.8]],
};
// Fade in late in stage n, hold until stage `until`, fade out early in the stage after.
const show = (n, s, k, a = .5, b = .75, until = n) => (s < n || s > until + 1 ? 0 : s === n ? ramp(k, a, b) : s <= until ? 1 : 1 - ramp(k, 0, .2));

function geometry(w, h) {
  const tall = w < 640;
  return { tall, w, h, head: tall ? 30 : 40, lx: tall ? 0 : 128, tw: tall ? 42 : 60, th: tall ? 22 : 28, pad: tall ? 8 : 14, tag: tall ? 20 : 0, bar: tall ? 70 : 130 };
}

function createScene(host) {
  const root = document.createElement('div');
  root.className = 'sc';
  root.setAttribute('aria-hidden', 'true');
  host.append(root);
  let G = null, built = '', lastSig = '', lastStage = -1, last = null;
  let E = {};

  const el = (cls, parent = root, text) => {
    const n = document.createElement('div');
    n.className = cls;
    if (text != null) n.textContent = text;
    parent.append(n);
    return n;
  };
  const svg = (tag, attrs, parent) => {
    const n = document.createElementNS(SVG, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    parent.append(n);
    return n;
  };

  function build(d) {
    root.replaceChildren();
    root.classList.toggle('tall', G.tall);
    const { l, text } = d;
    E = { lanes: [], docs: [], tok: [], cite: [], ent: [], rel: [], men: [] };
    const head = el('sc-head');
    E.headL = el('sc-k', head, t('flow.example'));
    E.headS = el('sc-s', head);
    E.headN = el('sc-n', head);
    LANES.forEach((key, i) => {
      const lane = el('lane');
      const tag = el('lane-tag', lane);
      el('lane-n', tag, `0${i + 1}`);
      el('lane-name', tag, t(key));
      E.lanes.push(lane);
    });
    E.ph = el('playhead');
    E.phBar = el('ph-bar', E.ph);
    // Indexing lane furniture.
    E.clusters = d.clusters.map((c, n) => { const g = el('cluster'); g.style.setProperty('--topic', TOPIC[n]); el('cluster-name', g, c.name); return g; });
    E.vecChip = el('chip vec-chip', root, `${l.vector} · ${l.numbers}`);
    E.kw = el('slot kw'); el('slot-name', E.kw, `${l.keywordIndex} · BM25`);
    const terms = text.terms.map(x => x.toLowerCase());
    d.keywords.slice(0, 4).forEach(([term, ids]) => {
      const row = el(`kw-row${terms.includes(term) ? ' term' : ''}`, E.kw);
      el('kw-term', row, term);
      el('kw-dots', row, '•'.repeat(ids.length));
    });
    E.vec = el('slot vec'); el('slot-name', E.vec, l.vectorIndex);
    E.gr = el('slot gr'); el('slot-name', E.gr, t('flow.graph'));
    E.links = svg('svg', { class: 'links' }, root);
    E.qline = svg('line', { class: 'qline' }, E.links);
    d.relations.forEach(() => E.rel.push(svg('line', { class: 'rel' }, E.links)));
    d.entities.forEach((e, n) => e.from.forEach(i => E.men.push([n, i, svg('line', { class: 'men' }, E.links)])));
    E.path = svg('polyline', { class: 'path', pathLength: 1 }, E.links);
    d.entities.forEach(e => { const n = el('ent'); el('ent-in', n, e.name); E.ent.push(n); });
    // Documents and their 12 passages.
    text.docs.forEach((name, n) => {
      const doc = el('doc');
      const top = el('doc-top', doc);
      el('doc-kind', top, text.kinds[n]);
      el('doc-name', top, name);
      el('doc-body', doc);
      if (n === 0) { E.scan = el('scan', doc); E.ocr = el('ocr', doc, l.ocr); }
      E.docs.push(doc);
    });
    d.chunks.forEach(c => {
      const tok = el('tok');
      tok.style.setProperty('--topic', TOPIC[c.doc]);
      el('tok-n', tok, `#${c.i + 1}`);
      if (!G.tall) el('tok-p', tok, `${l.page}${c.page}`);
      const sc = el('score', tok);
      el('score-bar', sc);
      const r = RERANK.find(([i]) => i === c.i);
      el('score-v', sc, r ? (d.lang === 'fr' ? r[1].toFixed(2).replace('.', ',') : r[1].toFixed(2)) : '');
      tok._sc = sc;
      E.tok.push(tok);
    });
    E.q = el('q');
    el('q-full', E.q, text.question);
    const qt = el('q-terms', E.q);
    text.terms.forEach(term => el('q-term', qt, term));
    E.qvec = el('chip q-vec', root, l.vector);
    E.rlabel = el('rlabel');
    E.legend = el('legend');
    el('lg lg-m', E.legend, l.meaning); el('lg lg-k', E.legend, l.keywords); el('lg lg-g', E.legend, l.graph);
    E.cut = el('cut');
    el('cut-k', E.cut, l.kept); el('cut-d', E.cut, l.dropped);
    // Callouts: the only places where full sentences appear.
    const callout = (i, note) => {
      const c = el('callout');
      el('co-src', c, `#${i + 1} · ${text.docs[d.chunks[i].doc]} · ${l.page}${d.chunks[i].page}`);
      el('co-text', c, d.chunks[i].text);
      el('co-note', c, note);
      return c;
    };
    E.zoom = callout(1, text.notes[2]);
    E.clause = callout(GRAPH[0], text.notes[8]);
    E.clause.classList.add('graph');
    E.sent = text.answer.filter(([, n]) => n).map(([s]) => el('sent', root, s.replace(/^[,.;]\s*/, '')));
    [1, 2, 3].forEach(n => E.cite.push(el('cite', root, `[${n}]`)));
    built = `${d.lang}|${G.tall}`;
    lastStage = -1;
    lastSig = '';
  }

  function lanesAt(wts) {
    const gap = 4, sum = wts.reduce((a, b) => a + b, 0), area = G.h - G.head - gap * 5;
    let y = G.head + gap;
    return wts.map(wt => { const h = area * wt / sum; const r = { y, h }; y += h + gap; return r; });
  }
  const box = r => ({ x: G.lx + G.pad, y: r.y + G.tag + G.pad * .6, w: G.w - G.lx - 2 * G.pad, h: Math.max(0, r.h - G.tag - G.pad * 1.2) });

  // Where everything sits at the end of stage s, given the lane rectangles R.
  function layout(s, R, d) {
    const C = R.map(box);
    const { tw, th, tall } = G;
    const o = { docs: [], tok: [], cite: [] };
    // Documents lane.
    const c0 = C[0];
    const narrow = s >= 3;
    const dx0 = narrow && tall ? c0.x + 96 : c0.x;
    const gw = ((s === 2 && !tall) ? c0.w * .56 : c0.x + c0.w - dx0) / 3;
    for (let n = 0; n < 3; n++) {
      if (s <= 1) o.docs.push({ x: c0.x + n * gw, y: c0.y, w: gw - 12, h: Math.max(24, Math.min(c0.h, tall ? 110 : 170)), o: s ? 1 : .55 });
      else if (s === 2) o.docs.push({ x: c0.x + n * gw, y: c0.y, w: Math.min(gw - 12, tall ? gw - 8 : 220), h: tall ? 20 : 26, o: 1 });
      else o.docs.push(tall ? { x: dx0 + n * gw, y: R[0].y + 2, w: gw - 6, h: 18, o: .7 } : { x: dx0 + n * gw, y: c0.y + Math.max(0, (c0.h - 24) / 2), w: gw - 14, h: 24, o: .7 });
    }
    // Indexing lane slots.
    const c1 = C[1];
    let kw, vec, gr;
    if (tall) {
      vec = { x: c1.x, y: c1.y, w: c1.w, h: Math.min(c1.h * .5, 2 * (th + 8) + 20) };
      const y0 = vec.y + vec.h + 6, h0 = Math.max(0, c1.y + c1.h - y0);
      kw = { x: c1.x, y: y0, w: c1.w * .37, h: h0 };
      gr = { x: c1.x + c1.w * .4, y: y0, w: c1.w * .6, h: h0 };
    } else {
      kw = { x: c1.x, y: c1.y, w: c1.w * .17, h: c1.h };
      vec = { x: c1.x + c1.w * .19, y: c1.y, w: c1.w * .47, h: c1.h };
      gr = { x: c1.x + c1.w * .68, y: c1.y, w: c1.w * .32, h: c1.h };
    }
    Object.assign(o, { kw, vec, gr });
    const m = tall ? 44 : 60;
    o.ent = d.entities.map(e => ({ x: gr.x + m + (e.x - 690) / 220 * (gr.w - 2 * m), y: gr.y + 26 + (e.y - 215) / 305 * Math.max(0, gr.h - 52) }));
    const grid = i => {
      const col = (i >> 2) * 2 + (i % 2), row = (i % 4) >> 1;
      return { x: vec.x + (col + .5) * vec.w / 6, y: vec.y + 20 + Math.max(0, vec.h - 22) / 2 + (row - .5) * (th + (tall ? 6 : 14)) };
    };
    // Clusters (step 3).
    const cw = c1.w / 3;
    o.cl = [0, 1, 2].map(n => ({ x: c1.x + cw * (n + .5), y: c1.y + 22 + Math.max(0, c1.h - 46) / 2 }));
    // Retrieval lane: question head and the ranked candidate list.
    const c3 = C[3];
    const qc = tall ? { x: c3.x, y: c3.y, w: c3.w, h: 24 } : { x: c3.x, y: c3.y + 4, w: 230, h: 34 };
    const listX = tall ? c3.x : c3.x + 262, listTop = tall ? c3.y + 30 : c3.y;
    // A short lane on phones splits the six-row list into two columns of three.
    const two = tall && (c3.h - 30) / 6 < th + 2;
    const rows = two ? 3 : 6;
    const rowH = Math.max(th + 2, Math.min(tall ? 28 : 38, (c3.h - (tall ? 30 : 0)) / rows));
    o.list = { x: listX, top: listTop, rowH, two };
    const row = (r, dxx = 0) => ({ x: listX + tw / 2 + dxx + (two && r >= 3 ? c3.w / 2 : 0), y: listTop + rowH * ((two ? r % 3 : r) + .5) });
    // Answer lane rows.
    const c4 = C[4];
    const aH = c4.h / 3;
    o.answer = [0, 1, 2].map(j => ({ x: c4.x + 36 + tw + 10, y: c4.y + j * aH, w: c4.w - 36 - tw - 10, h: aH, tx: c4.x + 36 + tw / 2, cx: c4.x + 15, cy: c4.y + (j + .5) * aH }));
    // Passages.
    d.chunks.forEach((c, i) => {
      const k = i % 4, doc = o.docs[c.doc];
      let p;
      if (s <= 1) p = { x: doc.x + doc.w / 2, y: doc.y + Math.min(doc.h, 60) / 2, o: 0, sc: .5 };
      else if (s === 2) p = { x: doc.x + (k % 2) * (tw + 6) + tw / 2, y: doc.y + doc.h + 8 + (k >> 1) * (th + 6) + th / 2, o: 1 };
      else if (s === 3) {
        const cl = o.cl[c.doc];
        p = { x: cl.x + [-1, 1, -.8, .9][k] * (tw / 2 + 6), y: cl.y + [-1, -.55, .75, 1][k] * (th / 2 + 5), o: 1 };
      } else if (s <= 6) p = { ...grid(i), o: 1 };
      else if (s <= 8) {
        const list = s === 7 ? d.hybrid : d.fusion;
        const r = list.indexOf(i);
        p = r >= 0 ? { ...row(r), o: 1 } : { ...grid(i), o: .35 };
      } else if (s === 9) {
        const r = RERANK.findIndex(([j]) => j === i);
        p = r < 0 ? { ...grid(i), o: .35 } : r < 3 ? { ...row(r), o: 1 } : { ...row(r, 14), o: .45 };
      } else {
        const j = d.kept.indexOf(i), r = RERANK.findIndex(([x]) => x === i);
        p = j >= 0 ? { x: o.answer[j].tx, y: o.answer[j].cy, o: 1 } : r >= 0 ? { ...row(r, 14), o: 0 } : { ...grid(i), o: .35 };
      }
      o.tok.push({ sc: 1, ...p });
    });
    // Question token.
    const c2 = C[2];
    const qw = tall ? c2.w : Math.min(c2.w * .62, 560), qh = tall ? 40 : 36;
    const qFull = { x: c2.x, y: c2.y + Math.max(0, (Math.min(c2.h, tall ? 90 : 120) - qh) / 2), w: qw, h: qh, f: 1 };
    if (s === 0) o.q = { ...qFull, o: .6 };
    else if (s < 6) o.q = { ...qFull, x: qFull.x - 40, o: 0 };
    else if (s === 6) o.q = { ...qFull, o: 1 };
    else o.q = { ...qc, o: 1, f: 0 };
    o.qvec = tall ? { x: c2.x, y: qFull.y + qh + 8 } : { x: qFull.x + qw + 14, y: qFull.y + 6 };
    // Citations: faint destination at the lane's right end, then one per answer row.
    [0, 1, 2].forEach(j => {
      o.cite.push(s === 10 ? { x: o.answer[j].cx, y: o.answer[j].cy, o: 1 }
        : { x: G.w - G.pad - (3 - j) * 34 + 14, y: tall ? R[4].y + 10 : R[4].y + R[4].h / 2, o: s === 0 ? .7 : .35 });
    });
    o.C = C;
    return o;
  }

  const place = (n, x, y, w, h) => {
    n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    if (w != null) { n.style.width = `${Math.max(0, w).toFixed(1)}px`; n.style.height = `${Math.max(0, h).toFixed(1)}px`; }
  };
  const op = (n, v) => { n.style.opacity = v.toFixed(3); n.style.visibility = v < .01 ? 'hidden' : ''; };
  const line = (n, a, b) => { n.setAttribute('x1', a.x.toFixed(1)); n.setAttribute('y1', a.y.toFixed(1)); n.setAttribute('x2', b.x.toFixed(1)); n.setAttribute('y2', b.y.toFixed(1)); };
  const mix = (a, b, e) => ({ x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) });

  function setClasses(s, d) {
    root.dataset.s = String(s);
    E.lanes.forEach((n, i) => n.classList.toggle('on', ACTIVE[s] === i));
    E.tok.forEach((n, i) => {
      const inList = (s === 7 && d.hybrid.includes(i)) || (s === 8 && d.fusion.includes(i)) || s === 9 && RERANK.some(([j]) => j === i);
      n.classList.toggle('vecd', s >= 3);
      n.classList.toggle('focus', s === 2 && i === 1);
      n.classList.toggle('m-m', inList && s < 9 && d.dense.includes(i));
      n.classList.toggle('m-k', inList && s < 9 && d.sparseRank.includes(i));
      n.classList.toggle('m-g', s >= 8 && GRAPH.includes(i));
      n.classList.toggle('kept', s >= 9 && d.kept.includes(i));
      n.classList.toggle('drop', s === 9 && inList && !d.kept.includes(i));
    });
    E.ent.forEach((n, e) => n.classList.toggle('lit', s === 8 && PATH.some(p => p.entity === e)));
    E.headS.textContent = s ? `${String(s).padStart(2, '0')} / 10 · ${t(`story.s${s}.title`)}` : t('story.label');
    E.headN.textContent = s === 0 ? t('flow.start') : s === 4 ? t('flow.indexes') : d.text.notes[s];
    E.rlabel.textContent = s === 7 ? fill(d.l.fused, { n: d.hybrid.length }) : s === 8 ? fill(d.l.graphAdds, { g: GRAPH.length, n: d.fusion.length }) : s === 9 ? t('flow.ranks') : '';
  }

  function draw(s, k, d) {
    if (s !== lastStage) { setClasses(s, d); lastStage = s; }
    const ps = Math.max(0, s - 1), W = WEIGHT[G.tall ? 'tall' : 'wide'];
    const lk = s ? ramp(k, 0, .3) : 1;
    const R = lanesAt(W[s].map((v, i) => lerp(W[ps][i], v, lk)));
    const A = layout(ps, R, d), B = layout(s, R, d);
    const { tw, th } = G;
    // Lanes and playhead.
    E.lanes.forEach((n, i) => place(n, 0, R[i].y, G.w, R[i].h));
    const a0 = ACTIVE[ps] < 0 ? ACTIVE[s] : ACTIVE[ps], a1 = ACTIVE[s];
    if (a1 < 0) op(E.ph, 0);
    else {
      const e = s ? ramp(k, 0, .3) : 1;
      place(E.ph, 0, lerp(R[a0].y, R[a1].y, e), G.w, lerp(R[a0].h, R[a1].h, e));
      op(E.ph, ACTIVE[ps] < 0 ? ramp(k, 0, .3) : 1);
      E.phBar.style.transform = `scaleX(${k.toFixed(3)})`;
    }
    // Documents.
    E.docs.forEach((n, i) => {
      const a = A.docs[i], b = B.docs[i], e = ramp(k, .05 + i * .05, .4 + i * .05);
      const enter = s === 1 ? ramp(k, i * .08, .3 + i * .08) : 1;
      place(n, lerp(a.x, b.x, e) - (1 - enter) * 40, lerp(a.y, b.y, e), lerp(a.w, b.w, e), lerp(a.h, b.h, e));
      op(n, lerp(a.o, b.o, e));
      n.classList.toggle('slim', s >= 2);
    });
    const docH = B.docs[0].h;
    E.scan.style.transform = `translateY(${(s === 1 ? ramp(k, .15, .85) : 1) * Math.max(0, docH - 3)}px)`;
    op(E.scan, s === 1 ? 1 - ramp(k, .85, 1) * .8 : 0);
    op(E.ocr, show(1, s, k, .6, .8, 2));
    // Clusters (step 3) and the vector chip.
    E.clusters.forEach((n, i) => { const c = B.cl[i]; const cwid = 2 * tw + (G.tall ? 20 : 36); place(n, c.x - cwid / 2, c.y - th - 32, cwid, 2 * th + 52); op(n, show(3, s, k, .45, .75)); });
    const c1 = B.C[1];
    place(E.vecChip, c1.x, c1.y + c1.h - 22);
    op(E.vecChip, G.tall ? 0 : show(3, s, k, .6, .85));
    // Slots.
    place(E.kw, B.kw.x, B.kw.y, B.kw.w, B.kw.h); op(E.kw, show(4, s, k, 0, .3, 10));
    place(E.vec, B.vec.x, B.vec.y, B.vec.w, B.vec.h); op(E.vec, show(4, s, k, 0, .3, 10));
    place(E.gr, B.gr.x, B.gr.y, B.gr.w, B.gr.h); op(E.gr, show(5, s, k, 0, .3, 10));
    E.kw.classList.toggle('hit', s === 7);
    // Squeezed slots keep their frame and dots but drop labels that would no longer fit.
    E.kw.classList.toggle('tiny', B.kw.h < 90);
    root.classList.toggle('gr-tiny', B.gr.h < 130);
    E.links.setAttribute('width', G.w); E.links.setAttribute('height', G.h);
    // Entities, relations, mentions.
    const ent = B.ent;
    E.ent.forEach((n, i) => { place(n, ent[i].x, ent[i].y); op(n, show(5, s, k, .15, .5, 10)); });
    d.relations.forEach(([a, b], r) => { line(E.rel[r], ent[a], ent[b]); op(E.rel[r], show(5, s, k, .3, .6, 10)); });
    // Passage positions this frame.
    const P = d.chunks.map((c, i) => {
      const a = A.tok[i], b = B.tok[i];
      let e = s === 9 ? ramp(k, .4, .8) : ramp(k, .2 + i * .022, .6 + i * .022);
      if (s === 7) { const r = d.hybrid.indexOf(i); e = ramp(k, .25 + Math.max(0, r) * .06, .6 + Math.max(0, r) * .06); }
      let x = lerp(a.x, b.x, e), y = lerp(a.y, b.y, e), o = lerp(a.o, b.o, b.o < a.o ? ramp(k, 0, .25) : e);
      if (s === 8 && GRAPH.includes(i)) {
        // The clause travels along the graph: to its entity in the graph slot, then down into the list.
        const via = ent[PATH[PATH.length - 2].entity];
        const e1 = ramp(k, .35, .6), e2 = ramp(k, .65, .95);
        const m1 = mix(a, via, e1), m2 = mix(via, b, e2);
        ({ x, y } = e2 > 0 ? m2 : m1);
        o = 1;
      }
      return { x, y, o, sc: lerp(a.sc, b.sc, e) };
    });
    E.tok.forEach((n, i) => {
      const p = P[i];
      n.style.transform = `translate(${(p.x - tw / 2).toFixed(1)}px,${(p.y - th / 2).toFixed(1)}px) scale(${p.sc.toFixed(3)})`;
      op(n, p.o);
      const r = RERANK.find(([j]) => j === i);
      n.style.setProperty('--score', r ? (r[1] * G.bar * ramp(k, .05, .35)).toFixed(1) : 0);
      op(n._sc, r ? show(9, s, k, .05, .3) : 0);
    });
    E.men.forEach(([e, i, ln]) => { line(ln, ent[e], P[i]); op(ln, show(5, s, k, .45, .75)); });
    // Graph path (step 8): retrieved passage -> entities -> the clause.
    const pts = PATH.map(p => ('chunk' in p ? (p.chunk === GRAPH[0] ? B.tok[p.chunk] : P[p.chunk]) : ent[p.entity]));
    E.path.setAttribute('points', pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
    const pd = s === 8 ? ramp(k, 0, .35) : s > 8 ? 1 : 0;
    E.path.setAttribute('stroke-dasharray', `${pd.toFixed(4)} 2`);
    op(E.path, show(8, s, k, 0, .05, 8));
    // Question.
    const qa = A.q, qb = B.q, qe = ramp(k, .15, .6);
    place(E.q, lerp(qa.x, qb.x, qe), lerp(qa.y, qb.y, qe), lerp(qa.w, qb.w, qe), lerp(qa.h, qb.h, qe));
    op(E.q, lerp(qa.o, qb.o, qe));
    const f = lerp(qa.f, qb.f, qe);
    op(E.q.children[0], clamp01(f * 2 - 1)); op(E.q.children[1], clamp01(1 - f * 2));
    place(E.qvec, B.qvec.x, B.qvec.y); op(E.qvec, show(6, s, k, .55, .8));
    const vc = B.vec;
    line(E.qline, { x: B.q.x + 30, y: B.q.y }, { x: vc.x + vc.w / 2, y: vc.y + vc.h - 4 });
    op(E.qline, show(6, s, k, .6, .85));
    // Retrieval labels.
    const c3 = B.C[3], L = B.list;
    if (G.tall) place(E.rlabel, c3.x + 96, R[3].y + 3, c3.w - 96, 16);
    else place(E.rlabel, c3.x, c3.y + 48, 236, 40);
    op(E.rlabel, show(7, s, k, .55, .8, 9));
    place(E.legend, c3.x, c3.y + 96);
    op(E.legend, G.tall ? 0 : show(7, s, k, .55, .8, 8));
    E.legend.lastChild.style.opacity = s >= 8 ? 1 : 0;
    place(E.cut, L.x - 4, L.top + L.rowH * 3, tw + G.bar + 120, 1);
    op(E.cut, L.two ? 0 : show(9, s, k, .75, .95));
    // Callouts.
    const c0 = B.C[0];
    if (G.tall) place(E.zoom, B.C[1].x, B.C[1].y, B.C[1].w, B.C[1].h);
    else place(E.zoom, c0.x + c0.w * .58, c0.y, c0.w * .42, c0.h);
    op(E.zoom, show(2, s, k, .45, .7));
    place(E.clause, B.C[4].x, B.C[4].y, B.C[4].w, B.C[4].h);
    op(E.clause, show(8, s, k, .7, .9));
    E.sent.forEach((n, j) => { const r = B.answer[j]; place(n, r.x, r.y, r.w, r.h); op(n, show(10, s, k, .4 + j * .08, .6 + j * .08)); });
    E.cite.forEach((n, j) => {
      const a = A.cite[j], b = B.cite[j], e = ramp(k, .1 + j * .05, .45 + j * .05);
      place(n, lerp(a.x, b.x, e), lerp(a.y, b.y, e));
      op(n, lerp(a.o, b.o, e));
    });
  }

  return {
    resize(bounds) {
      const w = Math.round(bounds.width), h = Math.round(bounds.height);
      if (!w || !h) return;
      const tallBefore = G?.tall;
      G = geometry(w, h);
      if (tallBefore !== undefined && tallBefore !== G.tall) built = '';
      lastSig = '';
    },
    render(st) {
      last = st;
      if (!G) { const b = host.getBoundingClientRect(); G = geometry(Math.max(1, b.width), Math.max(1, b.height)); }
      if (built !== `${st.lang}|${G.tall}`) build(st.data);
      const s = st.stage, k = s === 0 || st.reduced ? 1 : Math.min(1, st.local);
      const sig = `${s}|${k.toFixed(4)}|${G.w}x${G.h}|${built}`;
      if (sig === lastSig) return;
      lastSig = sig;
      draw(s, k, st.data);
    },
  };
}

const stage = document.querySelector('#story-stage');
initStory(stage, createScene(stage));

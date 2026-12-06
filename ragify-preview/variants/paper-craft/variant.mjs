import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory, GRAPH, PATH, RERANK } from '../../js/story.mjs';

addStrings({
  en: {
    'paper.eyebrow': 'A paper trail for every answer', 'paper.source': 'source passage',
    'paper.stamp': 'TRACEABLE BY DESIGN', 'paper.intro': 'From a page to a passage you can check.',
    'paper.example': 'WORKED EXAMPLE', 'paper.fold': 'UNFOLD → FOLD', 'paper.choices': 'CHOOSE A ROUTE',
    'paper.next': 'YOUR TURN', 'paper.closing': 'Find the passage behind every cited answer.',
    'paper.back': 'Back to top ↑'
  },
  fr: {
    'paper.eyebrow': 'Une trace écrite pour chaque réponse', 'paper.source': 'passage source',
    'paper.stamp': 'TRAÇABLE PAR CONCEPTION', 'paper.intro': 'De la page au passage vérifiable.',
    'paper.example': 'EXEMPLE DÉTAILLÉ', 'paper.fold': 'DÉPLIER → REPLIER', 'paper.choices': 'CHOISIR UN PARCOURS',
    'paper.next': 'À VOUS', 'paper.closing': 'Retrouvez le passage derrière chaque réponse citée.',
    'paper.back': 'Retour en haut ↑'
  }
});

document.documentElement.lang = getLang();
applyI18n();
document.querySelectorAll('[data-lang-switch]').forEach(mountLangSwitch);
document.querySelectorAll('[data-logo]').forEach(mountLogo);
const title = () => { document.title = `RAGIFY — ${t('hero.title')}`; };
title();
document.addEventListener('langchange', title);

const copy = {
  en: {
    documents: 'THREE DOCUMENTS', extracted: 'Text extracted · scanned pages use OCR',
    boundaries: 'Four passages per document · no overlap', passage: 'PASSAGE',
    topic: 'SAME TOPIC, NEARBY', vector: 'VECTOR', indexes: 'TWO INDEXES',
    semantic: 'Meaning · Neo4j vector index', lexical: 'Terms · BM25 index',
    linked: 'FACT → SOURCE', question: 'QUESTION VECTOR',
    nearest: 'NEAREST BY MEANING', keywords: 'KEYWORD MATCHES', fused: 'RANK FUSION',
    graph: 'GRAPH PATH', clause: 'FOUND THROUGH THE GRAPH',
    rerank: 'EXAMPLE RERANKER SCORES', kept: 'KEEP 3', dropped: 'DROP',
    answer: 'CITED ANSWER', sources: 'THE THREE SOURCE PASSAGES',
    page: 'p.',
  },
  fr: {
    documents: 'TROIS DOCUMENTS', extracted: 'Texte extrait · OCR pour les pages scannées',
    boundaries: 'Quatre passages par document · sans chevauchement', passage: 'PASSAGE',
    topic: 'MÊME SUJET, POINTS PROCHES', vector: 'VECTEUR', indexes: 'DEUX INDEX',
    semantic: 'Sens · index vectoriel Neo4j', lexical: 'Termes · index BM25',
    linked: 'FAIT → SOURCE', question: 'QUESTION VECTORISÉE',
    nearest: 'PLUS PROCHES PAR LE SENS', keywords: 'MOTS-CLÉS COMMUNS', fused: 'FUSION DES RANGS',
    graph: 'CHEMIN DU GRAPHE', clause: 'TROUVÉ PAR LE GRAPHE',
    rerank: 'SCORES DU RECLASSEUR DANS CET EXEMPLE', kept: 'GARDER 3', dropped: 'ÉCARTER',
    answer: 'RÉPONSE CITÉE', sources: 'LES TROIS PASSAGES SOURCES',
    page: 'p.',
  }
};
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

/* ---------- Scene: one sheet of paper, twelve persistent slips ----------
   Every slip is a DOM object that lives for the whole story. Each stage gives it a pose
   (position, width, hinge angle, fold, open); the frame mixes the previous pose into the
   current one by `local`, so scrolling scrubs the folds both ways. */

const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a, b, t) => a + (b - a) * t;
const ease = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const seg = (t, a, b) => ease(clamp((t - a) / (b - a)));
const tag = i => `#${i + 1}`;
const at = (x, y, w, more = {}) => ({ x, y, w, ang: 0, lab: 1, fold: 0, open: 0, op: 1, s: 1, ay: .5, z: 2, lift: 0, ...more });
const NUM = ['x', 'y', 'w', 'ang', 'lab', 'fold', 'open', 'op', 's', 'ay', 'lift'];
const blend = (a, b, t) => {
  const out = { z: t < .5 ? a.z : b.z };
  NUM.forEach(k => { out[k] = mix(a[k], b[k], t); });
  return out;
};

const box = { W: 860, H: 640 };
const small = () => box.W < 560;
const dims = () => (small() ? { head: 24, body: 20, gap: 6, pad: 10, top: 34 } : { head: 28, body: 24, gap: 8, pad: 26, top: 54 });
const px = v => `${Math.round(v)}px`;

/* Geometry shared by poses and overlays. */
function geo() {
  const { W, H } = box;
  const d = dims();
  const m = small();
  const colW = (W - 2 * d.pad) / 3;
  const sheetW = Math.min(colW - (m ? 8 : 34), 230);
  const ph = d.head + d.body;
  const sheetTop = m ? 102 : Math.max(150, H * .24);
  // Topic piles: three 2x2 groups (step 3), and the same groups lower down (steps 6-7).
  const pile = m ? { sw: 76, dx: 82, dy: d.head + 6 } : { sw: 118, dx: 128, dy: d.head + 8 };
  const topics3 = m ? [[.3, .3], [.7, .54], [.3, .79]] : [[.27, .34], [.7, .52], [.3, .77]];
  const topics6 = m ? [[.3, .5], [.7, .68], [.3, .86]] : [[.19, .74], [.5, .74], [.81, .74]];
  const pile6 = m ? pile : { sw: 106, dx: 116, dy: d.head + 8 };
  const row = { y: m ? 186 : H * .37, sw: m ? 96 : 118, dx: m ? 104 : 134 };
  return { W, H, m, d, colW, sheetW, ph, sheetTop, pile, pile6, topics3, topics6, row,
    colX: n => d.pad + colW * (n + .5) };
}

const stackPose = (i, g) => at(g.d.pad + 44 + (i % 6) * 3, g.H - 18 - (i % 6) * 3, 84, { lab: 0, fold: 1, op: .55, s: .9, z: 1 });
const ENTITY_ORDER = [2, 1, 11, 4, 5, 6];
const entityXY = (e, g) => [g.W * ((g.m ? .5 : .47) + (e.x - 690) / 220 * (g.m ? .36 : .42)), g.H * (.27 + (e.y - 215) / 305 * .56)];

// A folded sheet: its four panels hinge alternately like an accordion (projected height ph·cos a).
function sheetPanel(i, g, angles, gaps) {
  const doc = Math.floor(i / 4);
  const k = i % 4;
  let y = g.sheetTop;
  for (let j = 0; j < k; j++) y += g.ph * Math.cos(angles[j] * Math.PI / 180) + gaps[j];
  y += g.ph * Math.cos(angles[k] * Math.PI / 180) / 2;
  const a = angles[k];
  return at(g.colX(doc), y, g.sheetW, { ang: k % 2 ? -a : a, lab: 0, z: 2 });
}
const folded = (i, g, a) => sheetPanel(i, g, [a, a, a, a], [0, 0, 0, 0]);

function topicPose(i, g, centres, pile, more) {
  const doc = Math.floor(i / 4);
  const k = i % 4;
  const [cx, cy] = centres[doc];
  return at(g.W * cx + (k % 2 - .5) * pile.dx, g.H * cy + (Math.floor(k / 2) - .5) * pile.dy, pile.sw, { fold: 1, ...more });
}
// Ranked candidates in a row; on phones the five wrap to three over two.
const rowPose = (rank, g, more) => (g.m
  ? at(g.W / 2 + (rank < 3 ? rank - 1 : rank - 3.5) * g.row.dx, g.row.y + (rank < 3 ? 0 : 32), g.row.sw, { fold: 1, ...more })
  : at(g.W / 2 + (rank - 2) * g.row.dx, g.row.y, g.row.sw, { fold: 1, ...more }));

// The finished pose of passage i at a stage. Stages with `mid` play in two beats.
function pose(stage, i, data) {
  const g = geo();
  switch (stage) {
    case 0: return folded(i, g, 76);
    case 1: return folded(i, g, FOLD);
    case 2: return unfold(i, g, 1);
    case 3: return topicPose(i, g, g.topics3, g.pile);
    case 4: {
      if (g.m) {
        const cw = (g.W - 2 * g.d.pad - 20) / 4;
        return at(g.d.pad + 10 + cw * (i % 4 + .5), 98 + Math.floor(i / 4) * 34, cw - 8, { fold: 1 });
      }
      const fw = g.W / 2 - 14 - g.d.pad;
      const cw = (fw - 36) / 4;
      return at(g.d.pad + 18 + cw * (i % 4 + .5), g.H * .25 + 74 + Math.floor(i / 4) * 50, cw - 10, { fold: 1 });
    }
    case 5: {
      const j = ENTITY_ORDER.indexOf(i);
      if (j < 0) return stackPose(i, g);
      return at(g.W * (g.m ? .15 : .15), g.H * (g.m ? .2 : .22) + j * g.H * (g.m ? .125 : .118), g.m ? 92 : 134, { fold: 1 });
    }
    case 6: return topicPose(i, g, g.topics6, g.pile6);
    case 7: {
      const rank = data.hybrid.indexOf(i);
      return rank < 0 ? topicPose(i, g, g.topics6, g.pile6, { op: .42 }) : rowPose(rank, g);
    }
    case 8: {
      if (i === GRAPH[0]) return at(g.W / 2, g.m ? g.H * .78 : g.H * .74, g.W * (g.m ? .92 : .66), { fold: 1, open: 1, z: 5 });
      const rank = data.hybrid.indexOf(i);
      return rank < 0 ? stackPose(i, g) : rowPose(rank, g);
    }
    case 9: {
      const n = RERANK.findIndex(([chunk]) => chunk === i);
      if (n < 0) return stackPose(i, g);
      const y = g.H * (g.m ? .2 : .19) + n * g.H * (g.m ? .118 : .108);
      const kept = n < data.kept.length;
      return at(g.W * (g.m ? .38 : .4), y, g.W * (g.m ? .64 : .42), { fold: 1, ...(kept ? {} : { x: g.W * (g.m ? .38 : .4) + 26, ang: 38, op: .62, s: .94 }) });
    }
    default: {
      const n = data.kept.indexOf(i);
      if (n < 0) return stackPose(i, g);
      if (g.m) return at(g.W / 2, g.H * .44 + n * g.H * .185, g.W - 2 * g.d.pad, { fold: 1, open: 1, ay: 0, z: 5 });
      const cw = (g.W - 2 * g.d.pad - 32) / 3;
      return at(g.d.pad + cw / 2 + n * (cw + 16), g.H * .43, cw, { fold: 1, open: 1, ay: 0, z: 5 });
    }
  }
}

// Mid beats: what the slip does first, before travelling to the stage's finished pose.
function midPose(stage, i, data) {
  const g = geo();
  if (stage === 3) return { ...unfold(i, g, 1), fold: 1, lab: 1 }; // fold to half height in place
  if (stage === 7) {
    const prev = pose(6, i, data);
    return data.hybrid.includes(i) ? { ...prev, y: prev.y - 18, s: 1.06, lift: 1, z: 3 } : { ...prev, op: .42 };
  }
  if (stage === 8 && i === GRAPH[0]) { // travels along the graph path before opening
    return at(chainX(g, 2), pathY(g) + (g.m ? 38 : 58), g.m ? 92 : 134, { fold: 1, z: 5 });
  }
  if (stage === 9) {
    const end = pose(9, i, data);
    return RERANK.some(([chunk]) => chunk === i) ? { ...end, x: g.W * (g.m ? .38 : .4), ang: 0, op: 1, s: 1 } : end;
  }
  return null;
}

// Step 2, live: the PDF unfolds panel by panel, then the contract, then the handbook.
function unfold(i, g, local) {
  const doc = Math.floor(i / 4);
  const start = [0, .3, .45][doc];
  const u = [0, 1, 2, 3].map(k => seg(local, start + k * .06, start + k * .06 + .18));
  const p = sheetPanel(i, g, u.map(v => FOLD * (1 - v)), u.map(v => g.d.gap * v));
  p.lab = seg(u[i % 4], .55, 1);
  return p;
}

const FOLD = 56; // step 1: how far the sheets are still folded, in degrees
const pathY = g => (g.m ? g.H * .54 : g.H * .52);
const chainX = (g, n) => g.W * (g.m ? .2 + n * .3 : .28 + n * .22);

/* ---------- Overlays: the props around the slips, rebuilt when the stage changes ---------- */

const el = (cls, style, html = '') => `<div class="${cls}" style="${style}">${html}</div>`;
const pos = (x, y, extra = '') => `left:${px(x)};top:${px(y)};${extra}`;
const line = (x1, y1, x2, y2, cls = '') => `<line class="${cls}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
const svg = (g, body) => `<svg class="threads" viewBox="0 0 ${Math.round(g.W)} ${Math.round(g.H)}" aria-hidden="true">${body}</svg>`;

function overlays(stage, data, c) {
  const g = geo();
  const d = data.chunks;
  const head = text => `<div class="scene-label">${escape(text)}</div>`;
  let under = '';
  let over = '';
  const docTags = () => data.text.docs.map((name, n) => el('doc-tag', pos(g.colX(n), g.sheetTop - 6, `width:${px(g.sheetW)}`),
    `<span>0${n + 1} · ${escape(data.text.kinds[n])}</span><strong>${escape(name)}</strong>`)).join('');
  switch (stage) {
    case 0:
    case 1:
      over = head(c.documents) + docTags() + (stage === 1 ? el('stage-note', '', escape(c.extracted)) : '');
      break;
    case 2: {
      const y = g.sheetTop + 4 * g.ph + 3 * g.d.gap + (g.m ? 16 : 30);
      over = head(c.boundaries) + docTags() + el('callout reveal-late', pos(g.d.pad + (g.m ? 0 : g.colW * .1), y, `right:${px(g.d.pad + (g.m ? 0 : g.colW * .1))}`),
        `<b>${tag(1)} · ${escape(c.page)}${d[1].page} · ${escape(data.text.notes[2])}</b><p>${escape(d[1].text)}</p>`);
      break;
    }
    case 3:
      under = g.topics3.map(([cx, cy], n) => el('topic-ring', pos(g.W * cx, g.H * cy, `width:${px(g.pile.dx + g.pile.sw + 26)};height:${px(g.pile.dy * 2 + 30)}`))
        + el('topic-name', pos(g.W * cx, g.H * cy - g.pile.dy - 22), escape(data.clusters[n].name))).join('');
      over = head(c.topic) + el('vector-ticket reveal-late', '', `<b>${escape(c.vector)} ${tag(2)}</b><span>${escape(data.l.vector)}</span><small>${escape(data.l.numbers)}</small>`);
      break;
    case 4: {
      const folder = (x, y, w, h, label, cls) => el(`folder ${cls}`, pos(x, y, `width:${px(w)};height:${px(h)}`), `<span class="folder-tab">${escape(label)}</span>`);
      const terms = data.keywords.slice(0, 3).map(([term, ids]) => `<li><b>${escape(term)}</b><span>${ids.map(tag).join(' ')}</span></li>`).join('');
      if (g.m) {
        under = folder(g.d.pad, 62, g.W - 2 * g.d.pad, 162, c.semantic, 'vector') + folder(g.d.pad, 262, g.W - 2 * g.d.pad, g.H - 280, c.lexical, 'keyword');
        over = el('pocket', pos(g.d.pad, 196, `width:${px(g.W - 2 * g.d.pad)}`)) + el('term-card', pos(g.d.pad + 14, 300, `right:${px(g.d.pad + 14)}`), `<ul>${terms}</ul>`);
      } else {
        const fw = g.W / 2 - 14 - g.d.pad;
        under = folder(g.d.pad, g.H * .25, fw, g.H * .62, c.semantic, 'vector') + folder(g.W / 2 + 14, g.H * .25, fw, g.H * .62, c.lexical, 'keyword');
        over = el('pocket', pos(g.d.pad, g.H * .25 + 74 + 2 * 50 + 30, `width:${px(fw)}`)) + el('term-card', pos(g.W / 2 + 40, g.H * .25 + 64, `width:${px(fw - 52)}`), `<ul>${terms}</ul>`);
      }
      over = head(c.indexes) + over;
      break;
    }
    case 5: {
      const pts = data.entities.map(e => entityXY(e, g));
      const slipEdge = i => { const p = pose(5, i, data); return [p.x + p.w / 2, p.y]; };
      let body = data.relations.map(([a, b]) => line(...pts[a], ...pts[b], 'rel')).join('');
      data.entities.forEach((e, n) => e.from.forEach(i => { body += line(...slipEdge(i), ...pts[n], 'crease'); }));
      under = svg(g, body);
      over = head(c.linked) + data.entities.map((e, n) => el('entity', pos(...pts[n]), escape(e.name))).join('')
        + data.relations.map(([a, b, rel]) => el('relation', pos((pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2), escape(rel))).join('');
      break;
    }
    case 6: {
      const [cx, cy] = g.topics6[0];
      const pin = [g.W * cx, g.H * cy - g.pile6.dy - (g.m ? 24 : 34)];
      const sheetBottom = g.m ? 170 : g.H * .44;
      under = svg(g, line(g.W / 2, sheetBottom, pin[0], pin[1], 'crease'));
      over = head(c.question) + el('question-sheet', pos(g.W / 2, g.m ? 40 : g.d.top + 6, `width:${px(g.m ? g.W - 2 * g.d.pad : g.W * .7)}`),
        `<div class="q-panel">${escape(data.l.question).toUpperCase()}</div><div class="q-panel q-fold one"><strong>${escape(data.text.question)}</strong></div><div class="q-panel q-fold two"><span>${escape(data.l.vector)}</span></div>`)
        + el('q-pin', pos(...pin), escape(data.l.question));
      break;
    }
    case 7:
    case 8: {
      const strip = el('question-strip', pos(g.W / 2, g.m ? 38 : g.d.top + 4, `width:${px(g.m ? g.W - 2 * g.d.pad : g.W * .8)}`), escape(data.text.question));
      if (stage === 7) {
        const lanes = el('lanes', pos(g.W / 2, g.m ? 92 : g.H * .2, `width:${px(g.m ? g.W - 2 * g.d.pad : g.W * .8)}`),
          `<span>${escape(c.nearest)} · ${data.dense.map(tag).join(' ')}</span><span class="kw">${escape(c.keywords)} · ${data.sparseRank.map(tag).join(' ')}</span>`);
        over = head(c.fused) + strip + lanes;
      } else {
        const y = pathY(g);
        const chain = PATH.filter(step => 'entity' in step).map(step => data.entities[step.entity]);
        const xs = chain.map((_, n) => chainX(g, n));
        const from = rowPose(data.hybrid.indexOf(PATH[0].chunk), g);
        const to = pose(8, GRAPH[0], data);
        let body = line(from.x, from.y + g.d.head / 2, xs[0], y, 'crease');
        xs.slice(1).forEach((x, n) => { body += line(xs[n], y, x, y, 'rel'); });
        body += line(xs[xs.length - 1], y, to.x, to.y - 30, 'crease');
        under = svg(g, body);
        over = head(c.graph) + strip + chain.map((e, n) => el('entity', pos(xs[n], y), escape(e.name))).join('');
      }
      break;
    }
    case 9: {
      const top = g.H * (g.m ? .2 : .19);
      const step = g.H * (g.m ? .118 : .108);
      const x = g.W * (g.m ? .86 : .8);
      under = el('rank-rule', pos(g.d.pad, top + 2.5 * step, `right:${px(g.d.pad)}`));
      over = head(c.rerank) + el('stamp keep', pos(x, top + step), escape(c.kept)) + el('stamp drop', pos(x, top + 4 * step), escape(c.dropped));
      break;
    }
    case 10: {
      const sentences = data.text.answer.map(([part, cite]) => `${escape(part)}${cite ? `<b>[${cite}]</b>` : ''}`).join('');
      over = head(c.answer) + el('answer-sheet', pos(g.d.pad, g.m ? 34 : g.d.top + 4, `right:${px(g.d.pad)}`), `<strong>${escape(data.text.question)}</strong><p>${sentences}</p>`);
      break;
    }
    default: break;
  }
  return { under, over };
}

/* ---------- Mounting and the frame ---------- */

const stageEl = document.querySelector('#story-stage');
let built = '';
let shownStage = -1;
let slips = [];
let layers;

function build(data, c) {
  stageEl.innerHTML = `<div class="craft-board"><div class="layer under"></div><div class="slip-field">${data.chunks.map(chunk =>
    `<div class="slip" data-topic="${chunk.doc}"><div class="slip-head"><b>${tag(chunk.i)}</b><span>${escape(c.page)}${chunk.page}</span><em class="slip-badge"></em></div><div class="slip-lines"><i></i><i></i></div><div class="slip-text"><p>${escape(chunk.text)}</p></div></div>`).join('')}</div><div class="layer over"></div></div>`;
  slips = [...stageEl.querySelectorAll('.slip')];
  layers = { under: stageEl.querySelector('.layer.under'), over: stageEl.querySelector('.layer.over') };
}

function dressStage(stage, data, c, lang) {
  const { under, over } = overlays(stage, data, c);
  layers.under.innerHTML = under;
  layers.over.innerHTML = over;
  stageEl.dataset.scene = stage;
  const score = v => (lang === 'fr' ? v.toFixed(2).replace('.', ',') : v.toFixed(2));
  slips.forEach((slip, i) => {
    const rank = RERANK.find(([chunk]) => chunk === i);
    const cite = data.kept.indexOf(i);
    const hybrid = data.hybrid.indexOf(i);
    let badge = '';
    if ((stage === 7 || stage === 8) && hybrid >= 0) badge = String(hybrid + 1);
    if (stage === 8 && i === GRAPH[0]) badge = c.clause;
    if (stage === 9 && rank) badge = score(rank[1]);
    if (stage === 10 && cite >= 0) badge = `[${cite + 1}]`;
    slip.querySelector('.slip-badge').textContent = badge;
    slip.classList.toggle('dropped', Boolean(stage === 9 && rank && cite < 0));
    slip.classList.toggle('cited', stage === 10 && cite >= 0);
    slip.classList.toggle('graph', stage === 8 && i === GRAPH[0]);
  });
}

initStory(stageEl, {
  resize: bounds => {
    if (bounds.width > 0 && bounds.height > 0) { box.W = bounds.width; box.H = bounds.height; }
    shownStage = -1; // overlays are laid out in pixels: rebuild them at the new size
  },
  render: ({ stage, local, lang, data, reduced }) => {
    const c = copy[lang];
    if (built !== lang) { build(data, c); built = lang; shownStage = -1; }
    if (stage !== shownStage) { dressStage(stage, data, c, lang); shownStage = stage; }
    const t = reduced ? 1 : clamp(local);
    stageEl.style.setProperty('--reveal', t.toFixed(3));
    const g = geo();
    slips.forEach((slip, i) => {
      let p;
      if (stage === 2) p = unfold(i, g, t);
      else {
        const from = pose(Math.max(0, stage - 1), i, data);
        const to = pose(stage, i, data);
        const mid = stage ? midPose(stage, i, data) : null;
        p = !mid ? blend(from, to, ease(t)) : t < .5 ? blend(from, mid, ease(t * 2)) : blend(mid, to, ease(t * 2 - 1));
      }
      const shade = Math.abs(p.ang) / 90 * (p.ang < 0 ? .42 : .14);
      slip.style.width = px(p.w);
      slip.style.opacity = p.op.toFixed(3);
      slip.style.zIndex = String(p.z);
      slip.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, ${(-p.ay * 100).toFixed(1)}%) rotateX(${p.ang.toFixed(1)}deg) scale(${p.s.toFixed(3)})`;
      slip.style.setProperty('--fold', p.fold.toFixed(3));
      slip.style.setProperty('--open', p.open.toFixed(3));
      slip.style.setProperty('--lab', p.lab.toFixed(3));
      slip.style.setProperty('--lift', p.lift.toFixed(3));
      slip.style.setProperty('--shade', shade.toFixed(3));
    });
  },
});

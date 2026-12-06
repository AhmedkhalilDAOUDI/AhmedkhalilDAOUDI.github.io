// Landing scroll story: one worked example of the whole RAG pipeline, drawn on a 2D canvas.
// Every frame is a function of story progress, so each step shows exactly what its caption says.
// The same story runs from the scroll position, or full screen from the keyboard (presentation mode).
import { typeColor } from './graph.mjs';
import { addStrings, getLang } from './i18n.mjs';

export const W = 1000;
export const H = 700;
export const INTRO = .05;
export const SPAN = .095;
export const STAGE_COUNT = 10;
export const stageAt = p => (p < INTRO ? 0 : Math.min(STAGE_COUNT, 1 + Math.floor((p - INTRO) / SPAN)));
export const stageStart = stage => INTRO + (stage - 1) * SPAN;
// How far the given stage has played at progress p, 0..1 (stage 0 is the intro).
export const stageProgress = (p, stage) => (stage ? Math.max(0, Math.min(1, (p - stageStart(stage)) / SPAN)) : Math.max(0, Math.min(1, p / INTRO)));

const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const seg = (t, a, b) => smooth(clamp01((t - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* ---------- The worked example (same geometry in both languages) ---------- */

const POS = [[190, 260], [250, 300], [215, 345], [330, 215], [400, 400], [455, 385], [470, 460], [410, 480],
  [150, 500], [215, 470], [175, 560], [250, 545]];
const PAGES = [1, 2, 2, 3, 1, 2, 4, 6, 1, 2, 3, 5];
const DOC_X = [50, 370, 690];
const DOC_W = 260;
const TOPIC = ['#f0643f', '#7b5cff', '#0f9f94'];
const TOPIC_TINT = ['rgba(240,100,63,.09)', 'rgba(123,92,255,.09)', 'rgba(15,159,148,.09)'];
const ENTITY_GEO = [
  { type: 'LOCATION', x: 690, y: 215, from: [1, 11] },
  { type: 'ORGANIZATION', x: 800, y: 320, from: [1, 4] },
  { type: 'PRODUCT', x: 910, y: 215, from: [1, 2] },
  { type: 'ORGANIZATION', x: 730, y: 450, from: [4, 5] },
  { type: 'CONCEPT', x: 890, y: 520, from: [6] },
];
const RELATION_GEO = [[1, 0], [1, 2], [3, 1], [4, 3]];
export const QUERY = { x: 265, y: 330 };
export const RADIUS = 108;
// Graph expansion: from a retrieved passage, through entities, to a passage no search found.
export const PATH = [{ chunk: 1 }, { entity: 1 }, { entity: 3 }, { entity: 4 }, { chunk: 6 }];
export const GRAPH = [6];
// shortcut: illustrative reranker scores for the example, not model output.
export const RERANK = [[1, .95], [5, .87], [6, .74], [2, .58], [0, .36], [11, .11]];

const TEXT = {
  en: {
    docs: ['Q3 operations report.pdf', 'Supplier contract.docx', 'Team handbook.md'],
    kinds: ['PDF', 'DOCX', 'MD'],
    chunks: [
      'Q3 summary: on-time delivery fell to 81% in September, the lowest this year.',
      'Lisbon deliveries were delayed by 9 days after the Porto warehouse switched to RouteOne.',
      'RouteOne re-planned every route overnight; drivers had no training on the new system.',
      'Fuel costs rose 4% on the previous quarter, mostly on long-haul routes.',
      'Nortrans supplies pallets to the Porto warehouse every Monday morning.',
      'In September, Nortrans missed two shipments because of a strike.',
      'Clause 7: late shipments get a 5-day grace period before penalties apply.',
      'The contract renews each January unless cancelled in writing.',
      'Annual leave must be requested at least two weeks in advance.',
      'Any new system needs a half-day training session before go-live.',
      'Remote work is allowed up to two days per week.',
      'Safety briefings take place every Monday at the Lisbon depot.',
    ],
    clusters: ['Deliveries', 'Supplier contracts', 'People and policies'],
    question: 'Why were Lisbon deliveries delayed in September?',
    terms: ['Lisbon', 'delayed', 'September'],
    entities: ['Lisbon', 'Porto warehouse', 'RouteOne', 'Nortrans', 'Clause 7'],
    types: { LOCATION: 'place', ORGANIZATION: 'organisation', PRODUCT: 'product', CONCEPT: 'concept' },
    relations: ['delivers to', 'uses', 'supplies', 'covers'],
    keywords: ['lisbon', 'september', 'delayed', 'routeone', 'nortrans', 'shipments', 'training'],
    answer: [
      ['Lisbon deliveries slipped 9 days after the Porto warehouse switched to RouteOne', 1],
      [', and Nortrans missed two shipments in September', 2],
      ['. Clause 7 gives Nortrans a 5-day grace period before penalties apply', 3],
      ['.', 0],
    ],
    l: {
      yourDocs: 'Your documents', scan: 'scan', ocr: 'OCR', vectorIndex: 'Vector index', keywordIndex: 'Keyword index',
      question: 'question', nearest: 'nearest in meaning', fused: 'Merged by rank fusion: {n} candidates',
      graphAdds: 'Graph adds {g}: {n} candidates', meaning: 'meaning', keywords: 'keywords', graph: 'graph',
      kept: 'kept', dropped: 'dropped', vector: '[0.12, −0.48, 0.91, …]', numbers: '2,048 numbers',
      passageIn: '{tag} in {doc}: {text}', entityTip: '{name} ({type}), stated in {from}', and: ' and ',
      queryTip: 'Your question as a vector: “{q}”', page: 'p.',
    },
    notes: {
      1: 'Scanned page, read with OCR',
      2: 'One passage, with its page',
      3: 'Same topic, close together',
      4: 'Each point linked to its nearest neighbours',
      5: 'Dashed line: the passage that states it',
      6: 'Your question becomes a point in the same space',
      7: 'Underlined: the keywords searched',
      8: 'Found only through the graph',
      9: 'Score given by the reranking model',
      10: 'Each citation points to its source',
    },
  },
  fr: {
    docs: ['Rapport opérations T3.pdf', 'Contrat fournisseur.docx', 'Manuel équipe.md'],
    kinds: ['PDF', 'DOCX', 'MD'],
    chunks: [
      'Synthèse T3 : la ponctualité des livraisons est tombée à 81 % en septembre, le plus bas de l’année.',
      'Les livraisons à Lisbonne ont été retardées de 9 jours après le passage de l’entrepôt de Porto à RouteOne.',
      'RouteOne a replanifié toutes les tournées en une nuit ; les chauffeurs n’ont reçu aucune formation.',
      'Le coût du carburant a augmenté de 4 % sur le trimestre, surtout sur les longues distances.',
      'Nortrans livre des palettes à l’entrepôt de Porto chaque lundi matin.',
      'En septembre, Nortrans a manqué deux expéditions à cause d’une grève.',
      'Clause 7 : les expéditions en retard bénéficient d’un délai de grâce de 5 jours avant pénalités.',
      'Le contrat est renouvelé chaque janvier, sauf résiliation écrite.',
      'Les congés annuels doivent être demandés au moins deux semaines à l’avance.',
      'Tout nouveau système exige une demi-journée de formation avant sa mise en service.',
      'Le télétravail est autorisé jusqu’à deux jours par semaine.',
      'Les briefings sécurité ont lieu chaque lundi au dépôt de Lisbonne.',
    ],
    clusters: ['Livraisons', 'Contrats fournisseurs', 'Personnel et règles'],
    question: 'Pourquoi les livraisons à Lisbonne ont-elles été retardées en septembre ?',
    terms: ['Lisbonne', 'retardées', 'septembre'],
    entities: ['Lisbonne', 'Entrepôt de Porto', 'RouteOne', 'Nortrans', 'Clause 7'],
    types: { LOCATION: 'lieu', ORGANIZATION: 'organisation', PRODUCT: 'produit', CONCEPT: 'concept' },
    relations: ['livre', 'utilise', 'approvisionne', 'couvre'],
    keywords: ['lisbonne', 'septembre', 'retardées', 'routeone', 'nortrans', 'expéditions', 'formation'],
    answer: [
      ['Les livraisons à Lisbonne ont pris 9 jours de retard après le passage de l’entrepôt de Porto à RouteOne', 1],
      [', et Nortrans a manqué deux expéditions en septembre', 2],
      ['. La clause 7 accorde à Nortrans un délai de grâce de 5 jours avant pénalités', 3],
      ['.', 0],
    ],
    l: {
      yourDocs: 'Vos documents', scan: 'lecture', ocr: 'OCR', vectorIndex: 'Index vectoriel', keywordIndex: 'Index lexical',
      question: 'question', nearest: 'les plus proches par le sens', fused: 'Fusion des rangs : {n} candidats',
      graphAdds: 'Le graphe en ajoute {g} : {n} candidats', meaning: 'sens', keywords: 'mots-clés', graph: 'graphe',
      kept: 'gardés', dropped: 'écartés', vector: '[0,12 ; −0,48 ; 0,91 ; …]', numbers: '2 048 nombres',
      passageIn: '{tag} dans {doc} : {text}', entityTip: '{name} ({type}), mentionné dans {from}', and: ' et ',
      queryTip: 'Votre question sous forme de vecteur : « {q} »', page: 'p.',
    },
    notes: {
      1: 'Page scannée, lue par OCR',
      2: 'Un passage, avec sa page',
      3: 'Même sujet, points proches',
      4: 'Chaque point relié à ses plus proches voisins',
      5: 'Pointillé : le passage qui énonce le fait',
      6: 'Votre question devient un point du même espace',
      7: 'Souligné : les mots-clés recherchés',
      8: 'Trouvé uniquement grâce au graphe',
      9: 'Score donné par le modèle de reclassement',
      10: 'Chaque citation renvoie à sa source',
    },
  },
};

export function rrf(...rankings) {
  const score = new Map();
  rankings.forEach(ranking => ranking.forEach((id, rank) => score.set(id, (score.get(id) || 0) + 1 / (61 + rank))));
  return [...score.keys()].sort((a, b) => score.get(b) - score.get(a) || a - b);
}

function build(lang) {
  const text = TEXT[lang];
  const chunks = text.chunks.map((value, i) => ({ i, doc: Math.floor(i / 4), k: i % 4, text: value, page: PAGES[i], x: POS[i][0], y: POS[i][1] }));
  const containing = term => chunks.filter(c => c.text.toLowerCase().includes(term.toLowerCase())).map(c => c.i);
  // Dense search: passages within RADIUS of the question in the vector space, nearest first.
  const dense = chunks.filter(c => dist(c, QUERY) <= RADIUS).sort((a, b) => dist(a, QUERY) - dist(b, QUERY)).map(c => c.i);
  // Keyword search: passages containing the question's terms, most terms first.
  const sparse = Object.fromEntries(text.terms.map(term => [term, containing(term)]));
  const hitsOf = i => text.terms.filter(term => sparse[term].includes(i)).length;
  const sparseRank = chunks.map(c => c.i).filter(hitsOf).sort((a, b) => hitsOf(b) - hitsOf(a) || a - b);
  const hybrid = rrf(dense, sparseRank);
  return {
    lang, text, l: text.l, chunks, dense, sparse, sparseRank, hybrid,
    fusion: [...hybrid, ...GRAPH],
    kept: RERANK.slice(0, 3).map(([i]) => i),
    entities: ENTITY_GEO.map((geo, e) => ({ ...geo, name: text.entities[e] })),
    relations: RELATION_GEO.map(([a, b], r) => [a, b, text.relations[r]]),
    keywords: text.keywords.map(term => [term, containing(term)]),
    clusters: text.clusters.map((name, n) => ({ name, members: [0, 1, 2, 3].map(k => n * 4 + k) })),
  };
}
const EXAMPLES = { en: build('en'), fr: build('fr') };
export const example = lang => EXAMPLES[lang] || EXAMPLES.en;

// Each passage's two nearest neighbours: the links of the vector index.
const INDEX_EDGES = (() => {
  const points = POS.map(([x, y], i) => ({ i, x, y }));
  const pairs = new Set();
  points.forEach(a => points.filter(b => b !== a).sort((b, c) => dist(a, b) - dist(a, c)).slice(0, 2)
    .forEach(b => pairs.add([Math.min(a.i, b.i), Math.max(a.i, b.i)].join(':'))));
  return [...pairs].map(pair => pair.split(':').map(Number));
})();

// Deterministic pseudo-random vector components in [-1, 1], one list per passage.
const vector = (seed, n) => Array.from({ length: n }, (_, j) => Math.sin(seed * 12.9898 + j * 78.233) * .5
  + Math.sin(seed * 3.1 + j * 1.7) * .5);

const COLORS = {
  paper: '#f5f7fb', surface: '#ffffff', ink: '#111a36', slate: '#4e5a72', faint: '#7f8aa1',
  rule: '#dce2ec', soft: '#eaeef5', blue: '#2f5bea', amber: '#e29a00', marker: '#ffd84d',
  markerSoft: '#fff3bf', green: '#1f9e57',
};
const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const BODY = 13;
const LINE = 16.5;
const TEXT_W = DOC_W - 16;
const fill = (template, vars) => template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

/* ---------- Drawing ---------- */

function painter(ctx, scale) {
  const wraps = new Map();
  const font = (size, weight = 400) => { ctx.font = `${weight} ${size}px ${SANS}`; };
  // A label never renders below `min` screen pixels.
  const fit = (size, min = 0) => Math.max(size, min / scale);
  const wrap = (text, width, size, weight = 400) => {
    const key = `${size}|${weight}|${width}|${text}`;
    if (!wraps.has(key)) {
      font(size, weight);
      const lines = [];
      let line = '';
      for (const word of text.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
      }
      if (line) lines.push(line);
      wraps.set(key, lines);
    }
    return wraps.get(key);
  };
  const text = (value, x, y, { size = 12, weight = 400, color = COLORS.ink, align = 'left', base = 'alphabetic', min = 0 } = {}) => {
    font(fit(size, min), weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = base;
    ctx.fillText(value, x, y);
  };
  // Body copy turns into grey lines when it would be too small to read.
  const body = (lines, x, y, { size = BODY, color = COLORS.slate, weight = 400, line: lh = LINE } = {}) => {
    const legible = size * scale >= 6.5;
    font(size, weight);
    lines.forEach((value, n) => {
      const top = y + n * lh;
      if (legible) text(value, x, top + size, { size, color, weight });
      else {
        ctx.fillStyle = COLORS.rule;
        ctx.fillRect(x, top + 4, ctx.measureText(value).width, 5);
      }
    });
  };
  const box = (x, y, w, h, r, { fill: f, stroke, width = 1, dash } = {}) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
    if (f) { ctx.fillStyle = f; ctx.fill(); }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.setLineDash(dash || []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };
  const line = (x1, y1, x2, y2, { color = COLORS.rule, width = 1, dash, progress = 1 } = {}) => {
    if (progress <= 0) return;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(lerp(x1, x2, progress), lerp(y1, y2, progress));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash || []);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const dot = (x, y, r, { fill: f, stroke, width = 1.5 } = {}) => {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    if (f) { ctx.fillStyle = f; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  };
  const bars = (values, x, y, width, height, color = COLORS.blue, alt = COLORS.faint) => {
    const step = width / values.length;
    values.forEach((v, j) => {
      ctx.fillStyle = v >= 0 ? color : alt;
      const h = Math.max(1, Math.abs(v) * height);
      ctx.fillRect(x + j * step, v >= 0 ? y - h : y, Math.max(1, step - 1.2), h);
    });
  };
  const alpha = (value, draw) => {
    if (value <= .005) return;
    const before = ctx.globalAlpha;
    ctx.globalAlpha = before * value;
    draw();
    ctx.globalAlpha = before;
  };
  // An annotation for first-time viewers: a dark label with a leader line to what it explains.
  const note = (value, x, y, tx, ty, show) => alpha(show, () => {
    const size = fit(13, 10.5);
    font(size, 650);
    const w = ctx.measureText(value).width + 22;
    const h = size + 14;
    x = Math.max(10, Math.min(x, 990 - w)); // stays on stage when small screens enlarge the label
    const ax = tx < x ? x : tx > x + w ? x + w : x + w / 2;
    const ay = ty < y ? y : y + h;
    if (tx != null) {
      line(ax, ay, tx, ty, { color: COLORS.ink, width: 1.3 });
      dot(tx, ty, 3.2, { fill: COLORS.ink });
    }
    box(x, y, w, h, h / 2, { fill: COLORS.ink });
    text(value, x + 11, y + h / 2 + size * .36, { size: 13, weight: 650, color: '#fff', min: 10.5 });
  });
  return { font, fit, wrap, text, body, box, line, dot, bars, alpha, note, ctx };
}

export function drawStory(ctx, view, p, now = 0, lang = 'en') {
  const ex = example(lang);
  const { l, chunks, entities } = ex;
  const { scale } = view;
  const g = painter(ctx, scale);
  const hits = [];
  const t = Array.from({ length: STAGE_COUNT + 2 }, (_, s) => (s && s <= STAGE_COUNT ? clamp01((p - stageStart(s)) / SPAN) : 0));
  const float = i => Math.sin(now * .0012 + i * 1.7) * 1.4;
  // A note is shown late in its own step and leaves as the next one starts.
  const noteIn = s => seg(t[s], .5, .7) * (1 - seg(t[s + 1] ?? 0, 0, .12));
  const tagFor = c => `#${c.i + 1}, ${l.page} ${c.page}`;
  const passageTip = c => fill(l.passageIn, { tag: tagFor(c), doc: ex.text.docs[c.doc], text: c.text });
  const found = i => [ex.dense.includes(i) && COLORS.blue, ex.sparseRank.includes(i) && COLORS.amber, GRAPH.includes(i) && COLORS.green].filter(Boolean);

  // Layout of the documents and their passages, in design units.
  const linesOf = c => g.wrap(c.text, TEXT_W, BODY);
  const sheets = ex.text.docs.map((name, d) => {
    let y = 122 + 50;
    const blocks = chunks.filter(c => c.doc === d).map(c => {
      const h = linesOf(c).length * LINE + 6;
      const block = { x: DOC_X[d] + 8, y, w: TEXT_W, h };
      y += h + 6;
      return block;
    });
    return { x: DOC_X[d], y: 122, w: DOC_W, h: y - 122 + 6, blocks };
  });
  const cards = [];
  for (let d = 0; d < 3; d++) {
    let y = 146;
    chunks.filter(c => c.doc === d).forEach(c => {
      const h = 28 + linesOf(c).length * LINE + 6;
      cards[c.i] = { x: DOC_X[d], y, w: DOC_W, h };
      y += h + 12;
    });
  }

  ctx.save();
  ctx.setTransform(view.dpr * scale, 0, 0, view.dpr * scale, view.dpr * view.ox, view.dpr * view.oy);

  // Backdrop fades as the story narrows to the candidates, then to the answer.
  const backdrop = (1 - .88 * seg(t[9], 0, .25)) * (1 - seg(t[10], 0, .2));

  /* 1 Upload: documents land and are read; the scanned PDF goes through OCR. */
  const sheetsGone = seg(t[2], .25, .5);
  const zone = 1 - seg(t[2], 0, .3);
  g.alpha(zone * .9, () => {
    g.box(30, 92, 940, 470, 16, { stroke: COLORS.rule, width: 1.4, dash: [7, 7] });
    g.text(l.yourDocs, 52, 116, { size: 13, weight: 650, color: COLORS.faint, min: 9 });
  });
  ex.text.docs.forEach((name, d) => {
    const layout = sheets[d];
    const land = seg(t[1], d * .06, .36 + d * .06);
    const scan = seg(t[1], .38 + d * .1, .58 + d * .1);
    const fan = { x: 370 + (d - 1) * 36, y: 150 + d * 10, rot: (d - 1) * .09 };
    const x = lerp(fan.x, layout.x, land);
    const y = lerp(fan.y, layout.y, land);
    const rot = fan.rot * (1 - land);
    g.alpha(1 - sheetsGone, () => {
      ctx.save();
      ctx.translate(x + layout.w / 2, y + layout.h / 2);
      ctx.rotate(rot);
      ctx.translate(-layout.w / 2, -layout.h / 2);
      ctx.shadowColor = 'rgba(17,26,54,.08)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      g.box(0, 0, layout.w, layout.h, 10, { fill: COLORS.surface });
      ctx.shadowColor = 'transparent';
      g.box(0, 0, layout.w, layout.h, 10, { stroke: COLORS.rule });
      // File-type badge in the document's colour: the colour follows its passages through the story.
      g.font(g.fit(10.5, 7.5), 800);
      const kw = ctx.measureText(ex.text.kinds[d]).width + 12;
      g.box(12, 14, kw, 20, 5, { fill: TOPIC[d] });
      g.text(ex.text.kinds[d], 12 + kw / 2, 28, { size: 10.5, weight: 800, color: '#fff', align: 'center', min: 7.5 });
      g.font(g.fit(13, 8), 700);
      let title = name;
      const room = layout.w - 32 - kw - (d === 0 ? 62 : 0);
      while (ctx.measureText(title).width > room && title.length > 4) title = `${title.slice(0, -2)}\u2026`.replace(/\u2026\u2026$/, '\u2026');
      g.text(title, 20 + kw, 29, { size: 13, weight: 700, min: 8 });
      if (d === 0) {
        g.box(layout.w - 62, 14, 50, 20, 10, { fill: scan > 0 ? COLORS.markerSoft : COLORS.soft });
        g.text(scan >= 1 ? l.ocr : l.scan, layout.w - 37, 28, { size: 10.5, weight: 700, color: COLORS.slate, align: 'center', min: 7 });
      }
      const scanY = 44 + scan * (layout.h - 44);
      chunks.filter(c => c.doc === d).forEach((c, k) => {
        const top = layout.blocks[k].y - layout.y;
        linesOf(c).forEach((value, n) => {
          const lineY = top + 3 + n * LINE;
          const read = lineY + LINE <= scanY;
          if (read && t[2] <= 0) g.body([value], 8, lineY, { color: COLORS.ink });
          else if (!read) {
            g.font(BODY);
            ctx.fillStyle = COLORS.soft;
            ctx.fillRect(8, lineY + 5, ctx.measureText(value).width, 7);
          }
        });
      });
      if (scan > 0 && scan < 1) {
        g.box(2, scanY - 10, layout.w - 4, 10, 2, { fill: 'rgba(47,91,234,.12)' });
        g.line(2, scanY, layout.w - 2, scanY, { color: COLORS.blue, width: 2.5 });
      }
      ctx.restore();
    });
  });
  g.note(ex.text.notes[1], 330, 64, DOC_X[0] + DOC_W - 37, 136, noteIn(1));

  /* 2 Split: cut lines between passages, then each passage becomes its own card. */
  const cut = seg(t[2], .05, .3);
  if (t[2] > 0 && t[2] < .55) {
    sheets.forEach(layout => layout.blocks.slice(1).forEach(block => g.alpha(1 - sheetsGone, () => g.line(layout.x, block.y - 3,
      layout.x + layout.w, block.y - 3, { color: COLORS.blue, width: 1.8, dash: [6, 4], progress: cut }))));
  }

  /* 3 Embed: passages travel from cards to points in the vector space. */
  const morph = c => seg(t[3], .3 + c.i * .02, .62 + c.i * .02);
  const fingerprint = seg(t[3], .12, .3);
  const focus = seg(t[3], 0, .15) * (1 - seg(t[4], 0, .2));
  chunks.forEach(c => {
    if (t[2] <= 0) return;
    const block = sheets[c.doc].blocks[c.k];
    const card = cards[c.i];
    const split = seg(t[2], .3 + c.k * .04, .7 + c.k * .04);
    const m = morph(c);
    if (m >= 1) return;
    const r = {
      x: lerp(lerp(block.x - 8, card.x, split), c.x - 9, m),
      y: lerp(lerp(block.y - 3, card.y, split), c.y - 9, m),
      w: lerp(lerp(block.w + 16, card.w, split), 18, m),
      h: lerp(lerp(block.h, card.h, split), 18, m),
    };
    g.alpha(Math.max(split, 1 - sheetsGone), () => {
      g.box(r.x, r.y, r.w, r.h, lerp(6, 9, m), {
        fill: m > .5 ? TOPIC[c.doc] : COLORS.surface,
        stroke: c.i === 1 && focus > 0 ? COLORS.blue : split > .02 || m > 0 ? lerp(0, 1, split) > .5 ? TOPIC[c.doc] : COLORS.rule : null,
        width: c.i === 1 ? 1.2 + focus * 1.3 : 1.2,
      });
      g.alpha(1 - seg(m, 0, .25), () => {
        g.body(linesOf(c), r.x + 8, lerp(r.y + 3, r.y + 28, split), { color: COLORS.ink });
        g.alpha(seg(t[2], .6, .8), () => g.text(tagFor(c), r.x + 9, r.y + 19, { size: 12, weight: 750, color: TOPIC[c.doc], min: 7.5 }));
        g.alpha(fingerprint, () => g.bars(vector(c.i, 12), r.x + r.w - 66, r.y + 16, 56, 8, TOPIC[c.doc]));
      });
    });
    if (split > .9 && m < .2) hits.push({ ...r, tip: passageTip(c) });
  });
  g.note(ex.text.notes[2], 130, 92, cards[0].x + 70, cards[0].y + 8, noteIn(2) * (1 - seg(t[3], 0, .1)));
  g.alpha(focus, () => {
    const card = cards[1];
    const m = morph(chunks[1]);
    g.line(lerp(card.x + card.w / 2, chunks[1].x, m), lerp(card.y, chunks[1].y - 10, m), 450, 124, { color: COLORS.blue, width: 1.4, dash: [3, 3] });
    g.bars(vector(1, 40), 300, 110, 300, 18);
    g.text(l.vector, 612, 108, { size: 14, weight: 700, color: COLORS.blue, min: 9 });
    g.text(l.numbers, 612, 127, { size: 13, weight: 600, color: COLORS.slate, min: 8.5 });
  });

  // The vector space: one tinted area per topic.
  const space = seg(t[3], .7, .9) * backdrop;
  g.alpha(space, () => {
    ex.clusters.forEach((cluster, n) => {
      const members = cluster.members.map(i => chunks[i]);
      const cx = members.reduce((s, c) => s + c.x, 0) / members.length;
      const cy = members.reduce((s, c) => s + c.y, 0) / members.length;
      const rx = Math.max(...members.map(c => Math.abs(c.x - cx))) + 36;
      const ry = Math.max(...members.map(c => Math.abs(c.y - cy))) + 32;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = TOPIC_TINT[n];
      ctx.fill();
      g.text(cluster.name, cx, cy - ry - 7, { size: 13.5, weight: 700, color: TOPIC[n], align: 'center', min: 9 });
    });
  });
  g.note(ex.text.notes[3], 410, 250, 362, 272, noteIn(3));

  /* 4 Index: a vector index over the points, a keyword index over the words. */
  const indexIn = seg(t[4], 0, .2) * backdrop;
  g.alpha(indexIn, () => {
    g.box(36, 140, 584, 486, 16, { stroke: COLORS.rule, width: 1.4 });
    g.box(50, 152, 120, 24, 12, { fill: COLORS.soft });
    g.text(l.vectorIndex, 110, 168.5, { size: 12, weight: 750, color: COLORS.slate, align: 'center', min: 8 });
  });
  INDEX_EDGES.forEach(([a, b], e) => g.alpha(backdrop * .9, () => g.line(chunks[a].x, chunks[a].y, chunks[b].x, chunks[b].y,
    { color: '#c9d1e0', width: 1.5, progress: seg(t[4], .05 + e * .012, .35 + e * .012) })));
  g.note(ex.text.notes[4], 60, 640, (chunks[10].x + chunks[11].x) / 2, (chunks[10].y + chunks[11].y) / 2 + 2, noteIn(4));
  const panel = seg(t[4], .2, .35) * (1 - seg(t[5], 0, .2));
  g.alpha(panel, () => {
    g.box(640, 140, 330, 330, 14, { fill: COLORS.surface, stroke: COLORS.rule });
    g.text(l.keywordIndex, 660, 172, { size: 15, weight: 750, min: 9 });
    g.text('BM25', 950, 172, { size: 12, weight: 650, color: COLORS.faint, align: 'right', min: 8 });
    ex.keywords.forEach(([term, ids], r) => g.alpha(seg(t[4], .3 + r * .065, .45 + r * .065), () => {
      const y = 208 + r * 37;
      g.text(term, 660, y, { size: 14, weight: 650, min: 8.5 });
      ids.forEach((id, n) => {
        const x = 806 + n * 52;
        g.box(x, y - 15, 46, 21, 10.5, { fill: COLORS.markerSoft });
        g.text(`#${id + 1}`, x + 23, y, { size: 12.5, weight: 750, color: COLORS.ink, align: 'center', min: 7.5 });
      });
    }));
  });

  /* 5 Link: entities named in the passages, their relations, and where each fact came from. */
  const pathOn = seg(t[8], 0, .1);
  const inPath = e => PATH.some(node => node.entity === e);
  const entityShow = e => seg(t[5], .15 + e * .1, .3 + e * .1);
  entities.forEach((entity, e) => {
    const show = entityShow(e);
    if (show <= 0) return;
    const fade = backdrop * (inPath(e) ? 1 : 1 - .7 * pathOn);
    entity.from.forEach(i => g.alpha(fade * lerp(.95, .4, seg(t[5], .55, .75)), () => g.line(chunks[i].x, chunks[i].y, entity.x, entity.y,
      { color: typeColor(entity.type), width: 1.3, dash: [3, 4], progress: show })));
  });
  ex.relations.forEach(([a, b, label], r) => {
    const show = seg(t[5], .6 + r * .06, .75 + r * .06);
    const fade = backdrop * (inPath(a) && inPath(b) ? 1 : 1 - .7 * pathOn);
    const A = entities[a];
    const B = entities[b];
    g.alpha(fade, () => {
      g.line(A.x, A.y, B.x, B.y, { color: COLORS.slate, width: 1.8, progress: show });
      g.alpha(seg(show, .6, 1), () => {
        const mx = (A.x + B.x) / 2;
        const my = (A.y + B.y) / 2;
        g.font(g.fit(12, 8), 650);
        const w = ctx.measureText(label).width + 12;
        g.box(mx - w / 2, my - 10, w, 19, 9.5, { fill: COLORS.paper });
        g.text(label, mx, my + 4, { size: 12, weight: 650, color: COLORS.slate, align: 'center', min: 8 });
      });
    });
  });
  g.note(ex.text.notes[5], 640, 580, lerp(chunks[6].x, entities[4].x, .6), lerp(chunks[6].y, entities[4].y, .6), noteIn(5));

  /* 8 Expand: follow entities from a result to a passage the search missed. */
  const hops = PATH.slice(1).map((to, k) => {
    const point = node => (node.chunk != null ? chunks[node.chunk] : entities[node.entity]);
    return [point(PATH[k]), point(to), seg(t[8], .1 + k * .17, .27 + k * .17)];
  });
  hops.forEach(([a, b, k]) => g.alpha(backdrop * (1 - seg(t[9], 0, .2)), () => {
    g.line(a.x, a.y, b.x, b.y, { color: COLORS.green, width: 3.5, progress: k });
    if (k > 0 && k < 1) {
      g.dot(lerp(a.x, b.x, k), lerp(a.y, b.y, k), 9, { fill: 'rgba(31,158,87,.2)' });
      g.dot(lerp(a.x, b.x, k), lerp(a.y, b.y, k), 5.5, { fill: COLORS.green });
    }
  }));
  /* Points: drawn above the index and the provenance lines. */
  const dense = seg(t[7], .25, .4);
  const sparse = seg(t[7], .6, .7);
  const graphHit = seg(t[8], .75, .85);
  const candidateRing = seg(t[7], .7, .82);
  const toRows = seg(t[9], .05, .4);
  chunks.forEach(c => {
    if (morph(c) < 1) return;
    const candidate = ex.fusion.includes(c.i) && (c.i !== 6 || t[8] > .75);
    if (candidate && toRows > 0) return;
    const y = c.y + float(c.i);
    const reading = entities.some((entity, e) => entity.from.includes(c.i) && entityShow(e) > 0 && entityShow(e) < 1);
    g.alpha(backdrop, () => {
      if (reading) g.dot(c.x, y, 15, { fill: 'rgba(47,91,234,.14)' });
      if (ex.dense.includes(c.i) && dense > 0) g.dot(c.x, y, 15 * dense, { fill: 'rgba(47,91,234,.18)' });
      g.dot(c.x, y, 9, { fill: TOPIC[c.doc], stroke: COLORS.surface, width: 2 });
      if (ex.dense.includes(c.i) && dense > 0) g.dot(c.x, y, 12, { stroke: COLORS.blue, width: 2.6 * dense });
      if (ex.sparseRank.includes(c.i) && sparse > 0) g.dot(c.x, y, ex.dense.includes(c.i) ? 15.5 : 12, { stroke: COLORS.amber, width: 2.6 * sparse });
      if (candidate && candidateRing > 0) g.dot(c.x, y, 19.5, { stroke: COLORS.ink, width: 1.4 * candidateRing });
      if (GRAPH.includes(c.i) && graphHit > 0) {
        g.dot(c.x, y, 15 * graphHit, { fill: 'rgba(31,158,87,.18)' });
        g.dot(c.x, y, 12, { stroke: COLORS.green, width: 2.6 * graphHit });
      }
    });
    if (backdrop > .5) hits.push({ x: c.x - 12, y: y - 12, w: 24, h: 24, tip: passageTip(c) });
  });

  entities.forEach((entity, e) => {
    const show = entityShow(e);
    if (show <= 0) return;
    const fade = backdrop * (inPath(e) ? 1 : 1 - .7 * pathOn);
    const color = typeColor(entity.type);
    g.alpha(fade * show, () => {
      const size = g.fit(14, 9);
      g.font(size, 750);
      const w = ctx.measureText(entity.name).width + 34;
      const h = size + 15;
      const grow = lerp(.6, 1, show);
      ctx.save();
      ctx.translate(entity.x, entity.y);
      ctx.scale(grow, grow);
      g.box(-w / 2, -h / 2, w, h, h / 2, { fill: COLORS.surface, stroke: color, width: 2 });
      g.dot(-w / 2 + 13, 0, 4.5, { fill: color });
      g.text(entity.name, -w / 2 + 23, size * .36, { size: 14, weight: 750, min: 9 });
      ctx.restore();
      if (fade > .5) hits.push({ x: entity.x - w / 2, y: entity.y - h / 2, w, h,
        tip: fill(l.entityTip, { name: entity.name, type: ex.text.types[entity.type], from: entity.from.map(i => `#${i + 1}`).join(l.and) }) });
    });
  });

  /* 6 Ask: the question is embedded with the same model and lands among the passages. */
  const bubbleIn = seg(t[6], 0, .15) * backdrop;
  const typed = Math.round(ex.text.question.length * seg(t[6], .05, .4));
  const words = [];
  g.alpha(bubbleIn, () => {
    const size = g.fit(17, 10);
    g.font(size, 650);
    // The bubble grows with the text when small screens enforce a larger font.
    g.box(40, 60, Math.max(560, ctx.measureText(ex.text.question).width + 52), 54, 27, { fill: COLORS.ink });
    g.font(size, 650);
    let x = 66;
    for (const word of ex.text.question.split(' ')) {
      const bare = word.replace(/[^\p{L}\p{N}]/gu, '');
      words.push({ word: bare, x, w: ctx.measureText(bare).width });
      x += ctx.measureText(`${word} `).width;
    }
    g.text(ex.text.question.slice(0, typed), 66, 93, { size: 17, weight: 650, color: COLORS.surface, min: 10 });
    // 7: the question's keywords, marked where they are matched.
    const mark = seg(t[7], .4, .55);
    words.filter(w => ex.text.terms.includes(w.word)).forEach(w => g.line(w.x, 102, w.x + w.w, 102, { color: COLORS.marker, width: 3.5, progress: mark }));
  });
  const collapse = seg(t[6], .55, .65);
  const fly = seg(t[6], .62, .85);
  g.alpha(seg(t[6], .4, .5) * (1 - collapse) * backdrop, () => {
    const width = lerp(220, 8, collapse);
    g.bars(vector(99, 16), 320 - width / 2, 134, width, 14);
  });
  if (fly > 0) {
    const qx = lerp(320, QUERY.x, fly);
    const qy = lerp(134, QUERY.y, fly) - Math.sin(fly * Math.PI) * 40;
    g.alpha(backdrop, () => {
      g.dot(qx, qy, 18, { fill: 'rgba(47,91,234,.15)' });
      g.dot(qx, qy, 10, { fill: COLORS.blue, stroke: COLORS.surface, width: 3 });
      g.alpha(seg(t[6], .8, .9), () => g.text(l.question, qx + 16, qy + 5, { size: 14, weight: 750, color: COLORS.blue, min: 9 }));
    });
    hits.push({ x: qx - 14, y: qy - 14, w: 28, h: 28, tip: fill(l.queryTip, { q: ex.text.question }) });
  }
  g.note(ex.text.notes[6], 340, 258, QUERY.x + 6, QUERY.y - 10, noteIn(6));

  /* 7 Search: nearest in meaning, plus shared keywords, merged by rank. */
  const ring = seg(t[7], 0, .3) * (1 - seg(t[8], 0, .2));
  g.alpha(ring * backdrop, () => {
    ctx.beginPath();
    ctx.arc(QUERY.x, QUERY.y, RADIUS * ring, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(47,91,234,.07)';
    ctx.fill();
    g.dot(QUERY.x, QUERY.y, RADIUS * ring, { stroke: COLORS.blue, width: 1.6 });
    g.alpha(seg(t[7], .3, .45), () => g.text(l.nearest, QUERY.x + RADIUS * .7, QUERY.y + RADIUS * .86,
      { size: 13, weight: 750, color: COLORS.blue, min: 8.5 }));
  });
  const wires = seg(t[7], .5, .7) * (1 - seg(t[8], 0, .2));
  words.filter(w => ex.text.terms.includes(w.word)).forEach(w => ex.sparse[w.word].forEach(i => g.alpha(backdrop * .9, () =>
    g.line(w.x + w.w / 2, 106, chunks[i].x, chunks[i].y, { color: COLORS.amber, width: 1.6, dash: [5, 4], progress: wires }))));
  const fused = seg(t[7], .75, .88) * (1 - seg(t[8], .75, .85));
  g.alpha(fused * backdrop, () => g.text(fill(l.fused, { n: ex.hybrid.length }), 52, 610, { size: 14, weight: 750, min: 9 }));
  g.note(ex.text.notes[7], 620, 66, null, null, noteIn(7));

  g.alpha(seg(t[8], .8, .9) * backdrop, () => g.text(fill(l.graphAdds, { g: GRAPH.length, n: ex.fusion.length }), 52, 610,
    { size: 14, weight: 750, color: COLORS.green, min: 9 }));
  g.note(ex.text.notes[8], 360, 528, chunks[6].x, chunks[6].y + 14, noteIn(8));

  /* 9 Rerank: every candidate scored against the question; only the best are kept. */
  const order = seg(t[9], .45, .7);
  const scored = seg(t[9], .5, .75);
  const cutLine = seg(t[9], .75, .85);
  const dropped = seg(t[9], .8, .95);
  const toSources = seg(t[10], .05, .35);
  const rowRect = index => ({ x: 540, y: 176 + index * 66, w: 430, h: 56 });
  const sourceRect = k => ({ x: 30, y: 160 + k * 124, w: 430, h: 110 });
  g.alpha(seg(t[9], .1, .3) * (1 - seg(t[10], 0, .15)), () => {
    [[l.meaning, COLORS.blue], [l.keywords, COLORS.amber], [l.graph, COLORS.green]].forEach(([label, color], n) => {
      g.dot(550 + n * 120, 148, 6, { fill: color });
      g.text(label, 563 + n * 120, 153, { size: 13, weight: 650, color: COLORS.slate, min: 8.5 });
    });
  });
  ex.fusion.forEach((i, fusionIndex) => {
    if (toRows <= 0) return;
    const c = chunks[i];
    const rank = RERANK.findIndex(([id]) => id === i);
    const score = RERANK[rank][1];
    const kept = rank < ex.kept.length;
    if (!kept && t[10] > .2) return;
    const from = rowRect(fusionIndex);
    const own = seg(t[9], .05 + fusionIndex * .04, .3 + fusionIndex * .04);
    const slot = { x: from.x, y: lerp(from.y, rowRect(rank).y, order), w: from.w, h: from.h };
    const target = kept ? sourceRect(rank) : slot;
    const r = {
      x: lerp(lerp(c.x - 9, slot.x, own), target.x, toSources),
      y: lerp(lerp(c.y - 9, slot.y, own), target.y, toSources),
      w: lerp(lerp(18, slot.w, own), target.w, toSources),
      h: lerp(lerp(18, slot.h, own), target.h, toSources),
    };
    const fade = kept ? 1 : (1 - .65 * dropped) * (1 - seg(t[10], 0, .2));
    g.alpha(fade, () => {
      g.box(r.x, r.y, r.w, r.h, lerp(9, 10, own), { fill: own > .4 ? COLORS.surface : TOPIC[c.doc], stroke: own > .4 ? TOPIC[c.doc] : null, width: 1.4 });
      const inner = seg(own, .6, 1);
      // Row view (rerank) and source view (answer) crossfade.
      g.alpha(inner * (1 - toSources), () => {
        found(i).forEach((color, n) => g.dot(r.x + 15 + n * 12, r.y + r.h / 2, 5, { fill: color }));
        g.text(`#${i + 1}`, r.x + 46, r.y + r.h / 2 + 5, { size: 14, weight: 750, color: TOPIC[c.doc], min: 8.5 });
        g.font(13.5);
        let snippet = c.text;
        while (ctx.measureText(snippet).width > 210 && snippet.length > 4) snippet = `${snippet.slice(0, -2).trimEnd()}…`.replace(/……$/, '…');
        if (13.5 * scale >= 6.5) g.text(snippet, r.x + 82, r.y + r.h / 2 + 5, { size: 13.5, color: COLORS.slate });
        g.box(r.x + 306, r.y + r.h / 2 - 5, 72, 10, 5, { fill: COLORS.soft });
        g.alpha(scored, () => {
          g.box(r.x + 306, r.y + r.h / 2 - 5, 72 * score * scored, 10, 5, { fill: kept ? COLORS.blue : COLORS.faint });
          g.text(score.toFixed(2), r.x + r.w - 12, r.y + r.h / 2 + 5, { size: 14, weight: 750, align: 'right', min: 8.5 });
        });
      });
      g.alpha(toSources, () => {
        g.box(r.x + 14, r.y + 14, 30, 22, 5, { fill: COLORS.markerSoft });
        g.text(`[${rank + 1}]`, r.x + 29, r.y + 30, { size: 13, weight: 750, align: 'center', min: 8.5 });
        g.text(`${ex.text.docs[c.doc]}, ${l.page} ${c.page}`, r.x + 54, r.y + 30, { size: 13, weight: 750, color: TOPIC[c.doc], min: 8.5 });
        g.body(g.wrap(c.text, 400, 14), r.x + 15, r.y + 46, { size: 14, color: COLORS.ink, line: 18 });
      });
    });
    if (own > .9) hits.push({ ...r, tip: passageTip(c) });
  });
  g.alpha(cutLine * (1 - seg(t[10], 0, .15)), () => {
    const y = rowRect(ex.kept.length).y - 6;
    g.line(540, y, 970, y, { color: COLORS.ink, width: 1.5, dash: [7, 5], progress: cutLine });
    g.text(l.kept, 528, y - 9, { size: 13, weight: 750, color: COLORS.blue, align: 'right', min: 8.5 });
    g.text(l.dropped, 528, y + 20, { size: 13, weight: 750, color: COLORS.faint, align: 'right', min: 8.5 });
  });
  g.note(ex.text.notes[9], 600, 112, 900, 176, noteIn(9) * (1 - seg(t[10], 0, .1)));

  /* 10 Answer: written from the kept passages only, each claim cited. */
  const card = seg(t[10], .25, .4);
  g.alpha(card, () => {
    const x = 492;
    const y = 160;
    const w = 478;
    const size = g.fit(16, 9);
    const lineH = size * 1.55;
    const right = x + w - 26;
    // Lay out the full answer first, so the card fits however large small screens make the text.
    const pieces = [];
    let cx = x + 26;
    let cy = y + 80 + size;
    let offset = 0;
    ex.text.answer.forEach(([part, cite]) => {
      g.font(size);
      part.split(/(?<= )/).forEach(token => {
        if (cx + ctx.measureText(token.trimEnd()).width > right && cx > x + 26) { cx = x + 26; cy += lineH; }
        pieces.push({ token, x: cx, y: cy, start: offset });
        cx += ctx.measureText(token).width;
        offset += token.length;
      });
      if (!cite) return;
      g.font(size, 750);
      const cw = ctx.measureText(`[${cite}]`).width + 8;
      if (cx + cw > right) { cx = x + 26; cy += lineH; }
      pieces.push({ cite, x: cx, y: cy, w: cw, start: offset });
      cx += cw + 3;
    });
    const shown = Math.round(offset * seg(t[10], .35, .85));
    ctx.shadowColor = 'rgba(17,26,54,.08)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    g.box(x, y, w, Math.max(250, cy - y + 30), 16, { fill: COLORS.surface });
    ctx.shadowColor = 'transparent';
    g.box(x, y, w, Math.max(250, cy - y + 30), 16, { stroke: COLORS.rule });
    g.body(g.wrap(ex.text.question, w - 52, 15, 700), x + 26, y + 20, { size: 15, weight: 700, color: COLORS.ink, line: 19 });
    g.line(x + 26, y + 64, x + w - 26, y + 64, { color: COLORS.rule });
    pieces.forEach(piece => {
      if (piece.start >= shown) return;
      if (!piece.cite) {
        g.text(piece.token.slice(0, shown - piece.start), piece.x, piece.y, { size: 16, color: COLORS.ink, min: 9 });
        return;
      }
      g.box(piece.x + 2, piece.y - size + 1, piece.w, size + 6, 4, { fill: COLORS.markerSoft });
      g.text(`[${piece.cite}]`, piece.x + 6, piece.y, { size: 16, weight: 750, min: 9 });
      // Connector from the source card to the answer card, at the line that cites it.
      const src = sourceRect(piece.cite - 1);
      const ty = piece.y - size * .35;
      ctx.beginPath();
      ctx.moveTo(src.x + src.w, src.y + 25);
      ctx.bezierCurveTo(src.x + src.w + 18, src.y + 25, x - 18, ty, x, ty);
      ctx.strokeStyle = COLORS.marker;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      g.dot(x, ty, 3.5, { fill: COLORS.marker });
    });
  });
  g.note(ex.text.notes[10], 520, 104, 520, 160, seg(t[10], .8, .95));

  ctx.restore();
  return hits;
}

/* ---------- Captions and controls ---------- */

addStrings({
  en: {
    'story.phase1': 'Indexing your documents',
    'story.phase2': 'Answering a question',
    'story.s1.title': 'Upload', 'story.s1.text': 'Add PDFs, Word files and notes. RAGIFY extracts their text; scanned pages are read with OCR.',
    'story.s2.title': 'Split', 'story.s2.text': 'Each document is cut into passages. Every passage remembers its document, heading and page, so an answer can point back to the exact place.',
    'story.s3.title': 'Embed', 'story.s3.text': 'An embedding model turns each passage into a vector, a list of 2,048 numbers that encodes its meaning. Passages about the same thing land close together.',
    'story.s4.title': 'Index', 'story.s4.text': 'Vectors go into a Neo4j vector index for search by meaning. Words go into a keyword index (BM25) for exact terms.',
    'story.s5.title': 'Link', 'story.s5.text': 'A language model reads every passage, names its entities and the relations between them, and links each fact to the passage it came from. Together they form a knowledge graph.',
    'story.s6.title': 'Ask', 'story.s6.text': 'Your question is embedded with the same model, so it lands in the same space as the passages.',
    'story.s7.title': 'Search', 'story.s7.text': 'Hybrid search takes the passages nearest in meaning and the passages that share the question’s keywords, then merges both rankings.',
    'story.s8.title': 'Expand', 'story.s8.text': 'GraphRAG follows entities in the results through the graph to passages a search would miss: here, the contract clause about late shipments.',
    'story.s9.title': 'Rerank', 'story.s9.text': 'A reranking model scores every candidate against the question. Only the best are kept: three here, eight by default.',
    'story.s10.title': 'Answer', 'story.s10.text': 'The model writes the answer from the kept passages only and cites each one. In the workspace, every citation opens its source.',
    'present.prev': 'Previous step',
    'present.next': 'Next step',
    'present.exit': 'Exit presentation',
    'signal.meaning': 'Search by meaning',
    'signal.keywords': 'Keyword search',
    'signal.graph': 'Knowledge graph',
    'modes.hybrid.name': 'Hybrid',
  },
  fr: {
    'story.phase1': 'Indexer vos documents',
    'story.phase2': 'Répondre à une question',
    'story.s1.title': 'Importer', 'story.s1.text': 'Ajoutez des PDF, des fichiers Word et des notes. RAGIFY en extrait le texte ; les pages scannées sont lues par OCR.',
    'story.s2.title': 'Découper', 'story.s2.text': 'Chaque document est découpé en passages. Chaque passage garde son document, son titre de section et sa page, pour qu’une réponse puisse renvoyer à l’endroit exact.',
    'story.s3.title': 'Vectoriser', 'story.s3.text': 'Un modèle d’embedding transforme chaque passage en vecteur, une liste de 2 048 nombres qui encode son sens. Les passages qui parlent de la même chose se retrouvent proches.',
    'story.s4.title': 'Indexer', 'story.s4.text': 'Les vecteurs vont dans un index vectoriel Neo4j pour chercher par le sens. Les mots vont dans un index lexical (BM25) pour les termes exacts.',
    'story.s5.title': 'Relier', 'story.s5.text': 'Un modèle de langage lit chaque passage, nomme ses entités et les relations entre elles, et rattache chaque fait au passage d’où il vient. Ensemble, ils forment un graphe de connaissances.',
    'story.s6.title': 'Demander', 'story.s6.text': 'Votre question est vectorisée avec le même modèle : elle arrive dans le même espace que les passages.',
    'story.s7.title': 'Rechercher', 'story.s7.text': 'La recherche hybride prend les passages les plus proches par le sens et ceux qui partagent les mots-clés de la question, puis fusionne les deux classements.',
    'story.s8.title': 'Étendre', 'story.s8.text': 'GraphRAG suit les entités des résultats à travers le graphe jusqu’à des passages qu’une recherche aurait manqués : ici, la clause du contrat sur les expéditions en retard.',
    'story.s9.title': 'Reclasser', 'story.s9.text': 'Un modèle de reclassement note chaque candidat par rapport à la question. Seuls les meilleurs sont gardés : trois ici, huit par défaut.',
    'story.s10.title': 'Répondre', 'story.s10.text': 'Le modèle rédige la réponse à partir des seuls passages gardés et cite chacun d’eux. Dans l’espace de travail, chaque citation ouvre sa source.',
    'present.prev': 'Étape précédente',
    'present.next': 'Étape suivante',
    'present.exit': 'Quitter la présentation',
    'signal.meaning': 'Recherche par le sens',
    'signal.keywords': 'Recherche par mots-clés',
    'signal.graph': 'Graphe de connaissances',
    'modes.hybrid.name': 'Hybride',
  },
});

/* ---------- Mounting ---------- */

const PRESENT_MS = 2800;
const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter']);
const PREV_KEYS = new Set(['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace']);

// `canvas` is the story's drawing element. With `options.render`, it can be any element: the
// controller (scroll, Present, keys, steps, language, reduced motion) stays the same and calls
// render(state) instead of drawing the default canvas scene.
export function initStory(canvas, options = {}) {
  if (!canvas) return () => {};
  const custom = typeof options.render === 'function' ? options.render : null;
  const ctx = custom ? null : canvas.getContext('2d');
  const track = canvas.closest('.hero');
  const pin = canvas.closest('.hero-pin');
  const art = canvas.closest('.hero-art');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const tip = document.createElement('div');
  tip.className = 'story-tip';
  tip.hidden = true;
  if (!custom) art?.append(tip);

  const travel = () => (track ? track.offsetHeight - window.innerHeight : 0);
  const progress = () => {
    const distance = travel();
    return distance > 0 ? clamp01(-track.getBoundingClientRect().top / distance) : 1;
  };
  let view = { scale: 1, ox: 0, oy: 0, dpr: 1 };
  let shown = progress();
  let fixedStage = 1;
  let present = null; // { stage, start } while presenting
  let hits = [];
  let frame = 0;
  let last = 0;
  let visible = true;
  const reduced = () => media.matches;
  const stageEnd = stage => (stage ? stageStart(stage) + SPAN * .999 : 0);
  const presentTarget = now => {
    if (!present.stage) return 0;
    const run = reduced() ? 1 : clamp01((now - present.start) / PRESENT_MS);
    return stageStart(present.stage) + SPAN * .999 * run;
  };
  const target = now => (present ? presentTarget(now) : reduced() ? stageEnd(fixedStage) : progress());
  const currentStage = () => (present ? present.stage : reduced() ? fixedStage : stageAt(progress()));

  let shownStage = -1;
  const syncStage = stage => {
    if (!pin) return;
    pin.classList.toggle('reduced', reduced() && !present);
    if (stage === shownStage) return;
    shownStage = stage;
    pin.dataset.stage = String(stage);
    pin.querySelectorAll('.steps [data-step]').forEach(button => {
      const n = Number(button.dataset.step);
      button.classList.toggle('done', n < stage);
      button.setAttribute('aria-current', n === stage ? 'step' : 'false');
    });
    pin.querySelectorAll('.captions [data-step]').forEach(article => article.classList.toggle('active', Number(article.dataset.step) === stage));
    const count = pin.querySelector('[data-present-count]');
    if (count) count.textContent = stage ? `${stage} / ${STAGE_COUNT}` : '';
  };

  const paint = (now = performance.now()) => {
    if (custom) {
      const stage = currentStage();
      const lang = getLang();
      custom({ p: shown, stage, local: stageProgress(shown, stage), now: reduced() ? 0 : now, lang,
        data: example(lang), reduced: reduced(), presenting: Boolean(present), el: canvas });
      return;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hits = drawStory(ctx, view, shown, reduced() ? 0 : now, getLang());
  };
  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    if (custom) { options.resize?.(bounds); paint(); return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(bounds.width * dpr));
    canvas.height = Math.max(1, Math.round(bounds.height * dpr));
    // The scene's content spans x 30..970; portrait screens pin it to the top instead of centring it.
    const scale = Math.min(bounds.width / (W - 50), bounds.height / (H - 30));
    const portrait = bounds.height > bounds.width;
    view = { scale, dpr, ox: (bounds.width - W * scale) / 2, oy: portrait ? -40 * scale : (bounds.height - H * scale) / 2 };
    paint();
  };
  const loop = now => {
    frame = 0;
    if (document.hidden || !visible) return;
    const dt = Math.min((now - (last || now)) / 1000, .05);
    last = now;
    const goal = target(now);
    // Presenting plays each step on its own clock; scrolling eases toward the scroll position.
    if (present) shown = goal;
    else shown += (goal - shown) * Math.min(1, dt * 7);
    if (Math.abs(goal - shown) < .0002) shown = goal;
    syncStage(currentStage());
    paint(now);
    frame = requestAnimationFrame(loop);
  };
  const start = () => { if (!frame && (!reduced() || present) && visible && !document.hidden) { last = 0; frame = requestAnimationFrame(loop); } };
  const showFixed = () => {
    shown = target(performance.now());
    syncStage(currentStage());
    paint();
  };

  /* Presentation mode: full screen, one keypress per step. */
  const goTo = stage => {
    present = { stage: Math.max(0, Math.min(STAGE_COUNT, stage)), start: performance.now() };
    start();
  };
  const next = () => {
    const now = performance.now();
    if (present.stage && now - present.start < PRESENT_MS && !reduced()) present.start = now - PRESENT_MS; // finish this step first
    else goTo(present.stage + 1);
  };
  const prev = () => {
    goTo(present.stage - 1);
    present.start -= PRESENT_MS; // stepping back shows the finished step
  };
  const onKey = event => {
    if (!present || event.metaKey || event.ctrlKey || event.altKey) return;
    if (NEXT_KEYS.has(event.key)) next();
    else if (PREV_KEYS.has(event.key)) prev();
    else if (event.key === 'Home') goTo(0);
    else if (event.key === 'End') { goTo(STAGE_COUNT); present.start -= PRESENT_MS; }
    else if (event.key === 'Escape') exitPresent();
    else return;
    event.preventDefault();
  };
  const enterPresent = () => {
    if (present) return;
    present = { stage: 0, start: performance.now() };
    document.body.classList.add('presenting');
    pin?.requestFullscreen?.().catch(() => { /* full screen refused: the fixed layout still fills the window */ });
    document.addEventListener('keydown', onKey);
    shownStage = -1;
    start();
  };
  function exitPresent() {
    if (!present) return;
    const stage = present.stage;
    present = null;
    document.body.classList.remove('presenting');
    document.removeEventListener('keydown', onKey);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    shownStage = -1;
    if (reduced()) { fixedStage = Math.max(1, stage); showFixed(); return; }
    if (track && stage) window.scrollTo({ top: track.getBoundingClientRect().top + window.scrollY + travel() * (stageStart(stage) + SPAN * .9), behavior: 'instant' });
    shown = target(performance.now());
    start();
  }
  const onFullscreen = () => { if (!document.fullscreenElement && present) exitPresent(); };

  const jumpTo = stage => {
    if (present) { goTo(stage); return; }
    if (reduced()) { fixedStage = stage; showFixed(); return; }
    if (!track) return;
    const top = track.getBoundingClientRect().top + window.scrollY + travel() * (stageStart(stage) + SPAN * .9);
    window.scrollTo({ top, behavior: 'smooth' });
  };
  pin?.querySelectorAll('.steps [data-step]').forEach(button => button.addEventListener('click', () => jumpTo(Number(button.dataset.step))));
  document.querySelectorAll('[data-story-start]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    jumpTo(1);
  }));
  document.querySelectorAll('[data-present]').forEach(button => button.addEventListener('click', enterPresent));
  pin?.querySelector('[data-present-next]')?.addEventListener('click', () => present && next());
  pin?.querySelector('[data-present-prev]')?.addEventListener('click', () => present && prev());
  pin?.querySelector('[data-present-exit]')?.addEventListener('click', exitPresent);

  const onPointer = event => {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left - view.ox) / view.scale;
    const y = (event.clientY - bounds.top - view.oy) / view.scale;
    const hit = [...hits].reverse().find(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
    tip.hidden = !hit;
    canvas.style.cursor = hit ? 'help' : '';
    if (!hit) return;
    tip.textContent = hit.tip;
    const left = Math.min(event.clientX - bounds.left + 14, bounds.width - tip.offsetWidth - 4);
    tip.style.left = `${Math.max(4, left)}px`;
    tip.style.top = `${event.clientY - bounds.top + 16}px`;
  };
  const onLeave = () => { tip.hidden = true; canvas.style.cursor = ''; };
  const onVisibility = () => start();
  const onMedia = () => { if (reduced() && !present) { cancelAnimationFrame(frame); frame = 0; showFixed(); } else start(); };
  const onLang = () => { tip.hidden = true; paint(); };
  const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; start(); });
  const resizeObserver = new ResizeObserver(resize);

  resize();
  if (reduced()) showFixed();
  else syncStage(stageAt(progress()));
  resizeObserver.observe(canvas);
  observer.observe(canvas);
  if (!custom) {
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerleave', onLeave);
  }
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('fullscreenchange', onFullscreen);
  document.addEventListener('langchange', onLang);
  media.addEventListener('change', onMedia);
  start();
  return () => {
    exitPresent();
    cancelAnimationFrame(frame);
    observer.disconnect();
    resizeObserver.disconnect();
    canvas.removeEventListener('pointermove', onPointer);
    canvas.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('fullscreenchange', onFullscreen);
    document.removeEventListener('langchange', onLang);
    media.removeEventListener('change', onMedia);
    tip.remove();
  };
}

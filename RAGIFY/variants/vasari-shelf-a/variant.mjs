// Vasari shelf: the library as a row of spines; the featured spine is pulled out face-on.
// The cited passages come from the worked example the scroll story draws (js/story.mjs).
import { initStory, example, GRAPH, PATH, RERANK } from '../../js/story.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'vs.skip': 'Skip to content',
    'vs.question': 'Example question',
    'vs.filter': 'Filter documents',
    'vs.all': 'All',
    'vs.cited': 'Cited',
    'vs.library': 'Document library',
    'vs.prev': 'Previous document',
    'vs.next': 'Next document',
    'vs.cites': 'Cited in the answer',
    'vs.notCited': 'Not cited in the answer to this question.',
    'vs.scores': 'Reranker scores in this example',
    'vs.answer': 'Answer',
  },
  fr: {
    'vs.skip': 'Aller au contenu',
    'vs.question': 'Question d’exemple',
    'vs.filter': 'Filtrer les documents',
    'vs.all': 'Tous',
    'vs.cited': 'Cités',
    'vs.library': 'Bibliothèque de documents',
    'vs.prev': 'Document précédent',
    'vs.next': 'Document suivant',
    'vs.cites': 'Cité dans la réponse',
    'vs.notCited': 'Non cité dans la réponse à cette question.',
    'vs.scores': 'Scores du reclassement dans cet exemple',
    'vs.answer': 'Réponse',
  },
});

// `doc` links a spine to one of the three documents of the worked example.
const DOCS = [
  { key: 'cover.6', kind: 'PDF', tone: 'blue' },
  { key: 'cover.4', kind: 'PDF', tone: 'violet' },
  { key: 'cover.3', kind: 'MD', tone: 'marker', doc: 2 },
  { key: 'cover.1', kind: 'PDF', tone: 'coral', doc: 0 },
  { key: 'cover.2', kind: 'DOCX', tone: 'night', doc: 1 },
  { key: 'cover.7', kind: 'DOCX', tone: 'paper' },
  { key: 'cover.5', kind: 'TXT', tone: 'teal' },
  { key: 'cover.8', kind: 'MD', tone: 'green' },
  { key: 'cover.9', kind: 'PDF', tone: 'amber' },
  { key: 'cover.10', kind: 'TXT', tone: 'ink' },
];
const START = 3; // Q3 operations report: source of citation [1]
const EMBLEM = {
  PDF: '<circle cx="8" cy="8" r="4.5"/>',
  DOCX: '<path d="M8 2.5 13.5 8 8 13.5 2.5 8z"/>',
  MD: '<path d="M3 12.5v-9l5 5 5-5v9"/>',
  TXT: '<path d="M3 4h10M3 8h10M3 12h6"/>',
};
const DECO_TONES = ['sand', 'clay', 'sage', 'dusk', 'paper', 'rust', 'sand', 'ink', 'clay', 'sage', 'dusk', 'rust'];
const DECO_KINDS = ['PDF', 'MD', 'DOCX', 'TXT'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Citations [n] of the example answer that point into document `doc`, with their passages.
export function citationsFor(ex, doc) {
  return ex.kept.map((chunk, i) => ({ n: i + 1, chunk: ex.chunks[chunk] })).filter(c => c.chunk.doc === doc);
}

const svg = (kind, cls) => `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true">${EMBLEM[kind]}</svg>`;

function decoSpine(i) {
  const el = document.createElement('span');
  const kind = DECO_KINDS[i % 4];
  el.className = `spine deco t-${DECO_TONES[i % DECO_TONES.length]}`;
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--w', `${30 + ((i * 7) % 4) * 6}px`);
  el.style.setProperty('--h', `${78 + ((i * 5) % 5) * 4}%`);
  el.style.setProperty('--i', String(i));
  el.innerHTML = `${svg(kind, 'spine-emblem')}<span class="spine-rule"></span><span class="spine-kind">${kind}</span>`;
  return el;
}

function realSpine(d, i) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `spine real t-${d.tone}`;
  el.style.setProperty('--w', `${46 + ((i * 3) % 3) * 6}px`);
  el.style.setProperty('--h', `${86 + ((i * 7) % 4) * 4}%`);
  el.dataset.kind = d.kind;
  el.innerHTML = `${svg(d.kind, 'spine-emblem')}<span class="spine-title"></span><span class="spine-kind">${d.kind}</span>`
    + `<span class="face" aria-hidden="true"><span class="face-top"><span class="face-kind">${d.kind}</span>${svg(d.kind, 'face-emblem')}</span>`
    + '<span class="face-title"></span><span class="face-text"></span><span class="face-mark"></span><span class="face-foot"></span></span>';
  return el;
}

function initCatalogue(root) {
  if (!root) return;
  const track = root.querySelector('[data-track]');
  const win = root.querySelector('.shelf-window');
  const plate = { title: root.querySelector('[data-plate-title]'), kind: root.querySelector('[data-plate-kind]'), caption: root.querySelector('[data-plate-caption]') };
  const query = root.querySelector('[data-query]');
  const spines = DOCS.map(realSpine);
  const left = Array.from({ length: 12 }, (_, i) => decoSpine(i));
  const right = Array.from({ length: 12 }, (_, i) => decoSpine(i + 22));
  track.append(...left, ...spines, ...right);
  spines.forEach((el, i) => el.style.setProperty('--i', String(12 + i)));

  let active = START;
  let filter = 'all';
  const ex = () => example(getLang());
  const matches = i => {
    const d = DOCS[i];
    if (filter === 'all') return true;
    if (filter === 'cited') return d.doc !== undefined && citationsFor(ex(), d.doc).length > 0;
    return d.kind === filter;
  };

  // Centre the open spine: final widths are known from --w and --open, so no waiting on the width transition.
  const centre = () => {
    const style = getComputedStyle(track);
    const gap = parseFloat(style.columnGap) || 0;
    const open = parseFloat(style.getPropertyValue('--open')) || 220;
    const items = [...track.children];
    const target = spines[active];
    let x = 0;
    for (const el of items) {
      if (el === target) break;
      x += parseFloat(el.style.getPropertyValue('--w')) + gap;
    }
    track.style.setProperty('--shift', `${(win.clientWidth / 2 - x - open / 2).toFixed(1)}px`);
  };

  const render = () => {
    const e = ex();
    query.textContent = e.text.question;
    spines.forEach((el, i) => {
      const d = DOCS[i];
      const title = t(d.key);
      const cites = d.doc === undefined ? [] : citationsFor(e, d.doc);
      const on = matches(i);
      el.querySelector('.spine-title').textContent = title;
      el.querySelector('.face-title').textContent = title;
      el.querySelector('.face-text').textContent = cites[0] ? cites[0].chunk.text : '';
      el.querySelector('.face-mark').textContent = cites.map(c => `[${c.n}]`).join(' ');
      el.querySelector('.face-foot').textContent = cites[0] ? `${e.l.page} ${cites[0].chunk.page}` : '';
      el.classList.toggle('cited', cites.length > 0);
      el.classList.toggle('open', i === active);
      el.classList.toggle('out', !on);
      el.disabled = !on;
      el.setAttribute('aria-pressed', String(i === active));
      el.setAttribute('aria-label', `${title}, ${d.kind}${cites.length ? `, ${t('vs.cites')} ${cites.map(c => `[${c.n}]`).join(' ')}` : ''}`);
    });
    const d = DOCS[active];
    const cites = d.doc === undefined ? [] : citationsFor(e, d.doc);
    plate.title.textContent = t(d.key);
    plate.kind.textContent = d.kind;
    plate.caption.replaceChildren();
    if (cites.length) {
      const c = cites[0];
      const chips = cites.map(x => `[${x.n}]`).join(' ');
      const chip = Object.assign(document.createElement('span'), { className: 'chip', textContent: chips });
      const text = Object.assign(document.createElement('mark'), { textContent: c.chunk.text });
      const page = Object.assign(document.createElement('span'), { className: 'page', textContent: `${e.l.page} ${c.chunk.page}` });
      plate.caption.append(chip, ' ', text, ' ', page);
    } else {
      plate.caption.textContent = t('vs.notCited');
    }
    root.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
    centre();
  };

  const select = i => { active = i; render(); };
  const step = dir => {
    for (let k = 1; k <= DOCS.length; k++) {
      const i = (active + dir * k + DOCS.length * k) % DOCS.length;
      if (matches(i)) { select(i); return; }
    }
  };
  spines.forEach((el, i) => el.addEventListener('click', () => select(i)));
  root.querySelector('[data-shelf-prev]').addEventListener('click', () => step(-1));
  root.querySelector('[data-shelf-next]').addEventListener('click', () => step(1));
  root.querySelector('.shelf').addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
    spines[active].focus({ preventScroll: true });
  });
  root.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.filter;
    if (!matches(active)) active = DOCS.findIndex((_, i) => matches(i));
    render();
  }));
  document.addEventListener('langchange', render);
  new ResizeObserver(centre).observe(win);
  render();
  // Spines rise onto the shelf once the first position is set.
  requestAnimationFrame(() => root.classList.add(reduced.matches ? 'still' : 'ready'));
}

/* ---------- How it works: the shelf story ----------
   One bay of the shelf. Documents arrive as books, split into thin passage spines, and every later step is told
   by pulling spines: part-way out for search, pushed back for rejects, fully out, turned face-on and opened for
   the passages the answer cites. Every value comes from the worked example in js/story.mjs.
   The scene is a pure function of T = stage + local, so scrolling scrubs it both ways and reduced motion
   (local ~ 1) shows each step's finished still. */
const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const seg = (T, a, b) => ease(clamp01((T - a) / (b - a)));
const mix = (a, b, k) => a + (b - a) * k;
const DOC_TONE = ['coral', 'night', 'marker']; // the same colours as these documents' spines in the hero

const GEO = {
  wide: {
    W: 1000, H: 628, plank: 602, sw: 44, gap: 6, ggap: 34, sh: [196, 184, 204, 190], dw: 112, dh: 214,
    stack: [[500, 150], [500, 254], [500, 358]], read: [500, 215, 360, 270], pass: [500, 215, 340, 150],
    kept: j => [500 + (j - 1) * 318, 225, 300, 150], pull: 46, keep: 46,
    slip: [70, 14, 860], vdrawer: [50, 52, 430, 300], kdrawer: [520, 52, 430, 300], vcols: 6, vcard: [58, 96],
    ent: [[580, 152], [300, 222], [150, 176], [450, 290], [680, 224]],
    ledger: [590, 104, 390], label: [380, 98], callout: [300, 350],
    notes: { 1: [810, 96], 2: [800, 120], 3: [760, 352], 5: [810, 330], 6: [800, 108], 7: [800, 108], 8: [730, 310], 9: [300, 170], 10: [500, 330] },
  },
  tall: {
    W: 380, H: 672, plank: 646, sw: 24, gap: 3, ggap: 12, sh: [146, 134, 150, 140], dw: 84, dh: 150,
    stack: [[190, 196], [190, 284], [190, 372]], read: [190, 262, 350, 290], pass: [190, 252, 350, 116],
    kept: j => [190, 226 + j * 104, 352, 98], pull: 34, keep: 30,
    slip: [10, 8, 360], vdrawer: [10, 20, 360, 176], kdrawer: [10, 210, 360, 262], vcols: 6, vcard: [50, 62],
    ent: [[290, 176], [120, 282], [76, 196], [180, 372], [300, 302]],
    ledger: [10, 126, 360], label: [190, 128], callout: [190, 452],
    notes: { 1: [190, 456], 2: [190, 350], 3: [190, 384], 5: [190, 448], 6: [190, 140], 7: [190, 300], 8: [290, 430], 9: [190, 354], 10: [190, 490] },
  },
};

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
const SVGNS = 'http://www.w3.org/2000/svg';
const sv = (tag, cls) => {
  const node = document.createElementNS(SVGNS, tag);
  if (cls) node.setAttribute('class', cls);
  return node;
};
// Illustrative barcode for "this passage now has a vector": stripes only, no values are shown.
const barcode = seed => {
  const stops = [];
  let y = 0;
  for (let n = 0; n < 9; n++) {
    const bar = 1 + Math.round((Math.sin(seed * 3.1 + n * 1.7) * 0.5 + 0.5) * 3);
    const space = 2 + Math.round((Math.sin(seed * 12.9898 + n * 78.233) * 0.5 + 0.5) * 4);
    stops.push(`currentColor ${y}px ${y + bar}px`, `transparent ${y + bar}px ${y + bar + space}px`);
    y += bar + space;
  }
  return `linear-gradient(180deg, ${stops.join(', ')})`;
};
const score = (v, lang) => (lang === 'fr' ? v.toFixed(2).replace('.', ',') : v.toFixed(2));
const tag = (c, l) => `#${c.i + 1} · ${l.page} ${c.page}`;

// Writes a style value only when it changed: the scene updates every frame while scrolling.
const put = (node, key, value) => {
  if (node._s?.[key] === value) return;
  (node._s ||= {})[key] = value;
  if (key.startsWith('--')) node.style.setProperty(key, value);
  else node.style[key] = value;
};
const placeAt = (node, cx, cy, extra = '') => put(node, 'transform', `translate(${(cx - node._w / 2).toFixed(1)}px, ${(cy - node._h / 2).toFixed(1)}px)${extra}`);
const size = (node, w, h) => { node._w = w; node._h = h; node.style.width = `${w}px`; node.style.height = `${h}px`; };

function makeBook(w, h, tone, spineNodes) {
  const book = el('div', `ss-book t-${tone}`);
  size(book, w, h);
  const spine = el('div', 'ss-spine');
  spine.append(...spineNodes);
  const face = el('div', 'ss-face');
  const page = el('div', 'ss-page');
  const cover = el('div', 'ss-cover');
  face.append(page, cover);
  book.append(spine, face);
  Object.assign(book, { spine, face, page, cover });
  return book;
}
function faceSize(book, fw, fh) {
  if (book._fw === fw && book._fh === fh) return;
  book._fw = fw; book._fh = fh;
  Object.assign(book.face.style, { width: `${fw}px`, height: `${fh}px`, left: `${(book._w - fw) / 2}px`, top: `${(book._h - fh) / 2}px` });
}
// turn 0..1: the spine narrows away and the face widens in (face-on); open 0..1: the cover swings off the page.
function flip(book, turn, open) {
  put(book.spine, 'transform', `scaleX(${Math.max(0, 1 - 2 * turn).toFixed(3)})`);
  put(book.face, 'transform', `scaleX(${Math.max(0, 2 * turn - 1).toFixed(3)})`);
  put(book.face, 'visibility', turn > 0.5 ? 'visible' : 'hidden');
  put(book.cover, 'transform', `perspective(900px) rotateY(${(-open * 180).toFixed(1)}deg)`);
}

function buildScene(root, data, mode) {
  const g = GEO[mode];
  const { l, chunks, text } = data;
  root.replaceChildren();
  root.className = `ss-scene ss-${mode}`;
  size(root, g.W, g.H);
  const slotX = chunks.map(c => (g.W - (12 * g.sw + 11 * g.gap + 2 * g.ggap)) / 2 + c.i * (g.sw + g.gap) + c.doc * g.ggap + g.sw / 2);
  const docX = [0, 1, 2].map(d => (slotX[d * 4] + slotX[d * 4 + 3]) / 2);
  const s = { g, data, slotX, docX, root };

  const plank = el('div', 'ss-plank');
  Object.assign(plank.style, { top: `${g.plank}px`, height: `${g.H - g.plank}px` });
  s.plaques = text.clusters.map((name, d) => {
    const plaque = el('span', 'ss-plaque', name);
    plaque.style.left = `${docX[d]}px`;
    plank.append(plaque);
    return plaque;
  });

  const svg = sv('svg', 'ss-lines');
  svg.setAttribute('viewBox', `0 0 ${g.W} ${g.H}`);
  svg.setAttribute('aria-hidden', 'true');
  s.links = [];
  data.entities.forEach((entity, e) => entity.from.forEach(c => {
    const line = sv('line', 'ss-link');
    svg.append(line);
    s.links.push({ line, e, c });
  }));
  s.rels = data.relations.map(([a, b, label]) => {
    const line = sv('line', 'ss-rel');
    const word = sv('text', 'ss-rel-label');
    word.textContent = label;
    svg.append(line, word);
    return { line, word, a, b };
  });
  s.path = sv('polyline', 'ss-path');
  svg.append(s.path);

  // Documents: thick books that arrive lying in a stack, stand on the shelf, then split into passages.
  s.docs = text.docs.map((name, d) => {
    const book = makeBook(g.dw, g.dh, DOC_TONE[d], [el('span', 'ss-kind', text.kinds[d]), el('span', 'ss-title', name)]);
    if (d === 0) {
      const [, , fw, fh] = g.read;
      faceSize(book, fw, fh);
      const head = el('div', 'ss-page-head');
      book.badge = el('span', 'ss-badge', l.scan);
      head.append(el('span', 'ss-kind-chip', text.kinds[d]), el('span', 'ss-doc', name), book.badge);
      const body = el('div', 'ss-page-body');
      chunks.filter(c => c.doc === d).forEach(c => body.append(el('p', '', c.text)));
      book.scanbar = el('span', 'ss-scanbar');
      book.page.append(head, body, book.scanbar);
      book.cover.append(el('span', 'ss-kind', text.kinds[d]), el('span', 'ss-cover-title', name));
    }
    return book;
  });

  // Passages: one thin spine each, coloured by its document, tagged with number and page.
  s.books = chunks.map(c => {
    const h = g.sh[c.i % 4];
    const code = el('span', 'ss-code');
    code.style.backgroundImage = barcode(c.i + 1);
    const book = makeBook(g.sw, h, DOC_TONE[c.doc], [el('span', 'ss-n', `#${c.i + 1}`), code, el('span', 'ss-p', `${l.page} ${c.page}`)]);
    book.code = code;
    book.tabs = ['m', 'k', 'g'].map(k => {
      const tab = el('span', `ss-tab ss-tab-${k}`);
      book.append(tab);
      return tab;
    });
    book.chip = el('span', 'ss-chip');
    book.append(book.chip);
    const head = el('div', 'ss-page-head');
    book.cite = el('span', 'ss-cite-n');
    head.append(book.cite, el('span', 'ss-doc', text.docs[c.doc]), el('span', 'ss-tag', tag(c, l)));
    const passage = el('p', 'ss-passage-p');
    passage.append(el('mark', 'ss-passage', c.text));
    book.page.append(head, passage);
    book.cover.append(el('span', 'ss-kind', text.kinds[c.doc]), el('span', 'ss-cover-title', text.docs[c.doc]), el('span', 'ss-cover-n', `#${c.i + 1}`));
    return book;
  });

  s.yourDocs = el('p', 'ss-label', l.yourDocs);
  s.yourDocs.style.left = `${g.stack[0][0]}px`;
  s.yourDocs.style.top = `${g.stack[0][1] - g.dw / 2 - 30}px`;

  s.callout = el('div', 'ss-callout');
  s.callout.style.left = `${g.callout[0]}px`;
  s.callout.style.top = `${g.callout[1]}px`;
  s.callout.append(el('b', '', '#2'), el('span', 'ss-mono', l.vector), el('span', '', l.numbers));

  const drawer = ([x, y, w, h], title) => {
    const box = el('div', 'ss-drawer');
    Object.assign(box.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    box.append(el('p', 'ss-drawer-title', title));
    return box;
  };
  s.vdrawer = drawer(g.vdrawer, l.vectorIndex);
  s.kdrawer = drawer(g.kdrawer, l.keywordIndex);
  s.kdrawer.append(el('p', 'ss-drawer-sub', 'BM25'));
  s.krows = data.keywords.map(([term, hits]) => {
    const row = el('p', 'ss-krow');
    row.append(el('span', 'ss-term', term), el('span', 'ss-hits', hits.map(i => `#${i + 1}`).join('  ')));
    s.kdrawer.append(row);
    return row;
  });
  const [cw, ch] = g.vcard;
  s.vcards = chunks.map(c => {
    const card = el('div', `ss-vcard t-${DOC_TONE[c.doc]}`);
    size(card, cw, ch);
    const code = el('span', 'ss-code');
    code.style.backgroundImage = barcode(c.i + 1);
    card.append(el('span', 'ss-n', `#${c.i + 1}`), code);
    const col = c.i % g.vcols;
    const row = Math.floor(c.i / g.vcols);
    const [x, y, w] = g.vdrawer;
    const pad = (w - g.vcols * cw) / (g.vcols + 1);
    card._to = [x + pad + col * (cw + pad) + cw / 2, y + 44 + row * (ch + 14) + ch / 2];
    return card;
  });

  s.tags = data.entities.map((entity, e) => {
    const chip = el('span', `ss-entity ss-e-${entity.type.toLowerCase()}`);
    chip.append(el('b', '', entity.name), el('i', '', text.types[entity.type]));
    chip.style.left = `${g.ent[e][0]}px`;
    chip.style.top = `${g.ent[e][1]}px`;
    return chip;
  });

  const lower = term => term.toLowerCase();
  s.slip = el('div', 'ss-slip');
  Object.assign(s.slip.style, { left: `${g.slip[0]}px`, top: `${g.slip[1]}px`, width: `${g.slip[2]}px` });
  const q = el('p', 'ss-q');
  // Underline the searched terms inside the question, in its own words.
  const pattern = new RegExp(`(${text.terms.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  text.question.split(pattern).forEach(part => {
    if (!part) return;
    q.append(text.terms.some(x => lower(x) === lower(part)) ? el('span', 'ss-term-u', part) : document.createTextNode(part));
  });
  s.slipCode = el('span', 'ss-code ss-slip-code');
  s.slipCode.style.backgroundImage = barcode(42);
  s.slip.append(el('p', 'ss-slip-label', l.question), q, s.slipCode);

  const legend = (label, cls) => {
    const node = el('span', 'ss-key');
    node.append(el('i', cls), document.createTextNode(label));
    return node;
  };
  s.fused = el('p', 'ss-status');
  s.fused.append(el('span', '', fill(l.fused, { n: data.hybrid.length })), legend(l.meaning, 'k-m'), legend(l.keywords, 'k-k'));
  s.grown = el('p', 'ss-status');
  s.grown.append(el('span', '', fill(l.graphAdds, { g: GRAPH.length, n: data.fusion.length })), legend(l.graph, 'k-g'));
  [s.fused, s.grown].forEach(node => { node.style.left = `${g.label[0]}px`; node.style.top = `${g.label[1]}px`; });

  s.ledger = el('div', 'ss-ledger');
  Object.assign(s.ledger.style, { left: `${g.ledger[0]}px`, top: `${g.ledger[1]}px`, width: `${g.ledger[2]}px` });
  s.ledger.append(el('p', 'ss-ledger-title', t('vs.scores')));
  s.lrows = RERANK.map(([i, v]) => {
    const row = el('p', `ss-lrow t-${DOC_TONE[chunks[i].doc]}`);
    const bar = el('span', 'ss-bar');
    bar.style.setProperty('--v', String(v));
    const verdict = el('span', 'ss-verdict', data.kept.includes(i) ? l.kept : l.dropped);
    row.append(el('span', 'ss-ltag', tag(chunks[i], l)), bar, el('span', 'ss-score', score(v, data.lang)), verdict);
    row.classList.toggle('is-kept', data.kept.includes(i));
    return row;
  });
  s.ledger.append(...s.lrows);

  s.answer = el('div', 'ss-answer');
  Object.assign(s.answer.style, { left: `${g.slip[0]}px`, top: `${g.slip[1]}px`, width: `${g.slip[2]}px` });
  const said = el('p', 'ss-said');
  text.answer.forEach(([sentence, n]) => {
    said.append(document.createTextNode(sentence));
    if (!n) return;
    const chip = el('span', 'ss-cn', `[${n}]`);
    said.append(' ', chip);
  });
  s.answer.append(el('p', 'ss-slip-label', t('vs.answer')), said);

  s.note = el('p', 'ss-note');

  root.append(plank, svg, ...s.docs, ...s.books, s.yourDocs, s.callout, s.vdrawer, s.kdrawer, ...s.vcards, ...s.tags,
    s.slip, s.fused, s.grown, s.ledger, s.answer, s.note);
  return s;
}

const fill = (template, vars) => template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

function drawScene(s, T) {
  const { g, data, slotX, docX } = s;
  const { dense, sparseRank, fusion, kept } = data;
  const fade = (node, value) => put(node, 'opacity', value.toFixed(3));

  /* 0-2 Documents: a stack, then the shelf; the scanned PDF is pulled out, opened and read with OCR. */
  s.docs.forEach((book, d) => {
    const arrive = seg(T, 1 + d * 0.1, 1.35 + d * 0.1);
    const [lx, ly] = g.stack[d];
    let cx = mix(lx, docX[d], arrive);
    let cy = mix(ly, g.plank - g.dh / 2, arrive);
    const rot = 90 * (1 - arrive);
    let turn = 0;
    let open = 0;
    if (d === 0) {
      const out = seg(T, 1.45, 1.6) * (1 - seg(T, 2.08, 2.2));
      turn = seg(T, 1.52, 1.66) * (1 - seg(T, 2.04, 2.12));
      open = seg(T, 1.64, 1.76) * (1 - seg(T, 2, 2.07));
      const scan = seg(T, 1.78, 1.96);
      cx = mix(cx, g.read[0], out);
      cy = mix(cy, g.read[1], out);
      put(book.page, '--scan', scan.toFixed(3));
      put(book.scanbar, 'opacity', scan > 0 && scan < 1 ? '1' : '0');
      const label = scan >= 1 ? data.l.ocr : data.l.scan;
      if (book.badge.textContent !== label) book.badge.textContent = label;
      book.badge.classList.toggle('done', scan >= 1);
    }
    placeAt(book, cx, cy, ` rotate(${rot.toFixed(2)}deg)`);
    flip(book, turn, open);
    fade(book, 1 - seg(T, 2.2, 2.32));
    put(book, 'zIndex', d === 0 && turn > 0 ? '6' : '2');
  });
  fade(s.yourDocs, 1 - seg(T, 1, 1.2));

  /* 2-10 Passages. */
  const tops = [];
  s.books.forEach((book, i) => {
    const c = data.chunks[i];
    const j = i % 4;
    const spread = seg(T, 2.24 + j * 0.015, 2.5 + j * 0.015);
    let cx = mix(docX[c.doc] - g.dw / 2 + g.dw / 8 + j * g.dw / 4, slotX[i], spread);
    let cy = g.plank - book._h / 2;
    const r = fusion.indexOf(i);
    const kj = kept.indexOf(i);
    const found = r < 0 ? 0 : GRAPH.includes(i) ? seg(T, 8.55, 8.8) : seg(T, 7.1 + r * 0.06, 7.4 + r * 0.06);
    const decide = seg(T, 9.35, 9.6);
    // Search pulls candidates part-way; rerank pulls the kept ones further and pushes the rest back.
    cy -= found * g.pull + (r < 0 ? 0 : kj >= 0 ? decide * g.keep : -decide * g.pull);
    let out = 0;
    let turn = 0;
    let open = 0;
    let stand = null;
    if (i === 1 && T < 4) {
      out = seg(T, 2.5, 2.64) * (1 - seg(T, 3.08, 3.2));
      turn = seg(T, 2.56, 2.7) * (1 - seg(T, 3.04, 3.12));
      open = seg(T, 2.68, 2.8) * (1 - seg(T, 3, 3.07));
      stand = g.pass;
    } else if (kj >= 0 && T >= 10) {
      const lag = kj * 0.07;
      out = seg(T, 10 + lag, 10.32 + lag);
      turn = seg(T, 10.18 + lag, 10.42 + lag);
      open = seg(T, 10.42 + lag * 0.6, 10.62 + lag * 0.6);
      stand = g.kept(kj);
    }
    if (stand) {
      faceSize(book, stand[2], stand[3]);
      cx = mix(cx, stand[0], out);
      cy = mix(cy, stand[1], out);
    }
    tops[i] = [cx, cy - book._h / 2];
    placeAt(book, cx, cy);
    flip(book, turn, open);
    put(book, 'zIndex', turn > 0 ? '6' : '3');
    const dim = 1 - 0.4 * seg(T, 7.05, 7.3) * (r < 0 ? 1 : 0) - 0.5 * decide * (r >= 0 && kj < 0 ? 1 : 0) - 0.5 * seg(T, 10, 10.2) * (kj < 0 ? 1 : 0);
    fade(book, seg(T, 2.2, 2.34) * Math.max(0.35, dim));
    fade(book.code, seg(T, 3.08 + i * 0.025, 3.3 + i * 0.025));
    const off = 1 - seg(T, 10, 10.15);
    const step7 = r < 0 || GRAPH.includes(i) ? 0 : found;
    fade(book.tabs[0], dense.includes(i) ? step7 * off : 0);
    fade(book.tabs[1], sparseRank.includes(i) ? step7 * off : 0);
    fade(book.tabs[2], GRAPH.includes(i) ? found * off : 0);
    const chipText = T < 9.25 ? String(r + 1) : score(RERANK.find(([n]) => n === i)?.[1] ?? 0, data.lang);
    if (r >= 0 && book.chip.textContent !== chipText) book.chip.textContent = chipText;
    book.chip.classList.toggle('is-score', T >= 9.25);
    book.chip.classList.toggle('is-out', T >= 9.45 && kj < 0);
    fade(book.chip, r < 0 ? 0 : found * off);
    if (kj >= 0) {
      const n = `[${kj + 1}]`;
      if (book.cite.textContent !== n && T >= 10) book.cite.textContent = n;
      fade(book.cite, seg(T, 10.5, 10.7));
    } else fade(book.cite, 0);
  });

  /* 3 Embed: a vector band on every spine; topic plaques on the plank. */
  s.plaques.forEach(p => fade(p, seg(T, 3.45, 3.65)));
  fade(s.callout, seg(T, 3.4, 3.6) * (1 - seg(T, 4, 4.1)));

  /* 4 Index: index cards file from the spines into the vector drawer; terms fill the keyword drawer. */
  const drawers = seg(T, 4, 4.15) * (1 - seg(T, 5, 5.15));
  fade(s.vdrawer, drawers);
  fade(s.kdrawer, drawers);
  s.vcards.forEach((card, i) => {
    const f = seg(T, 4.1 + i * 0.03, 4.38 + i * 0.03);
    const [fx, fy] = tops[i];
    placeAt(card, mix(fx, card._to[0], f), mix(fy, card._to[1], f), ` scale(${mix(0.4, 1, f).toFixed(3)})`);
    fade(card, (f > 0 ? Math.min(1, f * 3) : 0) * (1 - seg(T, 5, 5.15)));
  });
  s.krows.forEach((row, n) => fade(row, seg(T, 4.4 + n * 0.05, 4.55 + n * 0.05)));

  /* 5 Link, 8 Expand: entity tags hang over the shelf; dashed threads to the passages that state them. */
  const onPath = new Set(PATH.filter(x => 'entity' in x).map(x => x.entity));
  const gone = 1 - seg(T, 9, 9.2);
  const weight = e => {
    const base = 1 - 0.7 * seg(T, 6, 6.15) - 0.15 * seg(T, 7, 7.1);
    return (base + (onPath.has(e) ? 0.85 * seg(T, 8, 8.15) : 0)) * gone;
  };
  const centre = e => g.ent[e];
  s.tags.forEach((chip, e) => fade(chip, seg(T, 5.05 + e * 0.06, 5.25 + e * 0.06) * weight(e)));
  s.links.forEach(({ line, e, c }, n) => {
    const [x1, y1] = centre(e);
    const [x2, y2] = tops[c];
    line.setAttribute('x1', x1); line.setAttribute('y1', y1); line.setAttribute('x2', x2.toFixed(1)); line.setAttribute('y2', y2.toFixed(1));
    fade(line, seg(T, 5.3 + n * 0.03, 5.5 + n * 0.03) * Math.min(1, 1 - 0.7 * seg(T, 6, 6.15) - 0.15 * seg(T, 7, 7.1)) * gone);
  });
  s.rels.forEach(({ line, word, a, b }) => {
    const [x1, y1] = centre(a);
    const [x2, y2] = centre(b);
    line.setAttribute('x1', x1); line.setAttribute('y1', y1); line.setAttribute('x2', x2); line.setAttribute('y2', y2);
    word.setAttribute('x', (x1 + x2) / 2); word.setAttribute('y', (y1 + y2) / 2 - 5);
    const both = onPath.has(a) && onPath.has(b);
    const v = seg(T, 5.45, 5.65) * Math.min(1, both ? weight(a) : weight(0));
    fade(line, v);
    fade(word, v);
    line.classList.toggle('on', both && T >= 8);
  });
  const pts = [tops[1], centre(1), centre(3), centre(4), tops[6]];
  const len = pts.slice(1).reduce((sum, p, n) => sum + Math.hypot(p[0] - pts[n][0], p[1] - pts[n][1]), 0);
  s.path.setAttribute('points', pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' '));
  put(s.path, 'strokeDasharray', `${len.toFixed(1)}`);
  put(s.path, 'strokeDashoffset', `${(len * (1 - seg(T, 8.12, 8.5))).toFixed(1)}`);
  fade(s.path, T >= 8 ? gone : 0);

  /* 6 Ask, 7 Search: the question slip, its vector band, its searched terms underlined. */
  const ask = seg(T, 6.05, 6.3);
  fade(s.slip, ask * (1 - seg(T, 10, 10.15)));
  put(s.slip, 'transform', `translateY(${((1 - ask) * -18).toFixed(1)}px)`);
  fade(s.slipCode, seg(T, 6.35, 6.6));
  put(s.slip, '--u', seg(T, 7.05, 7.25).toFixed(3));
  fade(s.fused, seg(T, 7.5, 7.7) * (1 - seg(T, 8, 8.1)));
  fade(s.grown, seg(T, 8.6, 8.8) * (1 - seg(T, 9, 9.1)));

  /* 9 Rerank: the ledger lists the example's reranker scores; kept and dropped are marked. */
  fade(s.ledger, seg(T, 9.05, 9.25) * (1 - seg(T, 10, 10.15)));
  s.lrows.forEach((row, n) => {
    fade(row, seg(T, 9.1 + n * 0.04, 9.25 + n * 0.04));
    row.classList.toggle('decided', T >= 9.45);
  });

  /* 10 Answer: written from the three opened books; each [n] matches the open page it cites. */
  fade(s.answer, seg(T, 10.55, 10.75));

  /* One plain-language note per step, late in the step. */
  const stage = Math.min(10, Math.floor(T));
  const spot = g.notes[stage];
  const words = spot ? data.text.notes[stage] : '';
  if (s.note.textContent !== words) s.note.textContent = words;
  if (spot) { s.note.style.left = `${spot[0]}px`; s.note.style.top = `${spot[1]}px`; }
  fade(s.note, spot ? seg(T, stage + 0.5, stage + 0.7) : 0);
}

function initShelfStory(stage) {
  if (!stage) return;
  const root = el('div');
  stage.append(root);
  let scene = null;
  let key = '';
  let box = stage.getBoundingClientRect();
  let last = { stage: 0, local: 0, data: example(getLang()) };
  const layout = () => {
    const mode = box.width < 640 || box.height > box.width * 1.15 ? 'tall' : 'wide';
    const g = GEO[mode];
    const k = Math.max(0.1, Math.min(box.width / g.W, box.height / g.H));
    const next = `${mode}|${last.data.lang}`;
    if (next !== key || !scene) { key = next; scene = buildScene(root, last.data, mode); }
    // The plank sits on the bottom of the bay; spare height opens up above the shelf.
    put(root, 'transform', `translate(${((box.width - g.W * k) / 2).toFixed(1)}px, ${(box.height - g.H * k).toFixed(1)}px) scale(${k.toFixed(4)})`);
  };
  initStory(stage, {
    render: state => {
      if (state.data !== last.data) { last = state; layout(); }
      last = state;
      if (!scene) layout();
      drawScene(scene, state.stage + Math.min(0.999, state.local));
    },
    resize: bounds => { box = bounds; layout(); },
  });
}

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
initCatalogue(document.querySelector('[data-catalogue]'));
initShelfStory(document.getElementById('story-stage'));

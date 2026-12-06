// VHS archive landing: a cover-flow of example documents driven by a timeline scrubber, then the scroll story.
import { initStory, QUERY, RADIUS, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'vhs.skip': 'Skip to content',
    'vhs.example': 'Example archive',
    'vhs.scrub': 'Browse the example documents',
    'vhs.rec': 'REC',
    'vhs.step': 'Step',
    'vhs.question': 'Example question',
    'vhs.answer': 'Answer',
    'vhs.statedIn': 'stated in',
    'vhs.scores': 'Reranker scores in this example (illustrative)',
    'vhs.log': 'On tape',
    'vhs.e1': '{n} documents',
    'vhs.e2': '{n} passages',
    'vhs.e3': '{n} vectors',
    'vhs.e4': '2 indexes',
    'vhs.e5': '{n} entities, {m} relations',
    'vhs.e6': '1 question',
    'vhs.e7': '{n} candidates',
    'vhs.e8': '+{n} from the graph',
    'vhs.e9': '{n} kept',
    'vhs.e10': '{n} citations',
  },
  fr: {
    'vhs.skip': 'Aller au contenu',
    'vhs.example': 'Archive d’exemple',
    'vhs.scrub': 'Parcourir les documents d’exemple',
    'vhs.rec': 'ENR',
    'vhs.step': 'Étape',
    'vhs.question': 'Question d’exemple',
    'vhs.answer': 'Réponse',
    'vhs.statedIn': 'mentionné dans',
    'vhs.scores': 'Scores du reclassement dans cet exemple (illustratifs)',
    'vhs.log': 'Sur la bande',
    'vhs.e1': '{n} documents',
    'vhs.e2': '{n} passages',
    'vhs.e3': '{n} vecteurs',
    'vhs.e4': '2 index',
    'vhs.e5': '{n} entités, {m} relations',
    'vhs.e6': '1 question',
    'vhs.e7': '{n} candidats',
    'vhs.e8': '+{n} par le graphe',
    'vhs.e9': '{n} gardés',
    'vhs.e10': '{n} citations',
  },
});

const pad = n => String(n).padStart(2, '0');

/** Position of a tape `offset` places from the centre: [x px, z px, rotateY deg]. */
function placement(offset, width) {
  if (offset === 0) return [0, 80, 0];
  const side = Math.sign(offset);
  const steps = Math.abs(offset);
  // First neighbour clears the centre cover; the rest stack as spines that recede along an arc.
  const x = side * (width * 0.78 + (steps - 1) * width * 0.34);
  const z = -60 - steps * steps * 14;
  return [x, z, -side * 62];
}

function initFlow(root, scrub) {
  if (!root || !scrub) return;
  const tapes = [...root.querySelectorAll('.tape')];
  const kind = document.querySelector('[data-now-kind]');
  const no = document.querySelector('[data-now-no]');
  const count = document.querySelector('[data-now-count]');
  const title = document.querySelector('[data-now-title]');
  const total = tapes.length;
  let active = Number(scrub.value) || 0;

  const render = () => {
    const width = tapes[0].offsetWidth || 180;
    tapes.forEach((tape, i) => {
      const offset = i - active;
      const [x, z, r] = placement(offset, width);
      tape.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z}px) rotateY(${r}deg)`;
      tape.style.zIndex = String(total - Math.abs(offset));
      tape.classList.toggle('is-active', offset === 0);
      tape.classList.toggle('is-far', Math.abs(offset) > 5);
    });
    const tape = tapes[active];
    const label = tape.querySelector('.tape-label').textContent;
    kind.textContent = tape.dataset.kind;
    no.textContent = count.textContent = `${pad(active + 1)} / ${pad(total)}`;
    title.textContent = label;
    title.style.setProperty('--tone', getComputedStyle(tape).getPropertyValue('--deep'));
    scrub.setAttribute('aria-valuetext', `${label} (${tape.dataset.kind}), ${active + 1} / ${total}`);
    scrub.style.setProperty('--fill', `${(active / (total - 1)) * 100}%`);
  };
  const go = index => {
    active = Math.max(0, Math.min(total - 1, index));
    scrub.value = String(active);
    render();
  };

  scrub.addEventListener('input', () => go(Number(scrub.value)));
  tapes.forEach((tape, i) => tape.addEventListener('click', () => go(i)));

  // Drag across the arc to scrub, one tape per ~70 px.
  let dragX = null;
  let dragFrom = 0;
  root.addEventListener('pointerdown', event => { dragX = event.clientX; dragFrom = active; });
  window.addEventListener('pointermove', event => {
    if (dragX === null) return;
    const moved = Math.round((dragX - event.clientX) / 70);
    if (moved) { root.classList.add('dragging'); go(dragFrom + moved); }
  });
  window.addEventListener('pointerup', () => {
    dragX = null;
    // Let the click that ends a drag be ignored, then accept clicks again.
    setTimeout(() => root.classList.remove('dragging'), 0);
  });
  root.addEventListener('click', event => { if (root.classList.contains('dragging')) event.stopPropagation(); }, true);

  new ResizeObserver(render).observe(root);
  document.addEventListener('langchange', render);
  render();
  root.classList.add('ready');
}

/* ---------- How it works: the tape story ----------
   A recording screen above a 3D arc of cassettes, a frame scrubber below (the step buttons).
   Documents arrive as three cassettes, split into twelve passage cassettes, and every later step adds
   evidence: stickers on the cassettes, a frame on the screen, a line on the tape log. The arc turns to the
   cassettes that matter. Everything is a function of the controller's stage and local progress, so
   scrolling scrubs it both ways, Present plays each step, and reduced motion shows each finished still.
   Every value comes from example(lang), GRAPH, PATH and RERANK in js/story.mjs. */
const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const mix = (a, b, k) => a + (b - a) * k;
const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
const tagOf = (c, l) => `#${c.i + 1} · ${l.page} ${c.page}`;
const scoreText = (v, lang) => (lang === 'fr' ? v.toFixed(2).replace('.', ',') : v.toFixed(2));
// Vector-space domain of the example (passage x/y, question, search radius), in story units.
const SPACE = { x: 110, y: 175, w: 400, h: 425 };
const pct = (v, a, w) => `${(((v - a) / w) * 100).toFixed(2)}%`;

// Each passage's two nearest neighbours: the links drawn for the vector index (same rule as js/story.mjs).
function neighbourLinks(chunks) {
  const pairs = new Set();
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  chunks.forEach(a => chunks.filter(b => b !== a).sort((b, c) => d(a, b) - d(a, c)).slice(0, 2)
    .forEach(b => pairs.add(`${Math.min(a.i, b.i)}:${Math.max(a.i, b.i)}`)));
  return [...pairs].map(p => p.split(':').map(Number));
}

const chip = (c, extra = '') => `<span class="vx-chip d${c.doc}${extra}">#${c.i + 1}</span>`;

function screenHTML(data) {
  const { l, text, chunks } = data;
  const lang = data.lang;
  const sheets = [0, 1, 2].map(d => `
    <div class="vx-sheet d${d}" style="--d:${d}">
      <header><b>${text.kinds[d]}</b><span>${esc(text.docs[d])}</span>${d === 0 ? `<em class="vx-ocr"><span>${esc(l.scan)}</span><span>${esc(l.ocr)}</span></em>` : ''}</header>
      ${d === 0 ? '<i class="vx-scan"></i>' : ''}
      ${chunks.filter(c => c.doc === d).map(c => `<p class="vx-strip" style="--j:${c.k}"><span class="vx-tag">${esc(tagOf(c, l))}</span><span class="vx-text">${esc(c.text)}</span></p>`).join('')}
    </div>`).join('');

  const links = neighbourLinks(chunks);
  const plot = `
    <div class="vx-plot" data-fit>
      <svg viewBox="${SPACE.x} ${SPACE.y} ${SPACE.w} ${SPACE.h}" preserveAspectRatio="none" aria-hidden="true">
        ${data.clusters.map((cl, n) => {
          const m = cl.members.map(i => chunks[i]);
          const cx = mean(m.map(c => c.x)); const cy = mean(m.map(c => c.y));
          const rx = Math.max(...m.map(c => Math.abs(c.x - cx))) + 34; const ry = Math.max(...m.map(c => Math.abs(c.y - cy))) + 30;
          return `<ellipse class="vx-hull d${n}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
        }).join('')}
        ${links.map(([a, b]) => `<line class="vx-edge" x1="${chunks[a].x}" y1="${chunks[a].y}" x2="${chunks[b].x}" y2="${chunks[b].y}"/>`).join('')}
        <circle class="vx-search" cx="${QUERY.x}" cy="${QUERY.y}" r="${RADIUS}"/>
        ${data.dense.map(i => `<line class="vx-ray" x1="${QUERY.x}" y1="${QUERY.y}" x2="${chunks[i].x}" y2="${chunks[i].y}"/>`).join('')}
      </svg>
      ${chunks.map(c => `<span class="vx-dot d${c.doc}${data.dense.includes(c.i) ? ' near' : ''}" style="left:${pct(c.x, SPACE.x, SPACE.w)};top:${pct(c.y, SPACE.y, SPACE.h)};--i:${c.i}"><i></i>#${c.i + 1}</span>`).join('')}
      <span class="vx-qdot" style="left:${pct(QUERY.x, SPACE.x, SPACE.w)};top:${pct(QUERY.y, SPACE.y, SPACE.h)}"><i></i>${esc(l.question)}</span>
      <span class="vx-ringl" style="left:${pct(QUERY.x, SPACE.x, SPACE.w)};top:${pct(QUERY.y + RADIUS, SPACE.y, SPACE.h)}">${esc(l.nearest)}</span>
    </div>`;

  const c2 = chunks[1];
  const legend = `<ul class="vx-legend">${data.clusters.map((cl, n) => `<li class="d${n}"><i></i>${esc(cl.name)}</li>`).join('')}</ul>`;
  const termRe = new RegExp(`(${text.terms.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
  const qMarked = esc(text.question).replace(termRe, '<u>$1</u>');

  // Graph box geometry (percent): source passages in a column, entities on the right.
  const sources = [...new Set(data.entities.flatMap(e => e.from))].sort((a, b) => a - b);
  const srcY = i => 9 + (sources.indexOf(i) / (sources.length - 1)) * 82;
  const ent = data.entities.map(e => ({ ...e, px: 40 + ((e.x - 690) / 220) * 44, py: 12 + ((e.y - 215) / 305) * 76 }));
  const graph = `
    <div class="vx-gbox">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        ${ent.flatMap((e, n) => e.from.map(i => `<line class="vx-src-line" style="--n:${n}" x1="${e.px}" y1="${e.py}" x2="22" y2="${srcY(i)}"/>`)).join('')}
        ${data.relations.map(([a, b], r) => `<line class="vx-rel-line" style="--n:${r}" x1="${ent[a].px}" y1="${ent[a].py}" x2="${ent[b].px}" y2="${ent[b].py}"/>`).join('')}
      </svg>
      ${sources.map(i => `<span class="vx-src d${chunks[i].doc}" style="top:${srcY(i)}%"><b>#${i + 1}</b><small>${esc(chunks[i].text)}</small></span>`).join('')}
      ${data.relations.map(([a, b, label], r) => `<span class="vx-rel" style="--n:${r};left:${(ent[a].px + ent[b].px) / 2}%;top:${(ent[a].py + ent[b].py) / 2}%">${esc(label)}</span>`).join('')}
      ${ent.map((e, n) => `<span class="vx-ent" style="--n:${n};left:${e.px}%;top:${e.py}%"><b>${esc(e.name)}</b><small>${esc(text.types[e.type])}</small></span>`).join('')}
    </div>`;

  // Graph walk: passage -> entities -> passage, each link labelled with the relation it follows.
  const relBetween = (a, b) => {
    const hit = data.relations.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
    return hit ? `${hit[0] === b ? '← ' : ''}${hit[2]}${hit[0] === a ? ' →' : ''}` : '';
  };
  const chain = PATH.map((node, n) => {
    const link = n ? `<li class="vx-link${PATH[n - 1].entity != null && node.entity != null ? '' : ' dash'}" style="--n:${n}"><span>${esc(PATH[n - 1].entity != null && node.entity != null ? relBetween(PATH[n - 1].entity, node.entity) : '')}</span></li>` : '';
    const body = node.chunk != null
      ? `<li class="vx-node pas d${chunks[node.chunk].doc}${GRAPH.includes(node.chunk) ? ' found' : ''}" style="--n:${n}"><b>#${node.chunk + 1}</b><small>${esc(l.page)} ${chunks[node.chunk].page}</small></li>`
      : `<li class="vx-node ent" style="--n:${n}"><b>${esc(data.entities[node.entity].name)}</b><small>${esc(text.types[data.entities[node.entity].type])}</small></li>`;
    return link + body;
  }).join('');
  const g6 = chunks[GRAPH[0]];

  const keptSet = new Set(data.kept);
  const bars = RERANK.map(([i, s], n) => `<li class="${keptSet.has(i) ? 'kept' : 'drop'}" style="--s:${s};--n:${n}">
      ${chip(chunks[i])}<span class="vx-bar"><i></i></span><b>${scoreText(s, lang)}</b><em>${esc(keptSet.has(i) ? l.kept : l.dropped)}</em><span class="vx-snip">${esc(chunks[i].text)}</span></li>`).join('');

  const answer = text.answer.map(([s, n]) => `${esc(s)}${n ? `<sup class="vx-cite c${n}">[${n}]</sup>` : ''}`).join('');
  const srcs = data.kept.map((i, k) => `<li class="c${k + 1}" style="--n:${k}"><span class="vx-cite c${k + 1}">[${k + 1}]</span><span class="vx-tag">${esc(tagOf(chunks[i], l))} · ${esc(text.docs[chunks[i].doc])}</span><p>${esc(chunks[i].text)}</p></li>`).join('');

  return `
    <section class="vx-p vx-docs" data-on="0 1 2">
      <p class="vx-kick">${esc(l.yourDocs)}</p>
      <div class="vx-sheets">${sheets}</div>
      <p class="vx-q" data-on="0"><span>${esc(t('vhs.question'))}</span>${esc(text.question)}</p>
      <p class="vx-note n1" data-on="1">${esc(text.notes[1])}</p>
      <p class="vx-note n2" data-on="2">${esc(text.notes[2])}</p>
    </section>
    <section class="vx-p vx-space" data-on="3 4 6 7">
      <p class="vx-kick"><span data-on="4">${esc(l.vectorIndex)}</span><span data-on="7"><i class="sig sig-meaning"></i>${esc(l.meaning)}</span>&nbsp;</p>
      ${plot}
      <p class="vx-note n4" data-on="4">${esc(text.notes[4])}</p>
    </section>
    <section class="vx-p vx-side vx-embed" data-on="3">
      <div class="vx-card d0"><span class="vx-tag">${esc(tagOf(c2, l))}</span><p>${esc(c2.text)}</p></div>
      <p class="vx-vec"><span class="vx-arrow" aria-hidden="true">↓</span><code>${esc(l.vector)}</code><span>${esc(l.numbers)}</span></p>
      ${legend}
      <p class="vx-note">${esc(text.notes[3])}</p>
    </section>
    <section class="vx-p vx-side vx-kwi" data-on="4">
      <p class="vx-kick">${esc(l.keywordIndex)} · BM25</p>
      <ul class="vx-terms">${data.keywords.map(([term, ids], n) => `<li style="--n:${n}"><b>${esc(term)}</b><span>${ids.map(i => chip(chunks[i])).join('')}</span></li>`).join('')}</ul>
    </section>
    <section class="vx-p vx-side vx-ask" data-on="6">
      <p class="vx-kick">${esc(t('vhs.question'))}</p>
      <p class="vx-qcard">${esc(text.question)}</p>
      <p class="vx-vec"><span class="vx-arrow" aria-hidden="true">↓</span><span>${esc(l.numbers)}</span></p>
      <p class="vx-note">${esc(text.notes[6])}</p>
    </section>
    <section class="vx-p vx-side vx-lanes" data-on="7">
      <div class="vx-lane"><p class="vx-kick"><i class="sig sig-meaning"></i>${esc(l.meaning)}</p><p class="vx-chips">${data.dense.map(i => chip(chunks[i])).join('')}</p></div>
      <div class="vx-lane"><p class="vx-kick"><i class="sig sig-keywords"></i>${esc(l.keywords)}</p><p class="vx-qline">${qMarked}</p><p class="vx-chips">${data.sparseRank.map(i => chip(chunks[i])).join('')}</p></div>
      <div class="vx-lane fused"><p class="vx-kick">${esc(fill(l.fused, { n: data.hybrid.length }))}</p><ol class="vx-chips">${data.hybrid.map((i, n) => `<li style="--n:${n}"><small>${n + 1}</small>${chip(chunks[i])}</li>`).join('')}</ol></div>
      <p class="vx-note">${esc(text.notes[7])}</p>
    </section>
    <section class="vx-p vx-full vx-graph" data-on="5">
      ${graph}
      <p class="vx-note">${esc(text.notes[5])}</p>
    </section>
    <section class="vx-p vx-full vx-path" data-on="8">
      <p class="vx-kick"><i class="sig sig-graph"></i>${esc(fill(l.graphAdds, { g: `#${g6.i + 1}`, n: data.fusion.length }))}</p>
      <ol class="vx-chain">${chain}</ol>
      <div class="vx-card d${g6.doc} found"><span class="vx-tag">${esc(tagOf(g6, l))} · ${esc(text.docs[g6.doc])}</span><p>${esc(g6.text)}</p><em>${esc(text.notes[8])}</em></div>
    </section>
    <section class="vx-p vx-full vx-rerank" data-on="9">
      <p class="vx-kick">${esc(t('vhs.scores'))}</p>
      <ol class="vx-bars">${bars}</ol>
      <p class="vx-note">${esc(text.notes[9])}</p>
    </section>
    <section class="vx-p vx-full vx-answer" data-on="10">
      <p class="vx-kick">${esc(t('vhs.answer'))}</p>
      <p class="vx-ans">${answer}</p>
      <ol class="vx-srcs">${srcs}</ol>
      <p class="vx-note">${esc(text.notes[10])}</p>
    </section>`;
}

function logHTML(data) {
  const cites = data.text.answer.filter(([, n]) => n).length;
  const items = [
    t('vhs.e1', { n: data.text.docs.length }),
    t('vhs.e2', { n: data.chunks.length }),
    t('vhs.e3', { n: data.chunks.length }),
    t('vhs.e4'),
    t('vhs.e5', { n: data.entities.length, m: data.relations.length }),
    t('vhs.e6'),
    t('vhs.e7', { n: data.hybrid.length }),
    t('vhs.e8', { n: GRAPH.length }),
    t('vhs.e9', { n: data.kept.length }),
    t('vhs.e10', { n: cites }),
  ];
  return `<li class="vx-log-h">${esc(t('vhs.log'))}</li>${items.map((s, n) => `<li data-e="${n + 1}"><small>${String(n + 1).padStart(2, '0')}</small><span>${esc(s)}</span></li>`).join('')}`;
}

function cassetteHTML(data) {
  const { chunks, l, text } = data;
  const docs = [0, 1, 2].map(d => `<div class="cas doc d${d}" data-doc="${d}"><span class="cas-body"><span class="cas-label"><b>${text.kinds[d]}</b><span>${esc(text.docs[d])}</span></span><span class="cas-reels"><i></i><i></i></span></span>${d === 0 ? `<span class="cas-ocr">${esc(l.ocr)}</span>` : ''}</div>`).join('');
  const passages = chunks.map(c => `<div class="cas pas d${c.doc}" data-i="${c.i}" style="--i:${c.i}">
      <span class="cas-tab"></span>
      <span class="cas-body"><span class="cas-label"><b>#${c.i + 1}</b><small>${esc(l.page)} ${c.page}</small><i class="cas-bar"></i></span><span class="cas-reels"><i></i><i></i></span><span class="cas-leds"><i></i><i></i></span></span>
      <span class="cas-chip"></span><span class="cas-cite"></span></div>`).join('');
  return docs + passages;
}

function initTapeStory(stageEl) {
  if (!stageEl) return;
  const steps = document.querySelector('.hero .steps');
  const playhead = steps?.querySelector('.playhead');
  stageEl.innerHTML = `<div class="vx">
      <div class="vx-hud" aria-hidden="true"><span class="vx-rec"><i></i><span data-rec></span></span><span class="vx-count" data-count></span><span class="vx-ttl" data-ttl></span></div>
      <div class="vx-screen" aria-hidden="true"></div>
      <ol class="vx-log" aria-hidden="true"></ol>
      <div class="vx-arc" aria-hidden="true"><div class="vx-ring"></div><i class="vx-floor"></i></div>
    </div>`;
  const root = stageEl.firstElementChild;
  const screen = root.querySelector('.vx-screen');
  const log = root.querySelector('.vx-log');
  const ring = root.querySelector('.vx-ring');
  const arcBox = root.querySelector('.vx-arc');
  let data = null;
  let cas = { docs: [], pas: [] };
  let onList = [];
  let shownStage = -1;
  let geo = null;
  let last = null;
  let heads = [];

  const build = d => {
    data = d;
    screen.innerHTML = screenHTML(d);
    log.innerHTML = logHTML(d);
    ring.innerHTML = cassetteHTML(d);
    cas = { docs: [...ring.querySelectorAll('.cas.doc')], pas: [...ring.querySelectorAll('.cas.pas')] };
    onList = [...root.querySelectorAll('[data-on]')].map(node => [node, node.dataset.on.split(' ').map(Number)]);
    root.querySelector('[data-rec]').textContent = t('vhs.rec');
    shownStage = -1;
    measure();
  };

  // Geometry: cassette size from the arc width; the arc's angle step is the smallest that fits all twelve.
  const measure = () => {
    const w = arcBox.clientWidth || 600;
    const h = arcBox.clientHeight || 160;
    const compact = w < 620;
    // Wide arcs keep a shallow 11 degree step so side faces stay readable; narrow ones turn to what matters.
    const deg = compact ? 20 : 11;
    const fitCw = (w / 2 - 8) / ((1.1 / (deg * Math.PI / 180)) * Math.sin(Math.min(84, 5.5 * deg) * Math.PI / 180) + 0.5);
    const cw = Math.round(Math.max(58, Math.min(108, compact ? w / 5.6 : fitCw, h * 0.9)));
    const ch = Math.round(cw * 0.6);
    const dw = Math.round(Math.min(cw * 1.75, w / 3.4));
    const space = cw * 1.1;
    geo = { w, h, compact, cw, ch, dw, deg, R: space / (deg * Math.PI / 180), docDeg: 26, docR: (dw * 1.12) / (26 * Math.PI / 180) };
    root.classList.toggle('compact', compact);
    root.style.setProperty('--cw', `${cw}px`);
    root.style.setProperty('--ch', `${ch}px`);
    root.style.setProperty('--dw', `${dw}px`);
    root.querySelectorAll('[data-fit]').forEach(fit);
    const sheet = root.querySelector('.vx-sheet.d0');
    if (sheet) root.style.setProperty('--scan-h', `${Math.max(40, sheet.clientHeight - 40)}px`);
    if (steps) heads = [...steps.querySelectorAll('button[data-step]')].map(b => [b.offsetLeft, b.offsetWidth]);
    if (last) draw(last);
  };
  // The vector-space plot keeps the example's proportions so the search ring stays a circle.
  const fit = node => {
    const box = node.parentElement;
    const kick = box.querySelector('.vx-kick');
    const aw = box.clientWidth;
    const ah = box.clientHeight - (kick ? kick.offsetHeight + 8 : 0) - 16;
    const ratio = SPACE.w / SPACE.h;
    const wpx = Math.max(60, Math.min(aw, ah * ratio));
    node.style.width = `${wpx.toFixed(0)}px`;
    node.style.height = `${(wpx / ratio).toFixed(0)}px`;
  };

  const place = (node, x, y, z, ry, s, o) => {
    const v = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) scale(${s.toFixed(3)})`;
    if (node._t !== v) { node._t = v; node.style.transform = v; }
    const ov = o.toFixed(3);
    if (node._o !== ov) { node._o = ov; node.style.opacity = ov; node.style.visibility = o < 0.01 ? 'hidden' : 'visible'; }
  };
  const onArc = (offset, deg, R) => {
    const a = Math.max(-86, Math.min(86, offset * deg));
    const r = a * Math.PI / 180;
    return { x: R * Math.sin(r), z: R * (Math.cos(r) - 1), ry: a, fade: clamp01((88 - Math.abs(offset * deg)) / 16) };
  };

  // Where the arc is turned to at the end of each stage (passage index at the front).
  const middle = list => (Math.min(...list) + Math.max(...list)) / 2;
  const focusAt = s => {
    const desk = [5.5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5, mean(data.hybrid), mean(data.fusion), middle(data.kept), middle(data.kept)];
    const narrow = [1, 1, 1.5, 9.5, 5.5, mean(data.entities.flatMap(e => e.from)), 1.5, mean(data.hybrid), GRAPH[0], middle(data.kept), middle(data.kept)];
    return (geo.compact ? narrow : desk)[s];
  };
  // Lift (px up), depth push (px) and brightness of a passage cassette at the end of each stage.
  const poseAt = (s, i) => {
    const cand = data.fusion.includes(i);
    const kept = data.kept.includes(i);
    if (s <= 6) return [0, 0, 1];
    if (s === 7) return data.hybrid.includes(i) ? [12, 0, 1] : [0, -70, 0.38];
    if (s === 8) return cand ? [GRAPH.includes(i) ? 22 : 12, 0, 1] : [0, -70, 0.38];
    if (s === 9) return kept ? [24, 30, 1] : cand ? [-6, -50, 0.5] : [0, -90, 0.28];
    return kept ? [28, 40, 1] : [0, -90, 0.24];
  };

  const setStage = stage => {
    shownStage = stage;
    root.dataset.stage = String(stage);
    for (let n = 0; n <= STAGE_COUNT; n++) root.classList.toggle(`s${n}`, n <= stage);
    onList.forEach(([node, list]) => node.classList.toggle('on', list.includes(stage)));
    root.querySelector('[data-count]').textContent = `${t('vhs.step')} ${String(stage).padStart(2, '0')} / ${STAGE_COUNT}`;
    root.querySelector('[data-ttl]').textContent = stage ? t(`story.s${stage}.title`) : t('story.label');
    log.querySelectorAll('[data-e]').forEach(li => {
      const n = Number(li.dataset.e);
      li.classList.toggle('got', n <= stage);
      li.classList.toggle('new', n === stage);
      li.classList.toggle('old', n < stage - 2);
      li.classList.toggle('older', n < stage - 1);
    });
    // Stickers whose text depends on the stage: fused rank, then the example's reranker score, then the citation.
    const rank = new Map(data.fusion.map((i, n) => [i, n + 1]));
    const score = new Map(RERANK);
    cas.pas.forEach((node, i) => {
      const tab = node.querySelector('.cas-tab');
      const dense = data.dense.includes(i);
      const sparse = data.sparseRank.includes(i);
      tab.className = `cas-tab${dense ? ' m' : ''}${sparse ? ' k' : ''}${GRAPH.includes(i) ? ' g' : ''}`;
      const k = data.kept.indexOf(i);
      const c = node.querySelector('.cas-chip');
      c.textContent = stage >= 9 && score.has(i) && (stage === 9 || k >= 0) ? scoreText(score.get(i), data.lang) : rank.has(i) && (stage === 7 ? data.hybrid.includes(i) : stage === 8) ? String(rank.get(i)) : '';
      const cite = node.querySelector('.cas-cite');
      cite.textContent = k >= 0 && stage >= 10 ? `[${k + 1}]` : '';
      cite.className = `cas-cite${k >= 0 ? ` c${k + 1}` : ''}`;
      node.classList.toggle('ent', data.entities.some(e => e.from.includes(i)));
    });
  };

  function draw(state) {
    if (!data || !geo) return;
    const { stage } = state;
    const local = state.reduced || stage === 0 ? 1 : Math.min(1, state.local);
    if (stage !== shownStage) setStage(stage);
    const k = ease(local);
    const kv = k.toFixed(3);
    if (root._k !== kv) { root._k = kv; root.style.setProperty('--k', kv); root.style.setProperty('--in', Math.min(1, 0.35 + local * 6).toFixed(3)); }

    // Playhead on the frame scrubber: inside the current frame by how far the step has played.
    if (playhead && heads.length) {
      const x = stage ? heads[stage - 1][0] + heads[stage - 1][1] * local : Math.max(0, heads[0][0] - 10);
      const v = `translateX(${x.toFixed(1)}px)`;
      if (playhead._t !== v) { playhead._t = v; playhead.style.transform = v; }
    }

    const { cw, deg, R, docDeg, docR, compact } = geo;
    const unit = cw / 100;
    const k2 = ease(clamp01(local / 0.6));
    const focus = stage <= 1 ? focusAt(0) : mix(focusAt(stage - 1), focusAt(stage), k2);
    // 0 Intro, 1 Upload: three document cassettes. 2 Split: they open into their four passage cassettes.
    const split = stage < 2 ? 0 : stage === 2 ? k2 : 1;
    const docPos = cas.docs.map((node, d) => {
      const p = onArc(d - 1, docDeg, docR);
      const lift = stage === 1 ? Math.sin(Math.PI * clamp01(local * 1.6 - d * 0.25)) * 14 * unit : 0;
      place(node, p.x, -lift, p.z, p.ry, 1 - split * 0.35, 1 - split);
      return p;
    });
    cas.pas.forEach((node, i) => {
      const c = data.chunks[i];
      const p = onArc(i - focus, deg, R);
      const a = poseAt(Math.max(0, stage - 1), i);
      const b = poseAt(stage, i);
      const lift = mix(a[0], b[0], k2) * unit * (compact ? 0.8 : 1);
      const push = mix(a[1], b[1], k2) * unit;
      const lit = mix(a[2], b[2], k2);
      const from = docPos[c.doc];
      const x = mix(from.x, p.x, split);
      const z = mix(from.z, p.z, split) + push;
      const ry = mix(from.ry, p.ry, split);
      place(node, x, -lift, z, ry, 1, split * p.fade);
      const bar = stage > 3 ? 1 : stage === 3 ? clamp01(local * 2.2 - (compact ? Math.abs(i - 1.5) / 9 : i / 12) * 1.2) : 0;
      const bv = bar.toFixed(2);
      if (node._b !== bv) { node._b = bv; node.style.setProperty('--bar', bv); }
      const lv = lit.toFixed(3);
      if (node._l !== lv) { node._l = lv; node.style.setProperty('--lit', lv); }
    });
  }

  let lang = null;
  initStory(stageEl, {
    render: state => {
      if (state.lang !== lang) { lang = state.lang; build(state.data); }
      last = state;
      draw(state);
    },
    resize: () => measure(),
  });
  if (steps) new ResizeObserver(() => measure()).observe(steps);
}


if (globalThis.document) {
  document.documentElement.lang = getLang();
  applyI18n();
  document.title = 'RAGIFY';
  mountLangSwitch(document.querySelector('[data-lang-switch]'));
  document.querySelectorAll('[data-logo]').forEach(mountLogo);
  initFlow(document.querySelector('[data-flow]'), document.querySelector('[data-scrub]'));
  initTapeStory(document.getElementById('story-stage'));
}

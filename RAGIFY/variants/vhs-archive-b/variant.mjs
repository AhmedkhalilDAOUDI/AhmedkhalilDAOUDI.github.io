import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';

addStrings({
  en: {
    'archive.eyebrow': 'THE DOCUMENT ARCHIVE',
    'archive.label': 'Document archive',
    'archive.selected': 'SELECTED DOCUMENT',
    'archive.cover': 'RAGIFY / ARCHIVE',
    'archive.scrub': 'Browse documents',
    'archive.methods': 'RETRIEVAL / METHODS',
    'archive.next': 'YOUR ARCHIVE, NEXT',
  },
  fr: {
    'archive.eyebrow': 'LES ARCHIVES DOCUMENTAIRES',
    'archive.label': 'Archives documentaires',
    'archive.selected': 'DOCUMENT SÉLECTIONNÉ',
    'archive.cover': 'RAGIFY / ARCHIVES',
    'archive.scrub': 'Parcourir les documents',
    'archive.methods': 'RECHERCHE / MÉTHODES',
    'archive.next': 'À VOUS DE CRÉER VOS ARCHIVES',
  },
});

const documents = [
  ['PDF', 'coral', 'bars'], ['DOCX', 'ink', 'lines'], ['MD', 'ochre', 'dots'],
  ['PDF', 'violet', 'rings'], ['TXT', 'teal', 'lines'], ['PDF', 'blue', 'grid'],
  ['DOCX', 'paper', 'quote'], ['MD', 'green', 'rings'], ['PDF', 'amber', 'grid'],
  ['TXT', 'slate', 'bars'],
];
const deck = document.querySelector('[data-archive-deck]');
const range = document.querySelector('[data-archive-range]');
const title = document.querySelector('[data-archive-title]');
const count = document.querySelector('[data-archive-count]');
const headingCount = document.querySelector('.eyebrow > span:last-child');
let selected = 0;
if (documents.length !== Number(range.max)) throw new Error('Archive count must match the timeline');

for (const [index, [kind, color, art]] of documents.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `archive-cover color-${color} art-${art}`;
  button.dataset.index = String(index);
  button.innerHTML = `<span class="cover-spine" aria-hidden="true"><span>${kind}</span><span>${String(index + 1).padStart(2, '0')}</span></span><span class="cover-face" aria-hidden="true"><span class="cover-top"><span data-i18n="archive.cover"></span><span>${String(index + 1).padStart(2, '0')}</span></span><span class="cover-art"></span><span class="cover-kind">${kind}</span><span class="cover-title"></span><span class="cover-rule"></span></span>`;
  button.addEventListener('click', () => select(index));
  deck.append(button);
}
const covers = [...deck.children];

function select(index) {
  selected = Math.max(0, Math.min(documents.length - 1, index));
  const label = t(`cover.${selected + 1}`);
  const fraction = `${String(selected + 1).padStart(2, '0')} / 10`;
  title.textContent = label;
  count.textContent = fraction;
  headingCount.textContent = fraction;
  range.value = String(selected + 1);
  range.setAttribute('aria-valuetext', label);
  range.style.setProperty('--progress', `${selected / 9 * 100}%`);
  covers.forEach((cover, i) => {
    const offset = i - selected;
    const distance = Math.abs(offset);
    cover.style.setProperty('--offset', String(offset));
    cover.style.setProperty('--distance', String(distance));
    cover.style.setProperty('--angle', `${offset === 0 ? 0 : -Math.sign(offset) * Math.min(73, 43 + distance * 7)}deg`);
    cover.style.zIndex = String(20 - distance);
    cover.classList.toggle('is-selected', i === selected);
    cover.tabIndex = i === selected ? 0 : -1;
    cover.setAttribute('aria-label', `${t(`cover.${i + 1}`)}, ${documents[i][0]}`);
    cover.setAttribute('aria-pressed', String(i === selected));
    cover.querySelector('.cover-title').textContent = t(`cover.${i + 1}`);
  });
}

range.addEventListener('input', () => select(Number(range.value) - 1));
document.addEventListener('langchange', () => select(selected));
document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
for (const logo of document.querySelectorAll('[data-logo]')) mountLogo(logo);
select(0);


// One set of passage frames travels through the whole reel; the shared controller supplies its clock.
const film = document.getElementById('story-stage');
const words = {
  en: { reel:'RAGIFY / WORKED EXAMPLE', frame:'FRAME', previous:'PREVIOUS', next:'NEXT', source:'SOURCE',
    shortDocs:['Q3 report', 'Contract', 'Handbook'],
    scan:'SCAN → OCR → TEXT', passages:'12 PASSAGES', semantic:'VECTOR INDEX', keyword:'BM25 INDEX',
    graph:'LINKED FACTS', question:'QUESTION → VECTOR', search:'MEANING + KEYWORDS',
    merged:'RANK FUSION', extra:'GRAPH ONLY', rerank:'EXAMPLE RERANKER SCORES',
    kept:'KEPT', dropped:'DROPPED', cited:'CITED ANSWER', page:'p.',
    route:'PASSAGE → ENTITIES → PASSAGE', note:'The same numbered passages move through every frame.',
  },
  fr: { reel:'RAGIFY / EXEMPLE', frame:'IMAGE', previous:'PRÉCÉDENTE', next:'SUIVANTE', source:'SOURCE',
    shortDocs:['Rapport T3', 'Contrat', 'Manuel'],
    scan:'SCAN → OCR → TEXTE', passages:'12 PASSAGES', semantic:'INDEX VECTORIEL', keyword:'INDEX BM25',
    graph:'FAITS RELIÉS', question:'QUESTION → VECTEUR', search:'SENS + MOTS-CLÉS',
    merged:'FUSION DES RANGS', extra:'GRAPHE SEUL', rerank:'SCORES DU MODÈLE DE RECLASSEMENT',
    kept:'GARDÉ', dropped:'ÉCARTÉ', cited:'RÉPONSE CITÉE', page:'p.',
    route:'PASSAGE → ENTITÉS → PASSAGE', note:'Les mêmes passages numérotés traversent chaque image.',
  },
};
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const nn = n => String(n).padStart(2, '0');
const label = (data, i) => `#${nn(i + 1)} · ${data.l.page} ${data.chunks[i].page}`;
const source = (data, i) => `${data.text.docs[data.chunks[i].doc]} · ${label(data, i)}`;
const card = (text, extra = '') => `<div class="scene-note ${extra}">${text}</div>`;

film.innerHTML = `<div class="film-meta"><span class="record-light" aria-hidden="true"></span><span data-reel></span><span class="film-time" data-time></span></div>
  <div class="film-window"><div class="film-sprockets" aria-hidden="true"></div>
  <div class="film-frames"><div class="side-frame prev-frame" aria-hidden="true"><small data-prev-label></small><strong data-prev-number></strong><span data-prev-title></span></div>
  <div class="main-frame"><div class="frame-head"><span data-frame-number></span><strong data-frame-title></strong></div>
  <div class="film-canvas"><div class="scene-backdrop" data-backdrop></div><div class="passage-layer"></div><div class="scene-overlay" data-overlay></div></div>
  <div class="frame-foot" data-frame-foot></div></div>
  <div class="side-frame next-frame" aria-hidden="true"><small data-next-label></small><strong data-next-number></strong><span data-next-title></span></div></div>
  <div class="film-sprockets" aria-hidden="true"></div></div>
  <div class="film-transport"><div class="chapter-line" data-chapters></div><span class="playhead" aria-hidden="true"></span></div>`;
const canvas = film.querySelector('.film-canvas');
const passageLayer = film.querySelector('.passage-layer');
const passageEls = Array.from({ length: 12 }, (_, i) => {
  const el = document.createElement('div');
  el.className = `film-passage document-${Math.floor(i / 4)}`;
  el.innerHTML = `<span class="passage-notch" aria-hidden="true"></span><span class="passage-id"></span><span class="passage-page"></span>`;
  passageLayer.append(el);
  return el;
});
let sceneWidth = 640;
let sceneHeight = 400;
let lastScene = '';
const pos = (x, y, opacity = 1, scale = 1) => ({ x, y, opacity, scale });

function positions(stage, data) {
  const off = Array.from({ length: 12 }, (_, i) => pos(16 + Math.floor(i / 4) * 34, 65, 0, .5));
  if (stage < 2) return off;
  if (stage === 2) return off.map((_, i) => pos(14 + (i % 4) * 24, 13 + Math.floor(i / 4) * 17));
  if (stage === 3 || stage === 6) return off.map((_, i) => sceneWidth < 450
    ? pos(14 + (i % 4) * 24, (stage === 6 ? 50 : 28) + Math.floor(i / 4) * 19, 1, .85)
    : pos(10 + Math.floor(i / 4) * 32 + (i % 2) * 12, (stage === 6 ? 51 : 32) + Math.floor((i % 4) / 2) * 20, 1, .85));
  if (stage === 4) return off.map((_, i) => sceneWidth < 450
    ? pos(14 + (i % 4) * 24, 27 + Math.floor(i / 4) * 19, 1, .75)
    : pos(10 + (i % 6) * 16, 36 + Math.floor(i / 6) * 25, 1, .75));
  if (stage === 5) return off.map((_, i) => i === 1 ? pos(12, 55, 1, 1.1) : i === 6 ? pos(87, 55, 1, 1.1)
    : pos(-20, 82, 0, .58));
  if (stage === 7 || stage === 8) {
    const order = stage === 7 ? data.hybrid : data.fusion;
    return off.map((_, i) => {
      const rank = order.indexOf(i);
      return rank < 0 ? pos(i === GRAPH[0] ? 108 : 50, 72, 0, .55)
        : pos(10 + (rank % 3) * 40, (stage === 8 ? 28 : 37) + Math.floor(rank / 3) * 24, 1, 1);
    });
  }
  if (stage === 9) return off.map((_, i) => {
    const rank = RERANK.findIndex(([id]) => id === i);
    return rank < 0 ? pos(50, 75, 0, .5)
      : pos(10 + (rank % 3) * 40, 34 + Math.floor(rank / 3) * 27, rank < 3 ? 1 : .42, rank < 3 ? 1 : .78);
  });
  return off.map((_, i) => {
    const rank = data.kept.indexOf(i);
    return rank < 0 ? pos(50, 75, 0, .5) : pos(15 + rank * 35, 17, 1, 1);
  });
}

function scene(stage, data, w) {
  if (w.shortDocs.length !== data.text.docs.length) throw new Error('Film document labels must match the example');
  const title = n => n ? t(`story.s${n}.title`) : t('story.label');
  const docs = data.text.docs.map((_, i) => `<div class="document-tile document-${i}"><span>${escapeText(data.text.kinds[i])}</span><strong>${escapeText(w.shortDocs[i])}</strong><i aria-hidden="true"></i></div>`).join('');
  const passageSentence = i => card(`<small>${escapeText(source(data, i))}</small><strong>${escapeText(data.chunks[i].text)}</strong>`, 'sentence-note');
  let backdrop = '';
  let overlay = '';
  if (stage === 0 || stage === 1) {
    backdrop = `<div class="document-row">${docs}</div>`;
    overlay = stage === 0 ? card(escapeText(w.note), 'bottom-note')
      : `<div class="scan-line" aria-hidden="true"></div>${card(escapeText(w.scan), 'scan-stamp')}`;
  } else if (stage === 2) {
    backdrop = `<div class="document-rails"><span>${escapeText(data.text.docs[0])}</span><span>${escapeText(data.text.docs[1])}</span><span>${escapeText(data.text.docs[2])}</span></div>`;
    overlay = passageSentence(1);
  } else if (stage === 3) {
    backdrop = `<div class="topic-areas">${data.clusters.map((group, i) => `<div class="topic-area document-${i}"><span>${escapeText(group.name)}</span></div>`).join('')}</div>`;
    overlay = card(`<small>${escapeText(data.l.numbers)}</small><strong>${escapeText(data.l.vector)}</strong>`, 'vector-stamp');
  } else if (stage === 4) {
    backdrop = `<div class="index-rails"><div><span>${escapeText(w.semantic)}</span><i aria-hidden="true"></i></div><div><span>${escapeText(w.keyword)}</span><i aria-hidden="true"></i></div></div>`;
    overlay = card(escapeText(data.text.keywords.slice(0, 3).join(' · ')), 'keyword-stamp');
  } else if (stage === 5) {
    const entities = PATH.filter(node => node.entity !== undefined).map(node => data.entities[node.entity].name);
    backdrop = `<div class="graph-wire" aria-hidden="true"></div>`;
    overlay = `<div class="graph-label">${escapeText(w.route)}</div><div class="entity-route">${entities.map(name => `<span>${escapeText(name)}</span>`).join('<b aria-hidden="true">→</b>')}</div>`;
  } else if (stage === 6) {
    backdrop = `<div class="question-beam" aria-hidden="true"></div><div class="topic-areas">${data.clusters.map((group, i) => `<div class="topic-area document-${i}"><span>${escapeText(group.name)}</span></div>`).join('')}</div>`;
    overlay = card(`<small>${escapeText(w.question)}</small><strong>${escapeText(data.text.question)}</strong><em>${escapeText(data.l.vector)}</em>`, 'question-card');
  } else if (stage === 7) {
    backdrop = `<div class="retrieval-rails"><span>${escapeText(w.semantic)} · ${data.dense.map(i => `#${nn(i + 1)}`).join(' ')}</span><span>${escapeText(w.keyword)} · ${data.sparseRank.map(i => `#${nn(i + 1)}`).join(' ')}</span></div>`;
    overlay = card(`${escapeText(w.merged)} · ${data.hybrid.length}`, 'result-stamp');
  } else if (stage === 8) {
    backdrop = `<div class="graph-wire" aria-hidden="true"></div>`;
    overlay = `<div class="graph-label">${escapeText(w.extra)} · ${escapeText(w.route)}</div>${passageSentence(GRAPH[0])}`;
  } else if (stage === 9) {
    backdrop = `<div class="rank-rails"><span>${escapeText(w.kept)}</span><span>${escapeText(w.dropped)}</span></div>`;
    overlay = `<div class="score-strip">${RERANK.map(([id, score]) => `<span>#${nn(id + 1)} <b>${score.toFixed(2)}</b></span>`).join('')}</div><div class="score-label">${escapeText(w.rerank)}</div>`;
  } else {
    backdrop = `<div class="citation-lines" aria-hidden="true"><i></i><i></i><i></i></div>`;
    overlay = `<div class="answer-sheet"><small>${escapeText(w.cited)}</small><strong>${data.text.answer.map(([part, citation]) => `${escapeText(part)}${citation ? `<sup>[${citation}]</sup>` : ''}`).join('')}</strong>
      <div class="source-sentences">${data.kept.map((id, i) => `<p><b>[${i + 1}] ${escapeText(source(data, id))}</b><span>${escapeText(data.chunks[id].text)}</span></p>`).join('')}</div></div>`;
  }
  film.querySelector('[data-backdrop]').innerHTML = backdrop;
  film.querySelector('[data-overlay]').innerHTML = overlay;
  film.querySelector('[data-reel]').textContent = w.reel;
  film.querySelector('[data-frame-foot]').textContent = `${w.reel} · ${w.frame} ${nn(stage)}`;
  film.querySelector('[data-frame-number]').textContent = `${w.frame} ${nn(stage)} / ${nn(STAGE_COUNT)}`;
  film.querySelector('[data-frame-title]').textContent = title(stage);
  for (const [side, n] of [['prev', stage - 1], ['next', stage + 1]]) {
    film.querySelector(`[data-${side}-label]`).textContent = side === 'prev' ? w.previous : w.next;
    film.querySelector(`[data-${side}-number]`).textContent = n < 0 || n > STAGE_COUNT ? '—' : nn(n);
    film.querySelector(`[data-${side}-title]`).textContent = n < 0 || n > STAGE_COUNT ? '' : title(n);
  }
  film.querySelector('[data-chapters]').innerHTML = Array.from({length: STAGE_COUNT + 1}, (_, i) => `<span class="chapter-mark ${i === stage ? 'current' : ''}">${nn(i)}</span>`).join('');
  passageEls.forEach((el, i) => {
    el.querySelector('.passage-id').textContent = `#${nn(i + 1)}`;
    el.querySelector('.passage-page').textContent = `${w.page}${data.chunks[i].page}`;
    el.classList.toggle('kept', stage >= 9 && data.kept.includes(i));
  });
  film.dataset.stage = String(stage);
}

initStory(film, {
  resize: () => { const bounds = canvas.getBoundingClientRect(); sceneWidth = bounds.width; sceneHeight = bounds.height; },
  render: ({ stage, local, lang, data }) => {
    const w = words[lang] || words.en;
    const key = `${stage}:${lang}`;
    if (key !== lastScene) { scene(stage, data, w); lastScene = key; }
    const play = stage === 0 ? 1 : Math.max(0, Math.min(1, local));
    const from = positions(Math.max(0, stage - 1), data);
    const to = positions(stage, data);
    passageEls.forEach((el, i) => {
      const a = from[i], b = to[i];
      const x = a.x + (b.x - a.x) * play;
      const y = a.y + (b.y - a.y) * play;
      const scale = a.scale + (b.scale - a.scale) * play;
      el.style.transform = `translate3d(${(x * sceneWidth / 100).toFixed(1)}px, ${(y * sceneHeight / 100).toFixed(1)}px, 0) translate(-50%,-50%) scale(${scale.toFixed(3)})`;
      el.style.opacity = stage === 5 && i !== 1 && i !== GRAPH[0] ? '0'
        : (a.opacity + (b.opacity - a.opacity) * play).toFixed(3);
    });
    film.style.setProperty('--play', play.toFixed(3));
    film.style.setProperty('--position', `${((stage + play) / (STAGE_COUNT + 1) * 100).toFixed(2)}%`);
    film.querySelector('[data-time]').textContent = `TC 00:00:${nn(stage)}:${nn(Math.floor(play * 24))}`;
  },
});

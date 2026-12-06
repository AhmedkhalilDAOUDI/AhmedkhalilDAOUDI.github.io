import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory, example, GRAPH, PATH, RERANK } from '../../js/story.mjs';

addStrings({
  en: {
    'gallery.eyebrow': 'RAGIFY / THE EVIDENCE ROUTE', 'gallery.wall': 'Worked example exhibits',
    'gallery.collection': 'COLLECTION 01 / A CITED ANSWER', 'gallery.floor': 'SCROLL TO TRACE THE EVIDENCE',
    'gallery.exhibit': 'WORKED EXAMPLE', 'gallery.route': 'A wall of passages becomes a route to the answer.',
    'gallery.methods': 'SIX WAYS TO SEARCH', 'gallery.end': 'END OF ROUTE / START YOURS', 'gallery.top': 'Back to top ↑',
    'gallery.open': 'Open source passage', 'gallery.source': 'Source passage', 'gallery.page': 'page',
    'gallery.exhibits': 'Exhibits', 'gallery.routeLabel': 'Evidence route', 'gallery.document': 'Document',
    'gallery.passage': 'Passage', 'gallery.vector': 'Vector', 'gallery.keyword': 'Keyword',
    'gallery.semantic': 'Meaning', 'gallery.graph': 'Graph', 'gallery.candidates': 'Candidates',
    'gallery.kept': 'Kept', 'gallery.dropped': 'Dropped', 'gallery.question': 'Question',
    'gallery.answer': 'Cited answer', 'gallery.ocr': 'Scanned page → OCR',
    'gallery.vectorIndex': 'Neo4j vector index', 'gallery.keywordIndex': 'BM25 keyword index',
    'gallery.fused': 'Merged by rank fusion', 'gallery.extra': 'Reached only through the graph',
    'gallery.scores': 'Example reranker scores', 'gallery.noConfidence': 'Scores in this worked example',
    'gallery.openCitation': 'Open citation {n} source', 'gallery.from': 'From', 'gallery.noSearch': 'Not found by search',
  },
  fr: {
    'gallery.eyebrow': 'RAGIFY / PARCOURS DES PREUVES', 'gallery.wall': 'Expositions de l’exemple',
    'gallery.collection': 'COLLECTION 01 / UNE RÉPONSE CITÉE', 'gallery.floor': 'DÉFILEZ POUR SUIVRE LES PREUVES',
    'gallery.exhibit': 'EXEMPLE CONCRET', 'gallery.route': 'Un mur de passages devient un parcours vers la réponse.',
    'gallery.methods': 'SIX FAÇONS DE CHERCHER', 'gallery.end': 'FIN DU PARCOURS / DÉBUT DU VÔTRE', 'gallery.top': 'Retour en haut ↑',
    'gallery.open': 'Ouvrir le passage source', 'gallery.source': 'Passage source', 'gallery.page': 'page',
    'gallery.exhibits': 'Pièces', 'gallery.routeLabel': 'Parcours des preuves', 'gallery.document': 'Document',
    'gallery.passage': 'Passage', 'gallery.vector': 'Vecteur', 'gallery.keyword': 'Mot-clé',
    'gallery.semantic': 'Sens', 'gallery.graph': 'Graphe', 'gallery.candidates': 'Candidats',
    'gallery.kept': 'Gardés', 'gallery.dropped': 'Écartés', 'gallery.question': 'Question',
    'gallery.answer': 'Réponse citée', 'gallery.ocr': 'Page scannée → OCR',
    'gallery.vectorIndex': 'Index vectoriel Neo4j', 'gallery.keywordIndex': 'Index lexical BM25',
    'gallery.fused': 'Fusion des rangs', 'gallery.extra': 'Atteint uniquement par le graphe',
    'gallery.scores': 'Scores du reclasseur dans cet exemple', 'gallery.noConfidence': 'Scores dans cet exemple',
    'gallery.openCitation': 'Ouvrir la source de la citation {n}', 'gallery.from': 'De', 'gallery.noSearch': 'Absent des résultats de recherche',
  },
});

const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const L = key => esc(t(`gallery.${key}`));
const sourceIds = [1, 5, 6];
const sample = example('en');
if (sourceIds.some((id, n) => id !== sample.kept[n]) || GRAPH[0] !== PATH.at(-1).chunk)
  throw new Error('Worked example citation route changed');
const source = (data, i) => `<strong>${L('source')} ${i + 1}</strong><small>${esc(data.text.docs[data.chunks[i].doc])} · ${L('page')} ${data.chunks[i].page}</small><p>${esc(data.chunks[i].text)}</p>`;
const answer = data => data.text.answer.map(([words, n]) => `${esc(words)}${n ? ` <button class="citation" type="button" data-source="${sourceIds[n - 1]}" aria-label="${esc(t('gallery.openCitation', { n }))}">[${n}]</button>` : ''}`).join('');

const wall = document.querySelector('#wall-grid');
const wallSource = document.querySelector('#wall-source');
function drawWall() {
  const data = example(getLang());
  wall.innerHTML = sourceIds.concat([2, 4, 11]).map((i, n) => `<button class="wall-card" type="button" data-wall-source="${i}"><small>0${n + 1} / ${L('passage')} ${i + 1}</small><strong>${esc(data.text.docs[data.chunks[i].doc])}</strong><span>${esc(data.chunks[i].text)}</span><em>${L('open')} ↗</em></button>`).join('');
  wallSource.innerHTML = source(data, Number(wallSource.dataset.selected ?? sourceIds[0]));
}
wall.addEventListener('click', event => {
  const button = event.target.closest('[data-wall-source]');
  if (!button) return;
  wallSource.dataset.selected = button.dataset.wallSource;
  wallSource.innerHTML = source(example(getLang()), Number(button.dataset.wallSource));
  wall.querySelectorAll('[data-wall-source]').forEach(card => card.setAttribute('aria-pressed', String(card === button)));
});
document.addEventListener('langchange', drawWall);

const stageEl = document.querySelector('#story-stage');
stageEl.innerHTML = '<div class="route-head"></div><div class="route-field"><div class="field-decor" aria-hidden="true"></div><div class="passage-objects"></div></div><div class="route-detail"></div><div class="route-foot"></div>';
const head = stageEl.querySelector('.route-head');
const decor = stageEl.querySelector('.field-decor');
const field = stageEl.querySelector('.route-field');
const detail = stageEl.querySelector('.route-detail');
const foot = stageEl.querySelector('.route-foot');
const objects = stageEl.querySelector('.passage-objects');
const cards = Array.from({ length: 12 }, (_, i) => {
  const card = document.createElement('div');
  card.className = 'passage-object';
  card.dataset.passage = i;
  card.innerHTML = `<span>#${i + 1}</span><i aria-hidden="true"></i><small></small>`;
  objects.append(card);
  return card;
});
let selectedSource = sourceIds[0];
let sceneKey = '';

const pos = (x, y, scale = 1, opacity = 1) => ({ x, y, scale, opacity });
const grid = (columns, rows, x0, xStep, y0, yStep, scale = 1) =>
  Array.from({ length: columns * rows }, (_, i) => pos(x0 + i % columns * xStep, y0 + Math.floor(i / columns) * yStep, scale));
const wallLayout = grid(4, 3, 15, 23, 18, 31);
const docLayout = Array.from({ length: 12 }, (_, i) => pos(17 + Math.floor(i / 4) * 33, 21 + i % 4 * 19, .72));
const splitLayout = grid(4, 3, 15, 23, 18, 31, .9);
const topicLayout = Array.from({ length: 12 }, (_, i) => pos(11 + Math.floor(i / 4) * 33 + i % 2 * 13, 39 + Math.floor(i % 4 / 2) * 30, .72));
const indexLayout = grid(6, 2, 10, 16, 38, 35, .62);
const graphLayout = Array.from({ length: 12 }, (_, i) => pos(10 + i % 6 * 16, 84, .48, .22));
graphLayout[1] = pos(16, 47, .92);
graphLayout[6] = pos(84, 47, .92);
const questionLayout = grid(4, 3, 16, 23, 40, 25, .62);
const answerLayout = Array.from({ length: 12 }, (_, i) => pos(50, 90, .5, 0));
sourceIds.forEach((id, n) => { answerLayout[id] = pos(20 + n * 30, 53, 1.12); });

function layout(stage, data) {
  if (stage === 0) return wallLayout;
  if (stage === 1) return docLayout;
  if (stage === 2) return splitLayout;
  if (stage === 3) return topicLayout;
  if (stage === 4) return indexLayout;
  if (stage === 5) return graphLayout;
  if (stage === 6) return questionLayout;
  if (stage === 7 || stage === 8) {
    const order = stage === 7 ? data.hybrid : data.fusion;
    const positions = Array.from({ length: 12 }, (_, i) => pos(11 + i % 6 * 16, 88, .5, .16));
    order.forEach((id, n) => { positions[id] = pos(12 + n * (76 / Math.max(order.length - 1, 1)), 50, .78); });
    if (stage === 8) positions[GRAPH[0]] = pos(88, 50, 1.02);
    return positions;
  }
  if (stage === 9) {
    const positions = Array.from({ length: 12 }, (_, i) => pos(10 + i % 6 * 16, 91, .45, .12));
    RERANK.forEach(([id], n) => { positions[id] = pos(18 + n % 3 * 32, 38 + Math.floor(n / 3) * 40, .83, n < 3 ? 1 : .45); });
    return positions;
  }
  return answerLayout;
}

const stamp = (key, body = '') => `<span class="field-stamp">${L(key)}</span>${body}`;
function decoration(stage, data) {
  switch (stage) {
    case 0: return '<div class="wall-lines"></div>';
    case 1: return data.text.docs.map((doc, i) => `<div class="doc-sheet" style="left:${2 + i * 33}%"><span>${esc(data.text.kinds[i])}</span><strong>${esc(doc)}</strong>${i === 0 ? `<em>${L('ocr')}</em>` : ''}</div>`).join('');
    case 2: return stamp('passage', '<div class="split-rules"></div>');
    case 3: return data.clusters.map((cluster, i) => `<span class="topic-name" style="left:${5 + i * 33}%">${esc(cluster.name)}</span>`).join('');
    case 4: return `<div class="index-rail">${L('vectorIndex')}</div><div class="index-rail second">${L('keywordIndex')}</div>`;
    case 5: return `<div class="graph-line"></div>${PATH.filter(item => 'entity' in item).map((item, n) => `<span class="entity-node" style="left:${31 + n * 18}%">${esc(data.entities[item.entity].name)}</span>`).join('')}`;
    case 6: return `<div class="question-mark">“${esc(data.text.question)}”<small>${esc(data.l.vector)}</small></div>`;
    case 7: return `<div class="search-signals"><span>${L('semantic')} · ${data.dense.map(i => `#${i + 1}`).join(' ')}</span><span>${L('keyword')} · ${data.sparseRank.map(i => `#${i + 1}`).join(' ')}</span><strong>↓ ${L('fused')}</strong></div>`;
    case 8: return `<div class="graph-line"></div><div class="graph-path">${PATH.map(item => 'chunk' in item ? `#${item.chunk + 1}` : esc(data.entities[item.entity].name)).join(' → ')}</div>`;
    case 9: return `<div class="rerank-line">${L('scores')}<span>${L('kept')} ↑</span><span>${L('dropped')} ↓</span></div>`;
    case 10: return `<div class="answer-trail">${sourceIds.map((id, n) => `<span>[${n + 1}] → #${id + 1}</span>`).join('')}</div>`;
  }
}
function detailContent(stage, data) {
  switch (stage) {
    case 0: return `<p class="detail-lede">${esc(data.text.question)}</p>`;
    case 1: return `<p class="detail-lede">${esc(data.text.notes[1])}</p>`;
    case 2: return source(data, 1);
    case 3: return `<p class="detail-lede">${esc(data.l.numbers)} · ${esc(data.text.notes[3])}</p>`;
    case 4: return `<p class="detail-lede">${esc(data.text.notes[4])}</p>`;
    case 5: return `<p class="detail-lede">${esc(data.text.notes[5])}</p>`;
    case 6: return `<p class="detail-lede">${esc(data.text.notes[6])}</p>`;
    case 7: return `<p class="detail-lede">${esc(data.l.fused.replace('{n}', data.hybrid.length))}</p>`;
    case 8: return source(data, GRAPH[0]);
    case 9: return `<p class="detail-lede">${L('scores')} · ${L('noConfidence')}</p>`;
    case 10: return `<div class="answer-copy"><p>${answer(data)}</p></div><div class="source-tabs">${sourceIds.map((id, n) => `<button type="button" data-source="${id}" aria-label="${esc(t('gallery.openCitation', { n: n + 1 }))}">[${n + 1}]</button>`).join('')}</div><div class="source-open" data-source-panel>${source(data, selectedSource)}</div>`;
  }
}

stageEl.addEventListener('click', event => {
  const button = event.target.closest('[data-source]');
  if (!button) return;
  selectedSource = Number(button.dataset.source);
  stageEl.querySelector('[data-source-panel]').innerHTML = source(example(getLang()), selectedSource);
  stageEl.querySelectorAll('[data-source]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.source) === selectedSource)));
});
const lerp = (a, b, p) => a + (b - a) * p;
function render({ stage, local, lang, data, reduced }) {
  const key = `${stage}:${lang}`;
  if (sceneKey !== key) {
    stageEl.dataset.stage = String(stage);
    head.innerHTML = `<span>${L('routeLabel')} / ${String(stage).padStart(2, '0')}</span><strong>${stage ? esc(t(`story.s${stage}.title`)) : L('exhibits')}</strong>`;
    decor.innerHTML = decoration(stage, data);
    detail.innerHTML = detailContent(stage, data);
    foot.innerHTML = `<span>${stage ? esc(data.text.notes[stage]) : esc(data.text.question)}</span><span>${stage} / 10</span>`;
    cards.forEach((card, i) => {
      const chunk = data.chunks[i];
      card.querySelector('small').textContent = stage === 9 && RERANK.some(([id]) => id === i)
        ? RERANK.find(([id]) => id === i)[1].toFixed(2)
        : `${data.text.kinds[chunk.doc]} · ${data.l.page}${chunk.page}`;
      card.setAttribute('aria-label', `${t('gallery.passage')} ${i + 1}, ${data.text.docs[chunk.doc]}, ${t('gallery.page')} ${chunk.page}`);
      card.dataset.doc = String(chunk.doc);
      card.classList.toggle('selected', stage >= 7 && (stage === 10 ? data.kept.includes(i) : stage === 9 ? RERANK.slice(0, 3).some(([id]) => id === i) : stage === 8 ? data.fusion.includes(i) : data.hybrid.includes(i)));
      card.classList.toggle('graph-found', stage === 8 && GRAPH.includes(i));
    });
    sceneKey = key;
  }
  const from = layout(Math.max(0, stage - 1), data);
  const to = layout(stage, data);
  const progress = reduced ? 1 : local * local * (3 - 2 * local);
  cards.forEach((card, i) => {
    const a = from[i], b = to[i];
    card.style.left = `${lerp(a.x, b.x, progress)}%`;
    card.style.top = `${lerp(a.y, b.y, progress)}%`;
    card.style.opacity = String(lerp(a.opacity, b.opacity, progress));
    card.style.transform = `translate(-50%, -50%) scale(${lerp(a.scale, b.scale, progress)})`;
    card.style.zIndex = b.opacity > .5 ? '2' : '1';
  });
  decor.style.opacity = String(reduced ? 1 : Math.min(1, local * 3));
  detail.style.opacity = String(reduced ? 1 : Math.min(1, local * 2));
}

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
drawWall();
for (let stage = 0; stage <= 10; stage++) {
  const positions = layout(stage, sample);
  if (positions.length !== 12 || positions.some(({ x, y, scale, opacity }) =>
    ![x, y, scale, opacity].every(Number.isFinite) || x < 0 || x > 100 || y < 0 || y > 100))
    throw new Error(`Invalid gallery layout at stage ${stage}`);
}
initStory(stageEl, { render });

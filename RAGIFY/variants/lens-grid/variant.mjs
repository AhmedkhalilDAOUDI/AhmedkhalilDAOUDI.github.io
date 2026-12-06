import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory, example, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';

addStrings({
  en: {
    'lens.eyebrow': 'THE PASSAGE IS THE POINT', 'lens.previewAlt': 'A contact sheet of passages with the source passage in focus',
    'lens.previewFoot': 'One answer. Every source in view.',
    'lens.intro': 'Follow the evidence as the focus moves from documents to the exact passages behind the answer.',
    'lens.closing': 'Ask a question, then open the passage behind the answer.', 'lens.back': 'Back to top ↑',
    'lens.sheet': 'PASSAGE CONTACT SHEET', 'lens.example': 'WORKED EXAMPLE', 'lens.doc': 'Document',
    'lens.passage': 'Passage', 'lens.source': 'Source passage', 'lens.scan': 'Scanned page → OCR → text',
    'lens.extracted': 'Text ready for passage splitting', 'lens.cluster': 'Topics in the same vector space',
    'lens.vector': 'Example passage vector', 'lens.vectorIndex': 'Neo4j vector index · meaning',
    'lens.keywordIndex': 'BM25 index · exact words', 'lens.path': 'Linked evidence path',
    'lens.question': 'Question in the same vector space', 'lens.dense': 'Nearest by meaning',
    'lens.sparse': 'Keyword matches', 'lens.hybrid': 'Merged by rank fusion',
    'lens.graphOnly': 'Graph-only passage', 'lens.candidates': 'Candidates after graph expansion',
    'lens.scores': 'Example reranker scores', 'lens.kept': 'Kept', 'lens.dropped': 'Dropped',
    'lens.answer': 'Cited answer', 'lens.select': 'Select a citation to focus its passage',
    'lens.focus': 'In focus', 'lens.page': 'p.', 'lens.indexed': 'Indexed passages',
  },
  fr: {
    'lens.eyebrow': 'LE PASSAGE FAIT FOI', 'lens.previewAlt': 'Une planche de passages avec le passage source mis au point',
    'lens.previewFoot': 'Une réponse. Toutes les sources en vue.',
    'lens.intro': 'Suivez les preuves : la mise au point passe des documents aux passages exacts qui fondent la réponse.',
    'lens.closing': 'Posez une question, puis ouvrez le passage qui fonde la réponse.', 'lens.back': 'Retour en haut ↑',
    'lens.sheet': 'PLANCHE DES PASSAGES', 'lens.example': 'EXEMPLE ILLUSTRATIF', 'lens.doc': 'Document',
    'lens.passage': 'Passage', 'lens.source': 'Passage source', 'lens.scan': 'Page scannée → OCR → texte',
    'lens.extracted': 'Texte prêt à être découpé en passages', 'lens.cluster': 'Sujets dans le même espace vectoriel',
    'lens.vector': 'Exemple de vecteur de passage', 'lens.vectorIndex': 'Index vectoriel Neo4j · sens',
    'lens.keywordIndex': 'Index BM25 · mots exacts', 'lens.path': 'Chemin des preuves liées',
    'lens.question': 'Question dans le même espace vectoriel', 'lens.dense': 'Les plus proches par le sens',
    'lens.sparse': 'Correspondances lexicales', 'lens.hybrid': 'Fusion des rangs',
    'lens.graphOnly': 'Passage trouvé par le graphe', 'lens.candidates': 'Candidats après expansion du graphe',
    'lens.scores': 'Scores du reclasseur dans cet exemple', 'lens.kept': 'Gardés', 'lens.dropped': 'Écartés',
    'lens.answer': 'Réponse citée', 'lens.select': 'Choisissez une citation pour voir son passage',
    'lens.focus': 'Mis au point', 'lens.page': 'p.', 'lens.indexed': 'Passages indexés',
  },
});

const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const label = key => esc(t(`lens.${key}`));
const ids = list => list.map(i => `#${i + 1}`).join(' · ');
const source = (data, i) => `${esc(data.text.docs[data.chunks[i].doc])} · ${label('page')} ${data.chunks[i].page}`;
const passage = (data, i) => `<div class="passage-card doc-${data.chunks[i].doc}" data-passage="${i}"><div class="passage-meta"><b>${String(i + 1).padStart(2, '0')}</b><span>${esc(data.text.kinds[data.chunks[i].doc])} · ${label('page')} ${data.chunks[i].page}</span></div><p>${esc(data.chunks[i].text)}</p><span class="card-marker" aria-hidden="true"></span></div>`;
const info = (heading, body, className = '') => `<div class="evidence-info ${className}"><strong>${heading}</strong><div>${body}</div></div>`;

let locked = null;
let lastStage = -1;
let lastLang = '';
let lastFocus = null;
let fieldSize = { width: 1, height: 1 };
const stageEl = document.querySelector('#story-stage');
stageEl.innerHTML = `<div class="stage-header"><span>${label('sheet')}</span><span class="stage-counter"></span></div><div class="stage-heading"><b></b><span>${label('example')}</span></div><div class="visual-field"></div><div class="stage-detail"></div>`;
const visual = stageEl.querySelector('.visual-field');
visual.innerHTML = `<div class="document-grid"></div><div class="index-rails"><span>${label('vectorIndex')}</span><span>${label('keywordIndex')}</span></div><div class="question-orb"></div><div class="path-ribbon"></div><div class="focus-lens" aria-hidden="true"></div>${Array.from({ length: 12 }, (_, i) => `<div class="passage-card" data-passage="${i}"><b>${String(i + 1).padStart(2, '0')}</b><span></span></div>`).join('')}`;
const tiles = [...visual.querySelectorAll('.passage-card')];
const lens = visual.querySelector('.focus-lens');

function detail(stage, data, focus) {
  const chunks = data.chunks;
  const path = PATH.map(point => 'chunk' in point ? `#${point.chunk + 1}` : esc(data.entities[point.entity].name)).join(' → ');
  switch (stage) {
    case 0: return info(label('doc'), data.text.docs.map(esc).join(' · '));
    case 1: return info(label('scan'), `${esc(data.text.docs[0])} → ${label('extracted')}`);
    case 2: return info(`${label('passage')} #2 · ${source(data, 1)}`, esc(chunks[1].text), 'large-copy');
    case 3: return info(label('cluster'), `${data.clusters.map(c => esc(c.name)).join(' · ')}<span class="vector-note">${label('vector')}: ${esc(data.l.vector)} · ${esc(data.l.numbers)}</span>`);
    case 4: return info(label('vectorIndex'), `${ids(data.dense)}<span class="vector-note">${label('keywordIndex')}: ${data.text.terms.map(esc).join(' · ')}</span>`);
    case 5: return info(label('path'), path);
    case 6: return info(label('question'), `“${esc(data.text.question)}”<span class="vector-note">${esc(data.l.vector)}</span>`);
    case 7: return info(label('hybrid'), `${label('dense')}: ${ids(data.dense)} · ${label('sparse')}: ${ids(data.sparseRank)}<span class="vector-note">${ids(data.hybrid)}</span>`);
    case 8: return info(`${label('graphOnly')} #${GRAPH[0] + 1} · ${source(data, GRAPH[0])}`, `${esc(chunks[GRAPH[0]].text)}<span class="vector-note">${path} → ${label('candidates')}: ${ids(data.fusion)}</span>`, 'large-copy');
    case 9: return info(label('scores'), `<div class="score-list">${RERANK.map(([i, score], n) => `<span class="${n < 3 ? 'is-kept' : 'is-dropped'}">#${i + 1} <b>${score.toFixed(2)}</b> <small>${n < 3 ? label('kept') : label('dropped')}</small></span>`).join('')}</div>`);
    case 10: return `<div class="answer-box"><strong>${label('answer')}</strong><p>${data.text.answer.map(([text, citation]) => `${esc(text)}${citation ? `<button type="button" class="citation" data-citation="${citation}" aria-label="${label('source')} ${citation}" aria-pressed="${data.kept[citation - 1] === focus}">[${citation}]</button>` : ''}`).join('')}</p><small>${label('select')}</small></div><div class="source-detail large-copy"><strong>[${data.kept.indexOf(focus) + 1}] ${label('source')} #${focus + 1}</strong><span>${source(data, focus)}</span><p>${esc(chunks[focus].text)}</p></div>`;
  }
}

// Positions live in a common coordinate plane, so each numbered passage can travel between stages.
function position(stage, i, data) {
  const sheet = [i % 4 / 3, Math.floor(i / 4) / 2];
  const topic = [Math.floor(i / 4) / 2, i % 4 / 3];
  if (stage <= 1) return [Math.floor(i / 4) / 3 + .06, .3 + i % 4 * .035];
  if (stage === 2) return sheet;
  if (stage === 3) return topic;
  if (stage === 4) return [i % 6 / 5, Math.floor(i / 6)];
  if (stage === 5) return sheet;
  if (stage === 6) return [[0, 0], [1 / 3, 0], [2 / 3, 0], [1, 0],
    [0, .36], [1, .36], [0, .64], [1, .64],
    [0, 1], [1 / 3, 1], [2 / 3, 1], [1, 1]][i];
  if (stage === 7) {
    const n = data.hybrid.indexOf(i);
    return n < 0 ? sheet : [n % 4 / 3, Math.floor(n / 4) / 2];
  }
  if (stage === 8) {
    const n = data.fusion.indexOf(i);
    return n < 0 ? sheet : [n % 4 / 3, Math.floor(n / 4) / 2];
  }
  if (stage === 9) {
    const n = RERANK.findIndex(([id]) => id === i);
    return n < 0 ? sheet : [n % 3 / 2, Math.floor(n / 3) * .8 + .05];
  }
  const n = data.kept.indexOf(i);
  return n < 0 ? sheet : [n / 2, .25];
}

function render({ stage, local, lang, data, reduced }) {
  const changed = stage !== lastStage || lang !== lastLang;
  if (stage !== lastStage) locked = null;
  const focus = stage === 10 ? locked ?? data.kept[0] : stage === 9 ? RERANK[Math.min(2, Math.floor(local * 3))][0]
    : stage === 8 ? local < .5 ? PATH[0].chunk : GRAPH[0]
    : stage === 7 ? local < .5 ? data.dense[0] : data.sparseRank[0]
    : stage >= 2 ? ({ 2: 1, 3: 2, 4: 1, 5: 1, 6: 1 })[stage] : null;
  if (changed) {
    stageEl.querySelector('.stage-header>span:first-child').textContent = t('lens.sheet');
    stageEl.querySelector('.stage-counter').textContent = `${t('lens.example')} · ${String(stage).padStart(2, '0')} / ${STAGE_COUNT}`;
    stageEl.querySelector('.stage-heading b').textContent = stage ? t(`story.s${stage}.title`) : t('story.label');
    stageEl.querySelector('.stage-heading span').textContent = t('lens.example');
    visual.querySelector('.document-grid').innerHTML = data.text.docs.map((name, i) => `<div class="document-card doc-${i}"><small>${esc(data.text.kinds[i])}</small><strong>${esc(name)}</strong><span class="doc-lines" aria-hidden="true"></span></div>`).join('');
    visual.querySelector('.index-rails').innerHTML = `<span>${label('vectorIndex')}</span><span>${label('keywordIndex')}</span>`;
    visual.querySelector('.question-orb').textContent = data.text.terms.join(' · ');
    visual.querySelector('.path-ribbon').textContent = `${esc(data.entities[PATH[1].entity].name)} → ${esc(data.entities[PATH[2].entity].name)} → ${esc(data.entities[PATH[3].entity].name)} → #${GRAPH[0] + 1}`;
    tiles.forEach((tile, i) => { tile.querySelector('span').textContent = `${t('lens.page')} ${data.chunks[i].page}`; });
    lastStage = stage; lastLang = lang;
  }
  if (changed || stage === 10 && focus !== lastFocus) stageEl.querySelector('.stage-detail').innerHTML = detail(stage, data, focus);
  lastFocus = focus;
  visual.dataset.stage = String(stage);
  visual.style.setProperty('--reveal', String(reduced ? 1 : Math.min(1, local * 2)));
  const highlighted = stage === 7 ? data.hybrid : stage === 8 ? data.fusion : stage === 9 ? RERANK.map(([i]) => i) : stage === 10 ? data.kept : stage === 5 ? [1, 4, 5, 6] : [];
  const width = fieldSize.width, height = fieldSize.height;
  const tileWidth = stage >= 9 ? width * .24 : width * .19;
  const tileHeight = stage >= 9 ? height * .24 : height * .22;
  tiles.forEach((tile, i) => {
    const from = position(Math.max(1, stage - 1), i, data);
    const to = position(stage, i, data);
    const progress = reduced ? 1 : Math.min(1, local);
    const x = (from[0] + (to[0] - from[0]) * progress) * (width - tileWidth);
    const y = (from[1] + (to[1] - from[1]) * progress) * (height - tileHeight);
    tile.style.width = `${tileWidth}px`; tile.style.height = `${tileHeight}px`;
    tile.style.transform = `translate(${x}px, ${y}px)`;
    tile.classList.toggle('focused', i === focus);
    tile.classList.toggle('receded', highlighted.length > 0 && !highlighted.includes(i));
    tile.classList.toggle('graph-found', stage >= 8 && i === GRAPH[0]);
    tile.classList.toggle('hidden-tile', stage < 2 || stage === 9 && !RERANK.some(([id]) => id === i) || stage === 10 && !data.kept.includes(i));
  });
  const target = tiles[focus];
  lens.hidden = !target;
  if (target) {
    lens.style.width = target.style.width; lens.style.height = target.style.height;
    lens.style.transform = target.style.transform;
  }
}

stageEl.addEventListener('click', event => {
  const button = event.target.closest('[data-citation]');
  if (!button || lastStage !== 10) return;
  const data = example(getLang());
  locked = data.kept[Number(button.dataset.citation) - 1];
  render({ stage: 10, local: 1, lang: getLang(), data, reduced: true });
});
stageEl.addEventListener('keydown', event => {
  if (event.target.closest('[data-citation]') && (event.key === 'Enter' || event.key === ' ')) event.stopPropagation();
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
initStory(stageEl, { render, resize: () => { fieldSize = { width: Math.max(1, visual.clientWidth), height: Math.max(1, visual.clientHeight) }; } });
document.title = `RAGIFY — ${t('hero.title')}`;
document.addEventListener('langchange', () => { document.title = `RAGIFY — ${t('hero.title')}`; });

import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory, PATH, GRAPH, RERANK, STAGE_COUNT } from '../../js/story.mjs';

addStrings({
  en: {
    'neural.eyebrow': 'TRACE THE EVIDENCE', 'neural.heroSource': '01 / SOURCE', 'neural.heroPassage2': 'PASSAGE 02', 'neural.heroLinks': 'supplies → covers', 'neural.heroPassage7': 'PASSAGE 07', 'neural.heroCitation': '02 / CITATION', 'neural.herofoot': 'One question. A visible path to the passage behind the answer.',
    'neural.story': 'Follow the route, find the source.', 'neural.storyIntro': 'The route lights only when a passage, entity or relation carries evidence.',
    'neural.modesEyebrow': 'COMPARE THE ROUTES', 'neural.ctaEyebrow': 'FOLLOW YOUR OWN EVIDENCE',
    'neural.ctaText': 'Bring your documents. Follow the answer to its source.', 'neural.footer': 'Every answer leads somewhere.',
    'neural.source': 'Source', 'neural.passage': 'Passage', 'neural.page': 'page', 'neural.scan': 'Scanned page → OCR',
    'neural.question': 'Question', 'neural.vector': 'Vector', 'neural.topic': 'Same topic',
    'neural.index': 'Search route', 'neural.keyword': 'BM25 · exact terms', 'neural.semantic': 'Neo4j vector · meaning',
    'neural.provenance': 'stated in passage', 'neural.route': 'Evidence route', 'neural.hit': 'Retrieved passage',
    'neural.dense': 'Nearest in meaning', 'neural.sparse': 'Keyword matches', 'neural.fused': 'Merged by rank fusion',
    'neural.graph': 'Graph-only passage', 'neural.candidates': 'Candidates after graph expansion',
    'neural.score': 'Example reranker score', 'neural.kept': 'Kept', 'neural.dropped': 'Dropped',
    'neural.answer': 'Cited answer', 'neural.sources': 'Citation → exact source', 'neural.of': 'of'
  },
  fr: {
    'neural.eyebrow': 'SUIVRE LES PREUVES', 'neural.heroSource': '01 / SOURCE', 'neural.heroPassage2': 'PASSAGE 02', 'neural.heroLinks': 'approvisionne → couvre', 'neural.heroPassage7': 'PASSAGE 07', 'neural.heroCitation': '02 / CITATION', 'neural.herofoot': 'Une question. Un chemin visible jusqu’au passage qui fonde la réponse.',
    'neural.story': 'Suivez le chemin, trouvez la source.', 'neural.storyIntro': 'Le chemin s’illumine seulement lorsqu’un passage, une entité ou une relation porte une preuve.',
    'neural.modesEyebrow': 'COMPARER LES PARCOURS', 'neural.ctaEyebrow': 'SUIVEZ VOS PROPRES PREUVES',
    'neural.ctaText': 'Ajoutez vos documents. Remontez de la réponse à sa source.', 'neural.footer': 'Chaque réponse mène à une source.',
    'neural.source': 'Source', 'neural.passage': 'Passage', 'neural.page': 'page', 'neural.scan': 'Page scannée → OCR',
    'neural.question': 'Question', 'neural.vector': 'Vecteur', 'neural.topic': 'Même sujet',
    'neural.index': 'Parcours de recherche', 'neural.keyword': 'BM25 · termes exacts', 'neural.semantic': 'Vecteur Neo4j · sens',
    'neural.provenance': 'énoncé dans le passage', 'neural.route': 'Chemin des preuves', 'neural.hit': 'Passage retrouvé',
    'neural.dense': 'Les plus proches par le sens', 'neural.sparse': 'Correspondances lexicales', 'neural.fused': 'Fusion des rangs',
    'neural.graph': 'Passage trouvé par le graphe', 'neural.candidates': 'Candidats après expansion',
    'neural.score': 'Score du reclasseur dans cet exemple', 'neural.kept': 'Gardé', 'neural.dropped': 'Écarté',
    'neural.answer': 'Réponse citée', 'neural.sources': 'Citation → source exacte', 'neural.of': 'sur'
  }
});

const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const L = key => esc(t(`neural.${key}`));
const stageEl = document.querySelector('#story-stage');
stageEl.innerHTML = `<div class="stage-top"><span data-scene-label></span><span data-scene-count></span></div><h3 class="stage-title" data-scene-title></h3><div class="node-field" aria-hidden="true"><div class="field-bands"></div><div class="passage-nodes"></div><div class="scene-overlay"></div></div>`;
const nodes = Array.from({ length: 12 }, (_, i) => {
  const node = document.createElement('div');
  node.className = 'passage-node';
  node.dataset.passage = String(i);
  stageEl.querySelector('.passage-nodes').append(node);
  return node;
});
const overlay = stageEl.querySelector('.scene-overlay');
let lastStage = -1;
let lastLang = '';

const grid = i => ({ x: 18 + Math.floor(i / 4) * 32, y: 15 + (i % 4) * 14 });
const chunkOrder = i => i % 4;
const positions = (stage, d, mobile) => d.chunks.map((chunk, i) => {
  if (stage <= 1) return { x: 18 + chunk.doc * 32, y: 46 };
  if (stage === 2) return grid(i);
  if (stage === 3) return { x: 20 + chunk.doc * 30, y: 18 + chunk.k * 19 };
  // every passage sits across the divider: it is in both the vector and the keyword index
  if (stage === 4) return mobile ? { x: 50, y: 17 + i * 6.7 } : { x: i % 2 ? 57 : 43, y: 22 + Math.floor(i / 2) * 13 };
  if (stage >= 5 && stage <= 8) {
    return { x: i === PATH[0].chunk || i === PATH.at(-1).chunk ? (mobile ? 50 : i === PATH[0].chunk ? 10 : 90) : 50,
      y: mobile ? i === PATH[0].chunk ? 11 : i === PATH.at(-1).chunk ? 69 : 42 : 46 };
  }
  if (stage === 9) {
    const rank = RERANK.findIndex(([id]) => id === i);
    return rank < 0 ? grid(i) : { x: 19 + (rank % 3) * 30, y: 28 + Math.floor(rank / 3) * 31 };
  }
  const rank = d.kept.indexOf(i);
  return rank < 0 ? grid(i) : { x: 18 + rank * 32, y: 53 };
});
const relation = (d, a, b) => esc(d.relations.find(([from, to]) => (from === a && to === b) || (from === b && to === a))?.[2] || '');
function route(d) {
  return `<div class="graph-route">${PATH.slice(1).map((point, n) => {
    const previous = PATH[n];
    const label = 'chunk' in previous || 'chunk' in point ? L('provenance') : relation(d, previous.entity, point.entity);
    return `<div class="route-segment" style="--offset:${n * 20}%;--mobile-offset:${n * 14.5}%"><span class="route-reason">${label}</span><span class="route-line"></span>${'entity' in point ? `<span class="route-entity">${esc(d.entities[point.entity].name)}</span>` : ''}</div>`;
  }).join('')}</div>`;
}
const source = (d, i) => `<b>#${i + 1} · ${esc(d.text.docs[d.chunks[i].doc])} · ${L('page')} ${d.chunks[i].page}</b><p>${esc(d.chunks[i].text)}</p>`;
function picture(stage, d) {
  switch (stage) {
    case 0:
    case 1:
      return `<div class="document-objects">${d.text.docs.map((name, i) => `<div class="document-object" style="--order:${i}"><span class="doc-spine"></span><b>${esc(name)}</b><small>${esc(d.text.kinds[i])}${i === 0 && stage === 1 ? ` · ${esc(d.text.notes[1])}` : ''}</small></div>`).join('')}</div>`;
    case 2:
      return `<div class="focus-note">${source(d, 1)}</div>`;
    case 3:
      return `<div class="topic-bands">${d.clusters.map(c => `<span>${esc(c.name)}</span>`).join('')}</div><div class="focus-note compact">${L('topic')} · ${esc(d.l.numbers)}</div>`;
    case 4:
      return `<div class="index-bands"><div class="index-lane"><b>${L('semantic')}</b></div><div class="index-lane"><b>${L('keyword')}</b></div></div>`;
    case 5:
      return route(d);
    case 6:
      return `${route(d)}<div class="question-object"><b>${L('question')}</b><span>${esc(d.text.question)}</span><small>${esc(d.l.vector)}</small></div>`;
    case 7:
      return `${route(d)}<div class="search-signals"><span>${L('dense')} · ${d.dense.map(i => `#${i + 1}`).join(' ')}</span><span>${L('sparse')} · ${d.sparseRank.map(i => `#${i + 1}`).join(' ')}</span><b>${L('fused')} · ${d.hybrid.map(i => `#${i + 1}`).join(' ')}</b></div>`;
    case 8:
      return `${route(d)}<div class="focus-note clause">${source(d, GRAPH[0])}</div>`;
    case 9:
      return `<div class="rank-note">${L('score')} · ${L('kept')} 3 ${L('of')} ${RERANK.length}</div>`;
    case 10:
      return `<div class="answer-object"><b>${L('answer')}</b><p>${d.text.answer.map(([sentence, citation]) => `${esc(sentence)}${citation ? `<strong>[${citation}]</strong>` : ''}`).join('')}</p></div><div class="source-strip">${d.kept.map((i, n) => `<div><b>[${n + 1}]</b><p>${esc(d.chunks[i].text)}</p></div>`).join('')}</div>`;
  }
}

function draw({ stage, local, lang, data: d, reduced }) {
  if (stage !== lastStage || lang !== lastLang) {
    stageEl.querySelector('[data-scene-label]').textContent = t('neural.route');
    stageEl.querySelector('[data-scene-count]').textContent = `${String(stage).padStart(2, '0')} / ${STAGE_COUNT}`;
    stageEl.querySelector('[data-scene-title]').textContent = t(stage ? `story.s${stage}.title` : 'story.label');
    overlay.innerHTML = picture(stage, d);
    stageEl.dataset.scene = String(stage);
    nodes.forEach((node, i) => {
      const rank = RERANK.findIndex(([id]) => id === i);
      node.textContent = stage === 9 && rank >= 0 ? `#${i + 1} · ${RERANK[rank][1].toFixed(2)}` : `#${i + 1} · ${d.l.page}${d.chunks[i].page}`;
    });
    lastStage = stage;
    lastLang = lang;
  }
  const eased = reduced || stage === 0 ? 1 : local * local * (3 - 2 * local);
  const mobile = matchMedia('(max-width:600px)').matches;
  const from = positions(Math.max(0, stage - 1), d, mobile);
  const to = positions(stage, d, mobile);
  nodes.forEach((node, i) => {
    const rank = RERANK.findIndex(([id]) => id === i);
    const onRoute = i === PATH[0].chunk || i === PATH.at(-1).chunk;
    const visible = stage >= 2 && (stage < 5 || stage === 9 && rank >= 0 || stage === 10 && d.kept.includes(i) || stage >= 5 && stage <= 8 && onRoute);
    node.style.left = `${from[i].x + (to[i].x - from[i].x) * eased}%`;
    node.style.top = `${from[i].y + (to[i].y - from[i].y) * eased}%`;
    node.style.opacity = visible ? String(stage === 2 ? Math.max(0, Math.min(1, eased * 3 - chunkOrder(i) * .2)) : stage === 9 && rank >= d.kept.length ? .38 : i === PATH.at(-1).chunk && stage === 7 ? .35 : i === PATH.at(-1).chunk && (stage === 5 || stage === 8) ? .35 + .65 * eased : 1) : '0';
    node.classList.toggle('lit', stage >= 5 && (i === PATH[0].chunk || i === PATH.at(-1).chunk && stage !== 7 && (stage === 6 || eased > .7) || stage >= 9 && d.kept.includes(i)));
    node.classList.toggle('graph-node', i === GRAPH[0] && stage >= 8);
  });
  overlay.style.setProperty('--light', String(eased));
  overlay.querySelectorAll('.route-segment').forEach((segment, i) => {
    const reach = stage === 7 ? eased * .25 : eased;
    segment.style.opacity = String(Math.max(.18, Math.min(1, reach * 5 - i)));
  });
}

document.documentElement.lang = getLang();
applyI18n();
document.querySelectorAll('[data-lang-switch]').forEach(mountLangSwitch);
document.querySelectorAll('[data-logo]').forEach(mountLogo);
initStory(stageEl, { render: draw });
document.title = `RAGIFY — ${t('hero.title')}`;
document.addEventListener('langchange', () => { document.title = `RAGIFY — ${t('hero.title')}`; });

import { initStory, example, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';
import { addStrings, applyI18n, getLang, mountLangSwitch, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'scan.eyebrow': 'ONE QUESTION / TWO EVIDENCE ROUTES', 'scan.preview': 'EVIDENCE SCAN',
    'scan.worked': 'WORKED EXAMPLE', 'scan.onlyExtra': 'Only the graph-found passage is marked',
    'scan.chapter': '01 / THE EVIDENCE ROUTE',
    'scan.intro': 'Watch the same question move through two retrieval routes.',
    'scan.introBody': 'One worked example traces how passages are prepared, found, linked, and cited. The marked difference is the contract clause reached through the graph.',
    'scan.chapter2': '02 / RETRIEVAL MODES', 'scan.chapter3': '03 / YOUR DOCUMENTS',
    'scan.closing': 'Follow the cited sentence back to the passage that supports it.', 'scan.top': 'Back to top ↑',
    'scan.input': 'SHARED INPUT', 'scan.hybrid': 'HYBRID + RERANK', 'scan.graph': 'GRAPHRAG',
    'scan.docs': 'Documents', 'scan.passages': 'Passages with source and page', 'scan.space': 'Meaning space',
    'scan.vector': 'Vector index', 'scan.keyword': 'BM25 keyword index', 'scan.links': 'Entity links',
    'scan.question': 'Same question', 'scan.meaning': 'Nearest by meaning', 'scan.terms': 'Keyword matches',
    'scan.fusion': 'Merged by rank fusion', 'scan.path': 'Graph path', 'scan.extra': 'Found through graph',
    'scan.candidates': 'Candidates', 'scan.order': 'Reranker order', 'scan.kept': 'Kept for this answer',
    'scan.answer': 'Answer from kept passages', 'scan.sources': 'Cited source passages',
    'scan.noAnswer': 'This example does not show a separate answer for this route.',
    'scan.shared': 'Both routes use the same prepared documents.', 'scan.scan': 'Scanned page → OCR',
    'scan.page': 'p.', 'scan.passage': 'Passage', 'scan.graphOnly': 'Graph-only passage',
  },
  fr: {
    'scan.eyebrow': 'UNE QUESTION / DEUX PARCOURS DE PREUVE', 'scan.preview': 'EXAMEN DES PREUVES',
    'scan.worked': 'EXEMPLE ILLUSTRÉ', 'scan.onlyExtra': 'Seul le passage trouvé par le graphe est marqué',
    'scan.chapter': '01 / LE PARCOURS DE PREUVE',
    'scan.intro': 'Suivez la même question dans deux parcours de recherche.',
    'scan.introBody': 'Un exemple illustre la préparation, la recherche, les liens et les citations. La différence marquée est la clause du contrat atteinte par le graphe.',
    'scan.chapter2': '02 / MODES DE RECHERCHE', 'scan.chapter3': '03 / VOS DOCUMENTS',
    'scan.closing': 'Remontez de la phrase citée jusqu’au passage qui la soutient.', 'scan.top': 'Retour en haut ↑',
    'scan.input': 'ENTRÉE COMMUNE', 'scan.hybrid': 'HYBRIDE + RECLASSEMENT', 'scan.graph': 'GRAPHRAG',
    'scan.docs': 'Documents', 'scan.passages': 'Passages avec source et page', 'scan.space': 'Espace sémantique',
    'scan.vector': 'Index vectoriel', 'scan.keyword': 'Index lexical BM25', 'scan.links': 'Liens entre entités',
    'scan.question': 'Même question', 'scan.meaning': 'Plus proches par le sens', 'scan.terms': 'Correspondances lexicales',
    'scan.fusion': 'Fusion des rangs', 'scan.path': 'Chemin dans le graphe', 'scan.extra': 'Trouvé par le graphe',
    'scan.candidates': 'Candidats', 'scan.order': 'Ordre du reclasseur', 'scan.kept': 'Gardés pour cette réponse',
    'scan.answer': 'Réponse issue des passages gardés', 'scan.sources': 'Passages sources cités',
    'scan.noAnswer': 'Cet exemple ne montre pas de réponse distincte pour ce parcours.',
    'scan.shared': 'Les deux parcours utilisent les mêmes documents préparés.', 'scan.scan': 'Page scannée → OCR',
    'scan.page': 'p.', 'scan.passage': 'Passage', 'scan.graphOnly': 'Passage trouvé seulement par le graphe',
  },
});

const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const L = key => esc(t(`scan.${key}`));
const graphId = PATH.at(-1).chunk;
if (GRAPH.length !== 1 || GRAPH[0] !== graphId || graphId !== 6 || !example('en').fusion.includes(graphId) || example('en').hybrid.includes(graphId)) {
  throw new Error('The scanner comparison no longer matches its worked example');
}

const phases = [document.querySelector('[data-phase="1"]'), document.querySelector('[data-phase="2"]')];
for (let stage = 1; stage <= STAGE_COUNT; stage++) {
  const button = document.createElement('button');
  button.type = 'button'; button.dataset.step = stage;
  button.dataset.i18nAttr = `aria-label:story.s${stage}.title`;
  button.textContent = String(stage).padStart(2, '0');
  phases[stage <= 5 ? 0 : 1].append(button);
}
const captions = document.querySelector('.captions');
for (let stage = 0; stage <= STAGE_COUNT; stage++) {
  const article = document.createElement('article');
  article.dataset.step = stage;
  article.innerHTML = `<h2><span class="caption-num">${String(stage).padStart(2, '0')}</span><span data-i18n="${stage ? `story.s${stage}.title` : 'story.label'}"></span></h2><p data-i18n="story.s${stage}.text"></p>`;
  captions.append(article);
}

document.documentElement.lang = getLang();
applyI18n();
document.querySelectorAll('[data-lang-switch]').forEach(mountLangSwitch);
document.querySelectorAll('[data-logo]').forEach(mountLogo);
document.querySelectorAll('.present-bar button').forEach(button => button.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
}));


const stageEl = document.querySelector('#story-stage');
const dataNow = () => example(getLang());
stageEl.innerHTML = '<div class="scanner-head"><span></span><span></span></div><div class="scanner-question"></div><div class="scanner-lanes"><div class="scanner-lane"><b></b><div class="scan-window"></div></div><div class="scanner-lane"><b>GraphRAG</b><div class="scan-window"></div></div></div><div class="scanner-detail"></div>';
const windows = [...stageEl.querySelectorAll('.scan-window')];
const graphAnswer = document.createElement('div');
graphAnswer.className = 'graph-answer';
graphAnswer.hidden = true;
windows[1].parentElement.append(graphAnswer);
const paths = windows.map(windowEl => {
  const route = document.createElement('div');
  route.className = 'graph-track';
  windowEl.append(route);
  return route;
});
// Each lane keeps its own twelve passage slips across every stage; only their positions change.
const slips = windows.map((windowEl, lane) => Array.from({ length: 12 }, (_, i) => {
  const slip = document.createElement('div');
  slip.className = 'scan-slip';
  slip.dataset.pass = i;
  slip.dataset.lane = lane;
  slip.innerHTML = '<span></span><i></i><i></i>';
  windowEl.append(slip);
  return slip;
}));
const docs = windows.map(windowEl => Array.from({ length: 3 }, (_, i) => {
  const sheet = document.createElement('div');
  sheet.className = `scan-sheet sheet-${i}`;
  sheet.innerHTML = '<strong></strong><b></b>';
  windowEl.append(sheet);
  return sheet;
}));
const question = stageEl.querySelector('.scanner-question');
const detail = stageEl.querySelector('.scanner-detail');
const clamp = n => Math.max(0, Math.min(1, n));
const mix = (a, b, t) => a + (b - a) * t;
const marker = (data, i) => `#${i + 1} <small>${esc(data.l.page)}${data.chunks[i].page}</small>`;
const pathNames = data => PATH.map(node => 'chunk' in node ? `#${node.chunk + 1}` : esc(data.entities[node.entity].name)).join(' → ');
function layout(stage, lane, i, data) {
  const doc = Math.floor(i / 4), slot = i % 4;
  if (stage <= 1) return { x: 5 + doc * 30, y: 16 + slot * 8, show: 0, scale: .75 };
  if (stage === 2) return { x: 5 + doc * 30, y: 12 + slot * 18, show: 1, scale: 1 };
  if (stage === 3) return { x: 5 + doc * 30, y: 12 + [0, 2, 1, 3][slot] * 18, show: 1, scale: 1 };
  if (stage === 4) return { x: 5 + (i % 3) * 30, y: 9 + Math.floor(i / 3) * 19, show: 1, scale: 1 };
  if (stage === 5) return { x: 5 + doc * 30, y: 9 + slot * 18, show: 1, scale: 1 };
  if (stage === 6) return { x: 5 + doc * 30, y: 12 + slot * 18, show: 1, scale: 1 };
  if (stage === 7 || stage === 8) {
    const order = data.hybrid.indexOf(i);
    const extra = stage === 8 && lane === 1 && i === graphId;
    if (order < 0 && !extra) return { x: 50, y: 88, show: 0, scale: .7 };
    const rank = extra ? data.hybrid.length : order;
    return { x: 9 + (rank % 2) * 44, y: 10 + Math.floor(rank / 2) * 24, show: 1, scale: 1 };
  }
  if (stage === 9) {
    const ordered = RERANK.map(([id]) => id).filter(id => lane === 1 || id !== graphId);
    const rank = ordered.indexOf(i);
    if (rank < 0) return { x: 50, y: 88, show: 0, scale: .7 };
    return { x: 9 + (rank % 2) * 44, y: 10 + Math.floor(rank / 2) * 24, show: 1, scale: 1 };
  }
  const kept = lane === 1 ? data.kept : RERANK.map(([id]) => id).filter(id => data.hybrid.includes(id)).slice(0, 3);
  const rank = kept.indexOf(i);
  if (rank < 0) return { x: 50, y: 88, show: 0, scale: .7 };
  return { x: 8 + rank * 29, y: 45, show: 1, scale: 1 };
}
function panel(stage, data) {
  if (stage === 0) return `<b>${L('shared')}</b>`;
  if (stage === 1) return `<b>${L('scan')}</b><span>${esc(data.text.docs[0])}</span>`;
  if (stage === 2) return `<b>${L('passage')} 2</b><span>${esc(data.chunks[1].text)}</span><small>${esc(data.text.docs[data.chunks[1].doc])} · ${esc(data.l.page)}${data.chunks[1].page}</small>`;
  if (stage === 3) return `<b>${L('space')}</b><span>${data.clusters.map(cluster => esc(cluster.name)).join(' · ')}</span><small>${esc(data.l.numbers)}</small>`;
  if (stage === 4) return `<b>${L('vector')} + ${L('keyword')}</b><span>${esc(data.l.vector)} · BM25</span>`;
  if (stage === 5) return `<b>${L('path')}</b><span>${pathNames(data)}</span>`;
  if (stage === 6) return `<b>${L('question')}</b><span>${esc(data.text.question)}</span>`;
  if (stage === 7) return `<b>${L('fusion')}</b><span>${data.hybrid.map(i => `#${i + 1}`).join(' · ')}</span>`;
  if (stage === 8) return `<b>${L('extra')} · #${graphId + 1}</b><span>${esc(data.chunks[graphId].text)}</span><small>${esc(data.text.docs[data.chunks[graphId].doc])} · ${esc(data.l.page)}${data.chunks[graphId].page}</small>`;
  if (stage === 9) return `<b>${L('kept')}</b><span>${data.kept.map(i => `#${i + 1}`).join(' · ')}</span>`;
  return `<b>${L('sources')}</b><div class="cited-sources">${data.kept.map((i, n) => `<p><b>[${n + 1}] #${i + 1}</b> ${esc(data.chunks[i].text)}</p>`).join('')}</div>`;
}
let lastStage = -1, lastLang = '';
initStory(stageEl, { render: ({ stage, local, lang, data, reduced }) => {
  if (stage !== lastStage || lang !== lastLang) {
    stageEl.querySelector('.scanner-head span:first-child').textContent = t('scan.worked');
    stageEl.querySelector('.scanner-head span:last-child').textContent = `${String(stage).padStart(2, '0')} / ${STAGE_COUNT}`;
    stageEl.querySelector('.scanner-lane:first-child>b').textContent = t('scan.hybrid');
    detail.innerHTML = panel(stage, data);
    graphAnswer.hidden = stage !== 10;
    graphAnswer.innerHTML = stage === 10 ? `<b>${L('answer')}</b><p>${data.text.answer.map(([text, cite]) => `${esc(text)}${cite ? `<sup>[${cite}]</sup>` : ''}`).join('')}</p>` : '';
    question.textContent = stage >= 6 ? data.text.question : data.text.docs.join('  ·  ');
    paths.forEach((route, lane) => {
      route.innerHTML = PATH.map(node => `<span>${'chunk' in node ? `#${node.chunk + 1}` : esc(data.entities[node.entity].name)}</span>`).join('<i aria-hidden="true">→</i>');
      route.hidden = !(stage === 5 || (stage === 8 && lane === 1));
    });
    slips.forEach((laneSlips, lane) => laneSlips.forEach((slip, i) => {
      slip.querySelector('span').innerHTML = marker(data, i);
      slip.classList.toggle('graph-extra', lane === 1 && i === graphId && stage >= 8);
      slip.classList.toggle('doc-1', data.chunks[i].doc === 1);
      slip.classList.toggle('doc-2', data.chunks[i].doc === 2);
    }));
    docs.forEach(laneSheets => laneSheets.forEach((sheet, i) => {
      sheet.querySelector('strong').textContent = data.text.kinds[i];
      sheet.querySelector('b').textContent = data.text.docs[i];
    }));
    lastStage = stage; lastLang = lang;
  }
  const run = reduced ? 1 : clamp(local);
  stageEl.style.setProperty('--scan', `${Math.round(run * 100)}%`);
  paths.forEach(route => { route.style.opacity = route.hidden ? '0' : String(run); });
  slips.forEach((laneSlips, lane) => laneSlips.forEach((slip, i) => {
    const before = layout(Math.max(0, stage - 1), lane, i, data);
    const after = layout(stage, lane, i, data);
    slip.style.width = stage <= 6 || stage === 10 ? '29%' : '36%';
    slip.style.left = `${mix(before.x, after.x, run)}%`;
    slip.style.top = `${mix(before.y, after.y, run)}%`;
    slip.style.opacity = String(mix(before.show, after.show, run));
    slip.style.transform = `scale(${mix(before.scale, after.scale, run)})`;
    slip.hidden = after.show === 0 && before.show === 0;
  }));
  docs.forEach((laneSheets, lane) => laneSheets.forEach((sheet, i) => {
    sheet.style.left = `${7 + i * 30}%`;
    sheet.style.top = `${stage <= 1 ? 24 : mix(24, -40, run)}%`;
    sheet.style.opacity = String(stage <= 1 ? 1 : 1 - run);
  }));
  stageEl.classList.toggle('has-question', stage >= 6);
  stageEl.classList.toggle('has-answer', stage === 10);
} });
function preview() {
  const data = dataNow();
  document.querySelector('[data-preview-question]').textContent = data.text.question;
  document.querySelector('[data-preview-extra]').textContent = `${t('scan.passage')} ${graphId + 1} · ${data.chunks[graphId].text}`;
  document.title = `RAGIFY — ${t('hero.title')}`;
}
preview();
document.addEventListener('langchange', preview);

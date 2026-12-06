import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory, GRAPH, PATH, RERANK } from '../../js/story.mjs';

addStrings({
  en: {
    'shelf.edition': 'THE DOCUMENT COLLECTION · 01',
    'shelf.filterLabel': 'Filter documents',
    'shelf.all': 'All documents',
    'shelf.collection': 'A library of sources, one passage at a time.',
    'shelf.shelfLabel': 'Document shelf',
    'shelf.featured': 'FEATURED SOURCE',
    'shelf.caption': 'The source behind a cited answer.',
    'shelf.prev': 'Previous document',
    'shelf.next': 'Next document',
    'shelf.fromShelf': 'FROM SHELF TO SENTENCE',
    'shelf.storyTitle': 'The answer is only as useful as the passage behind it.',
    'shelf.storyText': 'Follow a question through indexing, search and the cited answer. Each step keeps the source in view.',
    'shelf.yourCollection': 'YOUR COLLECTION AWAITS',
    'shelf.backTop': 'Back to top ↑',
    'shelf.ledger': 'EVIDENCE LEDGER',
    'shelf.slot': 'SLOT',
    'shelf.page': 'PAGE',
    'shelf.file': 'FILED',
    'shelf.upper': 'UPPER SHELF · GRAPH ONLY',
    'shelf.source': 'SOURCE PASSAGE',
    'shelf.vector': 'MEANING · VECTOR',
    'shelf.keyword': 'WORDS · BM25',
    'shelf.candidates': 'MERGED CANDIDATES',
    'shelf.stamp': 'EVIDENCE FOUND',
    'shelf.scores': 'EXAMPLE RERANKER SCORES',
  },
  fr: {
    'shelf.edition': 'LA COLLECTION DE DOCUMENTS · 01',
    'shelf.filterLabel': 'Filtrer les documents',
    'shelf.all': 'Tous les documents',
    'shelf.collection': 'Une bibliothèque de sources, un passage à la fois.',
    'shelf.shelfLabel': 'Étagère de documents',
    'shelf.featured': 'SOURCE À LA UNE',
    'shelf.caption': 'La source derrière une réponse citée.',
    'shelf.prev': 'Document précédent',
    'shelf.next': 'Document suivant',
    'shelf.fromShelf': 'DE L’ÉTAGÈRE À LA PHRASE',
    'shelf.storyTitle': 'Une réponse vaut le passage qui la soutient.',
    'shelf.storyText': 'Suivez une question pendant l’indexation, la recherche et la réponse citée. Chaque étape garde la source en vue.',
    'shelf.yourCollection': 'VOTRE COLLECTION VOUS ATTEND',
    'shelf.backTop': 'Retour en haut ↑',
    'shelf.ledger': 'REGISTRE DES PREUVES',
    'shelf.slot': 'CASE',
    'shelf.page': 'PAGE',
    'shelf.file': 'CLASSÉ',
    'shelf.upper': 'ÉTAGÈRE HAUTE · GRAPHE SEUL',
    'shelf.source': 'PASSAGE SOURCE',
    'shelf.vector': 'SENS · VECTEUR',
    'shelf.keyword': 'MOTS · BM25',
    'shelf.candidates': 'CANDIDATS FUSIONNÉS',
    'shelf.stamp': 'PREUVE TROUVÉE',
    'shelf.scores': 'SCORES DU RECLASSEUR · EXEMPLE',
  },
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
mountLogo(document.querySelector('[data-logo]'));

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const tag = i => `P${String(i + 1).padStart(2, '0')}`;
const citation = (data, i) => `${tag(i)} · ${escapeHtml(data.text.docs[data.chunks[i].doc])} · ${escapeHtml(data.l.page)} ${data.chunks[i].page}`;
const source = (data, i, mark = '') => `<div class="source-line"><strong>${mark || tag(i)}</strong><span><small>${citation(data, i)}</small>${escapeHtml(data.chunks[i].text)}</span></div>`;

// Each passage is mounted once; stage and local only change its position, turn and emphasis.
function arrangement(stage, data) {
  const result = Array.from({ length: 12 }, (_, i) => ({ x: 23 + i % 6 * 13, y: i < 6 ? 41 : 70, visible: stage > 2, active: false, angle: stage >= 4 && stage % 2 === 0 ? -24 : 0 }));
  if (stage < 2) return result.map(item => ({ ...item, visible: false, angle: -90 }));
  if (stage === 2) return result.map((item, i) => ({ ...item, x: 27 + i * 16, y: 53, visible: i < 4, angle: -55, active: i === 1 }));
  if (stage === 3) return result.map((item, i) => ({ ...item, x: 27 + Math.floor(i / 4) * 27 + i % 2 * 10, y: i % 4 < 2 ? 42 : 71, active: i === 1 }));
  if (stage === 4) {
    const order = [...data.dense, ...data.chunks.map(chunk => chunk.i).filter(i => !data.dense.includes(i))];
    return result.map((item, i) => { const n = order.indexOf(i); return { ...item, x: 23 + n % 6 * 12.5, y: n < 6 ? 38 : 70, active: i === 1 }; });
  }
  if (stage === 5) return result.map((item, i) => ({ ...item, x: 23 + i % 6 * 12.5, y: i < 6 ? 43 : 72, active: i === 1 || i === 6 }));
  if (stage === 6) return result.map((item, i) => ({ ...item, x: 23 + i % 6 * 12.5, y: i < 6 ? 43 : 72, active: i === 1 }));
  if (stage === 7) {
    const order = [...data.hybrid, ...data.chunks.map(chunk => chunk.i).filter(i => !data.hybrid.includes(i))];
    return result.map((item, i) => { const n = order.indexOf(i); return { ...item, x: 23 + n % 6 * 12.5, y: n < 6 ? 43 : 72, active: data.hybrid.includes(i) }; });
  }
  if (stage === 8) return result.map((item, i) => ({ ...item, x: i === 6 ? 83 : 23 + i % 6 * 12.5, y: i === 6 ? 38 : i < 6 ? 48 : 76, active: i === 1 || i === 6 }));
  if (stage === 9) return result.map((item, i) => { const n = RERANK.findIndex(([id]) => id === i); return { ...item, x: 26 + n % 3 * 27, y: n < 3 ? 39 : 73, visible: n >= 0, active: n >= 0 && n < 3 }; });
  return result.map((item, i) => { const n = data.kept.indexOf(i); return { ...item, x: 30 + n * 27, y: 53, visible: n >= 0, active: n >= 0 }; });
}

function sceneDetail(stage, data) {
  const d = data.text;
  const names = d.docs.map(escapeHtml);
  const heading = stage ? t(`story.s${stage}.title`) : t('story.label');
  const bayNames = stage < 2 ? names : stage === 3 ? data.clusters.map(cluster => escapeHtml(cluster.name)) : stage === 4 || stage === 7 ? [t('shelf.vector'), t('shelf.keyword'), t('shelf.candidates')] : stage === 8 ? [tag(1), escapeHtml(data.entities[4].name), t('shelf.upper')] : stage === 9 ? [t('shelf.scores'), escapeHtml(data.l.kept), escapeHtml(data.l.dropped)] : stage === 10 ? data.kept.map((_, n) => `[${n + 1}]`) : [tag(1), escapeHtml(data.entities[1].name), tag(6)];
  let detail = '';
  if (stage === 0) detail = `<p class="focus-line">${escapeHtml(data.l.yourDocs)}</p>`;
  if (stage === 1) detail = `<div class="ocr-seal">${escapeHtml(data.l.scan)} → ${escapeHtml(data.l.ocr)}</div>`;
  if (stage === 2) detail = source(data, 1);
  if (stage === 3) detail = `<p class="focus-line">${escapeHtml(data.l.vector)} · ${escapeHtml(data.l.numbers)}</p>`;
  if (stage === 4) detail = `<p class="focus-line">${escapeHtml(data.l.vectorIndex)} + ${escapeHtml(data.l.keywordIndex)}</p>`;
  if (stage === 5) detail = `<div class="graph-route">${PATH.map(item => `<span>${'chunk' in item ? tag(item.chunk) : escapeHtml(data.entities[item.entity].name)}</span>`).join('<b>→</b>')}</div>`;
  if (stage === 6) detail = `<div class="question-note">${escapeHtml(d.question)}<small>${escapeHtml(data.l.vector)}</small></div>`;
  if (stage === 7) detail = `<p class="focus-line">${escapeHtml(data.l.fused.replace('{n}', data.hybrid.length))}</p>`;
  if (stage === 8) detail = `<div class="graph-route">${PATH.map(item => `<span>${'chunk' in item ? tag(item.chunk) : escapeHtml(data.entities[item.entity].name)}</span>`).join('<b>→</b>')}</div>${source(data, GRAPH[0])}`;
  if (stage === 9) detail = `<div class="score-row">${RERANK.map(([i, score], n) => `<span class="${n < 3 ? 'retained' : 'rejected'}">${tag(i)} <b>${score.toFixed(2)}</b></span>`).join('')}</div>`;
  if (stage === 10) detail = `<div class="answer-note">${d.answer.map(([part, n]) => `${escapeHtml(part)}${n ? `<b>[${n}]</b>` : ''}`).join('')}</div><div class="source-stack">${data.kept.map((i, n) => source(data, i, `[${n + 1}]`)).join('')}</div>`;
  return { heading, bays: bayNames.map((name, i) => `<span class="bay-label">${t('shelf.slot')} 0${i + 1} · ${name}</span>`).join(''), detail };
}

const storyStage = document.querySelector('#story-stage');
storyStage.innerHTML = `<div class="archive-board"><div class="archive-top"><span>RAGIFY / ${t('shelf.ledger')}</span><strong data-scene-title></strong><span data-scene-count></span></div><div class="archive-scene"><div class="bay-labels"></div><div class="shelf-lines" aria-hidden="true"></div><div class="document-field">${Array.from({ length: 3 }, (_, i) => `<div class="document-object tone-${i}"><small>0${i + 1}</small><span></span></div>`).join('')}</div><div class="passage-field">${Array.from({ length: 12 }, (_, i) => `<div class="passage-object tone-${Math.floor(i / 4)}" data-passage="${i}"><span>${tag(i)}</span><small></small></div>`).join('')}</div><div class="rolling-ladder" aria-hidden="true"><div class="ladder-rails"></div><div class="ladder-wheel left"></div><div class="ladder-wheel right"></div></div></div><div class="archive-bottom"><div class="evidence-detail"></div><div class="ledger"><span class="ledger-label"></span><span class="ledger-stamp"></span></div></div></div>`;
const pieces = [...storyStage.querySelectorAll('[data-passage]')];
let lastScene = '';
initStory(storyStage, {
  render: ({ stage, local, lang, data, reduced }) => {
    const key = `${stage}:${lang}`;
    if (key !== lastScene) {
      const view = sceneDetail(stage, data);
      storyStage.querySelector('[data-scene-title]').textContent = view.heading;
      storyStage.querySelector('[data-scene-count]').textContent = `${String(stage).padStart(2, '0')} / 10`;
      storyStage.querySelector('.bay-labels').innerHTML = view.bays;
      storyStage.querySelector('.evidence-detail').innerHTML = view.detail;
      storyStage.querySelector('.ledger-label').textContent = t('shelf.ledger');
      storyStage.querySelector('.ledger-stamp').textContent = t(stage >= 7 ? 'shelf.stamp' : 'shelf.file');
      storyStage.querySelectorAll('.document-object span').forEach((label, i) => { label.textContent = data.text.docs[i]; });
      pieces.forEach((piece, i) => { piece.querySelector('small').textContent = `${data.l.page}${data.chunks[i].page}`; });
      storyStage.dataset.stage = String(stage);
      lastScene = key;
    }
    const play = reduced ? 1 : local;
    const from = arrangement(Math.max(0, stage - 1), data);
    const to = arrangement(stage, data);
    pieces.forEach((piece, i) => {
      const a = from[i], b = to[i];
      const x = a.x + (b.x - a.x) * play;
      const y = a.y + (b.y - a.y) * play;
      piece.style.left = `${x}%`;
      piece.style.top = `${y}%`;
      piece.style.opacity = String((a.visible ? 1 : 0) + ((b.visible ? 1 : 0) - (a.visible ? 1 : 0)) * play);
      piece.style.transform = `translate(-50%,-50%) rotateY(${a.angle + (b.angle - a.angle) * play}deg)`;
      piece.classList.toggle('active', b.active);
      piece.classList.toggle('receding', stage === 9 && RERANK.findIndex(([id]) => id === i) >= 3);
    });
    storyStage.style.setProperty('--play', play);
  },
});

const spines = [...document.querySelectorAll('.spine')];
const filters = [...document.querySelectorAll('[data-filter]')];
let filter = 'all';
let selected = 0;

function visibleSpines() {
  return spines.filter(spine => filter === 'all' || spine.querySelector('.spine-type').textContent === filter);
}

function show(index) {
  selected = index;
  const spine = spines[selected];
  spines.forEach((item, i) => item.setAttribute('aria-current', String(i === selected)));
  document.querySelector('[data-featured-kind]').textContent = spine.querySelector('.spine-type').textContent;
  document.querySelector('[data-featured-index]').textContent = `${String(selected + 1).padStart(2, '0')} / ${spines.length}`;
  document.querySelector('[data-featured-title]').textContent = t(spine.querySelector('.spine-title').dataset.i18n);
  document.querySelector('[data-caption-title]').textContent = t(spine.querySelector('.spine-title').dataset.i18n);
  document.querySelector('.featured-card').style.background = getComputedStyle(spine).backgroundColor;
  document.querySelector('.featured-card').style.color = getComputedStyle(spine).color;
}

function setFilter(next) {
  filter = next;
  filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
  spines.forEach(spine => { spine.hidden = filter !== 'all' && spine.querySelector('.spine-type').textContent !== filter; });
  if (!visibleSpines().includes(spines[selected])) show(spines.indexOf(visibleSpines()[0]));
}

spines.forEach((spine, i) => spine.addEventListener('click', () => show(i)));
filters.forEach(button => button.addEventListener('click', () => setFilter(button.dataset.filter)));
for (const [selector, direction] of [['[data-prev]', -1], ['[data-next]', 1]]) {
  document.querySelector(selector).addEventListener('click', () => {
    const visible = visibleSpines();
    show(spines.indexOf(visible[(visible.indexOf(spines[selected]) + direction + visible.length) % visible.length]));
  });
}
function syncLanguage() {
  spines.forEach(spine => { spine.setAttribute('aria-label', t(spine.querySelector('.spine-title').dataset.i18n)); });
  show(selected);
}
document.addEventListener('langchange', syncLanguage);
setFilter('all');
syncLanguage();

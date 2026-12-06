import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';

addStrings({
  en: {
    'coastal.eyebrow': 'A clearer view of what your documents know',
    'coastal.card1': 'Operations report', 'coastal.card2': 'Supplier contract',
    'coastal.card3': 'Team handbook', 'coastal.card4': 'Source passage',
    'coastal.card5': 'Linked evidence', 'coastal.card6': 'Cited answer',
    'coastal.card7': 'Research trace', 'coastal.bottom': 'From question to evidence',
    'coastal.process': 'THE PROCESS', 'coastal.interlude': 'Every answer begins as a trail of evidence.',
    'coastal.interludeBody': 'Follow a question through the documents, from the first passage to the final citation.',
    'coastal.next': 'YOUR TURN', 'coastal.closing': 'Bring a question. Leave with the passage behind the answer.',
    'coastal.back': 'Back to top ↑',
    'coastal.table': 'THE EVIDENCE TABLE', 'coastal.deck': 'Three documents on the table',
    'coastal.passage': 'Passage', 'coastal.topic': 'Topic piles', 'coastal.vector': 'Vector',
    'coastal.semantic': 'Vector index · meaning', 'coastal.lexical': 'BM25 index · keywords',
    'coastal.trail': 'Linked passage trail', 'coastal.query': 'Question card · same vector space',
    'coastal.dense': 'Nearest by meaning', 'coastal.sparse': 'Keyword matches',
    'coastal.merged': 'Merged by rank fusion', 'coastal.graph': 'Graph-only card',
    'coastal.candidates': 'Candidate stack', 'coastal.scores': 'Example reranker scores',
    'coastal.hand': 'Ranked hand · three kept', 'coastal.sources': 'Source cards',
    'coastal.answer': 'Answer card', 'coastal.scan': 'Scanned page → OCR',
    'coastal.rejected': 'Set aside', 'coastal.page': 'page'
  },
  fr: {
    'coastal.eyebrow': 'Une vue plus claire de vos documents',
    'coastal.card1': 'Rapport d’opérations', 'coastal.card2': 'Contrat fournisseur',
    'coastal.card3': 'Manuel d’équipe', 'coastal.card4': 'Passage source',
    'coastal.card5': 'Preuve liée', 'coastal.card6': 'Réponse citée',
    'coastal.card7': 'Trace de recherche', 'coastal.bottom': 'De la question à la preuve',
    'coastal.process': 'LE PARCOURS', 'coastal.interlude': 'Chaque réponse commence par une piste de preuves.',
    'coastal.interludeBody': 'Suivez une question à travers les documents, du premier passage à la citation finale.',
    'coastal.next': 'À VOUS', 'coastal.closing': 'Posez une question. Retrouvez le passage qui fonde la réponse.',
    'coastal.back': 'Retour en haut ↑',
    'coastal.table': 'LA TABLE DES PREUVES', 'coastal.deck': 'Trois documents sur la table',
    'coastal.passage': 'Passage', 'coastal.topic': 'Piles par sujet', 'coastal.vector': 'Vecteur',
    'coastal.semantic': 'Index vectoriel · sens', 'coastal.lexical': 'Index BM25 · mots-clés',
    'coastal.trail': 'Chaîne de passages liés', 'coastal.query': 'Carte question · même espace vectoriel',
    'coastal.dense': 'Les plus proches par le sens', 'coastal.sparse': 'Correspondances lexicales',
    'coastal.merged': 'Fusion des rangs', 'coastal.graph': 'Carte trouvée par le graphe',
    'coastal.candidates': 'Pile des candidats', 'coastal.scores': 'Scores du reclasseur dans cet exemple',
    'coastal.hand': 'Main classée · trois gardées', 'coastal.sources': 'Cartes sources',
    'coastal.answer': 'Carte réponse', 'coastal.scan': 'Page scannée → OCR',
    'coastal.rejected': 'Écartés', 'coastal.page': 'page'
  }
});

const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const label = key => esc(t(`coastal.${key}`));
const cardTag = (data, i) => `#${i + 1} · ${data.l.page}${data.chunks[i].page}`;
const source = (data, i, citation) => `<div class="source-slip"><b>[${citation}] ${esc(cardTag(data, i))}</b><span>${esc(data.chunks[i].text)}</span></div>`;
const chip = value => `<span class="table-chip">${esc(value)}</span>`;

function scene(stage, data) {
  const d = data.text;
  const cards = ids => ids.map(i => chip(cardTag(data, i))).join('');
  const title = stage ? t(`story.s${stage}.title`) : t('story.label');
  let mats = '';
  let detail = '';
  if (stage <= 2) {
    mats = `<div class="document-mats">${d.docs.map((name, i) => `<div class="document-mat doc-${i}"><b>${esc(d.kinds[i])}</b><strong>${esc(name)}</strong>${stage === 1 && i === 0 ? `<span>${label('scan')}</span>` : ''}</div>`).join('')}</div>`;
  }
  if (stage === 2) {
    detail = `<div class="focus-slip"><b>${label('passage')} ${esc(cardTag(data, 1))} · ${esc(d.docs[0])}</b><span>${esc(data.chunks[1].text)}</span></div>`;
  } else if (stage === 3) {
    mats = `<div class="mat-labels three">${data.clusters.map(cluster => `<span>${esc(cluster.name)}</span>`).join('')}</div>`;
    detail = `<div class="table-ribbon">${esc(data.l.vector)} · ${esc(data.l.numbers)}</div>`;
  } else if (stage === 4) {
    mats = `<div class="index-mats"><div>${label('semantic')}</div><div>${label('lexical')}<small>${d.keywords.slice(0, 3).map(esc).join(' · ')}</small></div></div>`;
  } else if (stage === 5) {
    mats = `<div class="mat-labels three">${data.clusters.map(cluster => `<span>${esc(cluster.name)}</span>`).join('')}</div>`;
    detail = `<div class="path-strip"><b>${label('trail')}</b>${PATH.map(point => 'chunk' in point ? chip(cardTag(data, point.chunk)) : chip(data.entities[point.entity].name)).join('<span aria-hidden="true">→</span>')}<small>${esc(data.entities[3].name)} ${esc(data.relations[2][2])} ${esc(data.entities[1].name)} · ${esc(data.entities[4].name)} ${esc(data.relations[3][2])} ${esc(data.entities[3].name)}</small></div>`;
  } else if (stage === 6) {
    mats = `<div class="mat-labels three">${data.clusters.map(cluster => `<span>${esc(cluster.name)}</span>`).join('')}</div>`;
    detail = `<div class="question-slip"><b>${label('query')}</b><span>${esc(d.question)}</span><small>${esc(data.l.vector)}</small></div>`;
  } else if (stage === 7) {
    mats = `<div class="stack-mat">${label('candidates')} · ${data.hybrid.length}</div>`;
    detail = `<div class="search-bands"><span><b>${label('dense')}</b>${cards(data.dense)}</span><span><b>${label('sparse')}</b>${cards(data.sparseRank)}</span><strong>${label('merged')} · ${data.hybrid.map(i => `#${i + 1}`).join(' · ')}</strong></div>`;
  } else if (stage === 8) {
    mats = `<div class="stack-mat">${label('candidates')} · ${data.fusion.length}</div>`;
    detail = `<div class="focus-slip graph-slip"><b>${label('graph')} · ${esc(cardTag(data, GRAPH[0]))}</b><span>${esc(data.chunks[GRAPH[0]].text)}</span><small>${esc(data.entities[PATH[1].entity].name)} → ${esc(data.entities[PATH[2].entity].name)} → ${esc(data.entities[PATH[3].entity].name)}</small></div>`;
  } else if (stage === 9) {
    mats = `<div class="stack-mat">${label('hand')}</div>`;
    detail = `<div class="table-ribbon">${label('scores')} · ${RERANK.map(([i, score]) => `#${i + 1} ${score.toFixed(2)}`).join(' · ')}</div>`;
  } else if (stage === 10) {
    detail = `<div class="answer-layout"><div class="answer-slip"><b>${label('answer')}</b><span>${d.answer.map(([value, citation]) => `${esc(value)}${citation ? `<sup>[${citation}]</sup>` : ''}`).join('')}</span></div><div class="source-stack">${data.kept.map((i, n) => source(data, i, n + 1)).join('')}</div></div>`;
  }
  return `<div class="table-head"><span>${label('table')}</span><span>${String(stage).padStart(2, '0')} / ${STAGE_COUNT}</span></div><div class="table-title">${esc(title)}</div><div class="table-field scene-${stage}">${mats}<div class="passage-layer"></div>${detail}</div>`;
}

const hidden = () => ({ x: 50, y: 100, visible: false });
function layout(stage, data, mobile) {
  const positions = Array.from({ length: data.chunks.length }, hidden);
  const place = (i, x, y, extra = {}) => { positions[i] = { x, y, visible: true, ...extra }; };
  if (stage === 2) {
    data.chunks.forEach(({ i, doc, k }) => place(i, (mobile ? 2 : 3) + k * (mobile ? 23 : 24), 8 + doc * (mobile ? 20 : 21)));
  } else if ([3, 5, 6].includes(stage)) {
    data.chunks.forEach(({ i, doc, k }) => place(i, 4 + doc * 32, 10 + k * (stage === 3 ? 19 : 14), { active: stage === 5 && [1, 6].includes(i) }));
  } else if (stage === 4) {
    data.chunks.forEach(({ i }) => place(i, (mobile ? 4 : 5) + (i % 3) * 32, i < 6 ? 15 + Math.floor(i / 3) * 15 : 62 + Math.floor((i - 6) / 3) * 15));
  } else if ([7, 8].includes(stage)) {
    const ids = stage === 7 ? data.hybrid : data.fusion;
    ids.forEach((i, n) => place(i, (mobile ? 5 : 14) + (n % 3) * (mobile ? 31 : 25), 25 + Math.floor(n / 3) * 19, { active: stage === 8 && i === GRAPH[0] }));
  } else if (stage === 9) {
    RERANK.forEach(([i, score], n) => place(i, (mobile ? 5 : 14) + (n % 3) * (mobile ? 31 : 25), n < 3 ? 25 : 62, { active: n < 3, score, angle: n < 3 ? (n - 1) * 4 : 0, faded: n >= 3 }));
  } else if (stage === 10) {
    data.kept.forEach((i, n) => place(i, (mobile ? 4 : 8) + n * (mobile ? 32 : 30), 1, { active: true, citation: n + 1 }));
  }
  return positions;
}

const ease = value => value * value * (3 - 2 * value);

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
const stageElement = document.querySelector('#story-stage');
let drawnStage = -1;
let drawnLang = '';
let drawnMobile = null;
let cards = [];
initStory(stageElement, {
  render: ({ stage, local, lang, data, reduced }) => {
    const mobile = matchMedia('(max-width: 600px)').matches;
    if (!cards.length) {
      stageElement.innerHTML = `<div class="table-head"></div><div class="table-title"></div><div class="table-field"><div class="passage-layer"></div></div>`;
      const layer = stageElement.querySelector('.passage-layer');
      cards = data.chunks.map(({ i }) => {
        const element = document.createElement('div');
        element.className = `moving-card doc-${data.chunks[i].doc}`;
        layer.append(element);
        return element;
      });
    }
    const changed = stage !== drawnStage || lang !== drawnLang || mobile !== drawnMobile;
    if (changed) {
      const shell = document.createElement('div');
      shell.innerHTML = scene(stage, data);
      stageElement.querySelector('.table-head').innerHTML = shell.querySelector('.table-head').innerHTML;
      stageElement.querySelector('.table-title').innerHTML = shell.querySelector('.table-title').innerHTML;
      const field = stageElement.querySelector('.table-field');
      field.className = shell.querySelector('.table-field').className;
      field.querySelectorAll(':scope > :not(.passage-layer)').forEach(node => node.remove());
      shell.querySelector('.table-field').childNodes.forEach(node => {
        if (node.nodeType !== 1 || !node.classList.contains('passage-layer')) field.append(node.cloneNode(true));
      });
      drawnStage = stage;
      drawnLang = lang;
      drawnMobile = mobile;
    }
    const from = layout(Math.max(0, stage - 1), data, mobile);
    const to = layout(stage, data, mobile);
    const progress = reduced ? 1 : ease(local);
    stageElement.querySelectorAll('.document-mat').forEach((element, i) => {
      if (stage === 1) {
        element.style.transform = `translateY(${-60 * (1 - progress)}px)`;
        element.style.opacity = String(progress);
      }
    });
    cards.forEach((element, i) => {
      const a = from[i], b = to[i];
      const start = a.visible ? a : stage === 2 ? { x: 9 + data.chunks[i].doc * 32, y: 37, visible: false } : stage === 8 && i === GRAPH[0] ? { x: 95, y: 65, visible: false } : { x: b.x, y: b.y + 28, visible: false };
      element.style.left = `${start.x + (b.x - start.x) * progress}%`;
      element.style.top = `${start.y + (b.y - start.y) * progress}%`;
      const startOpacity = start.visible ? (start.faded ? .3 : 1) : 0;
      const endOpacity = b.visible ? (b.faded ? .3 : 1) : 0;
      element.style.opacity = String(startOpacity + (endOpacity - startOpacity) * progress);
      element.style.transform = `rotate(${(start.angle || 0) + ((b.angle || 0) - (start.angle || 0)) * progress}deg)`;
      element.classList.toggle('is-active', Boolean(b.active));
      element.classList.toggle('is-dropped', stage === 9 && b.visible && !b.active);
      if (changed) element.innerHTML = `<b>${b.citation ? `[${b.citation}]` : `#${i + 1}`}</b><span>${b.score ? b.score.toFixed(2) : `${esc(data.l.page)}${data.chunks[i].page}`}</span>`;
    });
  }
});
document.title = `RAGIFY — ${t('hero.title')}`;
document.addEventListener('langchange', () => { document.title = `RAGIFY — ${t('hero.title')}`; });

import { initStory, example, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'cupboard.eyebrow': 'THE EVIDENCE CABINET · RAGIFY',
    'cupboard.heroFile1': 'OPERATIONS', 'cupboard.heroFile2': 'CONTRACT', 'cupboard.heroFile3': 'HANDBOOK',
    'cupboard.heroProof': 'A sentence. A source.',
    'cupboard.storyTitle': 'Open the evidence cabinet',
    'cupboard.storyIntro': 'Follow a document from its folder to the exact sentence behind an answer.',
    'cupboard.modesEyebrow': 'SIX WAYS TO SEARCH THE FILES',
    'cupboard.closingEyebrow': 'YOUR DOCUMENTS, WITH RECEIPTS',
    'cupboard.presentLabel': 'EVIDENCE FILE',
    'cupboard.file': 'FILE', 'cupboard.passage': 'PASSAGE', 'cupboard.extracted': 'Extracted text',
    'cupboard.vector': 'Vector', 'cupboard.keyword': 'Keyword', 'cupboard.question': 'Question',
    'cupboard.semantic': 'Meaning index · Neo4j', 'cupboard.lexical': 'Keyword index · BM25',
    'cupboard.fused': 'Merged by rank fusion', 'cupboard.path': 'Graph route to missing evidence',
    'cupboard.candidate': 'Candidate', 'cupboard.keep': 'Kept', 'cupboard.drop': 'Dropped',
    'cupboard.score': 'Example reranker score', 'cupboard.answer': 'Cited answer',
    'cupboard.source': 'Source passage', 'cupboard.openSource': 'Open source {n}',
    'cupboard.ocr': 'Scanned page read with OCR', 'cupboard.intro': 'Three documents enter the cabinet.',
    'cupboard.sameModel': 'The question uses the same embedding space.',
    'cupboard.graphOnly': 'Found only through the graph',
    'cupboard.citations': 'Select a citation to reveal its exact passage.',
  },
  fr: {
    'cupboard.eyebrow': 'L’ARMOIRE DES PREUVES · RAGIFY',
    'cupboard.heroFile1': 'OPÉRATIONS', 'cupboard.heroFile2': 'CONTRAT', 'cupboard.heroFile3': 'MANUEL',
    'cupboard.heroProof': 'Une phrase. Une source.',
    'cupboard.storyTitle': 'Ouvrez l’armoire des preuves',
    'cupboard.storyIntro': 'Suivez un document de son dossier jusqu’à la phrase exacte derrière une réponse.',
    'cupboard.modesEyebrow': 'SIX FAÇONS DE CHERCHER DANS LES DOSSIERS',
    'cupboard.closingEyebrow': 'VOS DOCUMENTS, AVEC LEURS SOURCES',
    'cupboard.presentLabel': 'DOSSIER DE PREUVES',
    'cupboard.file': 'FICHIER', 'cupboard.passage': 'PASSAGE', 'cupboard.extracted': 'Texte extrait',
    'cupboard.vector': 'Vecteur', 'cupboard.keyword': 'Mot-clé', 'cupboard.question': 'Question',
    'cupboard.semantic': 'Index par le sens · Neo4j', 'cupboard.lexical': 'Index lexical · BM25',
    'cupboard.fused': 'Fusion par rangs réciproques', 'cupboard.path': 'Chemin du graphe vers une preuve manquante',
    'cupboard.candidate': 'Candidat', 'cupboard.keep': 'Gardé', 'cupboard.drop': 'Écarté',
    'cupboard.score': 'Score du reclasseur dans cet exemple', 'cupboard.answer': 'Réponse citée',
    'cupboard.source': 'Passage source', 'cupboard.openSource': 'Ouvrir la source {n}',
    'cupboard.ocr': 'Page scannée lue par OCR', 'cupboard.intro': 'Trois documents entrent dans l’armoire.',
    'cupboard.sameModel': 'La question utilise le même espace vectoriel.',
    'cupboard.graphOnly': 'Trouvé uniquement grâce au graphe',
    'cupboard.citations': 'Choisissez une citation pour voir son passage exact.',
  },
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
const meta = document.querySelector('meta[name="description"]');
if (meta) meta.content = t('meta.description');
document.addEventListener('langchange', () => { if (meta) meta.content = t('meta.description'); });

const stageEl = document.querySelector('#story-stage');
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const e = escapeHTML;
const label = (chunk, data) => `#${chunk.i + 1} · ${data.l.page} ${chunk.page}`;
const scene = document.createElement('div');
scene.className = 'scene';
scene.innerHTML = `<div class="scene-head"><span>RAGIFY / <span class="scene-file"></span></span><span class="scene-count"></span></div><div class="cabinet-scene"><div class="cabinet-back" aria-hidden="true"><i></i><i></i></div><div class="folder-layer"></div><div class="passage-layer"></div><div class="scene-overlay"></div><div class="scene-door left" aria-hidden="true"></div><div class="scene-door right" aria-hidden="true"></div></div>`;
stageEl.append(scene);
const cabinet = scene.querySelector('.cabinet-scene');
const folderLayer = scene.querySelector('.folder-layer');
const passageLayer = scene.querySelector('.passage-layer');
const overlay = scene.querySelector('.scene-overlay');
const doors = [...scene.querySelectorAll('.scene-door')];
const slips = Array.from({ length: 12 }, (_, i) => {
  const node = document.createElement('div');
  node.className = `passage-slip doc-${Math.floor(i / 4)}`;
  node.dataset.passage = String(i);
  const span = document.createElement('span');
  node.append(span);
  passageLayer.append(node);
  return node;
});
const folders = Array.from({ length: 3 }, (_, i) => {
  const node = document.createElement('div');
  node.className = `scene-folder doc-${i}`;
  folderLayer.append(node);
  return node;
});

// These are visual filing positions, not retrieval values. Each passage node survives every stage.
function place(stage, i, data, narrow) {
  const doc = Math.floor(i / 4);
  const k = i % 4;
  const hidden = { x: .18 + doc * .28, y: .52, opacity: 0, scale: .55 };
  if (stage < 2) return hidden;
  if (stage === 2) return { x: .11 + doc * .29, y: .22 + k * .145, opacity: 1, scale: 1 };
  if (stage === 3) return { x: .18 + doc * .29 + (k % 2 ? .06 : -.04), y: .28 + Math.floor(k / 2) * .23 + (k % 2 ? .04 : 0), opacity: 1, scale: .82 };
  if (stage === 4) return { x: narrow ? .07 + (i % 3) * .3 : .06 + (i % 6) * .155, y: narrow ? .25 + Math.floor(i / 3) * .14 : .34 + Math.floor(i / 6) * .25, opacity: 1, scale: .78 };
  if (stage === 5 || stage === 6) {
    const shown = [1, 4, 5, 6, 11];
    const n = shown.indexOf(i);
    return n < 0 ? { ...hidden, opacity: 0 } : { x: narrow ? .1 + (n % 3) * .3 : .13 + n * .18, y: narrow ? .39 + Math.floor(n / 3) * .18 : .46 + (n % 2) * .13, opacity: 1, scale: .88 };
  }
  if (stage === 7) {
    const n = data.hybrid.indexOf(i);
    return n < 0 ? hidden : { x: narrow ? .1 + (n % 3) * .3 : .09 + n * .175, y: narrow ? .4 + Math.floor(n / 3) * .2 : .53, opacity: 1, scale: 1 };
  }
  if (stage === 8) {
    const n = data.fusion.indexOf(i);
    return n < 0 ? hidden : { x: narrow ? .09 + (n % 3) * .3 : .07 + n * .155, y: narrow ? .28 + Math.floor(n / 3) * .16 : .41, opacity: 1, scale: i === GRAPH[0] ? 1.13 : .82 };
  }
  if (stage === 9) {
    const n = RERANK.findIndex(([id]) => id === i);
    return n < 0 ? hidden : { x: narrow ? .09 + (n % 3) * .3 : .07 + n * .155, y: narrow ? .31 + Math.floor(n / 3) * .19 : .49, opacity: n < data.kept.length ? 1 : .35, scale: n < data.kept.length ? 1 : .8 };
  }
  const n = data.kept.indexOf(i);
  return n < 0 ? hidden : { x: .11 + n * .29, y: narrow ? .13 : .15, opacity: 1, scale: 1 };
}

function folderPosition(stage, index, local) {
  const start = { x: .13 + index * .23, y: .44 + index * .025, scale: 1, opacity: 1 };
  if (stage === 0) return start;
  const lift = { ...start, y: .19 + index * .035 };
  if (stage === 1) return { ...lift, y: start.y + (lift.y - start.y) * local };
  if (stage === 2) return { ...lift, y: lift.y - .11 * local, scale: 1 - .68 * local, opacity: 1 - local };
  return { ...lift, scale: .32, opacity: 0 };
}

function sourceCards(data) {
  return data.kept.map((id, index) => {
    const chunk = data.chunks[id];
    return `<button type="button" class="source-card${index === 0 ? ' selected' : ''}" data-source="${index + 1}"><strong>[${index + 1}] ${e(data.text.docs[chunk.doc])} · ${e(label(chunk, data))}</strong><span>${e(chunk.text)}</span></button>`;
  }).join('');
}

function stageOverlay(stage, data) {
  const { text, chunks } = data;
  const question = `<div class="question-ticket"><small>${e(t('cupboard.question'))}</small><strong>${e(text.question)}</strong></div>`;
  switch (stage) {
    case 0: return `<div class="scene-note top">${e(t('cupboard.intro'))}</div>`;
    case 1: return `<div class="scene-note top">${e(t('cupboard.ocr'))}</div><div class="scene-note bottom">${e(t('cupboard.extracted'))}: ${e(label(chunks[0], data))}</div>`;
    case 2: return `<div class="scene-note top">${e(t('cupboard.passage'))} · ${e(data.text.docs[0])}</div><div class="focus-sheet"><strong>${e(label(chunks[1], data))} · ${e(text.docs[chunks[1].doc])}</strong><p>${e(chunks[1].text)}</p></div>`;
    case 3: return `<div class="cluster-labels">${data.clusters.map(cluster => `<span>${e(cluster.name)}</span>`).join('')}</div><div class="scene-note bottom">${e(data.l.vector)} · ${e(data.l.numbers)}</div>`;
    case 4: return `<div class="index-rails"><span>${e(t('cupboard.semantic'))}</span><span>${e(t('cupboard.lexical'))}</span></div>`;
    case 5: return `<div class="entity-route"><span>${e(label(chunks[1], data))}</span>${data.relations.map(([a, b, relation]) => `<span>${e(data.entities[a].name)} <b>${e(relation)}</b> ${e(data.entities[b].name)}</span>`).join('')}</div><div class="scene-note bottom">${e(data.text.notes[5])}</div>`;
    case 6: return `${question}<div class="scene-note bottom">${e(t('cupboard.sameModel'))} · ${e(data.l.vector)}</div>`;
    case 7: return `${question}<div class="rank-ribbons"><span>${e(data.l.meaning)}: ${e(data.dense.map(i => `#${i + 1}`).join(' → '))}</span><span>${e(data.l.keywords)}: ${e(data.sparseRank.map(i => `#${i + 1}`).join(' → '))}</span></div><div class="scene-note bottom">${e(t('cupboard.fused'))}: ${e(data.hybrid.map(i => `#${i + 1}`).join(' → '))}</div>`;
    case 8: return `<div class="route-ribbon">${PATH.map(node => 'chunk' in node ? `#${node.chunk + 1}` : e(data.entities[node.entity].name)).join(' → ')}</div><div class="focus-sheet"><strong>${e(t('cupboard.graphOnly'))} · ${e(label(chunks[GRAPH[0]], data))} · ${e(text.docs[chunks[GRAPH[0]].doc])}</strong><p>${e(chunks[GRAPH[0]].text)}</p></div>`;
    case 9: return `<div class="scene-note top">${e(t('cupboard.score'))}</div><div class="scene-note bottom">${e(t('cupboard.keep'))}: ${e(data.kept.map(i => `#${i + 1}`).join(' · '))}</div>`;
    case 10: return `<div class="answer-sheet"><strong>${e(t('cupboard.answer'))}</strong><p>${text.answer.map(([part, citation]) => `${e(part)}${citation ? `<button type="button" class="cite-button" data-cite="${citation}" aria-label="${e(t('cupboard.openSource', { n: citation }))}" aria-pressed="${citation === 1}">[${citation}]</button>` : ''}`).join('')}</p></div><div class="source-stack">${sourceCards(data)}</div>`;
    default: return '';
  }
}

let currentStage = -1;
let currentLang = '';
let width = 1;
let height = 1;
let selectedSource = 1;
function measure() {
  width = Math.max(1, cabinet.clientWidth);
  height = Math.max(1, cabinet.clientHeight);
}
function showSource(number) {
  selectedSource = number;
  stageEl.querySelectorAll('[data-cite]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.cite) === number)));
  stageEl.querySelectorAll('[data-source]').forEach(button => button.classList.toggle('selected', Number(button.dataset.source) === number));
}
stageEl.addEventListener('click', event => {
  const button = event.target.closest('[data-cite], [data-source]');
  if (button) showSource(Number(button.dataset.cite || button.dataset.source));
});
stageEl.addEventListener('keydown', event => {
  if (event.target.closest('[data-cite], [data-source]') && (event.key === 'Enter' || event.key === ' ')) event.stopPropagation();
});

initStory(stageEl, {
  resize: measure,
  render: ({ stage, local, lang, data, reduced }) => {
    if (data.chunks.length !== slips.length) throw new Error('The evidence cabinet needs one slip per worked-example passage.');
    if (stage !== currentStage || lang !== currentLang) {
      currentStage = stage;
      currentLang = lang;
      scene.dataset.stage = String(stage);
      scene.querySelector('.scene-file').textContent = t('cupboard.presentLabel');
      scene.querySelector('.scene-count').textContent = `${String(stage).padStart(2, '0')} / ${STAGE_COUNT}`;
      folders.forEach((node, i) => { node.innerHTML = `<span>0${i + 1} · ${e(data.text.kinds[i])}</span><strong>${e(data.text.docs[i])}</strong>`; });
      slips.forEach((node, i) => {
        const score = RERANK.find(([id]) => id === i)?.[1];
        node.firstElementChild.textContent = stage === 9 && score !== undefined ? `${label(data.chunks[i], data)}\n${score.toFixed(2)}` : label(data.chunks[i], data);
        node.classList.toggle('graph-found', i === GRAPH[0] && stage >= 8);
        node.classList.toggle('search-found', stage === 7 && data.hybrid.includes(i));
        node.classList.toggle('kept', stage >= 9 && data.kept.includes(i));
      });
      overlay.innerHTML = stageOverlay(stage, data);
      if (stage === 10) showSource(selectedSource);
      measure();
    }
    const amount = reduced ? 1 : Math.max(0, Math.min(1, local));
    const narrow = width < 530;
    const doorAngle = stage === 0 ? 45 : stage === 1 ? 45 + 35 * amount : 80;
    doors[0].style.transform = `perspective(650px) rotateY(${-doorAngle}deg)`;
    doors[1].style.transform = `perspective(650px) rotateY(${doorAngle}deg)`;
    folders.forEach((node, i) => {
      const pos = folderPosition(stage, i, amount);
      node.style.transform = `translate(${Math.round(pos.x * width)}px, ${Math.round(pos.y * height)}px) scale(${pos.scale})`;
      node.style.opacity = pos.opacity;
    });
    slips.forEach((node, i) => {
      const from = place(Math.max(1, stage - 1), i, data, narrow);
      const to = place(stage, i, data, narrow);
      const x = from.x + (to.x - from.x) * amount;
      const y = from.y + (to.y - from.y) * amount;
      const scale = from.scale + (to.scale - from.scale) * amount;
      node.style.transform = `translate(${Math.round(x * width)}px, ${Math.round(y * height)}px) scale(${scale})`;
      node.style.opacity = from.opacity + (to.opacity - from.opacity) * amount;
      node.style.visibility = from.opacity || to.opacity ? 'visible' : 'hidden';
    });
    overlay.style.setProperty('--reveal', amount);
    overlay.style.setProperty('--overlay-shift', `${Math.round((1 - amount) * 18)}px`);
  },
});

import { initStory, example, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';
import { addStrings, applyI18n, getLang, mountLangSwitch, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'lab.eyebrow': 'DOCUMENTS → EVIDENCE → ANSWER',
    'lab.intro': 'One question, every transformation visible.',
    'lab.introText': 'Follow the document text as it becomes passages, search candidates and a cited answer.',
    'lab.modesEyebrow': 'SIX WAYS TO RETRIEVE', 'lab.closing': 'FROM QUESTION TO SOURCE',
    'lab.input': 'INPUT', 'lab.output': 'OUTPUT', 'lab.raw': 'Extracted text', 'lab.passages': 'Normalised passages',
    'lab.metadata': 'Source metadata', 'lab.vector': 'Vector representation', 'lab.space': 'Same-topic positions',
    'lab.indexes': 'Two indexes', 'lab.graph': 'Linked entities', 'lab.query': 'Question',
    'lab.dense': 'Meaning rank', 'lab.sparse': 'Keyword rank', 'lab.fused': 'Merged rank',
    'lab.path': 'Graph path', 'lab.extra': 'Additional passage', 'lab.rerank': 'Example reranker scores',
    'lab.kept': 'Kept', 'lab.dropped': 'Dropped', 'lab.answer': 'Cited answer', 'lab.sources': 'Exact source passages',
    'lab.source': 'Source', 'lab.stage': 'TRANSFORMATION', 'lab.ocr': 'Scanned PDF page → OCR text',
    'lab.select': 'Select a citation to inspect its source', 'lab.provenance': 'Document / page / passage',
    'lab.graphOnly': 'Found through graph expansion', 'lab.rankFusion': 'Reciprocal rank fusion',
  },
  fr: {
    'lab.eyebrow': 'DOCUMENTS → PREUVES → RÉPONSE',
    'lab.intro': 'Une question, chaque transformation visible.',
    'lab.introText': 'Suivez le texte des documents jusqu’aux passages, aux candidats et à la réponse citée.',
    'lab.modesEyebrow': 'SIX MODES DE RECHERCHE', 'lab.closing': 'DE LA QUESTION À LA SOURCE',
    'lab.input': 'ENTRÉE', 'lab.output': 'SORTIE', 'lab.raw': 'Texte extrait', 'lab.passages': 'Passages normalisés',
    'lab.metadata': 'Métadonnées de source', 'lab.vector': 'Représentation vectorielle', 'lab.space': 'Positions par sujet',
    'lab.indexes': 'Deux index', 'lab.graph': 'Entités reliées', 'lab.query': 'Question',
    'lab.dense': 'Rang par le sens', 'lab.sparse': 'Rang lexical', 'lab.fused': 'Rang fusionné',
    'lab.path': 'Chemin du graphe', 'lab.extra': 'Passage supplémentaire', 'lab.rerank': 'Scores du reclasseur dans cet exemple',
    'lab.kept': 'Gardés', 'lab.dropped': 'Écartés', 'lab.answer': 'Réponse citée', 'lab.sources': 'Passages sources exacts',
    'lab.source': 'Source', 'lab.stage': 'TRANSFORMATION', 'lab.ocr': 'Page PDF scannée → texte OCR',
    'lab.select': 'Choisissez une citation pour voir sa source', 'lab.provenance': 'Document / page / passage',
    'lab.graphOnly': 'Trouvé par extension du graphe', 'lab.rankFusion': 'Fusion des rangs réciproques',
  },
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
function syncDemo() {
  const data = example(getLang());
  document.querySelector('[data-demo-source]').textContent = data.chunks[1].text;
  document.querySelector('[data-demo-answer]').textContent = data.text.answer[0][0];
  document.querySelector('[data-demo-meta]').textContent = `${t('lab.source')} 01 / ${data.l.page} ${data.chunks[1].page}`;
}
syncDemo();
const meta = document.querySelector('meta[name="description"]');
if (meta) meta.content = t('meta.description');
document.addEventListener('langchange', () => { if (meta) meta.content = t('meta.description'); syncDemo(); });

const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const label = key => esc(t(`lab.${key}`));
const sourceLine = (data, i) => {
  const passage = data.chunks[i];
  return `<span class="source-line"><b>#${i + 1}</b> ${esc(data.text.docs[passage.doc])} · ${esc(data.l.page)} ${passage.page}</span>`;
};
const fullPassage = (data, i) => `<div class="full-passage">${sourceLine(data, i)}<p>${esc(data.chunks[i].text)}</p></div>`;
const ordered = ids => ids.map(i => `#${i + 1}`).join(' → ');
const route = (data) => PATH.map(node => node.chunk == null ? esc(data.entities[node.entity].name) : `#${node.chunk + 1}`).join(' <span class="route-arrow">→</span> ');

function artifact(stage, data) {
  const documents = data.text.docs.map((name, i) => `<div class="input-file"><b>${esc(data.text.kinds[i])}</b><span>${esc(name)}</span></div>`).join('');
  switch (stage) {
    case 0:
      return `<div class="opening-specimen"><div class="artifact-kicker">${label('input')}</div><div class="input-files">${documents}</div><div class="process-chain"><span>${label('raw')}</span><i>→</i><span>${label('passages')}</span><i>→</i><span>${label('answer')}</span></div></div>`;
    case 1:
      return `<div class="raw-specimen"><div class="artifact-kicker">${label('raw')} · ${label('ocr')}</div><div class="raw-rule"></div><p>${esc(data.chunks[1].text)}</p>${sourceLine(data, 1)}</div><div class="document-stack" aria-hidden="true"><span>PDF</span><span>DOCX</span><span>MD</span></div>`;
    case 2:
      return `<div class="raw-specimen narrow"><div class="artifact-kicker">${label('raw')} → ${label('passages')}</div>${fullPassage(data, 1)}<div class="metadata-strip">${label('metadata')} <b>${esc(data.text.docs[data.chunks[1].doc])}</b><b>${esc(data.l.page)} ${data.chunks[1].page}</b></div></div>`;
    case 3:
      return `<div class="artifact-header"><div class="artifact-kicker">${label('vector')} / ${esc(data.l.numbers)}</div><div class="large-vector">${esc(data.l.vector)}</div></div><div class="topic-rules">${data.text.clusters.map((name, i) => `<span class="topic topic-${i}">${esc(name)}</span>`).join('')}</div>`;
    case 4:
      return `<div class="artifact-header"><div class="artifact-kicker">${label('indexes')}</div><div class="index-tracks"><div><b>${esc(data.l.vectorIndex)}</b><span>${label('space')}</span></div><div><b>${esc(data.l.keywordIndex)} / BM25</b><span>${data.text.terms.map(esc).join(' · ')}</span></div></div></div>`;
    case 5:
      return `<div class="artifact-header"><div class="artifact-kicker">${label('graph')}</div><div class="entity-route">${route(data)}</div><p class="artifact-note">${esc(data.relations.map(item => item[2]).join(' · '))}</p></div>`;
    case 6:
      return `<div class="artifact-header"><div class="artifact-kicker">${label('query')}</div><div class="large-question">${esc(data.text.question)}</div><div class="query-vector">→ ${esc(data.l.vector)}</div></div>`;
    case 7:
      return `<div class="artifact-header"><div class="artifact-kicker">${label('fused')} / ${label('rankFusion')}</div><div class="ranking-signals"><span>${label('dense')} <b>${esc(ordered(data.dense))}</b></span><span>${label('sparse')} <b>${esc(ordered(data.sparseRank))}</b></span></div></div><div class="rank-guide">${label('fused')}</div>`;
    case 8:
      return `<div class="artifact-header"><div class="artifact-kicker">${label('path')}</div><div class="entity-route">${route(data)}</div></div><div class="clause-specimen"><strong>${label('graphOnly')}</strong>${fullPassage(data, GRAPH[0])}</div>`;
    case 9:
      return `<div class="artifact-header"><div class="artifact-kicker">${label('rerank')}</div><div class="score-key">${label('kept')} / ${label('dropped')}</div></div><div class="score-rail">${RERANK.map(([i, score], rank) => `<div class="score-mark ${rank < data.kept.length ? 'is-kept' : 'is-dropped'}" style="--desktop-row:${28 + rank * 10}%;--mobile-row:${28 + rank * 11}%"><span>#${i + 1}</span><b>${score.toFixed(2)}</b></div>`).join('')}</div>`;
    case 10: {
      const answer = data.text.answer.map(([part, citation]) => `${esc(part)}${citation ? `<button class="citation" type="button" data-citation="${citation}" aria-label="${label('source')} ${citation}">[${citation}]</button>` : ''}`).join('');
      return `<div class="answer-specimen"><div class="artifact-kicker">${label('answer')}</div><p class="answer-copy">${answer}</p><div class="source-list"><div class="artifact-kicker">${label('sources')}</div>${data.kept.map((i, rank) => `<div class="answer-source" data-source="${rank + 1}"><b>[${rank + 1}]</b>${fullPassage(data, i)}</div>`).join('')}</div></div>`;
    }
    default:
      return '';
  }
}

const grid = (i, mobile) => {
  const columns = mobile ? 3 : 4;
  const column = i % columns;
  const row = Math.floor(i / columns);
  return { x: (mobile ? 44 : 49) + column * (mobile ? 20 : 13), y: 29 + row * (mobile ? 14 : 19), opacity: 1, scale: 1 };
};
const cluster = (i, mobile) => ({
  x: [18, 50, 82][Math.floor(i / 4)],
  y: 29 + (i % 4) * (mobile ? 14 : 15),
  opacity: 1, scale: 1,
});
function layout(stage, data, compact) {
  const cards = data.chunks.map((_, i) => {
    if (stage < 2) return { x: 72, y: 48, opacity: 0, scale: .35 };
    if (stage === 2) return grid(i, compact);
    if (stage === 3) return cluster(i, compact);
    if (stage === 4) return { ...grid(i, compact), y: grid(i, compact).y + 10 };
    if (stage === 5) {
      if (i === PATH[0].chunk) return { x: 24, y: 57, opacity: 1, scale: 1.2 };
      if (i === GRAPH[0]) return { x: 76, y: 57, opacity: 1, scale: 1.2 };
      return { ...cluster(i, compact), opacity: .18, scale: .7 };
    }
    if (stage === 6) return { ...cluster(i, compact), opacity: .8, scale: 1 };
    if (stage === 7 || stage === 8) {
      const order = (stage === 7 ? data.hybrid : data.fusion).indexOf(i);
      return order < 0 ? { ...grid(i, compact), x: 21, opacity: 0, scale: .7 }
        : { x: 77, y: 28 + order * (compact ? 11 : 10), opacity: 1, scale: 1 };
    }
    if (stage === 9) {
      const order = RERANK.findIndex(([id]) => id === i);
      return order < 0 ? { ...grid(i, compact), opacity: 0, scale: .5 }
        : { x: 77, y: 28 + order * (compact ? 11 : 10), opacity: order < data.kept.length ? 1 : .25, scale: order < data.kept.length ? 1.1 : .8 };
    }
    const order = data.kept.indexOf(i);
    return order < 0 ? { x: 77, y: 75, opacity: 0, scale: .5 }
      : { x: 87, y: 33 + order * 23, opacity: 1, scale: 1.1 };
  });
  return cards;
}
const mix = (a, b, progress) => a + (b - a) * progress;
let renderedLang = '';
let renderedStage = -1;
const root = document.querySelector('#story-stage');
function buildWorld(data) {
  root.innerHTML = `<div class="stage-top"><span>RAGIFY / ${label('stage')}</span><span data-scene-count></span></div><div class="world"><div class="world-artifact"></div><div class="passage-objects">${data.chunks.map(chunk => `<div class="passage-object" data-passage="${chunk.i}" data-doc="${chunk.doc}"><b>#${chunk.i + 1}</b><small>${esc(data.l.page)} ${chunk.page}</small></div>`).join('')}</div></div>`;
}
initStory(root, {
  render: ({ stage, local, lang, data, reduced, el }) => {
    const compact = el.clientWidth <= 600;
    if (lang !== renderedLang) {
      buildWorld(data);
      renderedLang = lang;
      renderedStage = -1;
    }
    if (stage !== renderedStage) {
      el.querySelector('.world-artifact').innerHTML = artifact(stage, data);
      el.querySelector('[data-scene-count]').textContent = `${String(stage).padStart(2, '0')} / ${STAGE_COUNT}`;
      el.dataset.scene = String(stage);
      renderedStage = stage;
    }
    const before = layout(Math.max(0, stage - 1), data, compact);
    const after = layout(stage, data, compact);
    const progress = reduced || stage === 0 ? 1 : Math.max(0, Math.min(1, local));
    const ease = progress * progress * (3 - 2 * progress);
    el.querySelectorAll('.passage-object').forEach((object, i) => {
      object.style.left = `${mix(before[i].x, after[i].x, ease)}%`;
      object.style.top = `${mix(before[i].y, after[i].y, ease)}%`;
      object.style.opacity = mix(before[i].opacity, after[i].opacity, ease).toFixed(3);
      object.style.transform = `translate(-50%, -50%) scale(${mix(before[i].scale, after[i].scale, ease).toFixed(3)})`;
    });
    el.style.setProperty('--progress', progress.toFixed(3));
  },
});

root.addEventListener('click', event => {
  const citation = event.target.closest('[data-citation]');
  if (!citation) return;
  root.querySelectorAll('[data-source]').forEach(card => card.classList.toggle('selected', card.dataset.source === citation.dataset.citation));
  root.querySelectorAll('[data-citation]').forEach(button => button.setAttribute('aria-pressed', String(button === citation)));
});

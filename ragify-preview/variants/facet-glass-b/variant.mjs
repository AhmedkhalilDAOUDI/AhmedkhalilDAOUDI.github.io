import { initStory, GRAPH, PATH, RERANK } from '../../js/story.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'facet.eyebrow': 'DOCUMENT INTELLIGENCE / WITH PROVENANCE',
    'facet.story': 'From page to passage to proof',
    'facet.storyIntro': 'A question passes through extraction, search and evidence before it becomes an answer.',
    'facet.modesEyebrow': 'CHOOSE YOUR LENS', 'facet.ctaEyebrow': 'THE SOURCE IS THE POINT',
    'facet.ctaText': 'Bring your documents. Trace the answer back to the passage.',
    'facet.footer': 'Answers worth checking.', 'facet.scroll': 'SCROLL TO EXPLORE',
    'facet.scene': 'WORKED EXAMPLE / GLASS INDEX', 'facet.docs': 'DOCUMENTS',
    'facet.passages': 'PASSAGES', 'facet.space': 'MEANING SPACE',
    'facet.vector': 'VECTOR', 'facet.keyword': 'BM25', 'facet.graph': 'GRAPH',
    'facet.fusion': 'RANK FUSION', 'facet.scores': 'EXAMPLE RERANKER SCORES',
    'facet.answer': 'CITED ANSWER', 'facet.sources': 'SOURCE PASSAGES',
  },
  fr: {
    'facet.eyebrow': 'INTELLIGENCE DOCUMENTAIRE / AVEC PROVENANCE',
    'facet.story': 'De la page au passage, puis à la preuve',
    'facet.storyIntro': 'Une question passe par l’extraction, la recherche et les preuves avant de devenir une réponse.',
    'facet.modesEyebrow': 'CHOISISSEZ VOTRE ANGLE', 'facet.ctaEyebrow': 'LA SOURCE EST ESSENTIELLE',
    'facet.ctaText': 'Apportez vos documents. Remontez de la réponse jusqu’au passage.',
    'facet.footer': 'Des réponses à vérifier.', 'facet.scroll': 'DÉFILER POUR EXPLORER',
    'facet.scene': 'EXEMPLE / INDEX DE VERRE', 'facet.docs': 'DOCUMENTS',
    'facet.passages': 'PASSAGES', 'facet.space': 'ESPACE SÉMANTIQUE',
    'facet.vector': 'VECTORIEL', 'facet.keyword': 'BM25', 'facet.graph': 'GRAPHE',
    'facet.fusion': 'FUSION DES RANGS', 'facet.scores': 'SCORES DU RECLASSEUR : EXEMPLE',
    'facet.answer': 'RÉPONSE CITÉE', 'facet.sources': 'PASSAGES SOURCES',
  },
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);

const E = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const label = key => t(`facet.${key}`);
const source = (data, id, ref = '') => {
  const chunk = data.chunks[id];
  return `<div class="source-line"><b>${ref || `#${id + 1}`}</b><span>${E(chunk.text)}</span><small>${E(data.text.docs[chunk.doc])} · ${E(data.l.page)} ${chunk.page}</small></div>`;
};
const answer = data => data.text.answer.map(([part, ref]) => `${E(part)}${ref ? `<sup>[${ref}]</sup>` : ''}`).join('');
const short = (data, id) => `#${id + 1} · ${E(data.l.page)} ${data.chunks[id].page}`;

function detail(stage, data) {
  const note = n => `<p class="detail-note">${E(data.text.notes[n])}</p>`;
  switch (stage) {
    case 0: return `<div class="detail-title">${E(label('docs'))} → ${E(label('answer'))}</div>${E(data.text.question)}`;
    case 1: return `<div class="detail-title">${E(data.l.ocr)}</div>${note(1)}`;
    case 2: return `<div class="detail-title">${E(label('passages'))}</div>${source(data, 1)}`;
    case 3: return `<div class="detail-title">${E(label('space'))}</div><div class="detail-chip">${E(data.l.vector)}</div>${note(3)}`;
    case 4: return `<div class="detail-title">${E(data.l.vectorIndex)} + ${E(data.l.keywordIndex)}</div>${note(4)}`;
    case 5: return `<div class="detail-title">${E(label('graph'))}</div><div class="graph-route">${PATH.slice(0, 4).map(node => node.chunk == null ? E(data.entities[node.entity].name) : short(data, node.chunk)).join(' → ')}</div>${note(5)}`;
    case 6: return `<div class="detail-title">${E(label('space'))}</div><blockquote>${E(data.text.question)}</blockquote>${note(6)}`;
    case 7: return `<div class="detail-title">${E(data.l.fused.replace('{n}', data.hybrid.length))}</div><div class="detail-chip">${E(data.text.terms.join(' · '))}</div>${note(7)}`;
    case 8: return `<div class="detail-title">${E(data.l.graphAdds.replace('{g}', GRAPH.length).replace('{n}', data.fusion.length))}</div><div class="graph-route">${PATH.map(node => node.chunk == null ? E(data.entities[node.entity].name) : short(data, node.chunk)).join(' → ')}</div>${source(data, GRAPH[0])}`;
    case 9: return `<div class="detail-title">${E(label('scores'))}</div>${note(9)}`;
    default: return `<div class="detail-title">${E(label('answer'))}</div><div class="answer-text">${answer(data)}</div><div class="source-heading">${E(label('sources'))}</div><div class="sources">${data.kept.map((id, i) => source(data, id, `[${i + 1}]`)).join('')}</div>`;
  }
}

function build(el, data) {
  if (data.chunks.length !== 12 || data.kept.some((id, i) => RERANK[i][0] !== id) || GRAPH.some(id => data.hybrid.includes(id))) {
    throw new Error('The glass story no longer matches its worked example');
  }
  el.innerHTML = `<div class="scene-head"><span>${E(label('scene'))}</span><span data-count></span></div>
    <div class="question-label">${E(data.text.question)}</div>
    <div class="glass-work">
      <div class="light-path"></div>
      <div class="lens-field">${[0, 1, 2].map(i => `<div class="lens lens-${i}" data-lens><span data-lens-label></span></div>`).join('')}</div>
      ${data.text.docs.map((name, i) => `<div class="document-shape doc-${i}" data-doc><b>${E(data.text.kinds[i])}</b><span>${E(name)}</span>${i === 0 ? `<em>${E(data.l.ocr)}</em>` : ''}</div>`).join('')}
      <div class="passage-field">${data.chunks.map(c => `<div class="passage-shape topic-${c.doc}" data-chunk="${c.i}"><b>#${c.i + 1}</b><span>${E(data.l.page)} ${c.page}</span><strong data-extra></strong></div>`).join('')}</div>
      <div class="entity-chain" data-entities>${PATH.filter(node => node.entity != null).map(node => `<span>${E(data.entities[node.entity].name)}</span>`).join('<b>→</b>')}</div>
      <div class="question-beam"></div>
    </div><div class="glass-detail" data-detail></div>`;
}

// Coordinates are percentages of the glass work area; the same twelve nodes move between every stage.
function position(stage, id, data) {
  const doc = Math.floor(id / 4), k = id % 4;
  const grid = { x: 5 + 23 * k, y: 17 + 22 * doc, w: 17 };
  const group = { x: 5 + 30 * doc + 15 * (k % 2), y: 22 + 25 * Math.floor(k / 2), w: 14 };
  if (stage < 2) return { x: 9 + 31 * doc + k * 2, y: 24 + k * 7, w: 14 };
  if (stage === 2 || stage === 4) return grid;
  if (stage === 3 || stage === 5 || stage === 6) return group;
  if (stage === 7) {
    const rank = data.hybrid.indexOf(id);
    return rank < 0 ? { ...group, x: GRAPH.includes(id) ? 105 : group.x, opacity: 0 } : { x: 5 + 18 * (rank % 5), y: 28 + 28 * Math.floor(rank / 5), w: 14 };
  }
  if (stage === 8) {
    const rank = data.fusion.indexOf(id);
    return rank < 0 ? { ...group, opacity: .08 } : { x: 8 + 29 * (rank % 3), y: 25 + 30 * Math.floor(rank / 3), w: 17 };
  }
  if (stage === 9) {
    const rank = RERANK.findIndex(([chunk]) => chunk === id);
    return rank < 0 ? { ...group, opacity: 0 } : rank < 3
      ? { x: 10 + 30 * rank, y: 41, w: 20 }
      : { x: 10 + 30 * (rank - 3), y: 71, w: 20, opacity: .28 };
  }
  const rank = data.kept.indexOf(id);
  return rank < 0 ? { ...group, opacity: 0 } : { x: 10 + 30 * rank, y: 39, w: 19 };
}

const mix = (a, b, p) => a + (b - a) * p;
let language = '', activeStage = -1;
initStory(document.querySelector('#story-stage'), {
  render: ({ stage, local, lang, data, reduced, el }) => {
    if (lang !== language) { build(el, data); language = lang; activeStage = -1; }
    if (stage !== activeStage) {
      el.querySelector('[data-detail]').innerHTML = detail(stage, data);
      el.querySelector('[data-count]').textContent = `${stage} / 10`;
      const headings = stage < 3 ? [label('docs'), label('passages'), label('sources')]
        : stage < 4 ? [label('space'), label('space'), label('space')]
          : stage < 7 ? [label('vector'), label('keyword'), label('graph')]
            : [label('vector'), label('keyword'), label(stage === 7 ? 'fusion' : 'graph')];
      el.querySelectorAll('[data-lens-label]').forEach((node, i) => { node.textContent = headings[i]; });
      activeStage = stage;
    }
    const progress = reduced ? 1 : local;
    el.dataset.stage = stage;
    el.style.setProperty('--path', stage >= 6 ? progress.toFixed(3) : '0');
    el.querySelector('[data-entities]').style.opacity = String(stage === 5 || stage === 8 ? progress : 0);
    el.querySelectorAll('[data-doc]').forEach((node, i) => {
      node.style.opacity = String(stage < 2 ? 1 : Math.max(0, 1 - progress * 1.5));
      node.style.transform = `translateX(${(stage === 1 ? i - 1 : 0) * progress * 12}%)`;
    });
    el.querySelectorAll('[data-lens]').forEach((node, i) => {
      const shift = (i - 1) * (stage >= 7 ? 0 : 10);
      node.style.transform = `translateX(${mix(shift + (i % 2 ? -24 : 24), shift, progress)}%)`;
    });
    el.querySelectorAll('[data-chunk]').forEach(node => {
      const id = Number(node.dataset.chunk);
      const from = position(Math.max(1, stage - 1), id, data);
      const to = position(stage, id, data);
      const x = mix(from.x, to.x, progress), y = mix(from.y, to.y, progress);
      node.style.left = `${x}%`; node.style.top = `${y}%`;
      node.style.width = `${mix(from.w, to.w, progress)}%`;
      node.style.opacity = String(stage < 2 ? 0 : stage === 2 ? progress : mix(from.opacity ?? 1, to.opacity ?? 1, progress));
      node.classList.toggle('lit', stage >= 7 && (stage === 7 ? data.hybrid.includes(id) : data.fusion.includes(id)) && progress > .35);
      node.classList.toggle('fogged', stage === 9 && RERANK.findIndex(([chunk]) => chunk === id) >= 3 && progress > .45);
      const extra = node.querySelector('[data-extra]');
      extra.textContent = stage === 9 ? (RERANK.find(([chunk]) => chunk === id)?.[1].toFixed(2) || '')
        : stage === 10 && data.kept.includes(id) ? `[${data.kept.indexOf(id) + 1}]` : '';
    });
  },
});

const meta = document.querySelector('meta[name="description"]');
if (meta) meta.content = t('meta.description');
document.addEventListener('langchange', () => { if (meta) meta.content = t('meta.description'); });

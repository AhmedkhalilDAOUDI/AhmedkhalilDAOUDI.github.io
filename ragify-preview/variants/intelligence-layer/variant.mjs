import { initStory, example, GRAPH, PATH, RERANK } from '../../js/story.mjs';
import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'layer.eyebrow': 'EVIDENCE, IN LAYERS', 'layer.heroKey': 'BM25 / KEYWORDS', 'layer.heroSem': 'VECTOR / MEANING', 'layer.heroEvidence': 'EVIDENCE / SOURCES', 'layer.heroFoot': 'TWO SIGNALS. ONE TRACEABLE ANSWER.',
    'layer.story': 'See the evidence assemble', 'layer.storyIntro': 'Follow one worked example from source files to a cited answer.',
    'layer.modesEyebrow': 'CHOOSE YOUR RETRIEVAL', 'layer.ctaEyebrow': 'FOLLOW THE EVIDENCE',
    'layer.ctaText': 'Bring your documents. See the passage behind each answer.', 'layer.footer': 'Every answer has a route back.',
    'layer.scene': 'WORKED EXAMPLE / EVIDENCE LAYERS', 'layer.docs': 'Source documents', 'layer.passages': 'Source passages',
    'layer.semantic': 'Semantic ranking', 'layer.keyword': 'Keyword ranking · BM25', 'layer.fusion': 'Merged ranking · RRF',
    'layer.graph': 'Graph expansion', 'layer.rerank': 'Example reranker scores', 'layer.answer': 'Cited answer',
    'layer.source': 'Exact source passages', 'layer.query': 'Question', 'layer.vector': 'Embedding',
    'layer.entities': 'Entities and relations', 'layer.kept': 'Kept evidence', 'layer.index': 'Two search indexes',
    'layer.path': 'Graph path', 'layer.rank': 'Rank', 'layer.drop': 'Dropped', 'layer.keep': 'Kept',
  },
  fr: {
    'layer.eyebrow': 'PREUVES, PAR COUCHES', 'layer.heroKey': 'BM25 / MOTS-CLÉS', 'layer.heroSem': 'VECTEUR / SENS', 'layer.heroEvidence': 'PREUVES / SOURCES', 'layer.heroFoot': 'DEUX SIGNAUX. UNE RÉPONSE TRAÇABLE.',
    'layer.story': 'Voyez les preuves s’assembler', 'layer.storyIntro': 'Suivez un exemple, des fichiers sources à la réponse citée.',
    'layer.modesEyebrow': 'CHOISISSEZ LA RECHERCHE', 'layer.ctaEyebrow': 'SUIVEZ LES PREUVES',
    'layer.ctaText': 'Apportez vos documents. Retrouvez le passage derrière chaque réponse.', 'layer.footer': 'Chaque réponse mène à sa source.',
    'layer.scene': 'EXEMPLE / COUCHES DE PREUVES', 'layer.docs': 'Documents sources', 'layer.passages': 'Passages sources',
    'layer.semantic': 'Classement sémantique', 'layer.keyword': 'Classement lexical · BM25', 'layer.fusion': 'Classement fusionné · RRF',
    'layer.graph': 'Extension par le graphe', 'layer.rerank': 'Scores du reclasseur dans cet exemple', 'layer.answer': 'Réponse citée',
    'layer.source': 'Passages sources exacts', 'layer.query': 'Question', 'layer.vector': 'Vecteur',
    'layer.entities': 'Entités et relations', 'layer.kept': 'Preuves gardées', 'layer.index': 'Deux index de recherche',
    'layer.path': 'Chemin dans le graphe', 'layer.rank': 'Rang', 'layer.drop': 'Écarté', 'layer.keep': 'Gardé',
  },
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
const E = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));
const label = key => E(t(`layer.${key}`));
const hero = () => {
  const data = example(getLang());
  [
    ['[data-hero-key]', 'heroKey', data.text.terms],
    ['[data-hero-sem]', 'heroSem', data.dense.map(id => `#${id + 1}`)],
    ['[data-hero-evidence]', 'heroEvidence', data.kept.map((id, i) => `[${i + 1}] #${id + 1}`)],
  ].forEach(([selector, key, values]) => {
    document.querySelector(selector).innerHTML = `<small>${label(key)}</small>${values.map(value => `<span>${E(value)}</span>`).join('')}`;
  });
};
hero();
document.addEventListener('langchange', hero);

const stage = document.querySelector('#story-stage');
stage.innerHTML = `<div class="stage-heading"><span></span><span></span></div><div class="plane-field">
  <div class="signal-plane" data-signal="0"><b></b><small></small></div>
  <div class="signal-plane" data-signal="1"><b></b><small></small></div>
  <div class="signal-plane" data-signal="2"><b></b><small></small></div>
  <div class="document-objects"></div><div class="passage-objects"></div><div class="scene-feature"></div>
</div><div class="stage-note"></div>`;
const docsEl = stage.querySelector('.document-objects');
const tokensEl = stage.querySelector('.passage-objects');
docsEl.innerHTML = Array.from({ length: 3 }, (_, i) => `<div class="document-object" data-doc="${i}"><span class="doc-icon"></span><b></b><small></small></div>`).join('');
tokensEl.innerHTML = Array.from({ length: 12 }, (_, i) => `<div class="passage-token" data-passage="${i}"><b></b><small></small></div>`).join('');
const tokens = [...tokensEl.children];
const documents = [...docsEl.children];
const planes = [...stage.querySelectorAll('.signal-plane')];
const feature = stage.querySelector('.scene-feature');
const grid = (ids, xs, y) => Object.fromEntries(ids.map((id, i) => [id, [xs[i], y]]));
const all = Array.from({ length: 12 }, (_, i) => i);
const docLayout = Object.fromEntries(all.map(id => [id, [.17 + Math.floor(id / 4) * .31, .13 + (id % 4) * .16]]));
const topicLayout = Object.fromEntries(all.map(id => [id, [.18 + id % 4 * .18, .15 + Math.floor(id / 4) * .25]]));
const indexLayout = Object.fromEntries(all.map(id => [id, [.12 + id % 6 * .15, id < 6 ? .25 : .59]]));
const graphLayout = { 1: [.19,.24], 4: [.43,.24], 5: [.72,.24], 6: [.72,.60], 11: [.19,.60] };
const rankLayout = ids => grid(ids, [.14,.29,.44,.59,.74,.86], .62);
const endLayout = { 1: [.24,.19], 5: [.50,.19], 6: [.76,.19] };
const interpolate = (a, b, progress) => a + (b - a) * progress;
const bounded = n => Math.max(0, Math.min(1, n));
const answerHtml = data => data.text.answer.map(([part, ref]) => `${E(part)}${ref ? `<sup>[${ref}]</sup>` : ''}`).join('');
const sourceHtml = (data, id, citation = '') => {
  const c = data.chunks[id];
  return `<div class="feature-source"><b>${citation} #${id + 1} · ${E(data.text.docs[c.doc])} · ${E(data.l.page)} ${c.page}</b><span>${E(c.text)}</span></div>`;
};
const ranks = (ids, data) => ids.map((id, i) => `${i + 1} · #${id + 1}`).join('  /  ');
let displayed = '';
function describe(s, data) {
  const path = PATH.map(node => node.chunk == null ? E(data.entities[node.entity].name) : `#${node.chunk + 1}`).join(' → ');
  const labels = [
    [['docs', 'query', 'answer'], ['', '', '']],
    [['docs', 'passages', 'vector'], ['', E(data.l.ocr), '']],
    [['docs', 'passages', 'source'], ['', '', '']],
    [['passages', 'vector', 'semantic'], ['', E(data.l.numbers), data.text.clusters.map(E).join(' / ')]],
    [['passages', 'semantic', 'keyword'], ['', E(data.l.vectorIndex), E(data.l.keywordIndex)]],
    [['passages', 'entities', 'graph'], ['', data.entities.slice(0, 3).map(e => E(e.name)).join(' / '), '']],
    [['query', 'vector', 'semantic'], ['', E(data.l.vector), '']],
    [['semantic', 'keyword', 'fusion'], [ranks(data.dense, data), ranks(data.sparseRank, data), '']],
    [['fusion', 'path', 'graph'], [ranks(data.hybrid, data), path, '']],
    [['fusion', 'rerank', 'kept'], ['', '', '']],
    [['kept', 'answer', 'source'], ['', '', '']],
  ][s];
  planes.forEach((plane, i) => {
    plane.querySelector('b').textContent = t(`layer.${labels[0][i]}`);
    plane.querySelector('small').textContent = labels[1][i].replaceAll('&amp;', '&');
  });
  documents.forEach((doc, i) => {
    doc.querySelector('b').textContent = data.text.docs[i];
    doc.querySelector('small').textContent = data.text.kinds[i];
  });
  tokens.forEach((token, i) => {
    token.querySelector('b').textContent = `#${i + 1} · ${data.l.page} ${data.chunks[i].page}`;
    const dense = data.dense.indexOf(i), keyword = data.sparseRank.indexOf(i);
    token.querySelector('small').textContent = s === 9 ? (RERANK.find(([id]) => id === i)?.[1].toFixed(2) || '')
      : s >= 7 ? [dense < 0 ? '' : `${data.l.meaning} ${dense + 1}`, keyword < 0 ? '' : `${data.l.keywords} ${keyword + 1}`, i === GRAPH[0] ? data.l.graph : ''].filter(Boolean).join(' · ')
      : '';
    token.classList.toggle('muted-object', [3, 4, 6].includes(s) && ![0, 1, 2, 5, 6, 11].includes(i));
    token.classList.toggle('kept', s >= 9 && data.kept.includes(i));
    token.classList.toggle('dropped', s === 9 && !data.kept.includes(i));
    token.classList.toggle('graph-added', s >= 8 && i === GRAPH[0]);
  });
  const source = id => sourceHtml(data, id);
  switch (s) {
    case 0: feature.innerHTML = `<div class="feature-question">${E(data.text.question)}</div>`; break;
    case 1: feature.innerHTML = `<div class="feature-callout">${E(data.text.notes[1])}</div>`; break;
    case 2: feature.innerHTML = source(1); break;
    case 3: feature.innerHTML = `<div class="feature-callout vector">${E(data.l.vector)}</div>`; break;
    case 4: feature.innerHTML = `<div class="feature-callout">${E(data.l.vectorIndex)} + ${E(data.l.keywordIndex)}</div>`; break;
    case 5: feature.innerHTML = `<div class="feature-callout">${path}</div>`; break;
    case 6: feature.innerHTML = `<div class="feature-question">${E(data.text.question)}</div>`; break;
    case 7: feature.innerHTML = `<div class="feature-callout">${E(data.l.fused.replace('{n}', data.hybrid.length))}</div>`; break;
    case 8: feature.innerHTML = source(GRAPH[0]); break;
    case 9: feature.innerHTML = `<div class="feature-callout">${E(data.text.notes[9])} · ${E(data.l.kept)} #${data.kept.map(i => i + 1).join(' / #')}</div>`; break;
    default: feature.innerHTML = `<div class="feature-answer">${answerHtml(data)}</div><div class="feature-sources">${data.kept.map((id, i) => sourceHtml(data, id, `[${i + 1}]`)).join('')}</div>`;
  }
  stage.querySelector('.stage-heading span:first-child').textContent = t('layer.scene');
  stage.querySelector('.stage-heading span:last-child').textContent = `${String(s).padStart(2, '0')} / 10`;
  stage.querySelector('.stage-note').textContent = data.text.notes[s || 10];
}
function positions(s, data) {
  if (s === 2) return docLayout;
  if (s === 3 || s === 6) return topicLayout;
  if (s === 4) return indexLayout;
  if (s === 5) return graphLayout;
  if (s === 7) return rankLayout(data.hybrid);
  if (s === 8) return { ...rankLayout(data.hybrid), 6: [.82,.47] };
  if (s === 9) return Object.fromEntries(RERANK.map(([id], rank) => [id, [.24 + rank % 3 * .26, rank < 3 ? .25 : .60]]));
  if (s === 10) return endLayout;
  return {};
}
initStory(stage, {
  render: ({ stage: step, local, lang, data, reduced, el }) => {
    if (step < 0 || step > 10 || data.kept.some((id, i) => RERANK[i][0] !== id) || GRAPH.some(id => data.hybrid.includes(id))) throw new Error('Worked example mismatch');
    const key = `${step}:${lang}`;
    if (key !== displayed) { describe(step, data); displayed = key; }
    const played = reduced ? 1 : bounded(local);
    el.dataset.scene = String(step);
    el.style.setProperty('--played', String(played));
    const previous = positions(Math.max(2, step - 1), data);
    const current = positions(step, data);
    tokens.forEach((token, i) => {
      const target = current[i];
      const visible = Boolean(target) && (step !== 9 || data.fusion.includes(i));
      const origin = previous[i] || (i === GRAPH[0] && step === 8 ? [1.12,.47] : target);
      token.style.opacity = visible ? String(reduced ? 1 : bounded((played - i * .025) * 3)) : '0';
      token.style.visibility = visible ? 'visible' : 'hidden';
      if (target) {
        token.style.left = `${interpolate(origin[0], target[0], played) * 100}%`;
        token.style.top = `${interpolate(origin[1], target[1], played) * 100}%`;
      }
    });
    documents.forEach((doc, i) => {
      doc.style.opacity = step <= 1 ? String(reduced ? 1 : bounded(played * 2 - i * .2)) : '0';
      doc.style.visibility = step <= 1 ? 'visible' : 'hidden';
    });
  },
});
const meta = document.querySelector('meta[name="description"]');
if (meta) meta.content = t('meta.description');
document.addEventListener('langchange', () => { if (meta) meta.content = t('meta.description'); });

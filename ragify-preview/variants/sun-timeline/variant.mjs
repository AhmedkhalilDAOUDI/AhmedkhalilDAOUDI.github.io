import { initStory, GRAPH, PATH, RERANK } from '../../js/story.mjs';
import { addStrings, applyI18n, getLang, mountLangSwitch, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'sun.skip': 'Skip to content', 'sun.eyebrow': 'FROM FILE TO VERIFIED ANSWER',
    'sun.preview': 'A cited answer, linked to its source', 'sun.modesTag': 'CHOOSE A ROUTE',
    'sun.lastTag': 'YOUR EVIDENCE, NEXT', 'sun.example': 'WORKED EXAMPLE',
    'sun.source': 'Source passage', 'sun.showSource': 'Reveal source',
    'sun.vector': 'Vector representation', 'sun.heading': 'Document · page',
    'sun.dense': 'Nearest in meaning', 'sun.sparse': 'Keyword matches',
    'sun.fused': 'Merged by rank fusion', 'sun.graph': 'Graph-only passage',
    'sun.score': 'Example reranker score', 'sun.kept': 'Kept', 'sun.dropped': 'Dropped',
    'sun.same': 'Question in the same vector space', 'sun.trace': 'Evidence route',
    'sun.extracted': 'Text extracted', 'sun.ocr': 'Scanned page → OCR → text',
    'sun.indexed': 'Ready to answer questions', 'sun.answer': 'Cited answer',
    'sun.keyword': 'Keyword index · BM25', 'sun.meaning': 'Vector index · Neo4j',
  },
  fr: {
    'sun.skip': 'Aller au contenu', 'sun.eyebrow': 'DU FICHIER À LA RÉPONSE VÉRIFIABLE',
    'sun.preview': 'Une réponse citée, reliée à sa source', 'sun.modesTag': 'CHOISIR UN PARCOURS',
    'sun.lastTag': 'VOS PREUVES, À VOUS DE JOUER', 'sun.example': 'EXEMPLE ILLUSTRATIF',
    'sun.source': 'Passage source', 'sun.showSource': 'Afficher la source',
    'sun.vector': 'Représentation vectorielle', 'sun.heading': 'Document · page',
    'sun.dense': 'Les plus proches par le sens', 'sun.sparse': 'Correspondances lexicales',
    'sun.fused': 'Fusion des rangs réciproques', 'sun.graph': 'Passage trouvé par le graphe',
    'sun.score': 'Score du reclasseur dans cet exemple', 'sun.kept': 'Gardés', 'sun.dropped': 'Écartés',
    'sun.same': 'Question dans le même espace vectoriel', 'sun.trace': 'Parcours des preuves',
    'sun.extracted': 'Texte extrait', 'sun.ocr': 'Page scannée → OCR → texte',
    'sun.indexed': 'Prêt pour les questions', 'sun.answer': 'Réponse avec citations',
    'sun.keyword': 'Index lexical · BM25', 'sun.meaning': 'Index vectoriel · Neo4j',
  },
});

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);

const scene = document.querySelector('#story-stage');
const stageLabel = document.querySelector('[data-stage-label]');
const phaseRails = [...document.querySelectorAll('.phase')];
const E = (tag, className, value) => {
  const node = document.createElement(tag);
  node.className = className;
  if (value != null) node.textContent = String(value);
  return node;
};
const strip = (className, ...children) => {
  const node = E('div', className);
  node.append(...children);
  return node;
};
const artifact = scene.appendChild(E('div', 'timeline-artifact'));
const field = scene.appendChild(E('div', 'passage-field'));
// One set of passage objects persists from splitting through the cited answer.
const slips = Array.from({ length: 12 }, (_, id) => {
  const slip = strip('timeline-slip', E('b', 'slip-tag'), E('span', 'slip-text'), E('strong', 'slip-score'));
  slip.dataset.id = String(id);
  field.append(slip);
  return slip;
});
let source = 1;
let lastStage = -1;
let lastLang = '';
let mobile = false;
const media = matchMedia('(max-width: 650px)');
media.addEventListener('change', () => { mobile = media.matches; lastStage = -1; });
mobile = media.matches;

const fixed = (x, y, w = 17, opacity = 1) => ({ x, y, w, opacity });
const grid = (id, cols, rows, width, top = 3) => fixed(3 + id % cols * ((94 - width) / (cols - 1)), top + Math.floor(id / cols) * (89 / rows), width);
function geometry(stage, data, id) {
  const c = data.chunks[id];
  const keep = data.kept.indexOf(id);
  if (stage < 2) return fixed(30 + c.doc * 12, 5 + c.k * 2, 16, 0);
  if (stage === 2) return mobile ? grid(id, 3, 4, 28) : grid(id, 4, 3, 21);
  if (stage === 3 || stage === 5 || stage === 6) {
    const groupX = mobile ? [3, 35, 67] : [5, 37, 69];
    return fixed(groupX[c.doc], 2 + c.k * 23, mobile ? 29 : 26);
  }
  if (stage === 4) return fixed(3 + id % 6 * 15.5, 13 + Math.floor(id / 6) * 45, mobile ? 14 : 13);
  if (stage === 7 || stage === 8) {
    const position = data.fusion.indexOf(id);
    if (position < 0) return fixed(3 + id % 6 * 15.5, 70, 13, 0);
    if (stage === 7 && id === GRAPH[0]) return fixed(55, 82, mobile ? 14 : 13, 0);
    return fixed(3 + position % 6 * 15.5, position < 6 ? 8 : 44, mobile ? 14 : 13);
  }
  if (stage === 9) {
    const position = RERANK.findIndex(([candidate]) => candidate === id);
    if (position < 0) return fixed(10 + id % 6 * 14, 76, 12, .12);
    return fixed(3 + position % 3 * 31, 5 + Math.floor(position / 3) * 45, 28, position < 3 ? 1 : .35);
  }
  if (stage === 10) {
    if (keep < 0) return fixed(50, 80, 20, 0);
    return mobile ? fixed(2, keep * 34, 96) : fixed(2 + keep * 33, 5, 31);
  }
  return fixed(0, 0, 15, 0);
}
const mix = (a, b, t) => a + (b - a) * t;
const stepText = (key, content) => strip('artifact-line', E('small', '', t(key)), E('strong', '', content));
const doc = (data, i) => strip('artifact-document', E('b', '', data.text.kinds[i]), E('span', '', data.text.docs[i]), E('i', '', i === 0 ? 'OCR' : '✓'));
const citeButton = (n, data) => {
  const button = E('button', `source-cite ${n === source ? 'selected' : ''}`, `[${n}]`);
  button.type = 'button';
  button.setAttribute('aria-label', `${t('sun.showSource')} [${n}]`);
  button.setAttribute('aria-pressed', String(n === source));
  button.addEventListener('click', () => { source = n; artifact.querySelectorAll('.source-cite').forEach((item, index) => {
    item.classList.toggle('selected', index + 1 === n);
    item.setAttribute('aria-pressed', String(index + 1 === n));
  }); slips.forEach((slip, id) => slip.classList.toggle('selected-source', id === data.kept[n - 1]));
    const selected = slips[data.kept[n - 1]];
    scene.scrollTo({ top: scene.scrollTop + selected.getBoundingClientRect().top - scene.getBoundingClientRect().top - 8, behavior: 'instant' }); });
  return button;
};
function showArtifact(stage, data) {
  const c = data.chunks;
  artifact.replaceChildren();
  artifact.append(E('span', 'artifact-kicker', `${t('sun.example')}  /  ${stage ? t(`story.s${stage}.title`) : t('story.label')}`));
  if (stage === 0) artifact.append(strip('artifact-docs', ...data.text.docs.map((_, i) => doc(data, i))),
    E('span', 'artifact-arrow', '→'), stepText('sun.answer', '[1]  [2]  [3]'));
  if (stage === 1) artifact.append(strip('artifact-docs', ...data.text.docs.map((_, i) => doc(data, i))),
    stepText('sun.ocr', data.text.docs[0]));
  if (stage === 2) artifact.append(stepText('sun.heading', `${data.text.docs[c[1].doc]} · ${data.l.page} ${c[1].page}`),
    E('p', 'artifact-sentence', c[1].text));
  if (stage === 3) artifact.append(stepText('sun.vector', data.l.vector),
    strip('artifact-clusters', ...data.clusters.map(cluster => E('span', 'cluster-chip', cluster.name))));
  if (stage === 4) artifact.append(strip('artifact-indexes',
    stepText('sun.meaning', data.clusters.map(group => group.name).join('  ·  ')),
    stepText('sun.keyword', data.text.terms.join('  ·  '))));
  if (stage === 5 || stage === 8) {
    const route = PATH.map(node => node.chunk != null ? `#${node.chunk + 1}` : data.entities[node.entity].name);
    artifact.append(stepText('sun.trace', route.join('  →  ')));
    if (stage === 8) artifact.append(E('p', 'artifact-sentence', c[GRAPH[0]].text), E('span', 'artifact-highlight', t('sun.graph')));
    else artifact.append(stepText('sun.source', `${data.text.docs[c[1].doc]}  →  ${data.text.docs[c[GRAPH[0]].doc]}`));
  }
  if (stage === 6) artifact.append(E('p', 'artifact-question', data.text.question),
    stepText('sun.same', `${data.l.vector}  ·  ${data.l.numbers}`));
  if (stage === 7) artifact.append(strip('artifact-indexes',
    stepText('sun.dense', data.dense.slice(0, 2).map(id => `#${id + 1}`).join('  ·  ')),
    stepText('sun.sparse', data.sparseRank.slice(0, 2).map(id => `#${id + 1}`).join('  ·  ')),
    stepText('sun.fused', data.hybrid.slice(0, 2).map(id => `#${id + 1}`).join('  ·  '))));
  if (stage === 9) artifact.append(stepText('sun.score', `${t('sun.kept')}  #${data.kept.map(id => id + 1).join(' · #')}`));
  if (stage === 10) {
    const answer = E('p', 'artifact-answer');
    data.text.answer.forEach(([words, citation]) => {
      answer.append(document.createTextNode(words));
      if (citation) answer.append(citeButton(citation, data));
    });
    artifact.append(E('span', 'artifact-question', data.text.question), answer,
      stepText('sun.source', data.kept.map((id, index) => `[${index + 1}] → #${id + 1}`).join('  ·  ')));
  }
}
function render({ stage, lang, data, local, reduced }) {
  const progress = reduced ? 1 : local;
  const changed = stage !== lastStage || lang !== lastLang;
  if (changed) {
    showArtifact(stage, data);
    document.querySelectorAll('[data-preview-doc]').forEach(node => { node.textContent = data.text.docs[Number(node.dataset.previewDoc)]; });
    stageLabel.textContent = `${String(stage).padStart(2, '0')} / 10`;
    scene.dataset.stage = String(stage);
    lastStage = stage;
    lastLang = lang;
  }
  scene.style.setProperty('--local', String(progress));
  phaseRails.forEach((phase, index) => {
    phase.dataset.active = String(stage >= 1 + index * 5 && stage <= 5 + index * 5);
    const railProgress = Math.max(0, Math.min(1, (stage - index * 5 - 1 + progress) / 5));
    phase.style.setProperty('--phase-progress', String(railProgress));
    phase.style.setProperty('--sun-position', `${railProgress * 100}%`);
  });
  slips.forEach((slip, id) => {
    const from = geometry(Math.max(1, stage - 1), data, id);
    const to = geometry(stage, data, id);
    const c = data.chunks[id];
    slip.style.left = `${mix(from.x, to.x, progress)}%`;
    slip.style.top = `${mix(from.y, to.y, progress)}%`;
    slip.style.width = `${mix(from.w, to.w, progress)}%`;
    slip.style.opacity = String(mix(from.opacity, to.opacity, progress));
    if (changed) {
      slip.classList.toggle('is-kept', data.kept.includes(id) && stage >= 9);
      slip.classList.toggle('is-graph', id === GRAPH[0] && stage >= 8);
      slip.classList.toggle('is-dropped', stage === 9 && RERANK.findIndex(([candidate]) => candidate === id) >= 3);
      slip.classList.toggle('is-source', stage === 10 && data.kept.includes(id));
      slip.classList.toggle('selected-source', stage === 10 && id === data.kept[source - 1]);
      slip.children[0].textContent = `#${id + 1}  ${data.l.page} ${c.page}`;
      slip.children[1].textContent = stage === 10 && data.kept.includes(id) ? c.text : '';
      const score = RERANK.find(([candidate]) => candidate === id)?.[1];
      slip.children[2].textContent = stage === 9 && score != null ? score.toFixed(2) : '';
      slip.setAttribute('aria-hidden', String(stage < 2 || to.opacity < .2));
    }
  });
}
initStory(scene, { render });

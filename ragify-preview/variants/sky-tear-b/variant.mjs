import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory, example, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';

addStrings({
  en: {
    'sky.eyebrow': 'THE EVIDENCE IS THE POINT', 'sky.tearLabel': 'A torn sky reveals a cited source passage',
    'sky.top': 'Back to top', 'sky.source': 'SOURCE / PASSAGE 02',
    'sky.passage': 'In September, Nortrans missed two shipments because of a strike.',
    'sky.answer': 'The answer is only the beginning.',
    'sky.intro': 'Lift the surface. Follow a citation. Find the passage that supports the sentence.',
    'sky.document': 'A QUESTION, WITH ITS RECEIPTS',
    'sky.question': 'Why were Lisbon deliveries delayed in September?',
    'sky.response': 'Lisbon deliveries slipped 9 days after the Porto warehouse switched to RouteOne, and Nortrans missed two shipments in September.',
    'sky.panelSource': 'Supplier contract · p. 2',
    'sky.panelPassage': 'In September, Nortrans missed two shipments because of a strike.',
    'sky.storyKicker': 'THE STORY UNDER THE SURFACE', 'sky.modeKicker': 'SIX WAYS THROUGH THE ARCHIVE',
    'sky.closing': 'Bring your own documents. Keep the trail.', 'sky.toStory': 'Explore the ten steps',
    'collage.example': 'WORKED EXAMPLE', 'collage.passage': 'PASSAGE',
    'collage.semantic': 'NEO4J / VECTOR', 'collage.lexical': 'BM25 / KEYWORD',
    'collage.fusion': 'MERGED BY RANK FUSION', 'collage.route': 'GRAPH WALK',
    'collage.scores': 'EXAMPLE RERANKER SCORES', 'collage.source': 'SOURCE', 'collage.answer': 'CITED ANSWER',
  },
  fr: {
    'sky.eyebrow': 'LA PREUVE FAIT LA DIFFÉRENCE',
    'sky.tearLabel': 'Une déchirure dans le ciel révèle un passage source cité',
    'sky.top': 'Retour en haut', 'sky.source': 'SOURCE / PASSAGE 02',
    'sky.passage': 'En septembre, Nortrans a manqué deux livraisons en raison d’une grève.',
    'sky.answer': 'La réponse n’est que le début.',
    'sky.intro': 'Soulevez la surface. Suivez une citation. Retrouvez le passage qui étaye la phrase.',
    'sky.document': 'UNE QUESTION, AVEC SES PREUVES',
    'sky.question': 'Pourquoi les livraisons à Lisbonne ont-elles été retardées en septembre ?',
    'sky.response': 'Les livraisons à Lisbonne ont eu 9 jours de retard après le passage de l’entrepôt de Porto à RouteOne, et Nortrans a manqué deux livraisons en septembre.',
    'sky.panelSource': 'Contrat fournisseur · p. 2',
    'sky.panelPassage': 'En septembre, Nortrans a manqué deux livraisons en raison d’une grève.',
    'sky.storyKicker': 'L’HISTOIRE SOUS LA SURFACE', 'sky.modeKicker': 'SIX CHEMINS DANS LES ARCHIVES',
    'sky.closing': 'Apportez vos documents. Gardez la trace.', 'sky.toStory': 'Explorer les dix étapes',
    'collage.example': 'EXEMPLE ILLUSTRÉ', 'collage.passage': 'PASSAGE',
    'collage.semantic': 'NEO4J / VECTEURS', 'collage.lexical': 'BM25 / MOTS-CLÉS',
    'collage.fusion': 'FUSION DES RANGS', 'collage.route': 'PARCOURS DU GRAPHE',
    'collage.scores': 'SCORES DU RECLASSEUR DANS CET EXEMPLE', 'collage.source': 'SOURCE', 'collage.answer': 'RÉPONSE CITÉE',
  },
});

document.documentElement.lang = getLang();
applyI18n();
document.title = `RAGIFY — ${t('sky.answer')}`;
mountLangSwitch(document.querySelector('[data-lang-switch]'));
mountLogo(document.querySelector('[data-logo]'));

const stageEl = document.getElementById('story-stage');
const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const cutout = (kind, content) => `<div class="cutout ${kind}"><i class="pin" aria-hidden="true"></i>${content}</div>`;
const label = value => `<span class="cutout-label">${escapeHtml(value)}</span>`;
const source = (data, id, citation) => {
  const c = data.chunks[id];
  return cutout('source-note', `${label(`[${citation}] · ${data.text.docs[c.doc]} · ${data.l.page} ${c.page}`)}<p>${escapeHtml(c.text)}</p>`);
};
const scene = (stage, data) => {
  const L = key => t(`collage.${key}`);
  const title = detail => `<div class="scene-heading">${label(L('example'))}<span>${escapeHtml(detail)}</span></div>`;
  if (stage < 2) {
    const docs = data.text.docs.map((doc, i) => cutout(`document-cut doc-${i}`, `${label(data.text.kinds[i])}<strong>${escapeHtml(doc)}</strong><span class="paper-lines" aria-hidden="true"></span>`)).join('');
    return `${title(data.l.yourDocs)}<div class="document-ensemble">${docs}</div>${cutout('focus-note', `${label(stage ? data.l.ocr : data.l.question)}<p>${escapeHtml(stage ? data.text.notes[1] : data.text.question)}</p>`)}`;
  }
  if (stage === 2) return `${title(data.l.yourDocs)}<div class="stratum s-a">${label(data.text.docs[0])}</div><div class="stratum s-b">${label(data.text.docs[1])}</div><div class="stratum s-c">${label(data.text.docs[2])}</div>${cutout('focus-note passage-zoom', `${label(`#2 · ${data.text.docs[0]} · ${data.l.page} ${data.chunks[1].page}`)}<p>${escapeHtml(data.chunks[1].text)}</p>`)}`;
  if (stage === 3) return `${title(data.l.numbers)}<div class="stratum topic topic-a">${label(data.clusters[0].name)}</div><div class="stratum topic topic-b">${label(data.clusters[1].name)}</div><div class="stratum topic topic-c">${label(data.clusters[2].name)}</div>${cutout('bottom-note', `${label(data.l.vector)}<span>${escapeHtml(data.text.notes[3])}</span>`)}`;
  if (stage === 4) return `${title(data.text.notes[4])}<div class="index-sheets">${cutout('index-sheet vector-index', `${label(L('semantic'))}<span class="index-glyph" aria-hidden="true">◉ ◉ ◉</span>`)}${cutout('index-sheet keyword-index', `${label(L('lexical'))}<span class="index-glyph">${escapeHtml(data.text.terms.join(' · '))}</span>`)}</div>${cutout('bottom-note', `${label(data.l.yourDocs)}<span>${escapeHtml(data.l.numbers)}</span>`)}`;
  if (stage === 5) {
    const entities = PATH.filter(item => item.entity !== undefined).map(item => data.entities[item.entity].name);
    return `${title(L('route'))}<div class="graph-cutouts">${entities.map((name, i) => cutout(`entity-cut entity-cut-${i}`, label(name))).join('')}</div>${cutout('bottom-note', `${label(L('passage'))}<span>${escapeHtml(data.relations.map(relation => relation[2]).join(' · '))}</span>`)}`;
  }
  if (stage === 6) return `${title(data.l.numbers)}${cutout('question-cut', `${label(data.l.question)}<p>${escapeHtml(data.text.question)}</p><span>${escapeHtml(data.l.vector)}</span>`)}`;
  if (stage === 7) return `${title(L('fusion'))}<div class="search-sheets">${cutout('search-sheet meaning-sheet', `${label(data.l.meaning)}<span>${escapeHtml(data.dense.map(id => `#${id + 1}`).join(' · '))}</span>`)}${cutout('search-sheet keyword-sheet', `${label(data.l.keywords)}<span>${escapeHtml(data.sparseRank.map(id => `#${id + 1}`).join(' · '))}</span>`)}</div>${cutout('bottom-note', `${label(L('fusion'))}<span>${escapeHtml(data.hybrid.map(id => `#${id + 1}`).join(' · '))}</span>`)}`;
  if (stage === 8) {
    const path = PATH.map(item => item.chunk !== undefined ? `#${item.chunk + 1}` : data.entities[item.entity].name).join(' → ');
    return `${title(L('route'))}${cutout('path-cut', `${label(L('route'))}<span>${escapeHtml(path)}</span>`)}${cutout('clause-cut', `${label(`#${GRAPH[0] + 1} · ${data.text.docs[data.chunks[GRAPH[0]].doc]} · ${data.l.page} ${data.chunks[GRAPH[0]].page}`)}<p>${escapeHtml(data.chunks[GRAPH[0]].text)}</p>`)}`;
  }
  if (stage === 9) return `${title(L('scores'))}<div class="rank-strata"><div>${label(data.l.kept)}</div><div>${label(data.l.dropped)}</div></div>`;
  const answer = data.text.answer.map(([part, cite]) => `${escapeHtml(part)}${cite ? `<sup>[${cite}]</sup>` : ''}`).join('');
  return `${title(L('answer'))}${cutout('answer-cut', `${label(L('answer'))}<p>${answer}</p>`)}<div class="source-ensemble">${data.kept.map((id, i) => source(data, id, i + 1)).join('')}</div>`;
};

// Keep passage identity while the controller scrubs between arrangements.
const field = document.createElement('div');
field.className = 'collage-field';
field.innerHTML = `<div class="scene-content"></div><div class="slip-field">${Array.from({ length: 12 }, (_, id) => `<div class="passage-slip" data-passage="${id}"><i class="pin" aria-hidden="true"></i><span></span><b></b></div>`).join('')}</div><div class="cloud-curtain left" aria-hidden="true"></div><div class="cloud-curtain right" aria-hidden="true"></div>`;
stageEl.append(field);
const content = field.querySelector('.scene-content');
const slips = [...field.querySelectorAll('.passage-slip')];
const size = { width: 0, height: 0 };
const at = (x, y, visible = 1, scale = 1, angle = 0) => ({ x, y, visible, scale, angle });
const layout = (stage, data) => data.chunks.map((chunk, id) => {
  const within = id % 4, doc = chunk.doc;
  if (stage < 2) return at(20 + doc * 30, 40, 0, .6);
  if (stage === 2) return at(17 + doc * 33, 21 + within * 12, 1, 1, doc === 1 ? 2 : -2);
  if (stage === 3) return at(18 + doc * 32 + (within % 2) * 7, 25 + within * 13, 1, .9, within % 2 ? 4 : -4);
  if (stage === 4) return at(27 + (id % 4) * 15, 32 + Math.floor(id / 4) * 16, 1, .82);
  if (stage === 5) return id === 1 ? at(13, 38, 1, 1.15, -4) : id === 6 ? at(81, 68, 1, 1.15, 4) : at(50, 50, 0, .5);
  if (stage === 6) return id < 4 ? at(14 + id * 23, 24, 1, .8) : id < 8 ? at(id % 2 ? 88 : 12, 44 + Math.floor((id - 4) / 2) * 18, 1, .8) : at(14 + (id - 8) * 23, 78, 1, .8);
  if (stage === 7) {
    const rank = data.hybrid.indexOf(id);
    return rank < 0 ? at(50, 80, 0, .6) : at(22 + (rank % 3) * 28, 42 + Math.floor(rank / 3) * 19, 1, 1.05, rank % 2 ? 3 : -3);
  }
  if (stage === 8) return id === 1 ? at(17, 38, 1, 1.05, -3) : id === GRAPH[0] ? at(78, 38, 1, 1.2, 3) : at(48, 70, 0, .5);
  if (stage === 9) {
    const rank = RERANK.findIndex(([candidate]) => candidate === id);
    return rank < 0 ? at(50, 90, 0, .5) : at(20 + (rank % 3) * 30, rank < data.kept.length ? 35 : 70, 1, 1, rank % 2 ? 3 : -3);
  }
  const citation = data.kept.indexOf(id);
  return citation < 0 ? at(50, 90, 0, .5) : at(19 + citation * 31, 44, 1, .9, citation ? 3 : -3);
});
const mix = (a, b, progress) => a + (b - a) * progress;
for (const language of ['en', 'fr']) for (let step = 0; step <= STAGE_COUNT; step++) {
  if (!scene(step, example(language)) || layout(step, example(language)).length !== 12) throw new Error(`Missing collage scene ${language}/${step}`);
}
let rendered = '';
initStory(stageEl, {
  render: ({ stage, local, lang, data, reduced, el }) => {
    const key = `${stage}:${lang}`;
    if (key !== rendered) {
      content.innerHTML = scene(stage, data);
      slips.forEach((slip, id) => {
        slip.querySelector('span').textContent = `#${id + 1} · ${data.l.page} ${data.chunks[id].page}`;
        slip.querySelector('b').textContent = stage === 9 && RERANK.some(([candidate]) => candidate === id)
          ? String(RERANK.find(([candidate]) => candidate === id)[1]).replace('.', lang === 'fr' ? ',' : '.') : '';
        slip.classList.toggle('lit', (stage === 7 && (data.dense.includes(id) || data.sparseRank.includes(id))) || (stage === 8 && id === GRAPH[0]) || (stage >= 9 && data.kept.includes(id)));
        slip.classList.toggle('dropped', stage === 9 && !data.kept.includes(id));
      });
      rendered = key;
    }
    const ease = reduced || stage === 0 ? 1 : local * local * (3 - 2 * local);
    const before = layout(Math.max(0, stage - 1), data), after = layout(stage, data);
    slips.forEach((slip, id) => {
      const a = before[id], b = after[id];
      slip.style.opacity = mix(a.visible, b.visible, ease);
      slip.style.transform = `translate3d(${mix(a.x, b.x, ease) * size.width / 100}px,${mix(a.y, b.y, ease) * size.height / 100}px,0) translate(-50%,-50%) rotate(${mix(a.angle, b.angle, ease)}deg) scale(${mix(a.scale, b.scale, ease)})`;
    });
    el.style.setProperty('--reveal', reduced || stage === 0 ? 1 : local);
    el.dataset.stage = String(stage);
  },
  resize: bounds => { size.width = bounds.width; size.height = bounds.height; },
});
document.addEventListener('langchange', () => { document.title = `RAGIFY — ${t('sky.answer')}`; });

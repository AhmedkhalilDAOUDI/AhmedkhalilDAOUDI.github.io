import { initStory, example, PATH, RERANK } from '../../js/story.mjs';
import { addStrings, applyI18n, getLang, mountLangSwitch } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'signal.skip': 'Skip to content', 'signal.eyebrow': 'DOCUMENT INTELLIGENCE / WORKED EXAMPLE',
    'signal.worked': 'WORKED EXAMPLE', 'signal.unscored': 'Illustrative ranks and reranker scores; not calibrated confidence.',
    'signal.present': 'SIGNAL WALKTHROUGH', 'signal.modes-kicker': 'CHOOSE A RETRIEVAL PATH',
    'signal.close-kicker': 'TRACE THE ANSWER BACK',
  },
  fr: {
    'signal.skip': 'Aller au contenu', 'signal.eyebrow': 'INTELLIGENCE DOCUMENTAIRE / EXEMPLE COMMENTÉ',
    'signal.worked': 'EXEMPLE COMMENTÉ', 'signal.unscored': 'Rangs et scores de reclassement illustratifs ; ce ne sont pas des degrés de confiance calibrés.',
    'signal.present': 'PARCOURS DES SIGNAUX', 'signal.modes-kicker': 'CHOISISSEZ UN PARCOURS DE RECHERCHE',
    'signal.close-kicker': 'REMONTREZ DE LA RÉPONSE À LA SOURCE',
  },
});

const LABEL = {
  en: {
    docs: 'SOURCE DOCUMENTS', split: 'PASSAGES + SOURCE PAGE', vector: 'MEANING SPACE',
    indexes: 'TWO INDEXES', link: 'PASSAGE → ENTITIES → CLAUSE', ask: 'QUESTION IN THE SAME SPACE',
    search: 'TWO SIGNALS → FUSION', expand: 'GRAPH ADDS THE MISSED CLAUSE',
    rerank: 'CANDIDATES → NEW ORDER', answer: 'CITED ANSWER', semantic: 'SEMANTIC',
    keyword: 'KEYWORD / BM25', fusion: 'FUSED', score: 'EXAMPLE RERANKER SCORES',
    source: 'SOURCE PASSAGE', note: 'Scores are not calibrated confidence.', scan: 'SCAN → OCR',
    page: 'p.', kept: 'KEPT', dropped: 'DROPPED', question: 'QUESTION',
  },
  fr: {
    docs: 'DOCUMENTS SOURCES', split: 'PASSAGES + PAGE SOURCE', vector: 'ESPACE DU SENS',
    indexes: 'DEUX INDEX', link: 'PASSAGE → ENTITÉS → CLAUSE', ask: 'QUESTION DANS LE MÊME ESPACE',
    search: 'DEUX SIGNAUX → FUSION', expand: 'LE GRAPHE AJOUTE LA CLAUSE MANQUANTE',
    rerank: 'CANDIDATS → NOUVEL ORDRE', answer: 'RÉPONSE CITÉE', semantic: 'SÉMANTIQUE',
    keyword: 'LEXICAL / BM25', fusion: 'FUSIONNÉ', score: 'SCORES DU RECLASSEUR DANS CET EXEMPLE',
    source: 'PASSAGE SOURCE', note: 'Ces scores ne sont pas une confiance calibrée.', scan: 'SCAN → OCR',
    page: 'p.', kept: 'GARDÉS', dropped: 'ÉCARTÉS', question: 'QUESTION',
  },
};
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const id = i => `P${i + 1}`;
const position = (x, y, visible = true) => ({ x, y, visible });
const grid = (i, cols, x, y, dx, dy) => position(x + i % cols * dx, y + Math.floor(i / cols) * dy);

// One position per passage at every step. The same twelve DOM nodes interpolate
// between these coordinates; the story controller owns both scroll and Present time.
function layout(stage, data) {
  const items = Array.from({ length: 12 }, () => position(50, 50, false));
  if (stage <= 1) return data.chunks.map(c => position(17 + c.doc * 33, 50, false));
  if (stage === 2) return items.map((_, i) => position(17 + Math.floor(i / 4) * 33, 24 + i % 4 * 15));
  if (stage === 3) return items.map((_, i) => grid(i % 4, 2, 11 + Math.floor(i / 4) * 33, 35, 12, 17));
  if (stage === 4) return items.map((_, i) => {
    const dense = data.dense.indexOf(i), sparse = data.sparseRank.indexOf(i);
    if (dense >= 0) return position(24, 34 + dense * 17);
    if (sparse >= 0) return position(75, 32 + sparse * 14);
    return position(50, 80, false);
  });
  if (stage === 5) return items.map((_, i) => {
    if (i === 1) return position(12, 58);
    if (i === 6) return position(88, 58);
    return position(50, 80, false);
  });
  if (stage === 6) return items.map((_, i) => {
    const rank = data.dense.indexOf(i);
    return rank < 0 ? position(50, 80, false) : position(32 + rank * 20, 62);
  });
  if (stage === 7) return items.map((_, i) => {
    const rank = data.hybrid.indexOf(i);
    return rank < 0 ? position(50, 80, false) : position(13 + rank * 18.5, 65);
  });
  if (stage === 8) return items.map((_, i) => {
    const rank = data.fusion.indexOf(i);
    return rank < 0 ? position(50, 80, false) : position(12 + rank * 15.2, 68);
  });
  if (stage === 9) return items.map((_, i) => {
    const rank = RERANK.findIndex(([n]) => n === i);
    return rank < 0 ? position(50, 80, false) : position(20 + rank * 30, 58, rank < 3);
  });
  return items.map((_, i) => {
    const rank = data.kept.indexOf(i);
    return rank < 0 ? position(50, 80, false) : position(19 + rank * 31, 94);
  });
}

for (let stage = 0; stage <= 10; stage++) {
  const positions = layout(stage, example('en'));
  if (positions.length !== 12 || positions.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) {
    throw new Error(`Invalid passage layout at step ${stage}`);
  }
}

const board = document.querySelector('#story-stage');
board.innerHTML = '<div class="board-grid" aria-hidden="true"></div><div class="board-title"></div><div class="board-overlay"></div><div class="passage-field"></div>';
const title = board.querySelector('.board-title');
const overlay = board.querySelector('.board-overlay');
const field = board.querySelector('.passage-field');
const passages = Array.from({ length: 12 }, (_, i) => {
  const el = document.createElement('div');
  el.className = 'passage-object';
  el.innerHTML = `<b>${id(i)}</b><small></small>`;
  field.append(el);
  return el;
});

const source = (data, i, L) => `<div class="source-sheet"><b>${id(i)} · ${esc(data.text.docs[data.chunks[i].doc])} · ${L.page} ${data.chunks[i].page}</b><p>${esc(data.chunks[i].text)}</p></div>`;
const line = (name, ranks) => `<div class="signal-lane"><strong>${name}</strong><span>${ranks.map(id).join(' &nbsp;→&nbsp; ')}</span></div>`;
function backdrop(stage, data, L) {
  switch (stage) {
    case 0: case 1:
      return `<div class="document-shapes">${data.text.docs.map((doc, n) => `<div class="document-shape"><i></i><span>${esc(data.text.kinds[n])}</span><b>${esc(doc)}</b>${n === 0 && stage === 1 ? `<em>${L.scan}</em>` : ''}</div>`).join('')}</div>`;
    case 2: return `<div class="document-bands"><span></span><span></span><span></span></div>${source(data, 1, L)}`;
    case 3: return `<div class="cluster-fields">${data.text.clusters.map((name, i) => `<div class="cluster-field c${i}"><span>${esc(name)}</span></div>`).join('')}</div><div class="vector-note">${esc(data.l.vector)}</div>`;
    case 4: return `<div class="index-panels"><div><b>${L.semantic}</b><i></i></div><div><b>${L.keyword}</b><i></i></div></div>`;
    case 5: return `<div class="path-line"><span>${esc(data.entities[1].name)}</span><span>${esc(data.entities[3].name)}</span><span>${esc(data.entities[4].name)}</span></div>`;
    case 6: return `<div class="question-shape"><small>${L.question} / ${esc(data.l.vector)}</small><strong>${esc(data.text.question)}</strong></div><div class="query-beam"></div>`;
    case 7: return `<div class="signal-lanes">${line(L.semantic, data.dense)}${line(L.keyword, data.sparseRank)}<div class="signal-lane"><strong>${L.fusion} ↓</strong></div></div>`;
    case 8: return `<div class="signal-lanes">${line(L.fusion, data.hybrid)}</div><div class="graph-add"><b>+ ${id(6)} / ${L.expand}</b>${source(data, 6, L)}</div>`;
    case 9: return `<div class="signal-lanes">${line(L.fusion, data.fusion)}<div class="signal-lane"><strong>${L.score} ↓</strong></div></div><div class="score-tags">${RERANK.slice(0, 3).map(([i, score]) => `<span class="keep">${id(i)} · ${score.toFixed(2)} · ${L.kept}</span>`).join('')}</div><p class="score-note">${L.note}</p>`;
    case 10: return `<div class="answer-sheet"><small>${L.question} / ${esc(data.text.question)}</small><p>${data.text.answer.map(([part, citation]) => esc(part) + (citation ? `<b>[${citation}]</b>` : '')).join('')}</p></div><div class="source-reveal">${data.kept.map((i, n) => `<div><span><b>[${n + 1}]</b><small> ↓ ${L.source}</small></span>${source(data, i, L)}</div>`).join('')}</div>`;
    default: return '';
  }
}

let last = '';
initStory(board, {
  render: ({ stage, local, lang, data, reduced }) => {
    const L = LABEL[lang] || LABEL.en;
    const key = `${stage}:${lang}`;
    if (last !== key) {
      title.textContent = [L.docs, L.docs, L.split, L.vector, L.indexes, L.link, L.ask, L.search, L.expand, L.rerank, L.answer][stage];
      overlay.innerHTML = backdrop(stage, data, L);
      passages.forEach((el, i) => {
        el.querySelector('small').textContent = `${L.page} ${data.chunks[i].page}`;
        el.dataset.doc = String(data.chunks[i].doc);
        el.classList.toggle('winner', stage >= 9 && data.kept.includes(i));
      });
      last = key;
    }
    const progress = reduced ? 1 : local;
    const before = layout(Math.max(0, stage - 1), data);
    const after = layout(stage, data);
    passages.forEach((el, i) => {
      const a = before[i], b = after[i];
      el.style.left = `${a.x + (b.x - a.x) * progress}%`;
      el.style.top = `${a.y + (b.y - a.y) * progress}%`;
      // persistent tiles stay solid; entering ones fade in, leaving ones are gone by mid-step
      const entering = b.visible && !a.visible;
      el.style.opacity = String(a.visible && b.visible ? 1 : entering ? progress : a.visible ? Math.max(0, 1 - progress * 2) : 0);
      el.style.transform = `translate(-50%, -50%) scale(${entering ? .72 + .28 * progress : 1})`;
    });
    board.style.setProperty('--play', String(progress));
    board.dataset.step = String(stage);
  },
});

function preview() {
  const data = example(getLang()), L = LABEL[getLang()];
  document.querySelector('[data-preview]').innerHTML = `<div class="preview-top"><span>RAGIFY / ${L.search}</span><span class="live-dot">● ${L.docs}</span></div><div class="preview-query">${esc(data.text.question)}</div><div class="preview-cols"><div><b>01 / ${L.semantic}</b>${data.dense.map((i, n) => `<span>${n + 1} &nbsp; ${id(i)}</span>`).join('')}</div><div><b>02 / ${L.keyword}</b>${data.sparseRank.map((i, n) => `<span>${n + 1} &nbsp; ${id(i)}</span>`).join('')}</div></div><div class="preview-out"><span>${L.fusion} → ${L.rerank}</span><strong>${data.kept.map(id).join(' → ')}</strong><em>[1] → ${L.source}</em></div>`;
}
document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);
preview();
document.addEventListener('langchange', preview);

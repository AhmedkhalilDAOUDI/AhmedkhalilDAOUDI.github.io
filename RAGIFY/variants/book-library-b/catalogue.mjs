import { GRAPH, PATH, RERANK } from '../../js/story.mjs';
import { addStrings } from '../../js/i18n.mjs';

const words = {
  en: {
    catalogue: 'THE EVIDENCE CATALOGUE', example: 'WORKED EXAMPLE', volumes: 'SOURCE VOLUMES',
    scan: 'SCAN → OCR TEXT', passage: 'PASSAGE BACK', topic: 'FILED BY TOPIC',
    vector: 'MEANING VECTOR', vectorDrawer: 'VECTOR INDEX', keywordDrawer: 'BM25 KEYWORD INDEX',
    graph: 'ENTITY LINKS · SOURCE PASSAGES', question: 'QUESTION CARD',
    fused: 'MERGED BY RANK FUSION', reached: 'GRAPH PATH → CONTRACT CLAUSE',
    clause: 'FOUND THROUGH GRAPH · NOT IN SEARCH RESULTS',
    rerank: 'RERANKER SCORES IN THIS EXAMPLE', kept: 'KEPT', dropped: 'DROPPED',
    answer: 'CITED ANSWER', source: 'SOURCE PASSAGE', back: 'Back to answer', open: 'Open source passage',
    page: 'p.', search: 'Filter by question term', candidates: 'candidates',
  },
  fr: {
    catalogue: 'LE CATALOGUE DES PREUVES', example: 'EXEMPLE ILLUSTRATIF', volumes: 'DOCUMENTS SOURCES',
    scan: 'SCAN → TEXTE OCR', passage: 'VERSO DU PASSAGE', topic: 'CLASSÉS PAR SUJET',
    vector: 'VECTEUR SÉMANTIQUE', vectorDrawer: 'INDEX VECTORIEL', keywordDrawer: 'INDEX LEXICAL BM25',
    graph: 'LIENS ENTRE ENTITÉS · PASSAGES SOURCES', question: 'FICHE QUESTION',
    fused: 'FUSION DES RANGS', reached: 'CHEMIN DU GRAPHE → CLAUSE DU CONTRAT',
    clause: 'TROUVÉ PAR LE GRAPHE · ABSENT DE LA RECHERCHE',
    rerank: 'SCORES DE RECLASSEMENT DE CET EXEMPLE', kept: 'GARDÉS', dropped: 'ÉCARTÉS',
    answer: 'RÉPONSE CITÉE', source: 'PASSAGE SOURCE', back: 'Retour à la réponse', open: 'Ouvrir le passage source',
    page: 'p.', search: 'Filtrer par terme de la question', candidates: 'candidats',
  },
};
addStrings(Object.fromEntries(Object.entries(words).map(([lang, entries]) =>
  [lang, Object.fromEntries(Object.entries(entries).map(([key, value]) => [`catalogue.${key}`, value]))])));

function add(parent, tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  parent.append(element);
  return element;
}
const point = (x, y, scale = 1, opacity = 1, turn = 180) => ({ x, y, scale, opacity, turn });
const mix = (a, b, t) => a + (b - a) * t;

function positions(stage, data) {
  const at = Array.from({ length: 12 }, (_, id) => point(50, 24 + Math.floor(id / 4) * 20, .6, 0, 0));
  if (stage < 2) return at;
  if (stage === 2 || stage === 3) {
    const order = stage === 2 ? data.chunks.map(c => c.i) : data.clusters.flatMap(c =>
      c.members.slice().sort((a, b) => data.chunks[a].x - data.chunks[b].x));
    order.forEach((id, slot) => { at[id] = point(16 + slot % 4 * 22.5, (stage === 2 ? 17 : 21) + Math.floor(slot / 4) * (stage === 2 ? 21 : 23), 1, 1); });
    return at;
  }
  // Every later position belongs to the same twelve card elements.
  data.chunks.forEach(c => { at[c.i] = point(9 + c.i * 7.4, 89, .6, .22); });
  if (stage === 4) {
    data.dense.forEach((id, i) => { at[id] = point(22 + i * 16, 43, 1, 1); });
    data.sparseRank.filter(id => !data.dense.includes(id)).forEach((id, i) => { at[id] = point(69 + i * 16, 64, 1, 1); });
  } else if (stage === 5) {
    at[PATH[0].chunk] = point(18, 52, 1.28, 1);
    at[PATH.at(-1).chunk] = point(82, 52, 1.28, 1);
  } else if (stage === 6) {
    data.dense.forEach((id, i) => { at[id] = point(32 + i * 18, 77, 1, 1); });
  } else if (stage === 7) {
    data.hybrid.forEach((id, i) => { at[id] = point(15 + i * 17.5, 66, 1, 1); });
  } else if (stage === 8) {
    data.hybrid.forEach((id, i) => { at[id] = point(15 + i * 16, 77, .9, 1); });
    at[GRAPH[0]] = point(82, 48, 1.3, 1);
  } else if (stage === 9) {
    RERANK.forEach(([id], i) => { at[id] = point(20 + i % 3 * 30, 43 + Math.floor(i / 3) * 29, 1.1, i < data.kept.length ? 1 : .38); });
  } else {
    data.kept.forEach((id, i) => { at[id] = point(22 + i * 28, 90, 1, 1); });
  }
  return at;
}

export function createCatalogue(el) {
  const board = add(el, 'div', 'catalogue-board');
  const deck = add(board, 'div', 'passage-deck');
  deck.setAttribute('aria-hidden', 'true');
  const overlay = add(board, 'div', 'catalogue-overlay');
  const cards = [];
  let lang = '';
  let stageNow = -1;
  let term = '';
  let cited = 1;
  let currentData;
  let currentLocal = 1;

  el.addEventListener('keydown', event => {
    if (event.target.closest('button') && (event.key === 'Enter' || event.key === ' ')) event.stopPropagation();
  });

  function buildCards(data) {
    deck.replaceChildren();
    cards.length = 0;
    data.chunks.forEach(c => {
      const card = add(deck, 'div', `passage-object doc-${c.doc}`);
      const inner = add(card, 'div', 'passage-inner');
      const front = add(inner, 'div', 'passage-face passage-front');
      add(front, 'b', '', `${data.text.kinds[c.doc]} #${c.i + 1}`);
      const back = add(inner, 'div', 'passage-face passage-back');
      add(back, 'b', '', `#${c.i + 1} · ${words[data.lang].page} ${c.page}`);
      const score = RERANK.find(([id]) => id === c.i)?.[1];
      if (score != null) add(card, 'span', 'passage-score', score.toFixed(2));
      cards.push(card);
    });
  }

  function label(text, className = '') { return add(overlay, 'div', `scene-label ${className}`, text); }
  function drawer(title, className = '') {
    const d = add(overlay, 'div', `scene-drawer ${className}`);
    add(d, 'b', '', title);
    return d;
  }
  function line(parent, text) { return add(parent, 'span', 'index-entry', text); }
  function sourceText(parent, data, id) {
    const c = data.chunks[id];
    add(parent, 'strong', 'source-ref', `#${id + 1} · ${data.text.docs[c.doc]} · ${words[data.lang].page} ${c.page}`);
    add(parent, 'p', 'source-sentence', c.text);
  }
  function sourcePick() {
    const panel = overlay.querySelector('.source-reveal');
    if (!panel) return;
    panel.replaceChildren();
    sourceText(panel, currentData, currentData.kept[cited - 1]);
    overlay.querySelectorAll('.citation-link').forEach(button =>
      button.setAttribute('aria-pressed', String(Number(button.dataset.cite) === cited)));
    cards.forEach((card, id) => card.classList.toggle('source-selected', id === currentData.kept[cited - 1]));
  }
  function drawScene(stage, data) {
    const w = words[data.lang];
    overlay.replaceChildren();
    label(`${w.catalogue} / ${w.example}`, 'eyebrow');
    cards.forEach(card => card.classList.remove('source-selected'));
    if (stage === 0 || stage === 1) {
      const volumes = drawer(w.volumes, 'volume-case');
      data.text.docs.forEach((name, i) => {
        const volume = add(volumes, 'div', `scene-volume doc-${i}`);
        add(volume, 'b', '', `0${i + 1}`);
        add(volume, 'strong', '', name);
        add(volume, 'small', '', data.text.kinds[i]);
      });
      if (stage === 1) {
        const scan = drawer(w.scan, 'scan-case');
        add(scan, 'div', 'scan-lines');
        label(data.text.notes[1], 'scan-note');
      }
    } else if (stage === 2) {
      const feature = drawer(`${w.passage} · #2`, 'feature-note');
      sourceText(feature, data, 1);
    } else if (stage === 3) {
      data.clusters.forEach((cluster, i) => label(cluster.name, `topic-label topic-${i}`));
      const vector = drawer(`${w.vector} · ${data.l.numbers}`, 'vector-note');
      line(vector, data.l.vector);
    } else if (stage === 4) {
      const dense = drawer(w.vectorDrawer, 'vector-case');
      data.dense.forEach((id, i) => line(dense, `${i + 1}  #${id + 1}`));
      const sparse = drawer(w.keywordDrawer, 'keyword-case');
      data.sparseRank.forEach((id, i) => line(sparse, `${i + 1}  #${id + 1}`));
    } else if (stage === 5) {
      drawer(w.graph, 'graph-case');
      const route = add(overlay, 'div', 'graph-route');
      PATH.filter(item => 'entity' in item).forEach(item => line(route, data.entities[item.entity].name));
      data.relations.filter(([a, b]) => [1, 3, 4].includes(a) && [1, 3, 4].includes(b))
        .forEach(([, , relation]) => line(route, relation));
    } else if (stage === 6) {
      const question = drawer(w.question, 'question-case');
      add(question, 'blockquote', '', data.text.question);
      line(question, `${w.vector}: ${data.l.vector}`);
      label(w.vectorDrawer, 'nearby-label');
    } else if (stage === 7) {
      const filters = drawer(w.search, 'search-case');
      data.text.terms.forEach(word => {
        const chip = add(filters, 'button', 'search-chip', word);
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(term === word));
        chip.addEventListener('click', () => {
          term = term === word ? '' : word;
          overlay.querySelectorAll('.search-chip').forEach(button =>
            button.setAttribute('aria-pressed', String(button.textContent === term)));
          updateCards(stageNow, currentLocal, currentData);
        });
      });
      const left = drawer(w.vectorDrawer, 'search-vector');
      line(left, data.dense.map((id, i) => `${i + 1}. #${id + 1}`).join('  ·  '));
      const right = drawer(w.keywordDrawer, 'search-keyword');
      line(right, data.sparseRank.map((id, i) => `${i + 1}. #${id + 1}`).join('  ·  '));
      label(`${w.fused} · ${data.hybrid.length} ${w.candidates}`, 'fusion-label');
    } else if (stage === 8) {
      drawer(w.reached, 'route-case');
      const route = add(overlay, 'div', 'graph-route expansion-route');
      PATH.filter(item => 'entity' in item).forEach(item => line(route, data.entities[item.entity].name));
      const clause = drawer(w.clause, 'clause-note');
      sourceText(clause, data, GRAPH[0]);
    } else if (stage === 9) {
      drawer(w.rerank, 'rank-case');
      label(w.kept, 'kept-label');
      label(w.dropped, 'dropped-label');
    } else {
      const answer = drawer(w.answer, 'answer-note');
      add(answer, 'p', 'question-small', data.text.question);
      const response = add(answer, 'p', 'answer-text');
      data.text.answer.forEach(([part, cite]) => {
        response.append(document.createTextNode(part));
        if (!cite) return;
        const button = add(response, 'button', 'citation-link', `[${cite}]`);
        button.type = 'button';
        button.dataset.cite = String(cite);
        button.setAttribute('aria-label', `${w.open} ${cite}`);
        button.addEventListener('click', () => { cited = cite; sourcePick(); });
      });
      drawer(w.source, 'source-case');
      add(overlay, 'div', 'source-reveal');
      sourcePick();
    }
  }

  function updateCards(stage, local, data) {
    const from = positions(Math.max(0, stage - 1), data);
    const to = positions(stage, data);
    cards.forEach((card, id) => {
      const a = from[id], b = to[id];
      card.style.left = `${mix(a.x, b.x, local)}%`;
      card.style.top = `${mix(a.y, b.y, local)}%`;
      card.style.transform = `translate(-50%, -50%) scale(${mix(a.scale, b.scale, local)})`;
      let opacity = mix(a.opacity, b.opacity, local);
      if (stage === 7 && term && !data.sparse[term].includes(id)) opacity *= .15;
      card.style.opacity = String(opacity);
      card.querySelector('.passage-inner').style.transform = `rotateX(${mix(a.turn, b.turn, local)}deg)`;
    });
  }

  return ({ stage, local, data, reduced }) => {
    if (data.lang !== lang) {
      lang = data.lang;
      buildCards(data);
      stageNow = -1;
    }
    if (stage !== stageNow) {
      stageNow = stage;
      term = '';
      cited = 1;
      currentData = data;
      drawScene(stage, data);
      el.dataset.stage = String(stage);
    }
    currentLocal = reduced ? 1 : local;
    el.style.setProperty('--stage-progress', currentLocal);
    el.style.setProperty('--enter-rise', `${(1 - currentLocal) * 20}px`);
    updateCards(stage, currentLocal, data);
  };
}

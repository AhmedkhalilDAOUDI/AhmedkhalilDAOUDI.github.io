// English/French interface text. Static markup uses data-i18n="key" (text) and
// data-i18n-attr="attribute:key; attribute:key"; scripts call t(key, vars).
export const LANGS = ['en', 'fr'];
const STRINGS = { en: {}, fr: {} };
const STORE = 'ragify-lang';

const initial = () => {
  try {
    const saved = localStorage.getItem(STORE);
    if (LANGS.includes(saved)) return saved;
  } catch { /* storage unavailable */ }
  return String(globalThis.navigator?.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';
};
let lang = globalThis.document ? initial() : 'en';

/** Adds a module's strings: { en: {key: text}, fr: {key: text} }. */
export function addStrings(dict) {
  for (const code of LANGS) Object.assign(STRINGS[code], dict[code] || {});
}

export const getLang = () => lang;

/** Text for `key` in the current language, falling back to English; {name} placeholders filled from vars. */
export function t(key, vars) {
  const text = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match)) : text;
}

export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-attr]').forEach(el => {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':').map(part => part.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    }
  });
}

/** Switches language, re-renders static text and tells scripts through a `langchange` event. */
export function setLang(next) {
  if (!LANGS.includes(next)) return;
  lang = next;
  try { localStorage.setItem(STORE, next); } catch { /* storage unavailable */ }
  document.documentElement.lang = next;
  applyI18n();
  document.dispatchEvent(new CustomEvent('langchange', { detail: next }));
}

export function mountLangSwitch(root) {
  if (!root) return;
  const sync = () => root.querySelectorAll('[data-lang]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  });
  root.querySelectorAll('[data-lang]').forEach(button => button.addEventListener('click', () => { setLang(button.dataset.lang); sync(); }));
  document.addEventListener('langchange', sync);
  sync();
}

addStrings({
  en: {
    'meta.description': 'RAGIFY answers questions about your documents and shows the passages each answer is based on.',
    'nav.how': 'How it works',
    'nav.modes': 'Retrieval modes',
    'nav.signin': 'Sign in',
    'nav.signout': 'Sign out',
    'nav.home': 'RAGIFY home',
    'nav.main': 'Main navigation',
    'nav.lang': 'Language',
    'hero.title': 'Ask your documents. Check every answer against its source.',
    'hero.lede': 'RAGIFY indexes your PDFs, Word files and notes, answers questions about them, and links each sentence of the answer to the passage it came from.',
    'hero.open': 'Open workspace',
    'hero.how': 'See how it works',
    'hero.present': 'Present',
    'hero.scroll': 'Scroll to see how an answer is built',
    'story.label': 'How an answer is built',
    'story.art': 'A worked example: three documents are split into passages, embedded, indexed and linked into a graph; a question retrieves, expands and reranks passages, and the answer cites three of them',
    'modes.title': 'Six retrieval modes',
    'modes.lede': 'Switch mode per question to see how the retrieval strategy changes the passages found and the answer written. Research mode shows every ranking, score and timing behind the answer.',
    'modes.graphrag': 'Hybrid search, then expansion through linked entities, then reranking.',
    'modes.hybrid_rerank.name': 'Hybrid with reranking',
    'modes.hybrid_rerank': 'Meaning and keyword results combined, then reordered by a reranking model.',
    'modes.hybrid': 'Meaning and keyword rankings merged with reciprocal rank fusion.',
    'modes.dense.name': 'Dense',
    'modes.dense': 'Passages closest in meaning to the question.',
    'modes.sparse.name': 'Sparse',
    'modes.sparse': 'Passages that share the question’s terms (BM25).',
    'modes.llm.name': 'LLM only',
    'modes.llm': 'The model answers without your documents. A baseline for comparison.',
    'cta.title': 'Start with your own documents.',
    'footer.program': 'Executive Master in Data Engineering, EHTP, 2025–2026',
    'cover.1': 'Q3 operations report',
    'cover.2': 'Supplier contract',
    'cover.3': 'Team handbook',
    'cover.4': 'Board minutes, March',
    'cover.5': 'Field notes',
    'cover.6': 'Research paper',
    'cover.7': 'Product spec v4',
    'cover.8': 'Safety briefing',
    'cover.9': 'Invoice archive',
    'cover.10': 'Meeting transcript',
    'story.s0.text': 'Follow one question from three documents to a cited answer. Scroll, or pick a step.',
  },
  fr: {
    'meta.description': 'RAGIFY répond aux questions sur vos documents et montre les passages sur lesquels chaque réponse s’appuie.',
    'nav.how': 'Fonctionnement',
    'nav.modes': 'Modes de recherche',
    'nav.signin': 'Se connecter',
    'nav.signout': 'Se déconnecter',
    'nav.home': 'Accueil RAGIFY',
    'nav.main': 'Navigation principale',
    'nav.lang': 'Langue',
    'hero.title': 'Interrogez vos documents. Vérifiez chaque réponse à sa source.',
    'hero.lede': 'RAGIFY indexe vos PDF, fichiers Word et notes, répond à vos questions et relie chaque phrase de la réponse au passage dont elle provient.',
    'hero.open': 'Ouvrir l’espace de travail',
    'hero.how': 'Voir le fonctionnement',
    'hero.present': 'Présenter',
    'hero.scroll': 'Faites défiler pour voir comment une réponse est construite',
    'story.label': 'Comment une réponse est construite',
    'story.art': 'Un exemple complet : trois documents sont découpés en passages, vectorisés, indexés et reliés en graphe ; une question récupère, étend et reclasse des passages, et la réponse en cite trois',
    'modes.title': 'Six modes de recherche',
    'modes.lede': 'Changez de mode à chaque question pour voir comment la stratégie de recherche modifie les passages trouvés et la réponse rédigée. Le mode recherche affiche chaque classement, score et durée derrière la réponse.',
    'modes.graphrag': 'Recherche hybride, puis extension par les entités liées, puis reclassement.',
    'modes.hybrid_rerank.name': 'Hybride avec reclassement',
    'modes.hybrid_rerank': 'Résultats par sens et par mots-clés combinés, puis réordonnés par un modèle de reclassement.',
    'modes.hybrid': 'Classements par sens et par mots-clés fusionnés par fusion de rangs réciproques (RRF).',
    'modes.dense.name': 'Dense',
    'modes.dense': 'Les passages les plus proches de la question par le sens.',
    'modes.sparse.name': 'Lexical',
    'modes.sparse': 'Les passages qui partagent les termes de la question (BM25).',
    'modes.llm.name': 'LLM seul',
    'modes.llm': 'Le modèle répond sans vos documents. Une référence de comparaison.',
    'cta.title': 'Commencez avec vos propres documents.',
    'footer.program': 'Executive Master en Data Engineering, EHTP, 2025–2026',
    'cover.1': 'Rapport opérations T3',
    'cover.2': 'Contrat fournisseur',
    'cover.3': 'Manuel équipe',
    'cover.4': 'Procès-verbal, mars',
    'cover.5': 'Notes de terrain',
    'cover.6': 'Article de recherche',
    'cover.7': 'Spécification produit v4',
    'cover.8': 'Briefing sécurité',
    'cover.9': 'Archive des factures',
    'cover.10': 'Transcription de réunion',
    'story.s0.text': 'Suivez une question, de trois documents jusqu\u2019à une réponse citée. Faites défiler ou choisissez une étape.',
  },
});

import { t } from './i18n.mjs';
import './i18n-workspace.mjs';

// Turns the server's research trace into display-ready rows. Every value comes from the trace.

const STAGES = [
  ['dense', 'research.dense', 'cosine'],
  ['sparse', 'research.sparse', 'BM25'],
  ['fused', 'research.fused', 'RRF'],
  ['graph', 'research.graph', 'graph'],
  ['rerank', 'research.rerank', 'logit'],
];

// Display text for a passage: drop a leading markdown heading (the section is shown separately),
// unless the heading is all the passage contains.
export function passageText(text) {
  const raw = (text ?? '').trim();
  return raw.replace(/^#{1,6} [^\n]*\n+/, '').trim() || raw;
}

export const formatScore = value => (typeof value === 'number' && Number.isFinite(value) ? value.toFixed(3) : '—');

// BM25 detail: {term: contribution} → "term 1.234, other 0.500", strongest first.
export function termText(terms) {
  return Object.entries(terms ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([term, value]) => `${term} ${formatScore(value)}`)
    .join(', ');
}

// Graph detail: {entities: [...], paths: ["A -TYPE- B", ...]} → readable text.
export function graphText(explanation) {
  if (!explanation || typeof explanation !== 'object') return '';
  const parts = [];
  if (explanation.entities?.length) parts.push(t('research.entities', { names: explanation.entities.join(', ') }));
  if (explanation.paths?.length) parts.push(t('research.paths', { paths: explanation.paths.join('; ') }));
  for (const [key, value] of Object.entries(explanation)) {
    if (key !== 'entities' && key !== 'paths') parts.push(`${key}: ${[].concat(value).join(' → ')}`);
  }
  return parts.join('. ');
}

export function buildResearchView(result) {
  const trace = result?.trace ?? {};
  const labels = trace.chunks ?? {};
  const label = chunkId => labels[chunkId] ?? {};
  return {
    question: result?.question ?? null,
    stages: STAGES.map(([key, title, unit]) => ({
      key,
      label: t(title),
      unit,
      ran: Array.isArray(trace[key]),
      rows: Array.isArray(trace[key])
        ? trace[key].map(([chunkId, score, detail], index) => ({
          rank: index + 1,
          chunkId,
          title: label(chunkId).title ?? null,
          section: label(chunkId).section || null,
          excerpt: label(chunkId).excerpt ?? null,
          score: formatScore(score),
          detail: key === 'sparse' ? termText(detail) : key === 'graph' ? graphText(detail) : '',
        }))
        : [],
    })),
    selected: Array.isArray(result?.sources)
      ? result.sources.map(source => ({ number: source.number, ...source.candidate }))
      : [],
    dropped: Array.isArray(trace.context_dropped)
      ? trace.context_dropped.map(([chunkId, reason]) => ({ chunkId, title: label(chunkId).title ?? null, reason }))
      : [],
    timings: Object.entries(result?.timings_s ?? {}).map(([stage, seconds]) => ({ stage, seconds: formatScore(seconds) })),
    coverage: result?.citations?.coverage ?? null,
    promptVersion: result?.prompt_version ?? null,
    model: result?.model ?? null,
  };
}

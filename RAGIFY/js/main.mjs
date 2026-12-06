import { initStory } from './story.mjs';
import { initShelf } from './shelf.mjs';
import { applyI18n, getLang, mountLangSwitch, t } from './i18n.mjs';
import './i18n-workspace.mjs';
import { apiRequest, mapApiError } from './api.mjs';
import { createSSEParser } from './sse.mjs';
import { tokenizeCitations } from './citations.mjs';
import { buildResearchView, passageText } from './research.mjs';
import { mountLogo } from './logo.mjs';
import { mountGraph } from './graph.mjs';

const $ = id => document.getElementById(id);
const node = (tag, className, content) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content != null) element.textContent = String(content);
  return element;
};
let token = sessionStorage.getItem('ragify-token');
let registerMode = false;
let pendingDelete = null;
let busy = false;

document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
initShelf(document.querySelector('[data-shelf]'));
initStory($('hero-canvas'));
const logos = [...document.querySelectorAll('[data-logo]')].map(mountLogo);
const graph = mountGraph($('graph-view'), {
  request: path => apiRequest(path, { token }),
  onAsk: question => { openAssistant(); askAssistant(question); },
});
let currentDocuments = null;
const researchResults = new WeakMap();
const sourceCards = new WeakMap();
function localized(element, key, vars = {}) {
  element.dataset.i18nDynamic = key;
  element.dataset.i18nVars = JSON.stringify(vars);
  element.textContent = t(key, vars);
  return element;
}
function warningNode(warning) {
  const page = /^Page (\d+) has little or no extractable text; OCR was not provided\.$/.exec(warning);
  return page ? localized(node('p', 'error'), 'documents.ocrWarning', { page: page[1] }) : node('p', 'error', warning);
}
for (const id of ['nav-signin', 'hero-signin', 'footer-signin']) $(id).addEventListener('click', () => $('auth-dialog').showModal());
$('close-auth').addEventListener('click', () => $('auth-dialog').close());
// The workspace page has no landing of its own: signed out, it is only the sign-in dialog, and leaving it returns home.
const workspacePage = document.body.dataset.page === 'workspace';
$('auth-dialog').addEventListener('close', () => {
  $('auth-error').textContent = '';
  if (workspacePage && !token) location.assign('/RAGIFY/');
});
function renderAuthMode() {
  $('auth-title').textContent = t(registerMode ? 'auth.createTitle' : 'auth.signin');
  $('auth-form').querySelector('.primary').textContent = t(registerMode ? 'auth.createButton' : 'auth.signin');
  $('register-switch').textContent = t(registerMode ? 'auth.haveAccount' : 'auth.createTitle');
}
$('register-switch').addEventListener('click', () => {
  registerMode = !registerMode;
  renderAuthMode();
  $('auth-password').autocomplete = registerMode ? 'new-password' : 'current-password';
  $('auth-error').textContent = '';
});

function showLanding() {
  token = null;
  sessionStorage.removeItem('ragify-token');
  $('workspace').hidden = true;
  $('landing').hidden = false;
  // Account-specific state must not survive into the next session on this tab.
  for (const id of ['upload-list', 'document-list']) $(id).replaceChildren();
  currentDocuments = null;
  $('library-status').textContent = '';
  $('account').hidden = true;
  $('nav-signin').hidden = false;
  graph.reset();
  // Questions and answers belong to the account that asked them; clear them on sign-out and on session expiry.
  $('conversation').replaceChildren(localized(node('div', 'chat-empty'), 'documents.begin'));
  $('assistant-log').querySelectorAll('.turn').forEach(turn => turn.remove());
  showView('ask');
  setAssistantSignedIn(false);
  window.scrollTo(0, 0);
}

async function showWorkspace(user) {
  $('username').textContent = user.username;
  $('landing').hidden = true;
  $('workspace').hidden = false;
  $('account').hidden = false;
  $('nav-signin').hidden = true;
  $('auth-dialog').close();
  setAssistantSignedIn(true);
  window.scrollTo(0, 0);
  await loadDocuments();
}

function handleError(error, target) {
  if (error?.status === 401 && token) {
    showLanding();
    $('auth-dialog').showModal();
  }
  if (target) target.textContent = error?.message || t('api.failed');
}

$('auth-form').addEventListener('submit', async event => {
  event.preventDefault();
  const username = $('auth-user').value.trim();
  const password = $('auth-password').value;
  const button = $('auth-form').querySelector('.primary');
  button.disabled = true;
  $('auth-error').textContent = '';
  try {
    if (registerMode) {
      await apiRequest('/api/auth/register', { method: 'POST', body: { username, password } });
      $('register-switch').click();
    }
    const result = await apiRequest('/api/auth/login', { method: 'POST', body: { username, password } });
    token = result.access_token;
    sessionStorage.setItem('ragify-token', token);
    $('auth-password').value = '';
    await showWorkspace(await apiRequest('/api/auth/me', { token }));
  } catch (error) {
    if (registerMode && error.status === 403) { $('register-switch').click(); $('register-switch').hidden = true; }
    handleError(error, $('auth-error'));
  } finally { button.disabled = false; }
});

$('signout').addEventListener('click', async () => {
  try { await apiRequest('/api/auth/logout', { method: 'POST', token }); } catch (_) { /* Local token must still be cleared. */ }
  showLanding();
  if (workspacePage) location.assign('/RAGIFY/');
});

function showView(name) {
  const graphView = name === 'graph';
  $('ask-view').hidden = graphView;
  $('graph-view').hidden = !graphView;
  for (const tab of document.querySelectorAll('.view-switch [role="tab"]')) {
    const isGraph = tab.id === 'view-graph' || tab.dataset.view === 'graph';
    tab.setAttribute('aria-selected', String(isGraph === graphView));
  }
  if (graphView) graph.show().catch(error => handleError(error));
}
$('view-ask').addEventListener('click', () => showView('ask'));
$('view-graph').addEventListener('click', () => showView('graph'));
for (const tab of document.querySelectorAll('[data-view]')) tab.addEventListener('click', () => showView(tab.dataset.view));

function renderDocuments(documents) {
  const list = $('document-list');
  list.replaceChildren();
  delete $('library-status').dataset.i18nDynamic;
    $('library-status').textContent = documents.length
      ? t(documents.length === 1 ? 'documents.count.one' : 'documents.count.other', { count: documents.length })
      : t('documents.none');
    for (const document of documents) {
      const card = node('article', 'document-card');
      card.append(node('h3', '', document.title || document.filename || t('documents.untitled')));
      card.append(node('p', '', document.filename || ''));
      const facts = [
        document.pages != null ? t('documents.pages', { count: document.pages }) : null,
        document.chunks != null ? t('documents.chunks', { count: document.chunks }) : null,
        document.indexed_at ? new Date(document.indexed_at).toLocaleDateString(getLang() === 'fr' ? 'fr-FR' : undefined) : null,
      ].filter(Boolean);
      card.append(node('p', '', facts.join(', ')));
      if (document.status) card.append(node('p', '', document.status === 'indexed' ? t('documents.status.indexed') : document.status));
      for (const warning of document.warnings || []) card.append(warningNode(warning));
      const remove = node('button', '', t('documents.delete'));
      remove.type = 'button';
      remove.addEventListener('click', () => {
        pendingDelete = document.doc_id;
        if (document.title || document.filename) {
          delete $('delete-message').dataset.i18nDynamic;
          $('delete-message').textContent = document.title || document.filename;
        } else localized($('delete-message'), 'documents.this');
        $('delete-dialog').showModal();
      });
      card.append(remove);
      list.append(card);
    }
}
async function loadDocuments() {
  currentDocuments = null;
  localized($('library-status'), 'documents.loading');
  $('document-list').replaceChildren();
  try {
    const documents = await apiRequest('/api/documents', { token });
    currentDocuments = documents;
    renderDocuments(documents);
  } catch (error) { delete $('library-status').dataset.i18nDynamic; handleError(error, $('library-status')); }
}
$('refresh-docs').addEventListener('click', loadDocuments);
$('cancel-delete').addEventListener('click', () => $('delete-dialog').close());
$('confirm-delete').addEventListener('click', async () => {
  if (!pendingDelete) return;
  const button = $('confirm-delete');
  button.disabled = true;
  try {
    await apiRequest(`/api/documents/${encodeURIComponent(pendingDelete)}`, { token, method: 'DELETE' });
    $('delete-dialog').close();
    pendingDelete = null;
    await loadDocuments();
  } catch (error) { handleError(error, $('library-status')); $('delete-dialog').close(); }
  finally { button.disabled = false; }
});

const allowed = /\.(pdf|docx|md|txt)$/i;
const MAX_BYTES = 25 * 1024 * 1024;
function uploadFiles(files) { for (const file of files) uploadFile(file); }
function uploadFile(file) {
  const card = node('div', 'upload-card');
  card.append(node('strong', '', file.name));
  const state = localized(node('p'), 'upload.uploading');
  const progress = node('progress');
  progress.max = 100;
  progress.value = 0;
  card.append(state, progress);
  $('upload-list').prepend(card);
  if (!allowed.test(file.name) || file.size > MAX_BYTES) {
    card.classList.add('failed');
    localized(state, !allowed.test(file.name) ? 'upload.unsupported' : 'upload.tooLarge');
    progress.remove();
    return;
  }
  const request = new XMLHttpRequest();
  request.open('POST', '/api/documents');
  request.setRequestHeader('Authorization', `Bearer ${token}`);
  request.upload.onprogress = event => {
    if (event.lengthComputable) progress.value = Math.round(event.loaded / event.total * 100);
  };
  request.upload.onload = () => { localized(state, 'upload.indexing'); progress.value = 100; };
  request.onload = async () => {
    progress.remove();
    if (request.status >= 200 && request.status < 300) {
      try {
        const report = JSON.parse(request.responseText);
        card.classList.add('done');
        localized(state, report.duplicate ? 'upload.duplicate' : 'upload.indexed', { pages: report.pages, chunks: report.chunks });
        for (const warning of report.warnings || []) card.append(warningNode(warning));
        await loadDocuments();
      } catch (_) { localized(state, 'upload.reportError'); }
    } else {
      let detail;
      try { detail = JSON.parse(request.responseText).detail; } catch (_) { /* Generic message below. */ }
      const error = mapApiError(request.status, detail, request.getResponseHeader('Retry-After'));
      card.classList.add('failed');
      delete state.dataset.i18nDynamic; state.textContent = error.message;
      handleError(error);
    }
  };
  request.onerror = () => { progress.remove(); card.classList.add('failed'); localized(state, 'upload.failed'); };
  const body = new FormData();
  body.append('file', file);
  request.send(body);
}
$('file-input').addEventListener('change', event => { uploadFiles(event.target.files); event.target.value = ''; });
for (const name of ['dragenter', 'dragover']) $('dropzone').addEventListener(name, event => { event.preventDefault(); $('dropzone').classList.add('drag'); });
for (const name of ['dragleave', 'drop']) $('dropzone').addEventListener(name, event => { event.preventDefault(); $('dropzone').classList.remove('drag'); });
$('dropzone').addEventListener('drop', event => uploadFiles(event.dataTransfer.files));

function sourceCard(source) {
  const candidate = source.candidate || source;
  const number = source.number;
  const card = node('article', 'source-card');
  card.id = `source-${number}-${Math.random().toString(36).slice(2)}`;
  card.tabIndex = -1;
  card.dataset.sourceNumber = String(number);
  sourceCards.set(card, source);
  card.append(node('h4', '', `[${number}] ${candidate.title || t('documents.untitled')}`));
  const section = Array.isArray(candidate.section_path) ? candidate.section_path.join(' › ') : candidate.section_path;
  card.append(node('p', 'source-meta', [candidate.page != null ? t('source.page', { page: candidate.page }) : null, section || null].filter(Boolean).join(', ')));
  card.append(node('p', '', passageText(candidate.text)));
  return card;
}
function renderAnswer(container, text, sources) {
  container.replaceChildren();
  for (const part of tokenizeCitations(text)) {
    if (part.type === 'text') { container.append(document.createTextNode(part.value)); continue; }
    const targets = part.numbers.map(number => ({ number, card: sources.querySelector(`[data-source-number="${number}"]`) })).filter(item => item.card);
    if (!targets.length) { container.append(document.createTextNode(part.label)); continue; }
    container.append(document.createTextNode('['));
    targets.forEach(({ number, card }, index) => {
      if (index) container.append(document.createTextNode(', '));
      const button = node('button', 'citation', number);
      button.type = 'button';
      button.dataset.sourceNumber = String(number);
      button.setAttribute('aria-label', t('source.show', { number }));
      button.addEventListener('click', () => {
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        card.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'center' });
        card.focus();
        card.classList.add('highlight');
        setTimeout(() => card.classList.remove('highlight'), 1800);
      });
      container.append(button);
    });
    container.append(document.createTextNode(']'));
  }
}
function sourceCell(row) {
  const cell = node('td', 'trace-source');
  cell.append(node('strong', '', row.title || row.chunkId));
  if (row.section) cell.append(node('span', 'trace-section', row.section));
  if (row.excerpt) cell.append(node('span', 'trace-excerpt', passageText(row.excerpt)));
  return cell;
}

function stageTable(stage) {
  const table = node('table', 'trace-table');
  const head = node('tr');
  for (const label of ['#', t('research.source'), stage.unit, ...(stage.key === 'sparse' || stage.key === 'graph' ? [t('research.why')] : [])]) {
    head.append(node('th', '', label));
  }
  table.append(node('thead'));
  table.tHead.append(head);
  const body = node('tbody');
  for (const row of stage.rows) {
    const tr = node('tr');
    tr.append(node('td', 'trace-rank', row.rank), sourceCell(row), node('td', 'trace-score', row.score));
    if (stage.key === 'sparse' || stage.key === 'graph') tr.append(node('td', 'trace-detail', row.detail || '—'));
    body.append(tr);
  }
  table.append(body);
  return table;
}

function renderResearch(result) {
  const data = buildResearchView(result);
  const section = node('section', 'research-view');
  section.append(node('h4', '', t('research.trace')));
  for (const stage of data.stages.filter(item => item.ran)) {
    const details = node('details', 'stage');
    details.append(node('summary', '', `${stage.label} (${stage.rows.length})`));
    details.append(stageTable(stage));
    section.append(details);
  }
  const skipped = data.stages.filter(item => !item.ran).map(item => item.label);
  if (skipped.length) section.append(node('p', 'trace-note', t('research.skipped', { stages: skipped.join(', ') })));

  const selected = node('details', 'stage');
  selected.append(node('summary', '', t('research.context', { count: data.selected.length })));
  const selectedList = node('ol');
  for (const item of data.selected) {
    selectedList.append(node('li', '', `[${item.number}] ${item.title || item.chunk_id}`));
  }
  selected.append(selectedList);
  section.append(selected);

  if (data.dropped.length) {
    const dropped = node('details', 'stage');
    dropped.append(node('summary', '', t('research.dropped', { count: data.dropped.length })));
    const droppedList = node('ol');
    for (const item of data.dropped) droppedList.append(node('li', '', `${item.title || item.chunkId}: ${item.reason}`));
    dropped.append(droppedList);
    section.append(dropped);
  }

  const coverage = data.coverage == null ? t('research.notReturned') : `${Math.round(data.coverage * 100)}%`;
  section.append(node('p', 'trace-note', t('research.coverage', { coverage, prompt: data.promptVersion ?? t('research.notReturned'), model: data.model ?? t('research.notReturned') })));
  const timings = data.timings.map(item => `${item.stage} ${item.seconds}`).join(', ');
  section.append(node('p', 'trace-note', t('research.timings', { timings: timings || t('research.notReturned') })));
  researchResults.set(section, result);
  return section;
}

async function ask(question, mode, topK, research, conversation = $('conversation')) {
  if (conversation.querySelector('.chat-empty')) conversation.replaceChildren();
  conversation.querySelectorAll('.assistant-empty').forEach(item => { item.hidden = true; });
  const turn = node('article', 'turn');
  turn.append(node('h3', 'user-question', question));
  const answer = localized(node('div', 'answer'), 'answer.searching');
  answer.setAttribute('aria-live', 'polite');
  answer.setAttribute('aria-atomic', 'false');
  const sources = node('div', 'source-list');
  turn.append(answer, sources);
  conversation.append(turn);
  conversation.scrollTop = conversation.scrollHeight;
  let partial = '';
  let completed = false;
  const parser = createSSEParser(({ event, data }) => {
    if (event === 'retrieved') { /* The final event supplies the selected source list. */ }
    if (event === 'delta') { partial += data; delete answer.dataset.i18nDynamic; answer.textContent = partial; conversation.scrollTop = conversation.scrollHeight; }
    if (event === 'reset') { partial = ''; localized(answer, 'answer.retrying'); }
    if (event === 'error') throw new Error(`${getLang() === 'fr' ? t('answer.failed') : data.detail || t('answer.failed')} ${t('answer.modeHint')}`);
    if (event === 'final') {
      completed = true;
      answer.classList.toggle('insufficient', Boolean(data.insufficient_evidence));
      sources.replaceChildren(...(data.sources || []).map(sourceCard));
      // The insufficient-evidence flag carries the meaning; the generator's sentinel token is not for readers.
      const text = data.insufficient_evidence ? (data.answer || '').replace(/^\s*INSUFFICIENT_EVIDENCE[:.\s]*/, '') : data.answer;
      delete answer.dataset.i18nDynamic;
      renderAnswer(answer, text || t('answer.insufficient'), sources);
      if (!text) {
        answer.dataset.i18nDynamic = 'answer.insufficient';
        answer.dataset.i18nVars = '{}';
      }
      if (research) turn.append(renderResearch(data));
    }
  });
  try {
    const response = await apiRequest('/api/query/stream', {
      token, method: 'POST', body: { question, mode, top_k: topK, research }, raw: true,
    });
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      parser.push(decoder.decode(value, { stream: true }));
    }
    parser.push(decoder.decode());
    parser.finish();
    if (!completed) throw new Error(t('answer.streamEnded'));
  } catch (error) {
    delete answer.dataset.i18nDynamic;
    answer.textContent = error.message || t('answer.failed');
    answer.classList.add('answer-error');
    if (error.status === 409) answer.append(document.createTextNode(t('answer.shortHint')));
    handleError(error);
  }
}
$('query-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  const question = $('question').value.trim();
  const topK = Number($('top-k').value);
  if (!question || !Number.isInteger(topK) || topK < 1 || topK > 40) { $('top-k').reportValidity(); return; }
  busy = true;
  $('send').disabled = true;
  $('question').value = '';
  await ask(question, $('mode').value, topK, $('research-toggle').checked);
  busy = false;
  $('send').disabled = false;
});
$('question').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    $('query-form').requestSubmit();
  }
});

if (token) apiRequest('/api/auth/me', { token }).then(showWorkspace).catch(() => { showLanding(); $('auth-dialog').showModal(); });
else if (workspacePage) $('auth-dialog').showModal();

// Floating assistant: the same streamed, cited answers, on every page.
const SUGGESTIONS = ['assistant.suggestion.1', 'assistant.suggestion.2', 'assistant.suggestion.3'];
let assistantBusy = false;
function setAssistantSignedIn(signedIn) {
  $('assistant-guest').hidden = signedIn;
  $('assistant-hello').hidden = !signedIn || Boolean($('assistant-log').querySelector('.turn'));
  $('assistant-form').hidden = !signedIn;
}
function openAssistant() {
  $('assistant-panel').hidden = false;
  $('assistant-toggle').setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => $('assistant').classList.add('open'));
  (token ? $('assistant-question') : $('assistant-signin')).focus();
}
function closeAssistant() {
  $('assistant').classList.remove('open');
  $('assistant-toggle').setAttribute('aria-expanded', 'false');
  const panel = $('assistant-panel');
  const finish = () => { if (!$('assistant').classList.contains('open')) panel.hidden = true; };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) finish(); else setTimeout(finish, 160);
  $('assistant-toggle').focus();
}
async function askAssistant(question) {
  if (assistantBusy || !token || !question.trim()) return;
  assistantBusy = true;
  $('assistant-send').disabled = true;
  logos.forEach(logo => logo.setEnergy(1));
  await ask(question.trim(), 'hybrid_rerank', 8, false, $('assistant-log'));
  logos.forEach(logo => logo.setEnergy(0));
  assistantBusy = false;
  $('assistant-send').disabled = false;
}
function renderSuggestions() {
  $('assistant-suggestions').replaceChildren(...SUGGESTIONS.map(key => {
    const button = node('button', 'assistant-suggestion', t(key));
    button.type = 'button';
    button.addEventListener('click', () => askAssistant(t(key)));
    return button;
  }));
}
renderSuggestions();
$('assistant-toggle').addEventListener('click', () => ($('assistant').classList.contains('open') ? closeAssistant() : openAssistant()));
$('assistant-close').addEventListener('click', closeAssistant);
$('assistant-signin').addEventListener('click', () => $('auth-dialog').showModal());
$('assistant-panel').addEventListener('keydown', event => { if (event.key === 'Escape') closeAssistant(); });
$('assistant-form').addEventListener('submit', event => {
  event.preventDefault();
  const question = $('assistant-question').value;
  $('assistant-question').value = '';
  $('assistant-question').style.height = '';
  askAssistant(question);
});
$('assistant-question').addEventListener('input', event => {
  event.target.style.height = '';
  event.target.style.height = `${Math.min(event.target.scrollHeight, 140)}px`;
});
$('assistant-question').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); $('assistant-form').requestSubmit(); }
});
setAssistantSignedIn(Boolean(token));

document.addEventListener('langchange', () => {
  renderAuthMode();
  renderSuggestions();
  if (currentDocuments) renderDocuments(currentDocuments);
  for (const element of document.querySelectorAll('[data-i18n-dynamic]')) {
    element.textContent = t(element.dataset.i18nDynamic, JSON.parse(element.dataset.i18nVars));
  }
  for (const card of document.querySelectorAll('.source-card')) {
    const source = sourceCards.get(card);
    if (!source) continue;
    const candidate = source.candidate || source;
    card.querySelector('h4').textContent = `[${source.number}] ${candidate.title || t('documents.untitled')}`;
    const section = Array.isArray(candidate.section_path) ? candidate.section_path.join(' › ') : candidate.section_path;
    card.querySelector('.source-meta').textContent = [candidate.page != null ? t('source.page', { page: candidate.page }) : null, section || null].filter(Boolean).join(', ');
  }
  for (const button of document.querySelectorAll('.citation[data-source-number]')) {
    button.setAttribute('aria-label', t('source.show', { number: button.dataset.sourceNumber }));
  }
  for (const section of document.querySelectorAll('.research-view')) {
    const result = researchResults.get(section);
    if (result) section.replaceWith(renderResearch(result));
  }
});

import { t } from './i18n.mjs';
import './i18n-workspace.mjs';

// Knowledge-graph explorer: force layout on a 2D canvas, zoom/pan/drag, click an entity for its neighbours and passages.
const TYPE_COLORS = {
  PERSON: '#c2571a',
  ORGANIZATION: '#2b59c3',
  LOCATION: '#2f7d4f',
  EVENT: '#8a4fbf',
  PRODUCT: '#b08a12',
  WORK: '#b4372c',
};
const EXTRA = ['#0f7c8a', '#a0522d', '#7a8a12', '#a8467b', '#3f7f5f', '#946b2d'];
// Known types keep fixed colours; any other type gets a stable colour from its name.
export const typeColor = type => {
  const key = String(type || '').toUpperCase();
  if (TYPE_COLORS[key]) return TYPE_COLORS[key];
  if (!key || key === 'OTHER' || key === 'UNKNOWN') return '#6b7585';
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return EXTRA[hash % EXTRA.length];
};
export const nodeRadius = degree => Math.min(16, 3.5 + Math.sqrt(Math.max(0, degree)) * 1.15);
const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: true };
const lerp = (a, b, t) => a + (b - a) * t;

/** One simulation step (velocity Verlet-like with damping). Exported for tests. */
export function step(nodes, edges, alpha) {
  const count = nodes.length;
  for (let i = 0; i < count; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < count; j++) {
      const b = nodes[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d2 = dx * dx + dy * dy;
      if (d2 < .01) { dx = (i - j) * .01; dy = .01; d2 = dx * dx + dy * dy; }
      if (d2 > 160000) continue;
      const force = -900 * alpha / d2;
      a.vx += dx * force; a.vy += dy * force;
      b.vx -= dx * force; b.vy -= dy * force;
    }
  }
  for (const edge of edges) {
    const a = edge.a;
    const b = edge.b;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.sqrt(dx * dx + dy * dy) || 1;
    const rest = 46 + (a.r + b.r) * 2;
    const force = (distance - rest) / distance * .06 * alpha;
    a.vx += dx * force; a.vy += dy * force;
    b.vx -= dx * force; b.vy -= dy * force;
  }
  for (const node of nodes) {
    node.vx -= node.x * .012 * alpha;
    node.vy -= node.y * .012 * alpha;
    if (node.fixed) { node.vx = 0; node.vy = 0; continue; }
    node.vx *= .6;
    node.vy *= .6;
    node.x += node.vx;
    node.y += node.vy;
  }
}

export function mountGraph(root, { request, onAsk }) {
  const canvas = root.querySelector('canvas');
  const context = canvas.getContext('2d');
  const status = root.querySelector('[data-graph-status]');
  const detail = root.querySelector('[data-graph-detail]');
  const search = root.querySelector('[data-graph-search]');
  const options = root.querySelector('datalist');
  const legend = root.querySelector('[data-graph-legend]');
  let nodes = [];
  let edges = [];
  let byId = new Map();
  let alpha = 0;
  let frame = 0;
  let loaded = false;
  let currentEntity = null;
  let statusMessage = null;
  const setStatus = (key, vars = {}) => { statusMessage = [key, vars]; status.textContent = t(key, vars); };
  const typeLabel = type => {
    const key = `graph.type.${String(type || '').toLowerCase()}`;
    return t(key) === key ? String(type || t('graph.entity')).toLowerCase() : t(key);
  };
  let selected = null;
  let hovered = null;
  let flow = 0;
  let autoFit = false;
  // Bumped on reset (sign-out): responses from an earlier session are discarded, never drawn.
  let generation = 0;
  let ticks = 0;
  const view = { x: 0, y: 0, k: 1 };
  const goal = { x: 0, y: 0, k: 1, active: false };
  let size = { width: 1, height: 1, ratio: 1 };

  const neighbours = node => {
    const set = new Set();
    if (!node) return set;
    for (const edge of edges) {
      if (edge.a === node) set.add(edge.b);
      if (edge.b === node) set.add(edge.a);
    }
    return set;
  };
  let near = new Set();

  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    size = { width: bounds.width, height: bounds.height, ratio };
    canvas.width = Math.max(1, Math.round(bounds.width * ratio));
    canvas.height = Math.max(1, Math.round(bounds.height * ratio));
    draw();
  };
  const toWorld = (x, y) => ({ x: (x - size.width / 2) / view.k - view.x, y: (y - size.height / 2) / view.k - view.y });
  const hit = (x, y) => {
    const point = toWorld(x, y);
    let best = null;
    let bestDistance = Infinity;
    for (const node of nodes) {
      const distance = Math.hypot(node.x - point.x, node.y - point.y);
      if (distance < Math.max(node.r + 4, 9 / view.k) && distance < bestDistance) { best = node; bestDistance = distance; }
    }
    return best;
  };

  function draw() {
    const { width, height, ratio } = size;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    if (!nodes.length) return;
    context.translate(width / 2, height / 2);
    context.scale(view.k, view.k);
    context.translate(view.x, view.y);
    const focus = selected || hovered;
    context.lineCap = 'round';
    for (const edge of edges) {
      const lit = focus && (edge.a === focus || edge.b === focus);
      const fade = focus && !lit ? .25 : 1;
      context.strokeStyle = lit ? 'rgba(43, 89, 195, .7)' : `rgba(120, 128, 140, ${.28 * fade * Math.min(edge.a.alpha, edge.b.alpha)})`;
      context.lineWidth = (lit ? 1.6 : Math.min(3, .6 + edge.weight * .35)) / view.k;
      context.beginPath();
      context.moveTo(edge.a.x, edge.a.y);
      context.lineTo(edge.b.x, edge.b.y);
      context.stroke();
    }
    // Particles travel along the selected entity's relations, in the relation's direction.
    if (selected && !reduced.matches) {
      context.fillStyle = '#2b59c3';
      for (const edge of edges) {
        if (edge.a !== selected && edge.b !== selected) continue;
        for (let p = 0; p < 2; p++) {
          const t = (flow * .45 + p * .5 + edge.offset) % 1;
          context.beginPath();
          context.arc(lerp(edge.a.x, edge.b.x, t), lerp(edge.a.y, edge.b.y, t), 2.1 / view.k, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
    for (const node of nodes) {
      context.globalAlpha = node.alpha;
      const color = typeColor(node.type);
      context.fillStyle = color;
      context.beginPath();
      context.arc(node.x, node.y, node.r, 0, Math.PI * 2);
      context.fill();
      if (node === selected || node === hovered) {
        context.strokeStyle = color;
        context.lineWidth = 2 / view.k;
        context.beginPath();
        context.arc(node.x, node.y, node.r + 4 / view.k + (node === selected ? Math.sin(flow * 3) * 1.2 / view.k : 0), 0, Math.PI * 2);
        context.stroke();
      }
    }
    context.globalAlpha = 1;
    context.font = `${12 / view.k}px system-ui, -apple-system, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'top';
    for (const node of nodes) {
      const show = node === focus || near.has(node) || (!focus && (node.rank < 14 || view.k > 1.7));
      if (!show || node.alpha < .3) continue;
      context.globalAlpha = node.alpha;
      context.lineWidth = 3 / view.k;
      context.strokeStyle = 'rgba(255, 255, 255, .92)';
      context.strokeText(node.name, node.x, node.y + node.r + 3 / view.k);
      context.fillStyle = node === focus ? '#16202c' : '#3d4756';
      context.fillText(node.name, node.x, node.y + node.r + 3 / view.k);
    }
    context.globalAlpha = 1;
  }

  function tick(time) {
    frame = 0;
    if (root.hidden || document.hidden) return;
    flow = time / 1000;
    if (alpha > .002) { step(nodes, edges, alpha); alpha *= .975; }
    // Follow the layout while it settles, until the user moves the view themselves.
    if (autoFit && alpha > .01 && ++ticks % 8 === 0) fit(false);
    const focus = selected || hovered;
    let moving = alpha > .002;
    for (const node of nodes) {
      const target = !focus || node === focus || near.has(node) ? 1 : .16;
      if (Math.abs(node.alpha - target) > .01) { node.alpha = lerp(node.alpha, target, .14); moving = true; } else node.alpha = target;
    }
    if (goal.active) {
      view.x = lerp(view.x, goal.x, .12);
      view.y = lerp(view.y, goal.y, .12);
      view.k = lerp(view.k, goal.k, .12);
      if (Math.abs(view.x - goal.x) + Math.abs(view.y - goal.y) < .5 && Math.abs(view.k - goal.k) < .005) goal.active = false;
      moving = true;
    }
    draw();
    if (moving || (selected && !reduced.matches)) frame = requestAnimationFrame(tick);
  }
  const wake = () => { if (!frame && !root.hidden) frame = requestAnimationFrame(tick); };

  const fit = (manual = true) => {
    if (!nodes.length) return;
    if (manual) autoFit = false;
    const xs = nodes.map(node => node.x);
    const ys = nodes.map(node => node.y);
    const spanX = Math.max(...xs) - Math.min(...xs) + 80;
    const spanY = Math.max(...ys) - Math.min(...ys) + 80;
    Object.assign(goal, {
      x: -(Math.max(...xs) + Math.min(...xs)) / 2,
      y: -(Math.max(...ys) + Math.min(...ys)) / 2,
      k: Math.max(.25, Math.min(2.2, size.width / spanX, size.height / spanY)),
      active: true,
    });
    if (reduced.matches) { Object.assign(view, { x: goal.x, y: goal.y, k: goal.k }); goal.active = false; draw(); }
    wake();
  };
  const takeOver = () => { autoFit = false; };

  const node = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = String(text);
    return element;
  };

  // Centre the entity in the part of the canvas the detail panel leaves visible (beside it, or above a bottom sheet).
  function centreOn(target) {
    const k = Math.max(view.k, 1.25);
    const stage = canvas.getBoundingClientRect();
    const panel = detail.hidden ? null : detail.getBoundingClientRect();
    let dx = 0;
    let dy = 0;
    if (panel?.width) {
      if (panel.top - stage.top > stage.height * .3) dy = -(stage.bottom - panel.top) / 2;
      else dx = -(stage.right - panel.left) / 2;
    }
    Object.assign(goal, { x: dx / k - target.x, y: dy / k - target.y, k, active: true });
    if (reduced.matches) { Object.assign(view, { x: goal.x, y: goal.y, k: goal.k }); goal.active = false; }
  }

  async function select(id) {
    autoFit = false;
    selected = byId.get(id) || null;
    near = neighbours(selected);
    detail.hidden = false;
    currentEntity = null;
    detail.replaceChildren(node('p', 'graph-loading', t('graph.loadingEntity')));
    if (selected) centreOn(selected);
    wake();
    const asked = generation;
    try {
      const entity = await request(`/api/graph/entities/${encodeURIComponent(id)}`);
      if (asked !== generation || !selected || selected.id !== id) return;
      renderDetail(entity);
    } catch (error) {
      if (asked !== generation || !selected || selected.id !== id) return;
      detail.replaceChildren(node('p', 'error', error?.message || t('graph.entityError')));
    }
  }

  function renderDetail(entity) {
    currentEntity = entity;
    const head = node('div', 'graph-detail-head');
    const swatch = node('span', 'graph-swatch');
    swatch.style.background = typeColor(entity.type);
    const title = node('div');
    title.append(node('h3', '', entity.name), node('p', 'graph-type', typeLabel(entity.type)));
    const close = node('button', 'icon-button');
    close.type = 'button';
    close.setAttribute('aria-label', t('graph.closeDetails'));
    close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    close.addEventListener('click', clearSelection);
    head.append(swatch, title, close);
    const parts = [head];
    if (entity.description) parts.push(node('p', 'graph-description', entity.description));
    if (onAsk) {
      const ask = node('button', 'button button-quiet graph-ask', t('graph.askAbout', { name: entity.name }));
      ask.type = 'button';
      ask.addEventListener('click', () => onAsk(t('graph.askQuestion', { name: entity.name })));
      parts.push(ask);
    }
    if (entity.neighbours?.length) {
      parts.push(node('h4', '', t('graph.related', { count: entity.neighbours.length })));
      const list = node('ul', 'graph-relations');
      for (const item of entity.neighbours) {
        const row = node('li');
        const relation = item.relation ? String(item.relation).toLowerCase().replaceAll('_', ' ') : t('graph.relatedTo');
        const button = node('button', 'graph-relation');
        button.type = 'button';
        const dot = node('span', 'graph-swatch');
        dot.style.background = typeColor(item.type);
        const text = node('span');
        text.append(node('span', 'graph-relation-name', item.name),
          node('span', 'graph-relation-type', item.direction === 'in' ? t('graph.relationIncoming', { relation }) : relation));
        button.append(dot, text);
        button.title = item.evidence || '';
        button.addEventListener('click', () => {
          if (!byId.has(item.id) && selected) addNode(item, selected);
          select(item.id);
        });
        row.append(button);
        list.append(row);
      }
      parts.push(list);
    }
    if (entity.passages?.length) {
      parts.push(node('h4', '', t('graph.mentioned', { count: entity.passages.length })));
      for (const passage of entity.passages) {
        const card = node('article', 'graph-passage');
        card.append(node('strong', '', passage.title || passage.doc_id));
        if (passage.section) card.append(node('span', 'graph-passage-section', passage.section));
        card.append(node('p', '', passage.excerpt));
        parts.push(card);
      }
    }
    detail.replaceChildren(...parts);
  }

  function addNode(item, anchor) {
    const added = { id: item.id, name: item.name, type: item.type, degree: 1, mentions: 0, r: nodeRadius(1),
      x: anchor.x + (Math.random() - .5) * 60, y: anchor.y + (Math.random() - .5) * 60, vx: 0, vy: 0, alpha: 0, rank: Infinity };
    nodes.push(added);
    byId.set(added.id, added);
    edges.push({ a: item.direction === 'in' ? added : anchor, b: item.direction === 'in' ? anchor : added, weight: 1, offset: Math.random() });
    alpha = Math.max(alpha, .3);
  }

  function clearSelection() {
    selected = null;
    currentEntity = null;
    near = new Set();
    detail.hidden = true;
    detail.replaceChildren();
    wake();
  }

  async function load() {
    setStatus('graph.loading');
    const asked = generation;
    try {
      const data = await request('/api/graph?limit=150');
      if (asked !== generation) return;
      loaded = true;
      nodes = data.nodes.map((item, index) => {
        const angle = index * 2.399963229728653;
        const radius = 9 * Math.sqrt(index + 1);
        return { ...item, r: nodeRadius(item.degree), x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, vx: 0, vy: 0, alpha: 1, rank: index };
      });
      byId = new Map(nodes.map(item => [item.id, item]));
      edges = data.edges.filter(edge => byId.has(edge.source) && byId.has(edge.target))
        .map(edge => ({ a: byId.get(edge.source), b: byId.get(edge.target), weight: edge.weight || 1, type: edge.type, offset: Math.random() }));
      const { entities, relations, truncated } = data.stats;
      if (nodes.length) setStatus(truncated ? 'graph.summaryTruncated' : 'graph.summary', { shown: nodes.length, entities, relations });
      else setStatus('graph.empty');
      options.replaceChildren(...nodes.map(item => { const option = document.createElement('option'); option.value = item.name; return option; }));
      const types = [...new Set(nodes.map(item => String(item.type || 'OTHER').toUpperCase()))].slice(0, 7);
      legend.replaceChildren(...types.map(type => {
        const item = node('span', 'graph-legend-item');
        item.dataset.type = type;
        const dot = node('span', 'graph-swatch');
        dot.style.background = typeColor(type);
        item.append(dot, document.createTextNode(typeLabel(type)));
        return item;
      }));
      clearSelection();
      Object.assign(view, { x: 0, y: 0, k: 1 });
      if (reduced.matches) { for (let i = 0; i < 300; i++) step(nodes, edges, .9 * .975 ** i); alpha = 0; } else alpha = 1;
      autoFit = true;
      fit(false);
      wake();
    } catch (error) {
      if (asked !== generation) return;
      nodes = []; edges = [];
      draw();
      if (error?.status === 409) setStatus('graph.unconfigured');
      else if (error?.message) { statusMessage = null; status.textContent = error.message; }
      else setStatus('graph.loadError');
      if (error?.status === 401) throw error;
    }
  }

  // Pointer: drag a node to move it, drag the background to pan, click to select, wheel to zoom.
  let drag = null;
  canvas.addEventListener('pointerdown', event => {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const target = hit(x, y);
    drag = { target, x, y, startX: x, startY: y, moved: false, viewX: view.x, viewY: view.y };
    if (target) { target.fixed = true; alpha = Math.max(alpha, .25); }
    goal.active = false;
    takeOver();
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('grabbing');
  });
  canvas.addEventListener('pointermove', event => {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (!drag) {
      const target = hit(x, y);
      if (target !== hovered) { hovered = target; canvas.style.cursor = target ? 'pointer' : 'grab'; wake(); }
      return;
    }
    if (Math.hypot(x - drag.startX, y - drag.startY) > 4) drag.moved = true;
    if (drag.target) {
      const point = toWorld(x, y);
      drag.target.x = point.x;
      drag.target.y = point.y;
      alpha = Math.max(alpha, .2);
    } else {
      view.x = drag.viewX + (x - drag.startX) / view.k;
      view.y = drag.viewY + (y - drag.startY) / view.k;
    }
    wake();
  });
  const release = () => {
    if (!drag) return;
    if (drag.target) drag.target.fixed = false;
    if (!drag.moved) drag.target ? select(drag.target.id) : clearSelection();
    drag = null;
    canvas.classList.remove('grabbing');
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (!drag && hovered) { hovered = null; wake(); } });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const before = toWorld(x, y);
    takeOver();
    view.k = Math.max(.2, Math.min(5, view.k * Math.exp(-event.deltaY * .0015)));
    const after = toWorld(x, y);
    view.x += after.x - before.x;
    view.y += after.y - before.y;
    goal.active = false;
    wake();
  }, { passive: false });

  root.querySelector('[data-graph-fit]').addEventListener('click', () => fit());
  root.querySelector('[data-graph-reload]').addEventListener('click', () => load().catch(() => {}));
  const zoom = factor => { Object.assign(goal, { x: view.x, y: view.y, k: Math.max(.2, Math.min(5, view.k * factor)), active: true }); wake(); };
  root.querySelector('[data-graph-zoom-in]').addEventListener('click', () => zoom(1.35));
  root.querySelector('[data-graph-zoom-out]').addEventListener('click', () => zoom(1 / 1.35));
  search.addEventListener('change', () => {
    const wanted = search.value.trim().toLowerCase();
    const match = nodes.find(item => item.name.toLowerCase() === wanted) || nodes.find(item => item.name.toLowerCase().includes(wanted));
    if (match) select(match.id);
  });
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('langchange', () => {
    if (statusMessage) status.textContent = t(statusMessage[0], statusMessage[1]);
    if (currentEntity && selected) renderDetail(currentEntity);
    else if (detail.querySelector('.graph-loading')) detail.querySelector('.graph-loading').textContent = t('graph.loadingEntity');
    for (const item of legend.querySelectorAll('.graph-legend-item')) {
      const type = item.dataset.type;
      if (type) item.lastChild.textContent = typeLabel(type);
    }
  });

  return {
    show() { resize(); if (!loaded) return load(); wake(); return Promise.resolve(); },
    reset() { generation++; loaded = false; statusMessage = null; currentEntity = null; status.textContent = ''; options.replaceChildren(); legend.replaceChildren(); search.value = ''; nodes = []; edges = []; byId = new Map(); clearSelection(); draw(); },
  };
}

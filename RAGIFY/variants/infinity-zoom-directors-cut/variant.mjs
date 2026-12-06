import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory, example, PATH, QUERY, RADIUS, RERANK, STAGE_COUNT } from '../../js/story.mjs';
import { STEPS, UI } from './copy.mjs';
import { DETAIL } from './detail.mjs';

addStrings(UI);
document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
document.querySelectorAll('[data-logo]').forEach(mountLogo);

/* ---------- Helpers ---------- */

const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const seg = (x, a, b) => ease(clamp01((x - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const SVGNS = 'http://www.w3.org/2000/svg';
const num = (v, lang) => v.toFixed(2).replace('.', lang === 'fr' ? ',' : '.');
const quote = (s, lang) => (lang === 'fr' ? `« ${s} »` : `“${s}”`);
const tagOf = (data, i) => `#${i + 1} · ${data.l.page} ${data.chunks[i].page}`;

/* ---------- One world (world units), landmarks at different depths ---------- */

const DOC_X = [560, 800, 1040];
const VOL = { y: 120, w: 190, h: 250 };
const PAGE = { x: 465, y: 120, w: 190, h: 250 };
// Passages #2 and #3 sit on page 2 of the PDF; the answer's citation [1] leads back to #2.
const PARA = { 1: { x: 474, y: 156, w: 172, h: 50 }, 2: { x: 474, y: 214, w: 172, h: 50 } };
const SENTENCE = [PARA[1].x + PARA[1].w / 2, PARA[1].y + PARA[1].h / 2];
const mapPt = c => ({ x: 380 + (c.x - 150) * 1.6, y: 720 + (c.y - 215) * 1.6 });
const QW = mapPt(QUERY);
const RW = RADIUS * 1.6;
const LEDGER = { x: 40, y: 770, w: 300, row: 56 };
const ENT = [[1020, 770], [1110, 880], [1250, 770], [1050, 1030], [1220, 1140]];
const TRAY = { x: 1400, y: 790, w: 300, h: 46, gap: 58 };
const CHIP_C = [880, 710]; // centre of the world: the answer's citation [1] encloses all of it
const RINGS = [30, 60, 120, 240, 480, 960];

// Camera framing per stage, [cx, cy, w, h] in world units; `card` reserves room for a close-up panel.
const FRAMES = [
  { d: [800, 250, 800, 330], m: [800, 250, 770, 330] },
  { d: [560, 245, 250, 280], m: [560, 245, 240, 280] },
  { d: [800, 440, 780, 330], m: [560, 495, 250, 300] },
  { d: [640, 990, 640, 620], m: [640, 990, 620, 620] },
  { d: [470, 960, 940, 600], m: [190, 935, 330, 470] },
  { d: [870, 975, 880, 600], m: [1120, 960, 380, 480] },
  { d: [600, 930, 520, 440], m: [580, 920, 420, 420], card: true },
  { d: [1130, 960, 1000, 560], m: [1550, 950, 360, 470] },
  { d: [1250, 975, 860, 560], m: [1250, 1000, 420, 500], card: true },
  { d: [1550, 955, 700, 560], m: [1550, 955, 380, 480] },
  { d: [560, 230, 300, 280], m: [560, 215, 230, 210], card: true },
];

/* ---------- Passage poses: one persistent set of twelve objects ---------- */

function endPose(data, i, stage) {
  const c = data.chunks[i];
  const inVol = { x: DOC_X[c.doc] - 60, y: VOL.y + 120, w: 120, h: 12, o: 0, mode: 'card' };
  const m = mapPt(c);
  const dot = { x: m.x - 9, y: m.y - 9, w: 18, h: 18, o: 1, mode: 'dot' };
  const row = (slot, dropped = false, o = dropped ? .38 : 1) => ({ x: TRAY.x + (dropped ? 36 : 0), y: TRAY.y + slot * TRAY.gap, w: TRAY.w, h: TRAY.h, o, mode: 'row' });
  const ri = RERANK.findIndex(([id]) => id === i);
  switch (stage) {
    case 0: return inVol;
    case 1: return PARA[i] ? { ...PARA[i], o: 0, mode: 'card' } : inVol;
    case 2: return { x: DOC_X[c.doc] - 110, y: 410 + c.k * 58, w: 220, h: 48, o: 1, mode: 'card' };
    case 3: case 4: case 5: case 6: return dot;
    case 7: return data.hybrid.includes(i) ? row(data.hybrid.indexOf(i)) : { ...dot, o: .28 };
    case 8: return data.fusion.includes(i) ? row(data.fusion.indexOf(i)) : { ...dot, o: .28 };
    case 9: return ri >= 0 ? row(ri, ri >= data.kept.length) : { ...dot, o: .15 };
    default: return ri >= 0 && ri < data.kept.length ? row(ri) : ri >= 0 ? row(ri, true, 0) : { ...dot, o: 0 };
  }
}

function pose(data, i, stage, k) {
  const a = endPose(data, i, Math.max(0, stage - 1));
  const b = endPose(data, i, stage);
  if (!stage) return b;
  const u = stage === 2 ? seg(k, .08 + i * .025, .62 + i * .025)
    : stage === 7 ? seg(k, .45, .95)
      : stage === 8 ? (i === 6 ? seg(k, .74, 1) : 1)
        : stage === 9 ? seg(k, .2, .8) : seg(k, .05, .85);
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), w: lerp(a.w, b.w, u), h: lerp(a.h, b.h, u), o: lerp(a.o, b.o, u), mode: u > .5 ? b.mode : a.mode };
}

// Opacity of persistent landmarks per stage (eased between neighbouring stages).
const VIS = {
  page: [0, 1, 1, .6, .6, .6, .6, .6, .6, .6, 1],
  map: [0, 0, 0, 1, 1, 1, 1, 1, .8, .5, .4],
  ledger: [0, 0, 0, 0, 1, .55, .8, 1, .6, .4, .35],
  ents: [0, 0, 0, 0, 0, 1, .4, .45, 1, .35, .3],
  prov: [0, 0, 0, 0, 0, 1, 0, 0, .25, 0, 0],
  rel: [0, 0, 0, 0, 0, 1, .3, .3, .9, .25, .2],
  knn: [0, 0, 0, 0, 1, .35, .18, .15, 0, 0, 0],
  query: [0, 0, 0, 0, 0, 0, 1, 1, .45, 0, 0],
  tray: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, .85],
  path: [0, 0, 0, 0, 0, 0, 0, 0, 1, .3, .25],
  vols: [1, .55, 1, .6, .6, .6, .6, .6, .6, .6, .3],
};

/* ---------- Scene ---------- */

function createScene(root, opts) {
  let dom = null;
  let cardH = {};
  let vps = [];

  function build(data) {
    root.innerHTML = '';
    cardH = {};
    const world = document.createElement('div');
    world.className = 'w-world';
    world.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('class', 'w-svg');
    svg.setAttribute('width', '2000');
    svg.setAttribute('height', '1400');
    const mk = (tag, cls, attrs = {}) => { const n = document.createElementNS(SVGNS, tag); n.setAttribute('class', cls); n.setAttribute('vector-effect', 'non-scaling-stroke'); Object.entries(attrs).forEach(([key, v]) => n.setAttribute(key, v)); svg.append(n); return n; };
    RINGS.forEach((r, n) => mk('circle', `w-ring r${n}`, { cx: SENTENCE[0], cy: SENTENCE[1], r }));
    const radius = mk('circle', 'w-radius', { cx: QW.x, cy: QW.y, r: RW });
    const knn = mk('path', 'w-knn');
    const prov = mk('path', 'w-prov');
    const rel = mk('path', 'w-rel');
    const path = mk('path', 'w-path');
    world.append(svg);
    const div = (cls, html = '', r = null) => {
      const n = document.createElement('div');
      n.className = cls;
      n.innerHTML = html;
      if (r) Object.assign(n.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
      world.append(n);
      return n;
    };
    // Shelf and the three volumes.
    div('w-plank', '', { x: 420, y: VOL.y + VOL.h + 2, w: 760, h: 12 });
    const page = div('w-page', `<p class="pg-head"><span>${esc(data.text.docs[0])}</span><span>${esc(data.l.page)} 2</span></p>
      <p class="pg-para" data-para="1">${esc(data.chunks[1].text)}</p><p class="pg-para" data-para="2">${esc(data.chunks[2].text)}</p>
      <i class="pg-line"></i><i class="pg-line"></i><i class="pg-line short"></i><span class="pg-ocr">OCR</span>`, PAGE);
    const scan = div('w-scan', '', { x: PAGE.x + 6, y: PAGE.y, w: PAGE.w - 12, h: 3 });
    const vols = DOC_X.map((x, d) => div(`w-vol vol-${d}`, `<i class="vol-edge"></i><div class="vol-cover"><i class="vol-rule"></i><span class="vol-kind">${esc(data.text.kinds[d])}</span><span class="vol-label"><span class="vol-title">${esc(data.text.docs[d].replace(/\.\w+$/, ''))}</span><span class="vol-imprint">${esc(t(`dc.imprint${d}`))}</span></span></div>${d === 0 ? `<span class="vol-ribbon">${esc(data.l.page)} 2</span>` : ''}`,
      { x: x - VOL.w / 2, y: VOL.y, w: VOL.w, h: VOL.h }));
    // Meaning map, keyword ledger, graph and candidate tray.
    div('w-mapframe', '', { x: 330, y: 690, w: 620, h: 610 });
    const terms = data.text.terms.map(term => term.toLowerCase());
    const ledger = div('w-ledger', data.keywords.map(([term, ids]) => `<p class="lg-row${terms.includes(term) ? ' q' : ''}${term === 'routeone' ? ' ex' : ''}"><b>${esc(term)}</b>${ids.map(id => `<span class="topic-${data.chunks[id].doc}">#${id + 1}</span>`).join('')}</p>`).join(''),
      { x: LEDGER.x, y: LEDGER.y - 20, w: LEDGER.w, h: LEDGER.row * data.keywords.length + 20 });
    const ents = ENT.map(([x, y]) => div('w-ent', '', { x: x - 13, y: y - 13, w: 26, h: 26 }));
    const query = div('w-query', '', { x: QW.x - 14, y: QW.y - 14, w: 28, h: 28 });
    const tray = div('w-tray', '', { x: TRAY.x - 22, y: TRAY.y - 34, w: TRAY.w + 80, h: TRAY.gap * 6 + 40 });
    const cut = div('w-cut', '', { x: TRAY.x - 14, y: TRAY.y + 3 * TRAY.gap - 7, w: TRAY.w + 64, h: 2 });
    const ps = data.chunks.map(c => div(`w-p topic-${c.doc}`, `<b class="p-tab"></b><span class="p-txt">${esc(c.text)}</span><em class="p-badge"></em>`));
    // The answer, at the scale where its citation [1] encloses the whole world.
    let n = 0;
    const giant = div('w-giant', `<p class="g-label">${esc(t('dc.answer'))}</p><p class="g-text">${data.text.answer.map(([part, cite]) => (cite ? `${esc(part)}<span class="g-chip c${cite}" data-chip="${cite}">${cite === 1 ? '<i>1</i>' : cite}</span>` : esc(part))).join('')}</p>`);
    n += 1;
    const overlay = document.createElement('div');
    overlay.className = 'w-overlay';
    const leaders = document.createElementNS(SVGNS, 'svg');
    leaders.setAttribute('class', 'w-leaders');
    leaders.setAttribute('aria-hidden', 'true');
    const leader = document.createElementNS(SVGNS, 'path');
    leaders.append(leader);
    root.append(world, leaders, overlay);
    // Nearest-neighbour links of the meaning index (two per passage).
    const pts = data.chunks.map(mapPt);
    const pairs = new Set();
    pts.forEach((a, i) => pts.map((b, j) => [j, Math.hypot(a.x - b.x, a.y - b.y)]).filter(([j]) => j !== i).sort((u, v) => u[1] - v[1]).slice(0, 2)
      .forEach(([j]) => pairs.add(`${Math.min(i, j)}:${Math.max(i, j)}`)));
    dom = { lang: data.lang, world, svg, radius, knn, prov, rel, path, page, scan, vols, ledger, ents, query, tray, cut, ps, giant, overlay, leaders, leader,
      edges: [...pairs].map(p => p.split(':').map(Number)), stage: -1, items: [], card: null };
    measureGiant();
  }

  function measureGiant() {
    const g = dom.giant;
    g.style.transform = 'none';
    g.style.display = 'block';
    const chip = g.querySelector('[data-chip="1"]');
    const cw = chip.offsetWidth || 30;
    const cx = chip.offsetLeft + cw / 2;
    const cy = chip.offsetTop + chip.offsetHeight / 2;
    const K = 2150 / cw;
    const x = CHIP_C[0] - cx * K;
    const y = CHIP_C[1] - cy * K;
    g.style.transform = `translate(${x}px, ${y}px) scale(${K})`;
    dom.giantRect = [x + g.offsetWidth * K / 2, y + g.offsetHeight * K / 2, g.offsetWidth * K * 1.1, g.offsetHeight * K * 1.3];
    g.style.display = 'none';
  }

  /* Camera */
  const frameFor = (stage, narrow) => FRAMES[stage][narrow ? 'm' : 'd'];
  const camFor = (r, lens) => ({ x: r[0], y: r[1], s: Math.min(lens.w / r[2], lens.h / r[3]), vx: lens.x + lens.w / 2, vy: lens.y + lens.h / 2 });
  // Zoom path: the centre moves in step with the change of view width, so a deep zoom keeps its target on screen.
  const mix = (a, b, u) => {
    const w0 = 1 / a.s, w1 = 1 / b.s;
    const w = Math.exp(lerp(Math.log(w0), Math.log(w1), u));
    const f = Math.abs(w0 - w1) > 1e-9 ? (w0 - w) / (w0 - w1) : u;
    return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), s: 1 / w, vx: lerp(a.vx, b.vx, u), vy: lerp(a.vy, b.vy, u) };
  };
  const camEnd = stage => camFor(frameFor(stage, vps[stage].narrow), vps[stage].lens);
  function keys(stage, data) {
    const from = camEnd(Math.max(0, stage - 1));
    const end = camEnd(stage);
    const lens = vps[stage].lens;
    if (stage === 8) {
      const start = [TRAY.x + TRAY.w / 2, TRAY.y + TRAY.h / 2];
      const pts = PATH.map((nd, i) => (i === 0 ? start : nd.entity != null ? ENT[nd.entity] : (() => { const m = mapPt(data.chunks[nd.chunk]); return [m.x, m.y]; })()));
      const box = vps[stage].narrow ? [300, 300] : [460, 380];
      const ks = [from, ...pts.map(([x, y]) => camFor([x, y, ...box], lens)), end];
      return ks.map((cam, i) => ({ cam, t: i / (ks.length - 1) }));
    }
    if (stage === 10) {
      const wide = camFor(dom.giantRect, vps[stage].full);
      // Out to the answer, a beat to read it, then down through citation [1]; finished before the step's scroll end.
      return [{ cam: from, t: 0 }, { cam: wide, t: .28 }, { cam: wide, t: .38 }, { cam: end, t: .76 }, { cam: end, t: 1 }];
    }
    return [{ cam: from, t: 0 }, { cam: end, t: 1 }];
  }
  function camera(stage, k, data) {
    if (opts.fixed) return camEnd(stage);
    const ks = keys(stage, data);
    let i = 0;
    while (i < ks.length - 2 && k > ks[i + 1].t) i += 1;
    const a = ks[i], b = ks[i + 1];
    return mix(a.cam, b.cam, ease(clamp01((k - a.t) / Math.max(1e-6, b.t - a.t))));
  }

  /* Overlay: labels anchored to world points and close-up panels, always at reading size */
  function itemsFor(data, stage, narrow) {
    const L = [];
    const lab = (html, at, o = {}) => L.push({ html, at, dx: 0, dy: 0, align: 'c', ...o });
    const card = (html, anchor, cls = '') => L.push({ card: true, html: `<div class="cc ${cls}">${html}</div>`, anchor });
    const lang = data.lang;
    if (stage === 0) DOC_X.forEach((x, d) => lab(esc(data.text.docs[d]), [x, VOL.y + VOL.h + 16], { dy: 14 + (narrow && d === 1 ? 26 : 0), cls: 'l-doc' }));
    if (stage === 0 && opts.hero) lab(esc(t('dc.heroNote')), [PAGE.x, VOL.y], { dy: -22, align: 'l', cls: 'l-note' });
    if (stage === 1) lab(esc(t('dc.scanned')), [PAGE.x + PAGE.w / 2, PAGE.y + PAGE.h], { dy: 18, cls: 'l-note' });
    if (stage === 2) {
      if (!narrow) DOC_X.forEach((x, d) => lab(esc(data.text.docs[d]), [x, 396], { cls: 'l-doc' }));
    }
    if (stage === 3) {
      data.clusters.forEach((cl, n) => {
        const m = cl.members.map(i => mapPt(data.chunks[i]));
        lab(esc(cl.name), [m.reduce((s, p) => s + p.x, 0) / m.length, Math.min(...m.map(p => p.y))], { dy: -26, cls: `l-topic topic-${n}` });
      });
      const p = mapPt(data.chunks[1]);
      lab(esc(t('dc.vector')), [p.x, p.y], narrow ? { dy: 34, cls: 'l-mono' } : { dx: 20, align: 'l', cls: 'l-mono' });
    }
    if (stage === 4) {
      lab(esc(t('dc.meaningIndex')), [640, 700], { dy: -14, cls: 'l-head' });
      lab(esc(t('dc.keywordIndex')), [LEDGER.x, LEDGER.y - 20], { dy: -14, align: 'l', cls: 'l-head' });
    }
    if (stage === 5) {
      data.entities.forEach((e, i) => lab(esc(e.name), ENT[i], { dy: 28, cls: 'l-ent' }));
      if (!narrow) data.relations.forEach(([a, b, r]) => lab(esc(r), [(ENT[a][0] + ENT[b][0]) / 2, (ENT[a][1] + ENT[b][1]) / 2], { cls: 'l-rel' }));
    }
    if (stage === 6) {
      let q = esc(data.text.question);
      data.text.terms.forEach(term => { q = q.replace(new RegExp(`(${term})`, 'i'), '<u>$1</u>'); });
      card(`<p class="cc-tag">${esc(t('dc.question'))}</p><p class="cc-text">${q}</p><p class="cc-note">→ ${esc(t('dc.toMap'))}</p>`, { q: 1 });
    }
    if (stage === 7) {
      lab(esc(t('dc.merged')), [TRAY.x, TRAY.y - 18], { dy: -10, align: 'l', cls: 'l-head' });
    }
    if (stage === 8) {
      PATH.filter(nd => nd.entity != null).forEach(nd => lab(esc(data.entities[nd.entity].name), ENT[nd.entity], { dy: 28, cls: 'l-ent' }));
      card(`<p class="cc-tag">${esc(tagOf(data, 6))} · ${esc(data.text.docs[1])}</p><p class="cc-text">${esc(data.chunks[6].text)}</p><p class="cc-note graph">${esc(t('dc.notFound'))}</p>`, { p: 6 }, 'graph');
    }
    if (stage === 9) {
      lab(esc(t('dc.scores')), [TRAY.x, TRAY.y - 18], { dy: -10, align: 'l', cls: 'l-head' });
      lab(esc(t('dc.kept')), [TRAY.x + TRAY.w, TRAY.y + TRAY.gap + TRAY.h / 2], { dx: 14, align: 'l', cls: 'l-kept' });
      lab(esc(t('dc.dropped')), [TRAY.x + TRAY.w + 36, TRAY.y + 4 * TRAY.gap + TRAY.h / 2], { dx: 14, align: 'l', cls: 'l-drop' });
      if (!narrow) lab(esc(t('dc.cut')), [TRAY.x - 14, TRAY.y + 3 * TRAY.gap - 6], { dy: -2, align: 'r', dx: -10, cls: 'l-cut' });
    }
    if (stage === 10) {
      const answer = data.text.answer.map(([part, cite]) => (cite ? `<span class="as">${esc(part)}<sup class="cite c${cite}">${cite}</sup></span>` : esc(part))).join('');
      const srcs = data.kept.map((id, k) => `<li><sup class="cite c${k + 1}">${k + 1}</sup><span>${esc(tagOf(data, id))} · ${esc(data.text.docs[data.chunks[id].doc])}</span></li>`).join('');
      card(`<p class="cc-tag">${esc(t('dc.answer'))}</p><p class="cc-answer">${answer}</p><ol class="cc-srcs">${srcs}</ol>`, { s: 1 }, 'answer');
      lab(esc(t('dc.cite1')), narrow ? [PARA[1].x, PARA[1].y] : [PAGE.x, PAGE.y], { dy: narrow ? -10 : -18, align: 'l', cls: 'l-cite' });
    }
    void lang;
    return L;
  }

  function placeOverlay(data, stage) {
    dom.overlay.innerHTML = '';
    const narrow = vps[stage].narrow;
    dom.card = null;
    dom.items = itemsFor(data, stage, narrow).map(item => {
      const n = document.createElement('div');
      n.className = item.card ? 'ov-card' : `ov-l ${item.cls || ''}`;
      n.innerHTML = item.html;
      dom.overlay.append(n);
      return { ...item, el: n };
    });
    const card = dom.items.find(item => item.card);
    if (card) {
      let box = vps[stage].card;
      card.el.style.width = `${box.w}px`;
      if (narrow) {
        cardH[stage] = card.el.offsetHeight;
        vps[stage] = opts.layout(stage, cardH[stage]);
        box = vps[stage].card;
      }
      const h = card.el.offsetHeight;
      card.el.style.transform = `translate(${box.x}px, ${box.y + (narrow ? 0 : Math.max(0, (box.h - h) / 2))}px)`;
      dom.card = card;
    }
    dom.items.forEach(item => { item.w = item.el.offsetWidth; item.h = item.el.offsetHeight; });
  }

  function setStageClasses(data, stage) {
    data.chunks.forEach((c, i) => {
      const el = dom.ps[i];
      const ri = RERANK.findIndex(([id]) => id === i);
      const cls = [`w-p topic-${c.doc}`];
      let badge = '';
      if (stage === 2 && i === 1) cls.push('focus');
      if (stage === 7) {
        const m = data.dense.includes(i), w = data.sparseRank.includes(i);
        if (m) cls.push('lit-m');
        if (w) cls.push('lit-w');
        if (data.hybrid.includes(i)) badge = `${m ? t('dc.meaning') : ''}${m && w ? ' + ' : ''}${w ? t('dc.keywords') : ''}`;
      }
      if (stage === 8 && i === 6) { cls.push('graph'); badge = t('dc.viaGraph'); }
      if (stage >= 9 && ri >= 0) {
        cls.push(ri < data.kept.length ? 'kept' : 'dropped');
        badge = num(RERANK[ri][1], data.lang);
      }
      if (stage === 10 && ri >= 0 && ri < data.kept.length) badge = `[${ri + 1}]`;
      el.className = cls.join(' ');
      el.querySelector('.p-tab').textContent = stage >= 7 ? `${tagOf(data, i)} · ${data.text.docs[c.doc].replace(/\.\w+$/, '')}` : tagOf(data, i);
      el.querySelector('.p-badge').textContent = badge;
    });
    dom.page.querySelector('[data-para="1"]').classList.toggle('mark', stage === 10 || stage === 2);
    dom.page.querySelector('[data-para="1"]').classList.toggle('strong', stage === 10);
    dom.ledger.classList.toggle('search', stage === 7);
    dom.ledger.classList.toggle('example', stage === 4);
    dom.ents.forEach((el, i) => el.classList.toggle('onpath', stage === 8 && PATH.some(nd => nd.entity === i)));
    dom.world.dataset.stage = String(stage);
  }

  function render({ stage, local, data, reduced }) {
    if (!dom || dom.lang !== data.lang) build(data);
    if (dom.stage !== stage) {
      vps = Array.from({ length: STAGE_COUNT + 1 }, (_, s) => opts.layout(s, cardH[s]));
      dom.stage = stage;
      setStageClasses(data, stage);
      placeOverlay(data, stage);
      if (opts.mask) {
        // Nothing of the world shows beside or under the captions; the lens starts where the text ends.
        const f = vps[stage].full;
        root.style.maskImage = vps[stage].narrow ? `linear-gradient(180deg, transparent ${f.y - 14}px, #000 ${f.y + 4}px)`
          : `linear-gradient(90deg, transparent ${f.x - 44}px, #000 ${f.x - 6}px), linear-gradient(180deg, transparent ${f.y - 4}px, #000 ${f.y + 18}px)`;
        root.style.maskComposite = 'intersect';
        root.style.webkitMaskComposite = 'source-in';
      }
    }
    const k = reduced || opts.fixed ? 1 : clamp01(local);
    const cam = camera(stage, k, data);
    dom.cam = cam;
    dom.world.style.transform = `translate(${(cam.vx - cam.x * cam.s).toFixed(2)}px, ${(cam.vy - cam.y * cam.s).toFixed(2)}px) scale(${cam.s.toFixed(5)})`;
    const P = (x, y) => [cam.vx + (x - cam.x) * cam.s, cam.vy + (y - cam.y) * cam.s];
    const prev = Math.max(0, stage - 1);
    const e = ease(k);
    const vis = key => lerp(VIS[key][prev], VIS[key][stage], stage ? e : 1);

    // Landmarks
    const open = stage >= 2 ? 1 : stage === 1 ? seg(k, 0, .45) : 0;
    dom.vols.forEach((el, d) => {
      el.style.opacity = d === 0 ? Math.max(vis('vols'), stage === 10 ? 1 : 0) : vis('vols');
      el.style.setProperty('--open', d === 0 ? open : 0);
    });
    dom.page.style.opacity = stage === 1 ? seg(k, .15, .5) : vis('page');
    dom.page.classList.toggle('read', stage > 1 || (stage === 1 && k > .55));
    const scanK = stage === 1 ? clamp01((k - .3) / .55) : 0;
    dom.scan.style.transform = `translateY(${(PAGE.h * scanK).toFixed(1)}px)`;
    dom.scan.style.opacity = stage === 1 && !reduced ? Math.sin(Math.PI * scanK) : 0;
    dom.world.querySelector('.w-mapframe').style.opacity = vis('map');
    dom.ledger.style.opacity = vis('ledger');
    const eo = vis('ents');
    dom.ents.forEach(el => { el.style.opacity = eo; });
    dom.query.style.opacity = vis('query');
    dom.tray.style.opacity = vis('tray');
    dom.cut.style.opacity = stage === 9 ? seg(k, .55, .9) : stage === 10 ? .6 : 0;
    dom.radius.style.opacity = stage === 7 ? 1 : stage === 8 ? .3 : 0;
    dom.radius.setAttribute('r', (RW * (stage === 7 ? seg(k, 0, .4) : 1)).toFixed(1));

    // Passages
    const pos = data.chunks.map((_, i) => {
      const r = pose(data, i, stage, k);
      const el = dom.ps[i];
      Object.assign(el.style, { transform: `translate(${r.x.toFixed(2)}px, ${r.y.toFixed(2)}px)`, width: `${r.w.toFixed(2)}px`, height: `${r.h.toFixed(2)}px`, opacity: r.o.toFixed(3) });
      if (el.dataset.mode !== r.mode) el.dataset.mode = r.mode;
      return r;
    });
    const mid = i => [pos[i].x + pos[i].w / 2, pos[i].y + pos[i].h / 2];

    // World lines (non-scaling strokes, drawn in world units)
    const line = pts => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
    dom.knn.setAttribute('d', dom.edges.map(([a, b]) => line([mid(a), mid(b)])).join(''));
    dom.knn.style.opacity = vis('knn');
    dom.prov.setAttribute('d', data.entities.flatMap((en, i) => en.from.map(c => line([ENT[i], mid(c)]))).join(''));
    dom.prov.style.opacity = vis('prov');
    dom.rel.setAttribute('d', data.relations.map(([a, b]) => line([ENT[a], ENT[b]])).join(''));
    dom.rel.style.opacity = vis('rel');
    const pathPts = PATH.map((nd, i) => (i === 0 ? [TRAY.x + 10, TRAY.y + TRAY.h / 2] : nd.entity != null ? ENT[nd.entity] : mid(nd.chunk)));
    const keysN = pathPts.length - 1;
    const pk = stage === 8 ? clamp01(k / .8) * keysN : keysN;
    const drawn = pathPts.slice(0, Math.floor(pk) + 1);
    if (pk < keysN) { const j = Math.floor(pk), f = pk - j; drawn.push([lerp(pathPts[j][0], pathPts[j + 1][0], f), lerp(pathPts[j][1], pathPts[j + 1][1], f)]); }
    dom.path.setAttribute('d', line(drawn));
    dom.path.style.opacity = vis('path');

    // The answer at world scale: visible only while the camera is far enough out to read it.
    const go = stage === 10 && !reduced ? 1 - clamp01((cam.s - .03) / .06) : 0;
    dom.giant.style.display = go > 0 ? 'block' : 'none';
    dom.giant.style.opacity = go.toFixed(3);

    // Overlay: fades in once the camera has settled, so moving text never drifts while you read it.
    const lo = reduced || opts.fixed || stage === 0 ? 1 : stage === 10 ? seg(k, .76, .86) : seg(k, .78, .98);
    let leadD = '';
    dom.items.forEach(item => {
      if (item.card) {
        item.el.style.opacity = lo;
        const a = item.anchor.q ? P(QW.x, QW.y) : item.anchor.s ? P(...SENTENCE) : P(...mid(item.anchor.p));
        const r = item.el.getBoundingClientRect(), base = root.getBoundingClientRect();
        const narrow = vps[stage].narrow;
        const tx = narrow ? r.left - base.left + r.width / 2 : r.left - base.left;
        const ty = narrow ? r.top - base.top : r.top - base.top + Math.min(r.height / 2, 60);
        if (lo > 0) leadD = `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}`;
        return;
      }
      const [x, y] = P(...item.at);
      const left = x + item.dx - (item.align === 'l' ? 0 : item.align === 'r' ? item.w : item.w / 2);
      const W = root.clientWidth;
      const cl = Math.max(6, Math.min(W - item.w - 6, left));
      item.el.style.transform = `translate(${cl.toFixed(1)}px, ${(y + item.dy - item.h / 2).toFixed(1)}px)`;
      item.el.style.opacity = lo;
    });
    dom.leader.setAttribute('d', leadD);
    dom.leaders.style.opacity = lo;
  }

  return { render, reset: () => { if (dom) { dom.stage = -1; measureGiant(); } } };
}

/* ---------- How it works: layout of the lens beside the captions ---------- */

const stageEl = document.querySelector('#story-stage');
const pin = stageEl.closest('.hero-pin');
const capCol = pin.querySelector('.caption-col');

function storyLayout(stage, measuredCardH) {
  const R = stageEl.getBoundingClientRect();
  const narrow = R.width < 860;
  const presenting = document.body.classList.contains('presenting');
  const steps = pin.querySelector('.steps').getBoundingClientRect();
  const col = capCol.getBoundingClientRect();
  const bar = presenting ? (narrow ? 66 : 80) : 0;
  let full;
  if (!narrow) {
    const x = col.right - R.left + 28;
    const y = steps.bottom - R.top + 14;
    full = { x, y, w: R.width - x - 28, h: R.height - y - 22 - bar };
  } else {
    const y = col.bottom - R.top + 6;
    full = { x: 10, y, w: R.width - 20, h: R.height - y - 8 - bar };
  }
  full.h = Math.max(150, full.h);
  const lens = { ...full };
  let card = null;
  if (FRAMES[stage].card) {
    if (!narrow) {
      const cw = Math.min(400, Math.max(290, full.w * .4));
      lens.w = full.w - cw - 24;
      card = { x: lens.x + lens.w + 24, y: full.y, w: cw, h: full.h };
    } else {
      const h = Math.min(full.h * .6, measuredCardH || full.h * .45);
      card = { x: full.x, y: full.y + full.h - h, w: full.w, h };
      lens.h = full.h - h - 8;
    }
  }
  return { full, lens, card, narrow };
}

const scene = createScene(stageEl, { layout: storyLayout, mask: true });

/* ---------- Captions, walkthrough and the Go deeper layer ---------- */

function fill(text, data) {
  const lang = data.lang;
  return text
    .replace('{p2}', `${tagOf(data, 1)} · ${data.text.docs[0]}: ${quote(data.chunks[1].text, lang)}`)
    .replace('{scores}', RERANK.map(([id, s]) => `#${id + 1} ${num(s, lang)}`).join(', '));
}
function ioList(step) {
  if (!step.io) return '';
  const [i, d, o, w] = step.io;
  return `<dl class="cap-io"><div><dt>${esc(t('dc.in'))}</dt><dd>${esc(i)}</dd></div><div><dt>${esc(t('dc.does'))}</dt><dd>${esc(d)}</dd></div><div><dt>${esc(t('dc.out'))}</dt><dd>${esc(o)}</dd></div><div><dt>${esc(t('dc.why'))}</dt><dd>${esc(w)}</dd></div></dl>`;
}
function list(tag, cls, head, items) {
  if (!items || !items.length) return '';
  return `<div class="${cls}"><p class="cap-sub">${esc(t(head))}</p><${tag}>${items.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}></div>`;
}
function renderCopy() {
  const lang = getLang();
  const data = example(lang);
  const steps = STEPS[lang] || STEPS.en;
  const detail = DETAIL[lang] || DETAIL.en;
  const wide = matchMedia('(min-width: 860px)').matches;
  pin.querySelectorAll('.captions article').forEach(article => {
    const s = steps[Number(article.dataset.step)];
    const d = detail[Number(article.dataset.step) - 1] || {};
    article.innerHTML = `<p class="cap-kicker">${esc(s.kicker)}</p><h2>${esc(s.title)}</h2><p class="cap-body">${esc(s.body)}</p>
      <p class="cap-example"><span>${esc(t('dc.example'))}</span>${esc(fill(s.example, data))}</p>${list('ol', 'cap-how', 'dc.how', d.how)}${ioList(s)}
      <div class="cap-deeper"><p class="cap-deeper-h">${esc(t('dc.deeper'))}</p><p>${esc(fill(s.deeper, data))}</p>${list('ul', 'cap-list', 'dc.demo', d.demo)}${list('ul', 'cap-list', 'dc.real', d.real)}${list('ul', 'cap-list', 'dc.limits', d.limits)}</div>`;
  });
  pin.querySelectorAll('.steps [data-step]').forEach(b => b.setAttribute('aria-label', steps[Number(b.dataset.step)].title));
  document.querySelector('[data-walk]').innerHTML = steps.slice(1).map((s, i) => `<li class="walk-step"><p class="cap-kicker">${esc(s.kicker)}</p><h3>${esc(s.title)}</h3>
    <p class="walk-body">${esc(s.body)}</p>${list('ol', 'cap-how', 'dc.how', detail[i].how)}${ioList(s)}<p class="cap-example"><span>${esc(t('dc.example'))}</span>${esc(fill(s.example, data))}</p>
    ${list('ul', 'cap-list walk-demo', 'dc.demo', detail[i].demo)}<div class="walk-pair">${list('ul', 'cap-list', 'dc.real', detail[i].real)}${list('ul', 'cap-list', 'dc.limits', detail[i].limits)}</div>
    <details${wide ? ' open' : ''}><summary>${esc(t('dc.tech'))}</summary><p>${esc(fill(s.deeper, data))}</p></details></li>`).join('');
  syncToggle();
  document.title = `RAGIFY — ${t('hero.title')}`;
}

const toggle = pin.querySelector('[data-deeper]');
function syncToggle() {
  const on = pin.classList.contains('deep');
  toggle.setAttribute('aria-pressed', String(on));
  const narrow = stageEl.getBoundingClientRect().width < 860;
  toggle.querySelector('[data-deeper-label]').textContent = document.body.classList.contains('presenting') ? t('dc.notes') : narrow ? t('dc.more') : t('dc.deeper');
  toggle.title = t('dc.deeperHint');
}
function setDeep(on) {
  pin.classList.toggle('deep', on);
  syncToggle();
  scene.reset();
}
toggle.addEventListener('click', () => setDeep(!pin.classList.contains('deep')));
document.addEventListener('keydown', event => {
  if (!document.body.classList.contains('presenting') || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'n' || event.key === 'N') { setDeep(!pin.classList.contains('deep')); event.preventDefault(); }
});
new MutationObserver(() => { syncToggle(); scene.reset(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

renderCopy();
document.addEventListener('langchange', () => { renderCopy(); scene.reset(); });

initStory(stageEl, {
  render: state => scene.render(state),
  resize: () => scene.reset(),
});

/* ---------- Hero: the same world, framed on the shelf ---------- */

const heroEl = document.querySelector('#hero-world');
if (heroEl) {
  const heroScene = createScene(heroEl, {
    fixed: true,
    hero: true,
    layout: () => { const r = heroEl.getBoundingClientRect(); return { full: { x: 0, y: 0, w: r.width, h: r.height }, lens: { x: 16, y: 10, w: r.width - 32, h: r.height - 64 }, card: null, narrow: r.width < 520 }; },
  });
  const paintHero = () => { heroScene.reset(); const lang = getLang(); heroScene.render({ stage: 0, local: 1, data: example(lang), reduced: true }); };
  new ResizeObserver(paintHero).observe(heroEl);
  document.addEventListener('langchange', paintHero);
  paintHero();
}

if (STAGE_COUNT !== 10 || RERANK.length !== example('en').fusion.length) throw new Error('Story example and Director’s Cut renderer disagree');

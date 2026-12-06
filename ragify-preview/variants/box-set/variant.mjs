import { initStory, example, GRAPH, PATH, RERANK, STAGE_COUNT } from '../../js/story.mjs';
import { addStrings, applyI18n, getLang, mountLangSwitch, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';

addStrings({
  en: {
    'box.eyebrow': 'RAGIFY / ARCHIVE 01', 'box.hero.tab': 'EVIDENCE / FILED',
    'box.present.label': 'CASE FILE / PRESENTATION', 'box.modes.eyebrow': 'SEARCH / THE DRAWERS',
    'box.case': 'Case file', 'box.inside': 'Inside the case',
    'box.score': 'The example’s reranker scores', 'box.answer': 'Answer sheet', 'box.passages': 'passages',
  },
  fr: {
    'box.eyebrow': 'RAGIFY / ARCHIVE 01', 'box.hero.tab': 'PREUVES / CLASSÉES',
    'box.present.label': 'DOSSIER / PRÉSENTATION', 'box.modes.eyebrow': 'RECHERCHE / LES TIROIRS',
    'box.case': 'Dossier', 'box.inside': 'Dans le coffret',
    'box.score': 'Scores de reclassement de l’exemple', 'box.answer': 'Feuille de réponse', 'box.passages': 'passages',
  },
});

/* ---------- How it works: an archival case on the green field ----------
   One persistent set of objects (case, lid, three volumes, 12 numbered inserts, 24 index tabs, entity tags,
   question card, tray, answer sheet). Each object has a finished state per stage; T = stage + local moves it
   from the previous stage's state to this one, so scrolling scrubs both ways and Present plays on its clock. */

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
const smooth = x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const tag = i => `#${i + 1}`;

const DEF = { x: 0, y: 0, o: 1, s: 1, r: 0, open: 0, hl: 0, score: 0, top: 0, lab: 0, doc: 1, topic: 0, ocr: 0, lid: 0, terms: 0, draw: 0 };
const VARS = ['hl', 'score', 'lab', 'doc', 'topic', 'ocr', 'terms'];

// Finished state per stage (0..10), optional mid-step keys {stage: [[fraction, state], ...]}.
export function track(states, phases = {}) {
  const N = o => ({ ...DEF, ...o });
  const keys = [[0, N(states[0])]];
  for (let s = 1; s <= STAGE_COUNT; s++) {
    keys.push([s + .05, N(states[s - 1])]);
    (phases[s] || []).forEach(([f, o]) => keys.push([s + .05 + .8 * f, N(o)]));
    keys.push([s + .85, N(states[s])]);
  }
  return T => {
    if (T <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (T < keys[i][0]) {
        const [t0, a] = keys[i - 1];
        const [t1, b] = keys[i];
        const k = smooth((T - t0) / (t1 - t0));
        const v = {};
        for (const p in DEF) v[p] = a[p] + (b[p] - a[p]) * k;
        return v;
      }
    }
    return keys[keys.length - 1][1];
  };
}
const per = fn => Array.from({ length: STAGE_COUNT + 1 }, (_, s) => fn(s));

/* Two worlds in design units: wide (desktop, Present) and tall (phones). */
function geometry(kind) {
  if (kind === 'wide') {
    const g = { kind, W: 1000, H: 780, cw: 600, ch: 340, lip: 56, vw: 170, vh: 230, sw: 160, sh: 46, strip: 32, bw: 310, bh: 150, tw: 30, th: 30, tagW: 160, tagH: 46 };
    g.q = { x: 30, y: 14, w: 600, h: 86 };
    g.caseAt = s => (s <= 1 ? { x: 200, y: 220 } : { x: 30, y: 112 });
    g.vol = (n, c) => ({ x: c.x + 20 + n * 190, y: c.y + 24 });
    g.home = (n, k, c) => ({ x: c.x + 25 + n * 190, y: c.y + 120 + k * 32 });
    g.row2 = (n, k) => ({ x: 50 + n * 190, y: 476 + k * 52 });
    g.open2 = { x: 660, y: 112 };
    g.drawer = d => ({ x: 30 + d * 480, y: 474, w: 460, h: 130 });
    g.tab = (d, i) => ({ x: 46 + d * 480 + i * 36, y: 478 });
    g.front = 34;
    g.tags = [[668, 124], [750, 214], [832, 124], [668, 304], [832, 384]];
    g.panel = null;
    g.tray = { x: 652, y: 112, w: 326, h: 344 };
    g.trayRow = r => ({ x: 664, y: 150 + r * 50 });
    g.clause = { x: 660, y: 616 };
    g.sheet = { x: 30, y: 112, w: 940, h: 656 };
    g.sheetRow = r => ({ tx: 24, ty: 58 + r * 200, tw: 560, x: 630, y: 112 + 58 + r * 200 });
    g.notes = { 2: [660, 272, 310], 3: [660, 112, 310], 6: [660, 30, 320], 7: [30, 622, 600], 8: [30, 622, 600] };
    g.path = [[229, 280], [236, 280], [236, 124], [645, 124], [645, 237], [750, 237], 1, 3, 4, [898, 430], [898, 616]];
    return g;
  }
  const g = { kind, W: 380, H: 680, cw: 360, ch: 250, lip: 40, vw: 112, vh: 170, sw: 108, sh: 34, strip: 28, bw: 360, bh: 120, tw: 26, th: 28, tagW: 140, tagH: 42 };
  g.q = { x: 10, y: 4, w: 360, h: 86 };
  g.caseAt = s => (s <= 1 ? { x: 10, y: 200 } : { x: 10, y: 96 });
  g.vol = (n, c) => ({ x: c.x + 4 + n * 118, y: c.y + 18 });
  g.home = (n, k, c) => ({ x: c.x + 6 + n * 118, y: c.y + 92 + k * 28 });
  g.row2 = (n, k) => ({ x: 8 + n * 124, y: 356 + k * 38 });
  g.open2 = { x: 10, y: 516 };
  g.drawer = d => ({ x: 10, y: 352 + d * 98, w: 360, h: 94 });
  g.tab = (d, i) => ({ x: 22 + i * 28, y: 355 + d * 98 });
  g.front = 31;
  g.tags = [[14, 362], [124, 440], [234, 362], [14, 518], [234, 596]];
  g.panel = { x: 6, y: 352, w: 368, h: 304 };
  g.tray = { x: 6, y: 352, w: 368, h: 304 };
  g.trayRow = r => ({ x: 18, y: 392 + r * 40 });
  g.clause = { x: 10, y: 100 };
  g.sheet = { x: 6, y: 96, w: 368, h: 580 };
  g.sheetRow = r => ({ tx: 12, ty: 44 + r * 180, tw: 344, x: 10, y: 96 + 44 + r * 180 + 56 });
  g.notes = { 2: [10, 642, 360], 3: [10, 360, 360], 6: [10, 552, 360], 7: [10, 552, 360], 8: [10, 644, 360] };
  g.path = [[16, 230], [4, 230], [4, 461], [124, 461], 1, 3, 4, [374, 617], [377, 617], [377, 160], [370, 160]];
  return g;
}

function createScene(host) {
  let G = null, built = '', bounds = null, lastT = NaN, world = null, items = [];

  function build(data) {
    const g = G;
    const C = data.chunks;
    const fusion = data.fusion;
    const rankOf = new Map(RERANK.map(([i], r) => [i, r]));
    const scoreOf = new Map(RERANK.map(([i, s]) => [i, s]));
    const kept = data.kept;
    const hybrid = new Set(data.hybrid);
    const graphId = GRAPH[0];
    const pathEntities = PATH.filter(p => p.entity != null).map(p => p.entity);
    const startChunk = PATH[0].chunk;
    host.innerHTML = '';
    world = document.createElement('div');
    world.className = `bx-world bx-${g.kind}`;
    world.style.width = `${g.W}px`;
    world.style.height = `${g.H}px`;
    host.append(world);
    items = [];
    const add = (html, cls, z, states, phases, extra) => {
      const el = document.createElement('div');
      el.className = cls;
      el.innerHTML = html;
      el.style.zIndex = z;
      world.append(el);
      const item = { el, at: track(states, phases), z, extra };
      items.push(item);
      return item;
    };
    const box = (w, h) => `width:${w}px;height:${h}px`;
    const caseAt = g.caseAt;

    // Case body, front lip and the hinged lid.
    add('', 'bx-case', 1, per(s => caseAt(s))).el.style.cssText += box(g.cw, g.ch);
    add(`<span>R · 001</span><span>${esc(t('box.inside'))}</span>`, 'bx-lip', 4,
      per(s => ({ x: caseAt(s).x, y: caseAt(s).y + g.ch - g.lip }))).el.style.cssText += box(g.cw, g.lip);
    const lid = add(`<span>RAGIFY</span><strong>${esc(t('box.case'))}</strong><small>R · 001 · ${data.text.docs.length} / ${C.length}</small>`,
      'bx-lid', 5, per(s => ({ ...caseAt(s), lid: s ? 104 : 0 })), {}, 'lid');
    lid.el.style.cssText += box(g.cw, g.ch);

    // Three volumes; from step 3 they act as the topic dividers (topic = the example's clusters).
    data.text.docs.forEach((name, n) => {
      const v = add(`<small>${String(n + 1).padStart(2, '0')} / ${esc(data.text.kinds[n])}</small><strong class="doc">${esc(name)}</strong>`
        + `<strong class="topic">${esc(data.clusters[n].name)}</strong>${n === 0 ? `<em class="ocr">${esc(data.text.notes[1])}</em>` : ''}`,
      `bx-vol v${n}`, 2, per(s => {
        const p = g.vol(n, caseAt(s));
        if (s === 1) return { ...p, y: p.y - 10, ocr: n === 0 ? 1 : 0 };
        if (s === 2) return { ...p, y: p.y - (n === 0 ? 70 : 0) };
        return s >= 3 ? { ...p, doc: 0, topic: 1 } : p;
      }));
      v.el.style.cssText += box(g.vw, g.vh);
    });

    // Two index drawers.
    const drawerSub = [`${C.length} ${t('box.passages')} → ${data.l.vector}`, `BM25 · ${data.keywords.slice(0, 3).map(([k]) => k).join(' · ')} …`];
    [data.l.vectorIndex, data.l.keywordIndex].forEach((title, d) => {
      const r = g.drawer(d);
      add(`<div class="front" style="top:${g.front}px"><strong>${esc(title)}</strong><span>${esc(drawerSub[d])}</span></div>`, 'bx-drawer', 6,
        per(s => ({ x: r.x, y: s < 4 ? r.y + 70 : r.y, o: s < 4 || s === 10 || (s === 9 && g.panel) ? 0 : (g.panel && (s === 5 || s === 8) ? .2 : 1) })))
        .el.style.cssText += box(r.w, r.h);
    });

    // Tall layout: a dark panel under the entity tags (they sit over the drawers there).
    if (g.panel) add('', 'bx-panel', 8, per(s => ({ x: g.panel.x, y: g.panel.y, o: s === 5 || s === 8 ? 1 : 0 }))).el.style.cssText += box(g.panel.w, g.panel.h);

    // Strings: relations between entities (step 5) and the graph path (step 8).
    const center = e => [g.tags[e][0] + g.tagW / 2, g.tags[e][1] + g.tagH / 2];
    const pts = g.path.map(p => (Array.isArray(p) ? p : center(p)));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'bx-strings');
    svg.setAttribute('viewBox', `0 0 ${g.W} ${g.H}`);
    svg.style.cssText = `${box(g.W, g.H)};z-index:9`;
    const lines = data.relations.map(([a, b]) => { const [x1, y1] = center(a); const [x2, y2] = center(b); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join('');
    svg.innerHTML = `<g class="rel">${lines}</g><polyline class="path" points="${pts.map(p => p.join(',')).join(' ')}"/>`;
    world.append(svg);
    const pathEl = svg.querySelector('.path');
    const pathLen = pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
    pathEl.style.strokeDasharray = `${pathLen}`;
    const relVis = s => (s === 5 ? 1 : s === 8 ? .55 : 0);
    const relG = svg.querySelector('.rel');
    items.push({ el: relG, at: track(per(s => ({ o: relVis(s) }))), raw: v => { relG.style.opacity = v.o; } });
    items.push({ el: pathEl, at: track(per(s => ({ draw: s === 8 ? 1 : 0, o: s === 8 ? 1 : 0 }))), raw: v => {
      pathEl.style.opacity = v.o; pathEl.style.strokeDashoffset = `${pathLen * (1 - v.draw)}`;
    } });

    // Relation labels, centred on their string.
    data.relations.forEach(([a, b, label]) => {
      const [x1, y1] = center(a); const [x2, y2] = center(b);
      add(esc(label), 'bx-rel', 10, per(s => ({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, o: relVis(s) })));
    });
    // Entity tags with the passages that state them.
    data.entities.forEach((e, n) => {
      const [x, y] = g.tags[n];
      const onPath = pathEntities.includes(n);
      add(`<strong>${esc(e.name)}</strong><span>${e.from.map(tag).join(' ')}</span>`, 'bx-tag', 10, per(s => ({
        x, y: s < 5 ? y - 24 : y, o: s === 5 || s === 8 ? 1 : 0,
        hl: s === 8 && onPath ? 1 : 0,
      }))).el.style.cssText += box(g.tagW, g.tagH);
    });

    // Index tabs: one per passage in each drawer; candidates lift out at search time.
    [0, 1].forEach(d => C.forEach(c => {
      const p = g.tab(d, c.i);
      const lifted = (d === 0 ? data.dense : data.sparseRank).includes(c.i);
      const n = c.doc;
      add(`<b>${tag(c.i)}</b>`, `bx-tab t${n} d${d}`, 7, per(s => {
        const home = g.home(n, c.k, caseAt(Math.max(s, 3)));
        if (s < 4) return { x: home.x + 40, y: home.y, o: 0, s: .6 };
        const up = (s === 7 || s === 8) && lifted;
        return { ...p, y: p.y - (up ? 16 : 0), lab: up ? 1 : 0, hl: up ? 1 : 0, o: s === 10 || (s === 9 && g.panel) ? 0 : (g.panel && (s === 5 || s === 8) ? .15 : 1) };
      })).el.style.cssText += box(g.tw, g.th);
    }));

    // Tray for the rerank step.
    const cut = g.trayRow(3).y - 7;
    add(`<span class="micro">${esc(t('box.score'))}</span><span class="cut" style="top:${cut - g.tray.y}px">${esc(data.l.dropped)} ↩</span>`,
      'bx-tray', 13, per(s => ({ x: g.tray.x, y: s === 9 ? g.tray.y : g.tray.y + 30, o: s === 9 ? 1 : 0 }))).el.style.cssText += box(g.tray.w, g.tray.h);

    // Answer sheet: sentences with their citation numbers.
    const parts = data.text.answer.filter(([, c]) => c).map(([text], r, arr) => {
      let s = text.replace(/^[\s,.;]+/, '');
      if (r === arr.length - 1) s += data.text.answer.filter(([, c]) => !c).map(([x]) => x).join('');
      return s;
    });
    add(`<span class="micro">${esc(t('box.answer'))}<span class="sub"> · ${esc(data.text.notes[10])}</span></span>`
      + parts.map((text, r) => { const q = g.sheetRow(r); return `<p style="left:${q.tx}px;top:${q.ty}px;width:${q.tw}px"><mark>[${r + 1}]</mark> ${esc(text)}</p>`; }).join(''),
    'bx-sheet', 14, per(s => ({ x: g.sheet.x, y: s === 10 ? g.sheet.y : g.H + 20, o: s === 10 ? 1 : 0 }))).el.style.cssText += box(g.sheet.w, g.sheet.h);

    // The question card, laid on top of the case.
    const termRe = new RegExp(`(${data.text.terms.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    add(`<p>${esc(data.text.question).replace(termRe, '<u>$1</u>')}</p><small>${esc(data.l.question)} → ${esc(data.l.vector)} · ${esc(data.l.numbers)}</small>`,
      'bx-q', 15, per(s => ({ x: g.q.x, y: s < 6 ? -130 : g.q.y, r: s < 6 ? -5 : -1, o: s < 6 ? 0 : 1, terms: s >= 7 ? 1 : 0 })))
      .el.style.cssText += box(g.q.w, g.q.h);

    // Short notes from the example (one per step at most).
    const noteText = {
      2: data.text.notes[2], 3: `${data.text.notes[3]} · ${data.l.vector}`, 6: data.text.notes[6],
      7: `${data.text.notes[7]} · ${fill(data.l.fused, { n: data.hybrid.length })}`,
      8: `${tag(graphId)}: ${data.text.notes[8]} · ${fill(data.l.graphAdds, { g: tag(graphId), n: fusion.length })}`,
    };
    Object.entries(g.notes).forEach(([st, [x, y, w]]) => {
      const s0 = Number(st);
      add(esc(noteText[s0]), 'bx-note', 10, per(s => ({ x, y: s === s0 ? y : y + 10, o: s === s0 ? 1 : 0 }))).el.style.width = `${w}px`;
    });

    // The twelve inserts: one persistent object per passage.
    C.forEach(c => {
      const n = c.doc;
      const score = scoreOf.has(c.i) ? scoreOf.get(c.i).toLocaleString(data.lang, { minimumFractionDigits: 2 }) : '';
      const states = per(s => {
        const cs = caseAt(s);
        const home = g.home(n, c.k, cs);
        if (s <= 1) { const v = g.vol(n, cs); return { x: v.x + 5, y: v.y + 60, o: 0 }; }
        if (s === 2) return c.i === startChunk ? { ...g.open2, open: 1, top: 1, hl: 1 } : g.row2(n, c.k);
        if (s === 7) return hybrid.has(c.i) ? { ...home, x: home.x + 14, hl: 1 } : home;
        if (s === 8) {
          if (c.i === graphId) return { ...g.clause, open: 1, top: 1, hl: 1 };
          return hybrid.has(c.i) ? { ...home, x: home.x + 14, hl: c.i === startChunk ? 1 : .5 } : home;
        }
        if (s === 9) {
          if (!rankOf.has(c.i)) return home;
          const r = rankOf.get(c.i);
          return r < kept.length ? { ...g.trayRow(r), top: 1, score: 1, hl: 1 } : { ...home, o: .5, score: 1 };
        }
        if (s === 10) {
          const r = kept.indexOf(c.i);
          return r >= 0 ? { x: g.sheetRow(r).x, y: g.sheetRow(r).y, open: 1, top: 1 } : home;
        }
        return home;
      });
      const phases = {};
      if (c.i === graphId) phases[8] = [[.45, { x: g.tags[4][0], y: g.tags[4][1] + g.tagH + 6, top: 1, hl: 1 }]];
      if (rankOf.has(c.i)) {
        const f = fusion.indexOf(c.i);
        const r = rankOf.get(c.i);
        phases[9] = [[.3, { ...g.trayRow(f), top: 1, hl: .5 }], [.6, { ...g.trayRow(r), top: 1, score: 1, hl: r < kept.length ? 1 : 0 }]];
      }
      const it = add(`<div class="sh"><b>${tag(c.i)}</b><span>${esc(data.l.page)}${c.page}</span><em style="left:${g.sw - 46}px">${score}</em></div>`
        + `<i>${esc(data.text.docs[n])}</i><p>${esc(c.text)}</p>`, `bx-slip t${n}`, 3, states, phases, 'slip');
      it.el.style.cssText += `${box(g.bw, g.bh)};--sw:${g.sw}px;--sh:${g.sh}px;--strip:${g.strip}px`;
    });
  }

  function write(item, v) {
    const { el } = item;
    if (item.raw) { item.raw(v); return; }
    if (item.extra === 'lid') {
      el.style.transform = `translate(${v.x}px,${v.y}px) perspective(1300px) rotateX(${-v.lid}deg)`;
      const open = v.lid > 90;
      el.classList.toggle('open', open);
      el.style.zIndex = open ? 0 : 5;
    } else {
      el.style.transform = `translate(${v.x.toFixed(1)}px,${v.y.toFixed(1)}px) rotate(${v.r.toFixed(2)}deg) scale(${v.s.toFixed(3)})`;
    }
    el.style.opacity = v.o.toFixed(3);
    el.style.visibility = v.o < .01 ? 'hidden' : 'visible';
    for (const k of VARS) el.style.setProperty(`--${k}`, v[k].toFixed(3));
    if (item.extra === 'slip') {
      el.style.clipPath = `inset(0 ${((1 - v.open) * (G.bw - G.sw)).toFixed(1)}px ${((1 - v.open) * (G.bh - G.sh)).toFixed(1)}px 0)`;
      el.style.setProperty('--open', v.open.toFixed(3));
      el.style.zIndex = v.top > .01 || v.open > .01 ? 16 : 3;
    }
  }

  function fit() {
    if (!bounds || !G || !world) return;
    const s = Math.min(bounds.width / G.W, bounds.height / G.H);
    world.style.transform = `translate(${((bounds.width - G.W * s) / 2).toFixed(1)}px,${((bounds.height - G.H * s) / 2).toFixed(1)}px) scale(${s.toFixed(4)})`;
  }
  const kindFor = b => (b.width < 560 || b.width / Math.max(1, b.height) < .8 ? 'tall' : 'wide');

  return {
    resize(b) {
      bounds = b;
      const kind = kindFor(b);
      if (!G || G.kind !== kind) { G = geometry(kind); built = ''; }
      fit();
    },
    render({ stage, local, lang, data, reduced }) {
      if (!G) { bounds = host.getBoundingClientRect(); G = geometry(kindFor(bounds)); }
      const id = `${lang}|${G.kind}`;
      if (built !== id) { build(data); built = id; lastT = NaN; fit(); }
      // Stage 0 is the closed case; under reduced motion each step shows its finished state.
      const T = stage === 0 ? 0 : stage + (reduced ? .999 : Math.min(local, 1) * .999);
      if (T === lastT) return;
      lastT = T;
      host.dataset.t = T.toFixed(3);
      items.forEach(item => write(item, item.at(T)));
    },
  };
}

if (STAGE_COUNT !== 10 || GRAPH[0] !== 6 || PATH.at(-1).chunk !== 6 || example('en').chunks.length !== 12) throw new Error('Story contract changed');
const storyStage = document.querySelector('#story-stage');
initStory(storyStage, createScene(storyStage));
document.documentElement.lang = getLang();
applyI18n();
mountLangSwitch(document.querySelector('[data-lang-switch]'));
mountLogo(document.querySelector('[data-logo]'));

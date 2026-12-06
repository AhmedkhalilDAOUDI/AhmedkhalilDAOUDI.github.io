// "How it works" for the coastal-cards page: the hero's hand of cards, used to explain the pipeline.
// Passages are pastel cards on a fan that turns on a wide arc below the stage; clusters gather on the
// arc, ranking regroups the fan in score order, kept cards rise, the rest sink below the edge, and each
// cited card turns over to show its passage. Every pose is a function of (stage, local) from the shared
// controller in js/story.mjs, so scrolling scrubs it both ways and reduced motion gets each final pose.
import { initStory, GRAPH, PATH, RERANK } from '../../js/story.mjs';
import { typeColor } from '../../js/graph.mjs';
import { addStrings, t } from '../../js/i18n.mjs';

addStrings({
  en: { 'arc.scores': 'Example reranker scores' },
  fr: { 'arc.scores': 'Scores du reclasseur dans cet exemple' },
});

let S = 46; // half the fan's opening in degrees, re-measured with the stage
const TINT = ['peach', 'lilac', 'mint'];
const rad = d => (d * Math.PI) / 180;
const deg = r => (r * 180) / Math.PI;
const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const lerp = (a, b, k) => a + (b - a) * k;
const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
const bars = seed => Array.from({ length: 12 }, (_, j) => (0.18 + 0.82 * Math.abs(Math.sin(seed * 12.9898 + j * 78.233))).toFixed(2));
const barHTML = seed => `<span class="cc-bars">${bars(seed).map(v => `<i style="--v:${v}"></i>`).join('')}</span>`;

export function mountArcStory(stage) {
  if (!stage) return;
  let geo = null;
  let data = null;
  let lang = '';
  let els = {};
  let lastKey = '';
  let shownStage = -1;
  let typed = -1;

  /* ---------- Scene markup (rebuilt when the language changes) ---------- */
  function build() {
    const { text, l, chunks } = data;
    const tag = c => `#${c.i + 1} · ${l.page} ${c.page}`;
    const docs = text.docs.map((name, d) => `
      <div class="cc cc-doc t-${TINT[d]}" data-k="d${d}"><div class="cc-inner"><div class="cc-face">
        <span class="cc-kind">${esc(text.kinds[d])}</span>${d === 0 ? `<span class="cc-ocr">${esc(l.scan)}</span>` : ''}
        <b class="cc-name">${esc(name)}</b>
        <span class="cc-doctext">${chunks.filter(c => c.doc === d).map(c => `<span>${esc(c.text)}</span>`).join('')}</span>
        <i class="cc-scan"></i>
      </div></div></div>`).join('');
    const passages = chunks.map(c => `
      <div class="cc cc-pass t-${TINT[c.doc]}" data-k="p${c.i}"><div class="cc-inner">
        <div class="cc-face cc-front">
          <span class="cc-tag">${esc(tag(c))}</span>
          <span class="cc-score"></span>
          <p class="cc-text">${esc(c.text)}</p>
          ${barHTML(c.i)}
          <span class="cc-sigs"><i class="sig sig-meaning"></i><i class="sig sig-keywords"></i><i class="sig sig-graph"></i></span>
          <span class="cc-drop">${esc(l.dropped)}</span>
        </div>
        <div class="cc-face cc-back">
          <span class="cc-src"><b class="cc-cite"></b>${esc(text.docs[c.doc])}, ${esc(l.page)} ${c.page}</span>
          <p><mark>${esc(c.text)}</mark></p>
        </div>
      </div></div>`).join('');
    const question = text.question.split(' ').map(w => (text.terms.includes(w.replace(/[^\p{L}\p{N}]/gu, '')) ? `<b class="term">${esc(w)}</b>` : esc(w))).join(' ');
    const entities = data.entities.map((e, n) => `<span class="cc-ent" data-k="e${n}"><i style="background:${typeColor(e.type)}"></i>${esc(e.name)}</span>`).join('');
    const clusters = data.clusters.map((c, n) => `<span class="cc-chip cc-cl t-${TINT[n]}" data-k="c${n}">${esc(c.name)}</span>`).join('');
    const keywords = data.keywords.map(([term, ids]) => `<li><span>${esc(term)}</span>${ids.map(i => `<b>#${i + 1}</b>`).join('')}</li>`).join('');
    const answer = text.answer.map(([part, cite], n) => `<span class="cc-part" data-n="${n}"></span>${cite ? `<b class="cc-c" data-c="${cite}">[${cite}]</b>` : ''}`).join('');
    stage.innerHTML = `
      <svg class="arc-rim" data-rim></svg>
      <svg class="arc-lines" data-lines></svg>
      ${docs}${passages}
      <div class="cc cc-q" data-k="q"><div class="cc-inner"><div class="cc-face">
        <span class="cc-qlabel">${esc(l.question)}</span><p>${question}</p>${barHTML(99)}
      </div></div></div>
      ${entities}${clusters}
      <span class="cc-chip cc-vec" data-k="vec"><b>${esc(l.vector)}</b> ${esc(l.numbers)}</span>
      <div class="cc-kw" data-k="kw"><p><b>${esc(l.keywordIndex)}</b><span>BM25</span></p><ul>${keywords}</ul></div>
      <span class="cc-chip cc-kept" data-k="kept">${esc(l.kept)}</span>
      <div class="cc-info" data-k="info"><p class="cc-note"></p><p class="cc-status"></p><p class="cc-legend"><span><i class="sig sig-meaning"></i>${esc(l.meaning)}</span><span><i class="sig sig-keywords"></i>${esc(l.keywords)}</span><span><i class="sig sig-graph"></i>${esc(l.graph)}</span></p></div>
      <div class="cc-ans" data-k="ans"><p class="cc-ans-q">${esc(text.question)}</p><p class="cc-ans-a">${answer}</p></div>`;
    els = {};
    stage.querySelectorAll('[data-k]').forEach(el => { els[el.dataset.k] = el; });
    ['note', 'status', 'legend'].forEach(k => { els.info[k] = els.info.querySelector(`.cc-${k}`); });
    // Which search found each passage: shown as the three signal dots on its card from step 7.
    chunks.forEach(c => {
      const el = els[`p${c.i}`];
      el.classList.toggle('in-m', data.dense.includes(c.i));
      el.classList.toggle('in-k', data.sparseRank.includes(c.i));
      el.classList.toggle('in-g', GRAPH.includes(c.i));
      const rank = RERANK.findIndex(([id]) => id === c.i);
      el.classList.toggle('is-drop', rank >= data.kept.length);
      if (rank >= 0) {
        const score = RERANK[rank][1].toFixed(2);
        el.querySelector('.cc-score').textContent = lang === 'fr' ? score.replace('.', ',') : score;
        el.querySelector('.cc-cite').textContent = `[${rank + 1}]`;
      }
    });
    shownStage = -1;
    typed = -1;
    lastKey = '';
  }

  /* ---------- Geometry ---------- */
  function measure(bounds) {
    const W = Math.max(1, bounds.width);
    const H = Math.max(1, bounds.height);
    const mobile = W < 640;
    const cw = Math.round(mobile ? Math.max(92, Math.min(W * 0.32, H * 0.27)) : Math.max(92, Math.min(220, W * 0.15, H * 0.36)));
    const ch = Math.round(cw * 1.36);
    // A flatter wheel on wide stages: the outer cards drop at most ~80% of a card below the centre one.
    const half = W / 2 - cw * (mobile ? 0.5 : 1.2);
    const drop = ch * 0.8;
    const R = Math.max((half * half + drop * drop) / (2 * drop), half / Math.sin(rad(46)));
    S = deg(Math.asin(Math.min(1, half / R)));
    geo = { W, H, mobile, cw, ch, R, cx: W / 2, cy: H - ch * 0.06 + R, pad: mobile ? 10 : 20, info: geo?.info };
    stage.style.setProperty('--cw', `${cw}px`);
    stage.style.setProperty('--ch', `${ch}px`);
    // The rim: the wheel's edge the cards stand on.
    const rim = stage.querySelector('[data-rim]');
    rim?.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (rim) rim.innerHTML = `<circle cx="${W / 2}" cy="${geo.cy}" r="${R - 6}" /><circle class="far" cx="${W / 2}" cy="${geo.cy}" r="${R + ch * 1.55}" />`;
    stage.querySelector('[data-lines]')?.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  // Poses: polar ({ang, lift}) on the wheel, or plain ({x, y}) on the stage.
  const P = (ang, lift, o = 1, more = {}) => ({ ang, lift, o, s: 1, flip: 0, tilt: 1, ...more });
  const X = (x, y, o = 1, more = {}) => ({ x, y, o, s: 1, flip: 0, a: 0, ...more });
  function xy(p) {
    if (p.x != null) return p;
    const r = geo.R + p.lift;
    let x = geo.cx + r * Math.sin(rad(p.ang));
    if (p.upright) x = Math.max(geo.pad + 56, Math.min(geo.W - geo.pad - 56, x));
    return { ...p, x, y: geo.cy - r * Math.cos(rad(p.ang)), a: p.upright ? 0 : p.ang * p.tilt };
  }
  function mix(A, B, k, spin = 0) {
    const o = lerp(A.o, B.o, k);
    const s = lerp(A.s, B.s, k);
    const flip = lerp(A.flip, B.flip, k);
    const z = k < 0.5 ? A.z : B.z;
    const { ax, ay } = B.o > 0 || k >= 0.5 ? B : A;
    if (A.x == null && B.x == null && !!A.upright === !!B.upright) {
      return xy({ ang: lerp(A.ang, B.ang, k) + (B.upright ? 0 : spin), lift: lerp(A.lift, B.lift, k), tilt: lerp(A.tilt, B.tilt, k), upright: B.upright, o, s, flip, z, ax, ay });
    }
    const a = xy(A);
    const b = xy(B);
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), a: lerp(a.a, b.a, k), o, s, flip, z, ax, ay };
  }
  // Top centre of a card in a pose, in stage pixels (cards hang from their bottom centre).
  const top = (p, h = geo.ch) => ({ x: p.x + Math.sin(rad(p.a)) * h * p.s, y: p.y - Math.cos(rad(p.a)) * h * p.s });

  /* ---------- Where everything ends up at the end of each step ---------- */
  function targets(step) {
    const { W, H, ch, pad, mobile, R } = geo;
    const { chunks } = data;
    const out = {};
    const G = S * 0.56;
    const g = Math.min(7, S * 0.16);
    const clusterAng = [];
    data.clusters.forEach((c, n) => [...c.members].sort((a, b) => chunks[a].x - chunks[b].x)
      .forEach((i, k) => { clusterAng[i] = (n - 1) * G + (k - 1.5) * g; }));
    const sd = mobile ? 1 : 1.35;
    const docAng = d => (d - 1) * (mobile ? S * 0.5 : Math.min(24, S * 0.55));
    const rank = i => RERANK.findIndex(([id]) => id === i);
    const st9 = step9(ch * 0.6);
    const s10 = Math.min(1.3, (W - 2 * pad) / (3.1 * geo.cw));
    const lift10 = ch * 0.16;
    // Three kept cards: apart enough not to overlap, but never past the stage's sides.
    const fit10 = deg(Math.asin(Math.min(1, (W / 2 - pad - geo.cw * s10 * 0.55) / (R + lift10))));
    const apart10 = deg(2 * Math.asin(Math.min(1, (geo.cw * s10 * 1.06) / (2 * (R + lift10)))));
    const st10 = Math.min(S * 0.8, fit10, apart10 * 1.1);
    const upright = { upright: true, ax: '-50%', ay: '-50%' };
    const tl = (row, o = 1) => X(pad, pad + row, o, { ax: '0%', ay: '0%', z: 90 });
    const fanned = step >= 3;

    // Documents: a closed hand at 0, fanned on the arc at 1, gone once split.
    if (step <= 2) {
      data.text.docs.forEach((_, d) => {
        out[`d${d}`] = step === 0 ? P((d - 1) * 5, ch * 0.18, 1, { s: sd, z: 40 + d })
          : P(docAng(d), ch * 0.3, step === 1 ? 1 : 0, { s: step === 1 ? sd : sd * 0.9, z: 40 + d, delay: d * 0.08 });
      });
    }
    chunks.forEach(c => {
      const key = `p${c.i}`;
      if (step <= 1) { out[key] = P(step === 0 ? (c.doc - 1) * 5 : docAng(c.doc), ch * 0.25, 0, { s: 0.9, z: 10 + c.i }); return; }
      const base = fanned ? clusterAng[c.i] : (c.i - 5.5) * ((1.7 * S) / 11);
      out[key] = P(base, 0, 1, { z: 10 + c.i, delay: Math.min(0.3, c.i * 0.025) });
      const cand = data.hybrid.includes(c.i) || (step >= 8 && GRAPH.includes(c.i));
      if (step === 7 || step === 8) {
        out[key].lift = cand ? ch * 0.28 : 0;
        out[key].o = cand ? 1 : 0.45;
        if (step === 8 && GRAPH.includes(c.i)) Object.assign(out[key], { delay: 0.72, dur: 0.25, z: 30 });
      }
      const r = rank(c.i);
      if (step === 9) {
        if (r < 0) Object.assign(out[key], { lift: -ch * 1.3, o: 0.45 });
        else if (mobile) {
          // Phones: too narrow for six in a row, so the kept three spread out above and the rest sink below.
          const kept = r < data.kept.length;
          const stK = Math.min(S * 0.8, deg(Math.asin(Math.min(1, (W / 2 - pad - geo.cw * 0.55) / (R + ch * 0.6)))));
          Object.assign(out[key], { ang: ((kept ? r : r - 3) - 1) * stK, lift: kept ? ch * 0.6 : -ch * 0.5, tilt: 0.4, o: kept ? 1 : 0.85, z: (kept ? 30 : 20) - r });
        } else if (r < data.kept.length) Object.assign(out[key], { ang: (r - 2.5) * st9, lift: ch * 0.6, tilt: 0.6, z: 20 + r });
        else Object.assign(out[key], { ang: (r - 2.5) * st9 + 2, lift: -ch * 0.5, tilt: 0.6, o: 0.85, z: 20 + r });
      }
      if (step === 10) {
        if (r >= 0 && r < data.kept.length) out[key] = P((r - 1) * st10, lift10, 1, { s: s10, tilt: 0.4, flip: 1, z: 30 - r, delay: 0.3 + r * 0.17, dur: 0.22 });
        else out[key] = P(r < 0 ? clusterAng[c.i] : (r - 2.5) * st9 + 3, -ch * 1.4, 0, { z: 10 });
      }
    });
    if (step >= 3 && step <= 4) data.clusters.forEach((_, n) => { out[`c${n}`] = P((n - 1) * G, ch * 1.02 + 16, 1, { ...upright, z: 60, delay: 0.4 }); });
    if (step === 3) out.vec = mobile ? X(W / 2, H - ch * 1.02 - 64, 1, { ax: '-50%', ay: '-50%', z: 61, delay: 0.55 }) : P(clusterAng[1], ch * 1.02 + 48, 1, { ...upright, z: 61, delay: 0.55 });
    if (step === 4) out.kw = mobile ? X(W / 2, pad + (geo.info || 30) + 8, 1, { ax: '-50%', ay: '0%', z: 70, delay: 0.25 }) : X(W - pad, pad, 1, { ax: '-100%', ay: '0%', z: 70, delay: 0.25 });
    if (step === 5 || step === 8) {
      data.entities.forEach((_, e) => {
        const on = step === 5 || PATH.some(n => n.entity === e);
        const x = Math.max(pad + 60, Math.min(W - pad - 60, W / 2 + (e - 2) * Math.min(W * 0.2, 250)));
        out[`e${e}`] = X(x, H - ch * 1.12 - 40 - (e % 2) * (mobile ? 46 : 64), on ? 1 : 0, { ax: '-50%', ay: '-50%', z: 65, delay: step === 5 ? 0.12 + e * 0.1 : 0.05 });
      });
    }
    // The question: a dark card dealt into the fan beside the passages nearest to it.
    if (step >= 6 && step <= 8) out.q = P(clusterAng[data.dense[0]] * 0.15, ch * 1.36, 1, { s: mobile ? 0.8 : 0.72, z: 50 });
    if (step === 9) out.q = X(W - pad, pad + (mobile ? (geo.info || 60) + 8 : 0), 1, { s: mobile ? 0.62 : 0.75, ax: '-100%', ay: '0%', z: 50 });
    if (step === 9) out.kept = P(mobile ? 0 : -1.5 * st9, ch * 1.6 + 26, 1, { ...upright, z: 60, delay: 0.45, dur: 0.3 });
    if (step === 10) out.ans = X(W / 2, pad + (mobile ? (geo.info || 30) + 8 : 0), 1, { ax: '-50%', ay: '0%', z: 80, delay: 0.15, dur: 0.2 });
    if (step >= 1) out.info = tl(0);
    return out;
  }
  // Step 9 first regroups the candidates in score order, then splits kept from dropped.
  // Angle between ranked cards so that six fit across the stage.
  const step9 = lift => Math.min(16, deg(Math.asin(Math.min(1, (geo.W / 2 - geo.cw * 0.62 - geo.ch * 0.36) / (geo.R + lift)))) / 2.5);
  function regroup() {
    const out = targets(9);
    data.fusion.forEach(i => {
      const r = RERANK.findIndex(([id]) => id === i);
      Object.assign(out[`p${i}`], { ang: (r - 2.5) * step9(geo.ch * 0.22), lift: geo.ch * 0.22, tilt: 0.6, o: 1 });
    });
    delete out.kept;
    return out;
  }

  function blend(A, B, local, spin = 0) {
    const out = {};
    new Set([...Object.keys(A), ...Object.keys(B)]).forEach(key => {
      const b = B[key] || { ...A[key], o: 0, delay: 0 };
      const a = A[key] || { ...b, o: 0 };
      const k = ease(clamp01((local - (b.delay ?? 0.08)) / (b.dur ?? 0.5)));
      out[key] = mix(a, b, k, key[0] === 'p' ? spin : 0);
    });
    return out;
  }
  function poses(step, local) {
    if (step === 0) return blend(targets(0), targets(0), 1);
    if (step === 9) return local < 0.55 ? blend(targets(8), regroup(), local / 0.55) : blend(regroup(), targets(9), (local - 0.55) / 0.45);
    // 3: the whole fan turns once while the cards gather into topic clusters.
    return blend(targets(step - 1), targets(step), local, step === 3 ? Math.sin(Math.PI * clamp01(local / 0.8)) * -14 : 0);
  }

  /* ---------- Per-step details that are not poses ---------- */
  function caption(step) {
    const { l, text } = data;
    if (step !== shownStage) {
      shownStage = step;
      stage.dataset.stage = String(step);
      const { note, status, legend } = els.info;
      note.textContent = step ? text.notes[step] : '';
      status.textContent = { 4: l.vectorIndex, 7: fill(l.fused, { n: data.hybrid.length }), 8: fill(l.graphAdds, { g: GRAPH.length, n: data.fusion.length }), 9: t('arc.scores') }[step] || '';
      status.dataset.tone = { 4: 'v', 7: 'm', 8: 'g', 9: 'r' }[step] || '';
      status.hidden = !status.textContent;
      legend.hidden = step < 7 || step > 9;
      geo.info = els.info.offsetHeight;
    }
  }

  function details(step, local, pose) {
    const { l, text } = data;
    // 1: text is extracted line by line; the scanned report goes through OCR.
    data.text.docs.forEach((_, d) => {
      const scan = step === 0 ? 0 : step === 1 ? clamp01((local - 0.25 - d * 0.12) / 0.35) : 1;
      els[`d${d}`].style.setProperty('--scan', scan.toFixed(3));
      if (d === 0) els.d0.querySelector('.cc-ocr').textContent = scan >= 1 ? l.ocr : l.scan;
    });
    const at = (s, from) => step > s || (step === s && local >= from);
    stage.classList.toggle('show-vec', at(3, 0.3));
    stage.classList.toggle('show-m', at(7, 0.2) && step < 10);
    stage.classList.toggle('show-k', at(7, 0.5) && step < 10);
    stage.classList.toggle('show-g', at(8, 0.75) && step < 10);
    stage.classList.toggle('show-terms', at(7, 0.4));
    stage.classList.toggle('show-qvec', at(6, 0.5));
    stage.classList.toggle('show-score', at(9, 0.3));
    stage.classList.toggle('show-drop', at(9, 0.6));
    stage.classList.toggle('rings', step === 7 || step === 8);

    // 10: the answer is written from the kept passages; each [n] appears with its sentence.
    const total = text.answer.reduce((n, [part]) => n + part.length, 0);
    const shown = step < 10 ? 0 : Math.round(total * clamp01((local - 0.25) / 0.6));
    if (shown !== typed) {
      typed = shown;
      let left = shown;
      text.answer.forEach(([part, cite], n) => {
        els.ans.querySelector(`[data-n="${n}"]`).textContent = part.slice(0, Math.max(0, left));
        if (cite) els.ans.querySelector(`[data-c="${cite}"]`).classList.toggle('on', left >= part.length);
        left -= part.length;
      });
    }
    lines(step, local, pose);
  }

  /* ---------- Lines: index links (4), facts (5), graph walk (8), citations (10) ---------- */
  function lines(step, local, pose) {
    const svg = stage.querySelector('[data-lines]');
    const { chunks } = data;
    const cardTop = i => top(pose[`p${i}`]);
    const centre = key => pose[key];
    const seg = (a, b, k, cls) => (k > 0 ? `<line class="${cls}" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${lerp(a.x, b.x, k).toFixed(1)}" y2="${lerp(a.y, b.y, k).toFixed(1)}"/>` : '');
    let out = '';
    if (step === 4) {
      // Each passage linked to its two nearest neighbours in the vector space (same rule as the canvas story).
      const pairs = new Set();
      chunks.forEach(a => chunks.filter(b => b !== a).sort((b, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(a.x - c.x, a.y - c.y)).slice(0, 2)
        .forEach(b => pairs.add([Math.min(a.i, b.i), Math.max(a.i, b.i)].join(':'))));
      [...pairs].forEach((pair, n) => {
        const [a, b] = pair.split(':').map(Number).map(cardTop);
        const k = clamp01((local - 0.3 - n * 0.02) / 0.3);
        if (k <= 0) return;
        const mx = (a.x + b.x) / 2;
        const my = Math.min(a.y, b.y) - 18 - Math.abs(a.x - b.x) * 0.12;
        out += `<path class="ln-v" pathLength="1" style="stroke-dashoffset:${(1 - k).toFixed(3)}" d="M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}"/>`;
      });
    }
    if (step === 5) {
      data.entities.forEach((e, n) => {
        const k = clamp01((local - 0.2 - n * 0.1) / 0.2);
        e.from.forEach(i => { out += seg(centre(`e${n}`), cardTop(i), k, 'ln-f'); });
      });
      data.relations.forEach(([a, b, label], r) => {
        const k = clamp01((local - 0.6 - r * 0.06) / 0.15);
        if (k <= 0) return;
        const A = centre(`e${a}`);
        const B = centre(`e${b}`);
        out += seg(A, B, k, 'ln-r');
        if (k >= 1) out += `<text class="ln-t" x="${((A.x + B.x) / 2).toFixed(1)}" y="${((A.y + B.y) / 2 + 4).toFixed(1)}">${esc(label)}</text>`;
      });
    }
    if (step === 7) {
      const q = pose.q;
      data.dense.forEach((i, n) => { out += seg(q, cardTop(i), clamp01((local - 0.2 - n * 0.04) / 0.2), 'ln-m'); });
      data.sparseRank.filter(i => !data.dense.includes(i)).forEach((i, n) => { out += seg(q, cardTop(i), clamp01((local - 0.5 - n * 0.04) / 0.2), 'ln-k'); });
    }
    if (step === 8) {
      const point = node => (node.chunk != null ? cardTop(node.chunk) : centre(`e${node.entity}`));
      PATH.slice(1).forEach((node, k) => { out += seg(point(PATH[k]), point(node), clamp01((local - 0.08 - k * 0.15) / 0.15), 'ln-g'); });
    }
    if (step === 10) {
      const box = stage.getBoundingClientRect();
      data.kept.forEach((i, r) => {
        const chip = els.ans.querySelector(`[data-c="${r + 1}"]`);
        if (!chip.classList.contains('on') || pose[`p${i}`].flip < 0.98) return;
        const c = chip.getBoundingClientRect();
        const from = { x: c.left + c.width / 2 - box.left, y: c.bottom - box.top };
        const to = cardTop(i);
        out += `<path class="ln-c" d="M${from.x.toFixed(1)} ${from.y.toFixed(1)} C${from.x.toFixed(1)} ${(from.y + 40).toFixed(1)} ${to.x.toFixed(1)} ${(to.y - 40).toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}"/>`;
      });
    }
    svg.innerHTML = out;
  }

  function apply(pose) {
    Object.entries(els).forEach(([key, el]) => {
      const p = pose[key];
      if (!p || p.o <= 0.01) { el.style.visibility = 'hidden'; el.style.opacity = '0'; return; }
      el.style.visibility = '';
      el.style.opacity = p.o.toFixed(3);
      el.style.zIndex = String(p.z ?? 1);
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${p.a.toFixed(2)}deg) scale(${p.s.toFixed(3)}) translate(${p.ax ?? '-50%'}, ${p.ay ?? '-100%'})`;
      if (p.flip) el.style.setProperty('--flip', p.flip.toFixed(3));
      else el.style.removeProperty('--flip');
    });
  }

  function render({ stage: step, local, lang: next, data: d, presenting }) {
    if (next !== lang || !els.ans) {
      lang = next;
      data = d;
      build();
      measure(stage.getBoundingClientRect());
    }
    if (!geo) measure(stage.getBoundingClientRect());
    const key = `${step}|${local.toFixed(4)}|${geo.W}x${geo.H}|${presenting}`;
    if (key === lastKey) return;
    lastKey = key;
    caption(step);
    const pose = poses(step, local);
    apply(pose);
    details(step, local, pose);
  }

  initStory(stage, {
    render,
    resize: bounds => { if (els.ans) { measure(bounds); lastKey = ''; } },
  });
}

// The RAGIFY mark: three linked nodes that drift slowly; edges follow the nodes.
// energy 0 = idle drift, 1 = active (hover, streaming an answer).
const NODES = [[6, 7, 3], [18, 6, 2.4], [13, 17, 3.4]];
const EDGES = [[0, 1], [0, 2], [1, 2]];
const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: true };

export function nodePositions(t, energy) {
  const amplitude = .7 * (1 + energy * 1.4);
  return NODES.map(([x, y, r], i) => [
    x + Math.sin(t * (.55 + i * .21) + i * 2.1) * amplitude,
    y + Math.cos(t * (.47 + i * .27) + i * 1.3) * amplitude,
    r * (1 + Math.sin(t * 1.1 + i * 1.7) * .05 * (1 + energy)),
  ]);
}

export function mountLogo(svg) {
  if (!svg) return { setEnergy() {} };
  svg.replaceChildren();
  const ns = 'http://www.w3.org/2000/svg';
  const edges = EDGES.map(() => {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('pathLength', '1');
    svg.append(path);
    return path;
  });
  const circles = NODES.map(() => {
    const circle = document.createElementNS(ns, 'circle');
    svg.append(circle);
    return circle;
  });
  let energy = 0;
  let target = 0;
  let hover = 0;
  let t = Math.random() * 10;
  let last = 0;
  let frame = 0;

  const draw = () => {
    const points = nodePositions(t, energy);
    circles.forEach((circle, i) => {
      circle.setAttribute('cx', points[i][0].toFixed(2));
      circle.setAttribute('cy', points[i][1].toFixed(2));
      circle.setAttribute('r', points[i][2].toFixed(2));
    });
    edges.forEach((path, i) => {
      const [a, b] = EDGES[i].map(index => points[index]);
      path.setAttribute('d', `M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`);
    });
  };
  const loop = time => {
    frame = 0;
    const dt = Math.min((time - (last || time)) / 1000, .05);
    last = time;
    energy += (Math.max(target, hover) - energy) * Math.min(1, dt * 3.5);
    t += dt * (1 + energy * 1.6);
    draw();
    if (!document.hidden && !reduced.matches) frame = requestAnimationFrame(loop);
  };
  const start = () => { if (!frame && !document.hidden && !reduced.matches) { last = 0; frame = requestAnimationFrame(loop); } };
  draw();
  start();
  document.addEventListener('visibilitychange', start);
  const host = svg.closest('a, button') || svg;
  host.addEventListener('pointerenter', () => { hover = .6; });
  host.addEventListener('pointerleave', () => { hover = 0; });
  return { setEnergy(level) { target = level; start(); } };
}

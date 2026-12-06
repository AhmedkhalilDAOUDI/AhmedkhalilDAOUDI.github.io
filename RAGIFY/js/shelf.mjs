// First screen: document covers drift with the pointer (depth --d) and part as the page scrolls.
export function initShelf(root) {
  if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const covers = [...root.querySelectorAll('.cover')].map(el => ({
    el, depth: Number(el.style.getPropertyValue('--d')) || 1,
    side: parseFloat(el.style.getPropertyValue('--x')) < 45 ? -1 : 1, x: 0, y: 0,
  }));
  const goal = { x: 0, y: 0 };
  let frame = 0;
  const tick = () => {
    frame = 0;
    const scroll = Math.min(window.scrollY, window.innerHeight);
    let moving = false;
    for (const c of covers) {
      const tx = goal.x * 22 * c.depth + c.side * scroll * .22 * c.depth;
      const ty = goal.y * 16 * c.depth - scroll * .18 * c.depth;
      c.x += (tx - c.x) * .12;
      c.y += (ty - c.y) * .12;
      if (Math.abs(tx - c.x) + Math.abs(ty - c.y) > .1) moving = true;
      c.el.style.setProperty('--px', `${c.x.toFixed(1)}px`);
      c.el.style.setProperty('--py', `${c.y.toFixed(1)}px`);
    }
    if (moving) frame = requestAnimationFrame(tick);
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
  window.addEventListener('pointermove', event => {
    if (window.scrollY > window.innerHeight) return;
    goal.x = event.clientX / window.innerWidth * 2 - 1;
    goal.y = event.clientY / window.innerHeight * 2 - 1;
    wake();
  }, { passive: true });
  window.addEventListener('scroll', wake, { passive: true });
}

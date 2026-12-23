// Rolagem por página: um gesto (roda, trackpad, toque ou tecla) = uma tela inteira.
// (O scroll-snap do CSS não serve: um deslize curto volta para a mesma tela.) Seções mais altas que a tela
// rolam livres por dentro e só trocam de página nas bordas.

/** pages: [{ top, bottom }], bottom = última posição de rolagem dentro da página. */
export function nextStop(pages, y, dir) {
  const inside = pages.find((p) => y >= p.top - 1 && y <= p.bottom + 1);
  if (inside && (dir > 0 ? y < inside.bottom - 1 : y > inside.top + 1)) return null; // rolagem livre
  const target = dir > 0 ? pages.find((p) => p.top > y + 1) : pages.findLast((p) => p.bottom < y - 1);
  return target ? (dir > 0 ? target.top : target.bottom) : y;
}

/** Onde a página deve repousar se parou entre duas. */
export function restStop(pages, y) {
  if (pages.some((p) => y >= p.top - 1 && y <= p.bottom + 1)) return y;
  return pages.flatMap((p) => [p.top, p.bottom]).reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
}

/** Separa um gesto novo da inércia do trackpad, que chega decaindo. */
export function createGesture() {
  let last = -1e9, prev = 0, sum = 0, used = false;
  return (delta, now) => {
    const abs = Math.abs(delta), notch = abs >= 100 && abs === prev;
    if (now - last > 160 || Math.sign(delta) !== Math.sign(sum) || abs > prev * 1.6 + 12 || notch) { sum = 0; used = false; }
    last = now; prev = abs; sum += delta;
    if (used || Math.abs(sum) < 12) return false;
    return (used = true);
  };
}

export function installPager({ sections, still, busy = () => false }) {
  const gesture = createGesture();
  let lastScroll = 0, moving = false, pressed = false, paged = false, timer; // paged: o gesto atual já virou uma página
  const pages = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    return sections.map((el) => { const top = Math.min(max, el.offsetTop); const extra = el.offsetHeight - innerHeight; // sobra pequena é só a barra do navegador
      return { top, bottom: extra > 140 ? Math.min(max, el.offsetTop + extra) : top }; });
  };
  const jump = (y) => scrollTo({ top: y, behavior: 'instant' });
  function go(to) {
    const from = scrollY; if (Math.abs(to - from) < 1) return;
    if (still) return jump(to);
    moving = true; const ms = Math.min(1000, 550 + Math.abs(to - from) * 0.35); let t0;
    requestAnimationFrame(function step(now) {
      t0 ??= now; const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      jump(from + (to - from) * e);
      if (t < 1) requestAnimationFrame(step); else moving = false;
    });
  }
  // conteúdo rolável dentro do celular tem prioridade enquanto houver para onde ir
  const innerScroll = (el, dir) => {
    const s = el.closest?.('.scroller'); if (!s) return false;
    return dir > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 1 : s.scrollTop > 1;
  };
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
    const delta = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1), dir = Math.sign(delta);
    if (moving) { gesture(delta, e.timeStamp); return e.preventDefault(); }
    if (innerScroll(e.target, dir)) { gesture(delta, e.timeStamp); return; }
    const to = nextStop(pages(), scrollY, dir), fresh = gesture(delta, e.timeStamp);
    if (fresh) paged = false;
    if (to === null) { if (paged) e.preventDefault(); return; }
    e.preventDefault(); if (fresh) { paged = true; go(to); }
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,.screen')) return;
    const space = e.key === ' ' && !e.target.closest?.('a,button,summary');
    const dir = ['ArrowDown', 'PageDown'].includes(e.key) || (space && !e.shiftKey) ? 1 : ['ArrowUp', 'PageUp'].includes(e.key) || space ? -1 : 0;
    if (!dir) return;
    if (moving) return e.preventDefault();
    const to = nextStop(pages(), scrollY, dir);
    if (to === null) return;
    e.preventDefault(); go(to);
  });
  let touch = null; // null = deixa o navegador rolar
  addEventListener('touchstart', (e) => { pressed = true; touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, to: undefined } : null; }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (!touch) return;
    const dx = touch.x - e.touches[0].clientX, dy = touch.y - e.touches[0].clientY;
    if (touch.to === undefined) { // o primeiro movimento decide de quem é o gesto
      const dir = Math.sign(dy);
      if (Math.abs(dx) > Math.abs(dy) || !dy) { if (dx) touch = null; return; }
      if (!moving && innerScroll(e.target, dir)) { touch = null; return; }
      const to = moving ? scrollY : nextStop(pages(), scrollY, dir);
      if (to === null) { touch = null; return; }
      Object.assign(touch, { to, dir, done: moving });
    }
    if (e.cancelable) e.preventDefault();
    if (!touch.done && dy * touch.dir > 24) { touch.done = true; go(touch.to); }
  }, { passive: false });
  for (const t of ['touchend', 'touchcancel']) addEventListener(t, () => { touch = null; pressed = false; settle(); });
  // barra de rolagem arrastada, busca na página etc.: termina sempre numa página inteira
  const settle = () => { clearTimeout(timer); timer = setTimeout(() => { if (!moving && !pressed && !busy()) go(restStop(pages(), scrollY)); }, 180); };
  addEventListener('pointerdown', () => { pressed = true; }); addEventListener('mousedown', () => { pressed = true; });
  for (const t of ['pointerup', 'pointercancel', 'mouseup', 'blur']) addEventListener(t, () => { pressed = false; settle(); });
  addEventListener('focusout', settle); addEventListener('scroll', () => { lastScroll = performance.now(); settle(); }, { passive: true }); addEventListener('resize', settle);
  return { idle: () => !moving && !pressed && performance.now() - lastScroll > 200 };
}

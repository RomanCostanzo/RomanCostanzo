// Smooth scrolling, reveals, header, the gold progress channel, and in-page links.
import { $, $$ } from './utils.e890a264.js';
import { Q, ticker } from './quality.e890a264.js';

const G = window.gsap, ST = window.ScrollTrigger, L = window.Lenis;
export const hasG = !!(G && ST);
if (hasG) { G.registerPlugin(ST); ST.config({ ignoreMobileResize: true }); }

let lenis = null, aim = null, bar, head, offRaf, refreshT = 0, revIO, ambIO;

export const scroll = {
  init() {
    head = $('.top'); bar = $('.flowbar b');
    revIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revIO.unobserve(e.target); } }), { threshold: .1, rootMargin: '0px 0px -6% 0px' });
    $$('.rv,.sec').forEach(e => revIO.observe(e));
    // ambient motion rests while its place is off screen
    ambIO = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('away', !e.isIntersecting)));
    $$('.hero,.foot,.btn-gold').forEach(e => ambIO.observe(e));
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
    onScroll();
    if (!Q.still) startLenis();
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const id = a.getAttribute('href'), t = id === '#top' ? 0 : $(id);
      if (t === null) return;
      e.preventDefault();
      const url = t ? id : location.pathname + location.search;
      if (t ? location.hash !== id : location.hash) history.pushState(null, '', url);
      this.goTo(t);
      if (t) { if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
    });
    // the page can grow while it is on its way (a section arrives, the doors are pinned): aim again
    if (hasG) ST.addEventListener('refresh', () => { if (aim && lenis) travel(); });
    ['wheel', 'touchstart', 'keydown'].forEach(k => addEventListener(k, () => { aim = null; }, { passive: true }));
    addEventListener('popstate', () => { aim = null; });
    addEventListener('load', () => this.refresh());
    document.fonts?.ready.then(() => this.refresh());
  },
  /** Scroll to an element (or 0). */
  goTo(t, offset = 0) {
    aim = { t, offset };
    travel();
  },
  refresh() { if (!hasG) return; clearTimeout(refreshT); refreshT = setTimeout(() => ST.refresh(), 120); },
  pause() { stopLenis(); $$('.rv,.sec').forEach(e => e.classList.add('in')); },
  resume() { startLenis(); },
  destroy() { stopLenis(); removeEventListener('scroll', onScroll); revIO?.disconnect(); ambIO?.disconnect(); },
};

function travel() {
  const { t, offset } = aim, y = t === 0 ? 0 : Math.max(0, Math.round(t.getBoundingClientRect().top + scrollY - head.offsetHeight + offset));
  if (lenis) lenis.scrollTo(y, { duration: 1.2, onComplete: () => { aim = null; } }); else scrollTo({ top: y, behavior: Q.still ? 'auto' : 'smooth' });
}

function startLenis() {
  if (lenis || !hasG || !L) return;
  try {
    lenis = new L({ lerp: .11, smoothWheel: true });
    lenis.on('scroll', ST.update);
    G.ticker.lagSmoothing(0);
    offRaf = ticker.add(() => lenis?.raf(performance.now()));
  } catch (e) { lenis = null; }
}
function stopLenis() { offRaf?.(); offRaf = null; lenis?.destroy(); lenis = null; }

let compact = null;
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight, y = scrollY;
  if (bar) bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max).toFixed(4) : 0})`;
  const c = y > 80;
  if (c !== compact) { compact = c; head.classList.toggle('min', c); }
}

/** Calls fn once when `node` is at least `threshold` visible. Returns a cancel function. */
export function once(node, fn, threshold = .35, rootMargin = '0px') {
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold, rootMargin });
  io.observe(node);
  return () => io.disconnect();
}
/** Calls fn(true|false) as `node` enters and leaves the screen. */
export function watch(node, fn, threshold = .01, rootMargin = '0px') {
  let s = null;
  const io = new IntersectionObserver(es => { const v = es[es.length - 1].isIntersecting; if (v !== s) { s = v; fn(v); } }, { threshold, rootMargin });
  io.observe(node);
  return () => io.disconnect();
}

/** Gold dust: 22 particles at most, hero and footer only. */
export function dust(n = 22) {
  const hosts = $$('.dust'), each = [12, 10];
  hosts.forEach((d, i) => {
    let h = '';
    for (let k = 0; k < Math.min(each[i] ?? 0, n); k++) h += `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 78).toFixed(1)}%;animation-delay:${(-Math.random() * 3).toFixed(2)}s;animation-duration:${(2.6 + Math.random() * 2.4).toFixed(2)}s"></i>`;
    d.innerHTML = h;
  });
}

// Quality levels, the visitor's motion switch and the single animation loop.
import { store } from './utils.e890a264.js';

const root = document.documentElement;
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const ORDER = ['low', 'mid', 'high'];
export const CAPS = {
  high: { coins: 140, dpr: 2, blur: true },
  mid: { coins: 60, dpr: 1.5, blur: false },
  low: { coins: 16, dpr: 1, blur: false },
  still: { coins: 0, dpr: 2, blur: false },
};
const forced = new URLSearchParams(location.search).get('q'); // ?q=high for checks only
const saver = !!(navigator.connection && navigator.connection.saveData);
const listeners = new Set();
const tickers = new Set();

export const Q = {
  auto: ORDER.includes(forced) ? forced : saver ? 'low' : 'mid',
  still: RM.matches || store.get('re-motion') === 'off' || forced === 'still',
  dropped: false,
  fps: 0,
  get level() { return this.still ? 'still' : this.auto; },
  get caps() { return CAPS[this.level]; },
  get reduced() { return RM.matches; },
  /** fn(level, previousLevel) */
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  setStill(v, remember = true) {
    if (RM.matches) v = true;
    if (remember && !RM.matches) store.set('re-motion', v ? 'off' : 'on');
    if (v === this.still) return;
    const prev = this.level;
    this.still = v;
    apply(prev);
  },
  setLevel(l) {
    if (l === this.auto) return;
    const prev = this.level;
    this.auto = l;
    if (!this.still) apply(prev);
  },
};

function apply(prev) {
  root.classList.toggle('still', Q.still);
  root.dataset.q = Q.level;
  if (prev !== Q.level) listeners.forEach(f => { try { f(Q.level, prev); } catch (e) { console.error(e); } });
}
RM.addEventListener?.('change', () => {
  const prev = Q.level;
  Q.still = RM.matches || store.get('re-motion') === 'off';
  apply(prev);
});

/* ---------- one loop for everything: gsap.ticker, or a plain rAF loop if GSAP did not load ---------- */
let last = 0, running = false;
function frame(now) {
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
  measure(now, last ? now - last : 0);
  last = now;
  tickers.forEach(f => f(dt, now / 1000));
}
function loop(now) {
  if (!running) return;
  frame(now);
  requestAnimationFrame(loop);
}
export const ticker = {
  start() {
    if (running) return;
    running = true;
    last = 0;
    if (window.gsap) window.gsap.ticker.add(gsapFrame); else requestAnimationFrame(loop);
  },
  stop() {
    running = false;
    window.gsap?.ticker.remove(gsapFrame);
  },
  /** fn(dtSeconds, nowSeconds) → returns an unsubscribe function */
  add(fn) { tickers.add(fn); return () => tickers.delete(fn); },
};
function gsapFrame() { frame(performance.now()); }

/* ---------- frame rate watch: windows of two seconds, one way down after a drop ---------- */
let acc = 0, n = 0, armed = false, settled = 0;
export function armMeasure() { armed = true; acc = n = 0; }
function measure(now, ms) {
  if (!armed || forced || Q.still) return;
  if (document.hidden || ms > 400 || ms <= 0) { acc = n = 0; return; }
  acc += ms; n++;
  if (acc < 2000) return;
  const fps = Q.fps = 1000 * n / acc;
  acc = n = 0;
  const i = ORDER.indexOf(Q.auto);
  if (fps < 48 && i > 0) { Q.dropped = true; Q.setLevel(ORDER[i - 1]); return; }
  settled++;
  if (!Q.dropped && !saver && settled === 1 && fps > 56 && Q.auto === 'mid' && canHigh()) Q.setLevel('high');
}
const canHigh = () => matchMedia('(hover: hover) and (pointer: fine)').matches
  && (navigator.hardwareConcurrency || 4) >= 4 && (navigator.deviceMemory || 8) >= 4;

root.classList.toggle('still', Q.still);
root.dataset.q = Q.level;

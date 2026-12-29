// Small shared helpers.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
export const outCubic = k => 1 - Math.pow(1 - k, 3);
export const wait = ms => new Promise(r => setTimeout(r, ms));

/** Counting up in steps, so that amounts we never show ($590, $39) are not even passed through. Ends exactly on `end`. */
export const steps = (v, end, n) => v >= end ? end : Math.round(v / n) * n;
export const money = (v, d = 2) => '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const signed = (v, d = 2) => (v < 0 ? '−' : '') + money(v, d);

export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

// Restart a CSS animation class.
export function replay(node, cls) {
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
}

// localStorage and sessionStorage can throw in private windows.
export const store = {
  get(k, s = 'localStorage') { try { return window[s].getItem(k); } catch (e) { return null; } },
  set(k, v, s = 'localStorage') { try { window[s].setItem(k, v); } catch (e) { /* not available */ } },
};

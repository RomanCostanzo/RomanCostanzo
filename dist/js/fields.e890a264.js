// Number fields, rolling numbers and the verdict stamp, shared by the calculator and the ads dial.
import { clamp, el, rnd, outCubic } from './utils.e890a264.js';
import { Q, ticker } from './quality.e890a264.js';
import { audio } from './audio.e890a264.js';
import { profit, breakEven } from './math.e890a264.js';

const q = id => document.getElementById(id);
/** "1,200" and "1,234.50" are US thousands, "12,50" is a decimal comma. */
export function parse(text) {
  let s = String(text).replace(/[^0-9.,]/g, '');
  s = /^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s) ? s.replace(/,/g, '') : s.replace(/,/g, '.');
  const i = s.indexOf('.');
  return parseFloat(i < 0 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, ''));
}
export const num = (node, def = 0) => { const v = parse(node.value); return isFinite(v) ? v : def; };

/** What the calculator says right now, read from the fields. */
export const readCalc = () => profit({
  price: num(q('cPrice')), ship: num(q('cShip')), disc: num(q('cDisc')), cost: num(q('cCost')), off: q('cOff').checked,
  tx: num(q('fTx'), 6.5), pp: num(q('fPp'), 3), pf: num(q('fPf'), .25), lf: num(q('fLf'), .2), of: num(q('fOf'), 15), cap: num(q('fCap'), 100), target: num(q('cTm'), 30),
});
export const readAds = () => breakEven({ price: num(q('aPrice')), profit: num(q('aProfit')), cpc: num(q('aCpc')), cr: num(q('aCr')) });

/** en-US number inputs: dot decimal, arrows step the value, limits applied on blur. */
export function bindFields(root) {
  root.querySelectorAll('input[data-dec]').forEach(n => {
    if (n.dataset.last !== undefined) return;
    const dec = +n.dataset.dec, lim = x => { x = Math.max(+(n.dataset.min ?? 0), x); if (n.dataset.max !== undefined) x = Math.min(+n.dataset.max, x); return x; };
    const fire = () => n.dispatchEvent(new Event('input', { bubbles: true }));
    n.dataset.last = isFinite(parse(n.value)) ? n.value : n.defaultValue;
    n.addEventListener('input', () => {
      const v = n.value, c = n.selectionStart;
      let t = v.replace(/[^0-9.,]/g, '');
      const i = t.indexOf('.');
      if (i > -1) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/[.,]/g, '');
      if (t !== v) { n.value = t; try { n.setSelectionRange(c, c); } catch (e) { /* not a text field */ } }
    });
    n.addEventListener('blur', () => { const v = parse(n.value), was = n.value; n.value = isFinite(v) ? lim(v).toFixed(dec) : n.dataset.last; n.dataset.last = n.value; if (n.value !== was) fire(); });
    n.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const st = parseFloat(n.dataset.step) || 1, v = parse(n.value) || 0;
      n.value = lim(v + (e.key === 'ArrowUp' ? st : -st)).toFixed(dec);
      fire();
    });
  });
}

/* ---------- numbers ---------- */
const rolls = new Map();
let off = null;
/** Rolls node to `to` in ms, or sets it at once (ms = 0, motion off, or a value that is not finite). Never queues. */
export function roll(node, to, fmt, ms = 300) {
  const from = node._v;
  node._to = to;
  if (!ms || Q.still || !isFinite(to) || !isFinite(from) || from === to) { rolls.delete(node); node._v = to; const t = fmt(to); if (node.textContent !== t) node.textContent = t; return; }
  rolls.set(node, { from, to, fmt, ms, t0: performance.now() }); // real time: an answer must not slow down with the frames
  if (!off) off = ticker.add(() => {
    const now = performance.now();
    rolls.forEach((r, n) => {
      const k = clamp((now - r.t0) / r.ms, 0, 1), v = k === 1 ? r.to : r.from + (r.to - r.from) * outCubic(k);
      n._v = v; n.textContent = r.fmt(v);
      if (k === 1) rolls.delete(n);
    });
    if (!rolls.size) { off(); off = null; }
  });
}
/** Ends every running roll on its final number. */
export function settle() { rolls.forEach((r, n) => { n._v = r.to; n.textContent = r.fmt(r.to); }); rolls.clear(); }
Q.on(l => { if (l === 'still') settle(); });

/* ---------- stamp ---------- */
/** Sets the verdict stamp. Drops from 1.6 to 1 in 180 ms with gold dust, at most once every 700 ms. */
export function stamp(node, label, cls, { quiet = false, shake = null } = {}) {
  if (node.textContent === label) return false;
  node.textContent = label;
  node.className = 'stamp ' + cls;
  const now = performance.now();
  const at = node.getBoundingClientRect();
  if (quiet || Q.still || at.bottom < 0 || at.top > innerHeight || now - (node._hit || -1e9) < 700) return true; // off screen: change quietly
  node._hit = now;
  node.animate([{ transform: 'rotate(-5deg) scale(1.6)', opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'rotate(-5deg) scale(1)', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.5,0,.9,.6)' });
  setTimeout(() => {
    if (Q.still) return;
    const r = node.getBoundingClientRect();
    audio.play('stamp', { x: r.left + r.width / 2 });
    audio.haptic();
    dustAt(node);
    shake?.animate([0, -2, 2, -1, 1, 0].map(x => ({ transform: `translate(${x}px,${Math.abs(x) / 2}px)` })), { duration: 160 });
  }, 170);
  return true;
}
/** Gold dust flying out from the edges of a node. */
export function dustAt(node, n = 10) {
  const r = node.getBoundingClientRect(), box = el('div', 'sdust');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `position:absolute;left:${r.left + r.width / 2}px;top:${r.top + scrollY + r.height / 2}px;z-index:30;pointer-events:none`;
  document.body.append(box);
  for (let i = 0; i < n; i++) {
    const s = rnd(3, 7), a = i / n * Math.PI * 2 + rnd(-.2, .2), x = Math.cos(a) * r.width / 2, y = Math.sin(a) * r.height / 2, d = el('i');
    d.style.cssText = `position:absolute;width:${s}px;height:${s}px;margin:${-s / 2}px;border-radius:50%;background:${i % 3 ? '#fad65a' : '#e8b01c'}`;
    box.append(d);
    d.animate([{ transform: `translate(${x}px,${y}px) scale(1)`, opacity: 1 }, { transform: `translate(${x * 1.35 + Math.cos(a) * 22}px,${y * 1.5 + Math.sin(a) * 18}px) scale(.2)`, opacity: 0 }], { duration: rnd(380, 560), easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' });
  }
  setTimeout(() => box.remove(), 620);
}

/** Polite announcement, 500 ms after the last change only. */
export function announcer(node) {
  let t = 0;
  return text => { clearTimeout(t); t = setTimeout(() => { node.textContent = text; }, 500); };
}

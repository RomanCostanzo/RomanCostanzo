// The three doors: Rex walks to each one, the seal breaks, the stone leaves open and the total grows.
// The finished look is only CSS classes (.open, .done); everything here is the way to get there.
import { $, $$, el, rnd, lerp, steps } from './utils.e890a264.js';
import { Q, ticker } from './quality.e890a264.js';
import { EXAMPLE } from './config.js';
import { rex } from './rex.e890a264.js';
import { audio } from './audio.e890a264.js';
import { CoinField } from './coins.e890a264.js';
import { roll, dustAt } from './fields.e890a264.js';
import { hasG, scroll, watch } from './scroll.e890a264.js';

const G = window.gsap, ST = window.ScrollTrigger;
const WIDE = '(min-width:981px)', PIN = WIDE + ' and (min-height:701px)';
const COINS = [8, 4, 3], AT = [.02, .18, .36];         // coins per door, pin progress that opens each door
const CRACK = 'M22 0 26 12 17 22 27 34 20 45 25 58M17 22 6 27 2 36M27 34 38 37 44 47';
const CUT = [[-82, 9], [-24, -8], [30, 7], [96, -9], [150, 8], [214, -7]];  // seal wedges: angle, jag

let sec, pinBox, body, casesBox, host, walker, owl, total, line, field, mm, st = null;
let doors = [], queue = [], offs = [], seen = false, done = false, slot = 0, next = 0, hold = 0, offPump = null;

export default {
  init() {
    sec = $('#leaks'); pinBox = $('.leaks-pin', sec); body = $('.lbody', sec); casesBox = $('.cases', sec); walker = $('.lrex', sec);
    total = $('#leakTotal'); owl = rex('#leakRex');
    doors = $$('.case', sec).map((c, i) => ({ c, i, amt: +c.dataset.amt, seal: $('.seal', c), card: $('.case-in', c), step: 0, tls: [] }));   // step: 0 closed, 1 opening, 2 counted, 3 finished
    doors.forEach(d => {
      d.card.insertAdjacentHTML('beforeend', `<svg class="lcrack" viewBox="0 0 48 60" aria-hidden="true" style="--cd:${.2 + d.i * .4}s"><path class="a" d="${CRACK}"/><path class="h" d="${CRACK}"/><path class="c" d="${CRACK}"/></svg>`);
      const click = e => { if (!d.step) { if (!e.detail) bring(d); request(d, true); } }, focus = () => { if (d.seal.matches(':focus-visible')) bring(d); };
      d.c.addEventListener('click', click); d.seal.addEventListener('focus', focus);
      offs.push(() => { d.c.removeEventListener('click', click); d.seal.removeEventListener('focus', focus); });
    });
    line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    line.setAttribute('class', 'lline'); line.setAttribute('aria-hidden', 'true');
    line.innerHTML = '<path class="u" pathLength="1"/><path pathLength="1"/>';
    setHost(matchMedia(WIDE).matches);
    sec.classList.add('armed');
    const ro = new ResizeObserver(() => { if (done) drawLine(); });
    ro.observe(pinBox); offs.push(() => ro.disconnect());
    if (Q.still || !hasG) { finishAll(); return; }
    total._v = 0; total.textContent = fmt(0);
    offs.push(watch(sec, v => { seen = v; if (!v) leave(); }));
    // the visitor is already past this section (a link to a section below, a reload): open doors, no pin, the page does not move
    if (sec.getBoundingClientRect().bottom < innerHeight / 2) finishAll();
    mm = G.matchMedia();
    mm.add({ pin: PIN, free: 'not all and ' + PIN, wide: WIDE }, ({ conditions: c }) => {
      setHost(c.wide);
      if (seen) requestAnimationFrame(() => shift(pinBox.getBoundingClientRect().top - (st ? 0 : 80)));      // turned or resized while reading: stay here
      if (doors.every(d => d.step)) return undefined;
      const off = c.pin && pinBox.offsetHeight <= innerHeight + 2 ? pinMode() : freeMode();
      const past = ST.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onLeave: finishAll, onRefresh: s => { if (s.progress === 1) finishAll(); } });
      return () => { doors.forEach(d => { if (d.step) finish(d); }); past.kill(); off(); };
    });
  },
  /** Motion off: everything open, in place, and the reader stays on the same line of the page. */
  pause() {
    const y = pinBox.getBoundingClientRect().top;
    finishAll(); mm?.revert(); mm = null;
    if (y < innerHeight) shift(pinBox.getBoundingClientRect().top - y);
  },
  resume() { sec.classList.remove('now'); },
  destroy() { mm?.revert(); offs.forEach(f => f()); offPump?.(); field?.destroy(); line.remove(); },
};

const fmt = v => '−$' + steps(v, total._to ?? v, 2);
/** Moves the page at once. ScrollTrigger is told too: it caches the position and its next refresh would put the old one back. */
function shift(by) { scrollBy({ top: by, behavior: 'instant' }); if (hasG) ST.getScrollFunc(window)(scrollY); }
const isWide = () => matchMedia(WIDE).matches;
/** The box that holds the coins and the gold line: the whole row on desktop, the column of cards on phones. */
function setHost(wide) {
  const h = wide ? body : casesBox;
  owl.el.classList.toggle('mir', wide && done);
  if (h === host) return;
  host = h; host.append(line);
  field?.destroy(); field = null;
  if (!Q.still && hasG) field = new CoinField(host, { pad: { t: 60, r: 90, b: 34, l: 90 }, size: 26, hold: 1500, priority: .1 });
}

/* ---------- when a door opens ---------- */
function pinMode() {
  const check = s => { if (performance.now() > hold) AT.forEach((p, i) => { if (s.progress >= p) request(doors[i]); }); };
  st = ST.create({ trigger: pinBox, start: 'top top', end: () => '+=' + Math.round(innerHeight * 1.8), pin: true, anticipatePin: 1, refreshPriority: 1, onUpdate: check, onRefresh: check });
  return () => { st.kill(true); st = null; };
}
function freeMode() {
  const io = new IntersectionObserver(es => es.forEach(e => {
    // 45% of the card, or most of the screen when the card is taller than the screen
    if (e.intersectionRatio >= .45 || e.intersectionRect.height > innerHeight * .55) doors.slice(0, 1 + doors.findIndex(d => d.c === e.target)).forEach(d => request(d));
  }), { threshold: [.15, .25, .35, .45] });
  doors.forEach(d => io.observe(d.c));
  return () => io.disconnect();
}
/** Asks for a door. Scroll requests wait their turn; a click or a key opens at once. */
function request(d, now = false) {
  if (d.step || Q.still || !hasG) return;
  if (now) { queue = queue.filter(q => q !== d); play(d); return; }
  if (!queue.includes(d)) queue.push(d);
  if (offPump) return;
  let y = scrollY, v = 0;
  offPump = ticker.add((dt, t) => {
    v = lerp(v, Math.abs(scrollY - y) / dt, .3); y = scrollY;
    if (!queue.length) { offPump(); offPump = null; return; }
    if (!seen || t < next || v > innerHeight * 2.5) return;      // one at a time, and not while the page flies by
    const q = queue.shift(), r = q.c.getBoundingClientRect();
    if (r.bottom < 80 || r.top > innerHeight) finish(q); else play(q);
  });
}
/** Off screen: nothing keeps running. Doors already passed are simply open. */
function leave() {
  if (sec.getBoundingClientRect().bottom < innerHeight / 2) { finishAll(); return; }
  queue.length = 0;
  doors.forEach(d => { if (d.step) finish(d); });
}

/* ---------- one door ---------- */
function play(d) {
  const x = () => { const r = d.c.getBoundingClientRect(); return r.left + r.width / 2; };
  d.step = 1;
  d.c.classList.add('opening');
  d.seal.setAttribute('aria-expanded', 'true');
  const at = Math.max(.3, walk(d.i) - .12), spot = el('i', 'spot'), fx = el('div', 'fx');
  fx.setAttribute('aria-hidden', 'true'); fx.append(spot); d.c.append(fx);
  next = performance.now() / 1000 + at + .75; // the next lens starts while the last coins still fall
  const w = d.c.offsetWidth, h = d.c.offsetHeight, side = Math.min(w * .62, 260);
  d.tls.push(G.timeline({ onComplete: () => finish(d) })
    // the lens light slides over the seal
    .fromTo(spot, { x: -side, y: h * .16, scale: .7 }, { x: 0, y: -2, scale: 1, duration: .5, ease: 'power2.inOut' }, at)
    .to(spot, { opacity: 1, duration: .14, ease: 'none' }, at)
    .to(spot, { scale: 1.5, opacity: 0, duration: .22, ease: 'power2.out' }, at + .62)
    .add(() => { shatter(d); audio.play('seal', { x: x() }); }, at + .54)
    // the leaves (their .8s heavy curve is in the css)
    .add(() => { d.c.classList.add('open'); audio.play('stone', { x: x() }); audio.haptic(); }, at + .74)
    .add(() => { d.step = 2; pour(d); audio.play('coinPour', { x: x() }); count(700); }, at + 1.12)
    .add(() => { d.step = 3; if (doors.every(o => o.step === 3)) finale(); }, at + 1.72)
    .to({}, { duration: .1 }, at + 1.9));
}
/** Six wedges with the same drawing: first the gaps show, then they fly and fall. */
function shatter(d) {
  const pt = (a, r) => `${(50 + r * Math.cos(a * Math.PI / 180)).toFixed(1)}% ${(48 + r * Math.sin(a * Math.PI / 180)).toFixed(1)}%`;
  const box = el('div', 'frags'), inner = $('.seal-in', d.seal).innerHTML;
  box.setAttribute('aria-hidden', 'true');
  CUT.forEach(([a, j], i) => {
    const [b, k] = CUT[(i + 1) % 6], e = b < a ? b + 360 : b;
    box.insertAdjacentHTML('beforeend', `<span class="seal-in" style="clip-path:polygon(52% 49%,${pt(a + j, 26)},${pt(a, 78)},${pt((a + e) / 2, 92)},${pt(e, 78)},${pt(e + k, 26)})">${inner}</span>`);
  });
  if (document.activeElement === d.seal) { d.card.tabIndex = -1; d.card.focus({ preventScroll: true }); }
  d.c.append(box);
  d.c.classList.add('broken');
  const mid = CUT.map(([a], i) => (a + (i < 5 ? CUT[i + 1][0] : CUT[0][0] + 360)) / 2 * Math.PI / 180), f = [...box.children];
  d.tls.push(G.timeline()
    .to(f, { x: i => Math.cos(mid[i]) * 5, y: i => Math.sin(mid[i]) * 5, duration: .1, ease: 'power4.out' })
    .to(f, { x: i => Math.cos(mid[i]) * rnd(80, 130), duration: .66, ease: 'power2.out' }, .15)
    .to(f, { y: i => Math.sin(mid[i]) * 50 - 46, duration: .24, ease: 'power2.out' }, .15)
    .to(f, { y: () => rnd(150, 210), duration: .42, ease: 'power2.in' }, .39)
    .to(f, { rotation: () => rnd(90, 230) * (Math.random() < .5 ? -1 : 1), duration: .66, ease: 'none' }, .15)
    .to(f, { opacity: 0, duration: .12, ease: 'none' }, .69));
}
function pour(d) {
  if (!field) return;
  const p = field.pad, c = d.c, y = p.t + c.offsetTop + c.offsetHeight;
  field.burst(p.l + c.offsetLeft + c.offsetWidth / 2, y - c.offsetHeight * .52, COINS[d.i], { vy: -430, sy: 90, sx: Math.min(200, c.offsetWidth * .62), every: .055, grow: .2, floor: () => y - 6, quiet: true });
}
/** The total is always the sum of the doors opened so far. */
function count(ms) { roll(total, doors.reduce((s, d) => s + (d.step > 1 ? d.amt : 0), 0), fmt, ms); }
/** Ends a door in its final state, whatever was running. Also opens it quietly. */
function finish(d) {
  const was = d.step;
  d.step = 3;
  d.tls.forEach(t => t.kill()); d.tls.length = 0;
  $$('.fx,.frags', d.c).forEach(n => n.remove());
  if (document.activeElement === d.seal) { d.card.tabIndex = -1; d.card.focus({ preventScroll: true }); }
  d.seal.setAttribute('aria-expanded', 'true');
  d.c.classList.toggle('now', !d.c.classList.contains('open')); d.c.classList.add('open', 'broken'); d.c.classList.remove('opening');
  if (was < 2) count(0);
  if (was < 3 && doors.every(o => o.step === 3)) finale(true);
}
function finishAll() {
  queue.length = 0;
  doors.forEach(d => { if (d.step < 3 || d.tls.length) finish(d); });
  if (!done) finale(true); else rest();
}

/* ---------- Rex ---------- */
/** Walks to the left side of door k (3 = the end of the row). Opened cards step aside. Returns seconds. */
function walk(k, leap = false) {
  if (!isWide()) { const r = doors[Math.min(k, 2)].c.getBoundingClientRect(); owl.hop(); owl.lookAt(r.left + r.width, 0); return .3; }
  if (k === slot) { owl.hop(); return .42; }
  const all = [walker, ...doors.map(d => d.c)], left = () => all.map(n => n.getBoundingClientRect().left), was = left();
  G.killTweensOf(all); G.set(all, { clearProps: 'transform' });
  const steps = leap ? 1 : Math.min(3, Math.abs(k - slot) + 1), one = leap ? .6 : .28, T = steps * one;
  body.dataset.slot = slot = k;
  const now = left(), dx = was[0] - now[0], tl = G.timeline();
  all.forEach((n, i) => { if (i && Math.abs(was[i] - now[i]) > 1) G.fromTo(n, { x: was[i] - now[i] }, { x: 0, duration: T, ease: 'power2.inOut', clearProps: 'transform' }); });
  G.set(walker, { x: dx });
  for (let s = 0; s < steps; s++) {
    tl.to(walker, { x: dx * (1 - (s + 1) / steps), duration: one * .8, ease: leap ? 'sine.inOut' : 'power1.inOut' }, s * one + one * .12);
    if (leap) tl.to(walker, { y: -150, duration: .25, ease: 'power2.out' }, .06).add(() => { owl.el.classList.add('mir'); }, .31).to(walker, { y: 0, duration: .25, ease: 'power2.in' }, .31);
    else tl.add(() => { owl.hop(); }, s * one);
  }
  tl.set(walker, { clearProps: 'transform' });
  return T;
}
/** Rex at the end of the row, looking back at the open doors. */
function rest() {
  const all = [walker, ...doors.map(d => d.c)];
  if (hasG) { G.killTweensOf(all); G.set(all, { clearProps: 'transform' }); }
  body.dataset.slot = slot = 3; owl.el.classList.toggle('mir', isWide());
}
/** Third door: Rex jumps, the cracks light up and one gold line ties them together. */
function finale(quiet = false) {
  if (done) return;
  done = true;
  if (quiet) {
    rest(); drawLine(); sec.classList.add('done', 'now');
    if (!Q.still) requestAnimationFrame(() => requestAnimationFrame(() => sec.classList.remove('now')));
    return;
  }
  const wide = isWide(), T = wide ? walk(3, true) : 0;
  audio.play('wing', { x: innerWidth * .7 });
  if (!wide) owl.hop();
  setTimeout(() => { if (Q.still) return; if (wide) { owl.hop(); dustAt($('.rx-shadow', walker), 9); } owl.pose('present'); }, T * 1000);
  setTimeout(() => { drawLine(); sec.classList.add('done'); }, T * 250);
  setTimeout(() => owl.pose('lens'), 5200);
}
/** Crack to crack: along the lintels when the doors are in a row, down the right side when they are stacked. */
function drawLine() {
  const p = doors.map(d => { const k = $('.lcrack', d.c); return { x: d.c.offsetLeft + k.parentNode.clientWidth - 20 - 20, y: d.c.offsetTop + 2, r: d.c.offsetLeft + d.c.offsetWidth }; });
  const row = p[0].y === p[1].y, u = 10, o = p.map(q => ({ ...q, l: q.y - 11 }));
  let s = `M${o[0].x} ${o[0].y}V${o[0].l}`;
  for (let i = 1; i < 3; i++) s += row ? `H${o[i].x}V${o[i].y}V${o[i].l}` : `H${o[i].r + 5 - u}q${u} 0 ${u} ${u}V${o[i].l - u}q0 ${u} ${-u} ${u}H${o[i].x}V${o[i].y}V${o[i].l}`;
  $$('path', line).forEach(n => n.setAttribute('d', s));
}

/** Keyboard: puts the door in full view, also when the section is held in place. */
function bring(d) {
  const head = $('.top').offsetHeight;
  if (st) { hold = performance.now() + 1500; if (scrollY < st.start - 2 || scrollY > st.end + 2) scroll.goTo(pinBox.parentNode, head + 3); return; }
  const r = d.c.getBoundingClientRect(), bar = isWide() ? 0 : 84;
  if (r.top < head + bar || r.bottom > innerHeight) scroll.goTo(d.c, -bar - 28);
}

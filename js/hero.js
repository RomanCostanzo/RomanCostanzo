// The hero: the channel fills, cracks, and the example numbers follow the coins.
import { $, $$, clamp, fine, outCubic, el, rnd } from './utils.js';
import { Q, ticker } from './quality.js';
import { EXAMPLE } from './config.js';
import { rex } from './rex.js';
import { audio } from './audio.js';
import { hasG, once, watch } from './scroll.js';
import { Aqueduct } from './aqueduct.js';

const G = window.gsap, ST = window.ScrollTrigger;
const root = document.documentElement;
let aq, owl, tl, offs = [], played = false, lines, guide, triggers = [], tiltOff;
const N = {};

const out = { sales: $('#hvSales'), bank: $('#hvBank'), leak: $('#hvLeak') };
function finalNumbers() {
  out.sales.textContent = '$' + EXAMPLE.sales; out.bank.textContent = '$' + EXAMPLE.bank; out.leak.textContent = '−$' + EXAMPLE.leak;
  out.bank.classList.remove('muted'); out.bank.classList.add('neg');
  N.dash.classList.add('chips-on'); $('#rowLeak').classList.add('show');
}

export const hero = {
  init() {
    N.pin = $('.hero-pin'); N.dash = $('#dash'); N.scene = $('.dash-scene'); N.tilt = $('.dash-tilt'); N.visual = $('.hero-visual'); N.rex = $('.hero-rex'); N.panel = $('.panel', N.dash);
    owl = rex(N.rex);
    aq = new Aqueduct($('.hero .aq'), { crack: crackX });
    makeLines();
    offs.push(watch($('.hero .aq'), v => audio.ambience(v || footerOn), .05));
    bindMagnet();
    if (Q.still || !hasG) { stillState(); return; }
    startIntro();
    bindScroll(); bindTilt();
  },
  pause() { tl?.kill(); tl = null; triggers.forEach(t => t.kill()); triggers = []; tiltOff?.(); stillState(); },
  resume() {
    stillState();
    aq.field.stream && (aq.field.quietLoss = true, aq.field.layStream()); // the coins spin again
    aq.leakEvery(1.2); bindScroll(); bindTilt();
  },
  destroy() { this.pause(); offs.forEach(f => f()); aq.destroy(); lines.remove(); guide?.remove(); },
};
export let footerOn = false;
export const setFooterOn = v => { footerOn = v; };

function stillState() {
  played = true;
  root.classList.remove('intro', 'intro-short');
  N.pin.classList.remove('go', 'wait', 'wait-rex');
  finalNumbers();
  owl.pose('point');
  if (hasG) G.set([N.scene, N.rex, N.visual, '.hero-copy', '.hero .aq'], { clearProps: 'transform,opacity' });
  aq.still({ cracked: true });
  requestAnimationFrame(() => { drawLines(true); });
}

/* ---------- intro hand-over ---------- */
function startIntro() {
  const veil = $('#intro'), run = root.classList.contains('intro'), anim = run && veil.getAnimations ? veil.getAnimations()[0] : null;
  const t = anim ? Number(anim.currentTime) || 0 : 9e9;
  let gone = false;
  if (run) N.pin.classList.add('wait');
  const go = covered => { if (gone) return; gone = true; off(); if (covered) N.pin.classList.add('go'); setTimeout(() => scene(covered), covered ? 250 : 0); };
  // the veil is gone: forget the intro state
  const done = () => root.classList.remove('intro', 'intro-short', 'intro-skip');
  if (veil.getAnimations) setTimeout(done, run ? Math.max(700, 2100 - Math.min(t, 2100)) : 600);
  const skip = () => { root.classList.add('intro-skip'); go(true); };
  const off = () => ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(k => removeEventListener(k, skip));
  if (t < 1300) {
    ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(k => addEventListener(k, skip, { passive: true }));
    setTimeout(() => go(true), 1300 - t);
  } else go(false);
}

/* ---------- the scene ---------- */
function scene(covered) {
  if (Q.still || played) return;
  // the dashboard waits, hidden, until it is on screen (phones show the copy first)
  N.pin.classList.add('wait');
  out.sales.textContent = '$0'; out.bank.textContent = '—'; out.bank.classList.remove('neg'); out.bank.classList.add('muted'); out.leak.textContent = '−$0';
  const start = () => { if (!played && !Q.still) { played = true; play(); } };
  if (innerWidth >= 980) offs.push(once(N.panel, start, .3));
  else {
    // phones: the dashboard shows at once, the story waits until its numbers are on screen
    N.pin.classList.replace('wait', 'wait-rex');
    offs.push(once(N.rex, start, .5));
  }
}
function play() {
  const S = EXAMPLE, o = { s: 0, l: 0 }, at = 0, small = innerWidth < 980;
  aq.field.quietLoss = false;
  owl.pose('fly');
  tl = G.timeline();
  tl.add(() => N.pin.classList.remove('wait', 'wait-rex'), at)
    // dashboard rises and settles from 12 degrees
    .fromTo(N.scene, small ? { y: 0 } : { y: 90, opacity: 0, rotationX: 12, transformPerspective: 1300, transformOrigin: '50% 100%' }, { y: 0, opacity: 1, rotationX: 0, duration: .95, ease: 'back.out(1.25)' }, at + .1)
    // Rex lands
    .fromTo(N.rex, { x: -150, y: -260, rotation: -16, opacity: 0 }, { x: 0, y: 0, rotation: 0, duration: .62, ease: 'power2.in' }, at + .35)
    .to(N.rex, { opacity: 1, duration: .12, ease: 'none' }, at + .35)
    .add(() => audio.play('wing', { x: N.rex.getBoundingClientRect().left }), at + .4)
    .add(() => { owl.pose('point'); owl.hop(); puff(); }, at + .97)
    // coins fill the channel while Sales counts up
    .add(() => aq.fill(950), at + .7)
    .to(o, { s: S.sales, duration: .9, ease: 'power2.out', onUpdate: () => { out.sales.textContent = '$' + Math.round(o.s / 4) * 4; } }, at + .75) // steps of 4: no stray amounts on the way
    // phones: the crack waits for the channel to be on screen, 1.6 s at most
    .add(() => { if (!small) return; let go = () => { go = null; seen(); clearTimeout(late); tl?.play(); }; const late = setTimeout(() => go?.(), 1600), seen = once(aq.canal, () => go?.(), .6); tl.pause(); offs.push(() => { seen(); clearTimeout(late); }); }, at + 1.72)
    // the crack
    .add(() => { aq.crack(); shake(3, .18); }, at + 1.75)
    .add(() => { out.bank.classList.remove('muted'); out.bank.classList.add('neg'); $('#rowBank').classList.add('flash'); $('#rowLeak').classList.add('show'); aq.field.lose(Math.max(6, Math.round(aq.field.lanes.length * S.leak / S.sales)), .055); }, at + 1.98)
    .to(o, { l: S.leak, duration: .95, ease: 'power1.inOut', onUpdate: () => { const v = Math.round(o.l); out.bank.textContent = '$' + (S.sales - v); out.leak.textContent = '−$' + v; } }, at + 1.98)
    // three labels, each tied to the crack
    .add(() => { N.dash.classList.add('chips-on'); drawLines(); }, at + 2.85)
    .add(() => aq.leakEvery(1.2), at + 4.1);
}
function puff() {
  const p = el('div', 'puff', '<i></i>'.repeat(9));
  p.setAttribute('aria-hidden', 'true');
  [...p.children].forEach((c, i) => { const a = Math.PI * (i / 8), d = rnd(34, 74); c.style.cssText = `--x:${(-Math.cos(a) * d).toFixed(0)}px;--y:${(-Math.sin(a) * d * .32).toFixed(0)}px;--z:${rnd(8, 18).toFixed(0)}px`; });
  N.rex.append(p); setTimeout(() => p.remove(), 800);
}
/** Small shake of the scene. */
function shake(px, sec) { if (Q.still) return; G.fromTo('.hero-shake', { x: 0 }, { keyframes: { x: [0, -px, px, -px * .6, px * .4, 0], y: [0, px * .5, -px * .4, px * .3, 0, 0] }, duration: sec, ease: 'none', clearProps: 'transform' }); }

/* ---------- gold lines: label → crack ---------- */
function crackX() {
  const c = $('.chips', N.dash || document), p = $('.hero .aq');
  if (!c || !p) return innerWidth * .7;
  const r = chipBox(c), h = p.getBoundingClientRect();
  return clamp(r.left - h.left - (innerWidth < 980 ? 16 : 34), 60, h.width - 70);
}
// position without the 3D tilt
function chipBox(c) { let x = 0, n = c; const w = c.offsetWidth; while (n && !n.classList.contains('hero-pin')) { x += n.offsetLeft; n = n.offsetParent; } const l = $('.hero-pin').getBoundingClientRect().left + x; return { left: l, right: l + w }; }
function makeLines() {
  lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  lines.setAttribute('class', 'leaklines'); lines.setAttribute('aria-hidden', 'true');
  lines.innerHTML = '<path pathLength="1"/><path pathLength="1"/><path pathLength="1"/>';
  $('.hero-shake').append(lines);
  const ro = new ResizeObserver(() => { aq.place(); ground(); if (lines.classList.contains('on')) drawLines(true); });
  ro.observe(N.pin); offs.push(() => ro.disconnect());
}
function drawLines(now = false) {
  const h = $('.hero-shake').getBoundingClientRect(), m = aq.mouth(), mx = m.x - h.left, my = m.y - h.top;
  $$('.chip', N.dash).forEach((c, i) => {
    const r = c.getBoundingClientRect(), x = r.left - h.left + 1, y = r.top - h.top + r.height / 2, ex = mx + (i - 1) * 7, k = Math.max(14, x - ex);
    lines.children[i].setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}C${(x - k * .7).toFixed(1)} ${y.toFixed(1)} ${ex.toFixed(1)} ${(y + 10).toFixed(1)} ${ex.toFixed(1)} ${(y + Math.min(60, (my - y) * .5)).toFixed(1)}L${ex.toFixed(1)} ${my.toFixed(1)}`);
  });
  lines.classList.toggle('now', now); lines.classList.add('on');
}

/* ---------- pointer ---------- */
function bindTilt() {
  if (!fine() || Q.still) return;
  let tx = 0, ty = 0, cx = 0, cy = 0;
  const h = $('.hero'), mv = e => {
    tx = (e.clientX / innerWidth - .5) * 14; ty = -(e.clientY / innerHeight - .5) * 10;
    const r = N.panel.getBoundingClientRect();
    N.panel.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%'); N.panel.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
  }, lv = () => { tx = ty = 0; };
  h.addEventListener('pointermove', mv, { passive: true }); h.addEventListener('pointerleave', lv);
  const off = ticker.add(dt => {
    if (Math.abs(tx - cx) + Math.abs(ty - cy) < .02) return;
    const k = Math.min(1, dt * 6); cx += (clamp(tx, -7, 7) - cx) * k; cy += (clamp(ty, -7, 7) - cy) * k;
    N.tilt.style.transform = `rotateX(${cy.toFixed(2)}deg) rotateY(${cx.toFixed(2)}deg)`;
    if (lines.classList.contains('on') && scrollY < innerHeight) drawLines(true);
  });
  tiltOff = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerleave', lv); off(); N.tilt.style.transform = ''; };
}
function bindMagnet() {
  if (!fine()) return;
  $$('[data-magnet]').forEach(b => {
    b.addEventListener('pointermove', e => { if (Q.still) return; const r = b.getBoundingClientRect(); b.style.setProperty('--dx', clamp((e.clientX - r.left - r.width / 2) * .12, -6, 6).toFixed(1) + 'px'); b.style.setProperty('--dy', clamp((e.clientY - r.top - r.height / 2) * .22, -6, 6).toFixed(1) + 'px'); });
    b.addEventListener('pointerleave', () => { b.style.setProperty('--dx', '0px'); b.style.setProperty('--dy', '0px'); });
  });
}

/* ---------- leaving the hero ---------- */
function bindScroll() {
  if (!hasG || Q.still) return;
  const st = ST.create({ trigger: '#top', start: 'top top', end: 'bottom top', onUpdate: s => { aq.scroll = s.progress; } });
  const t2 = G.to(N.visual, { scale: .94, y: 26, transformOrigin: '50% 60%', ease: 'none', scrollTrigger: { trigger: '#top', start: () => innerWidth < 980 ? 'center top' : 'top top', end: 'bottom top', scrub: .4 } });
  const t3 = G.to(lines, { opacity: 0, ease: 'none', scrollTrigger: { trigger: '#top', start: () => innerWidth < 980 ? '55% top' : '6% top', end: () => innerWidth < 980 ? '75% top' : '30% top', scrub: true } });
  triggers.push(st, t2.scrollTrigger, t3.scrollTrigger);
  // one coin leaves the crack and travels with the visitor to the scale
  if (!guide) { guide = el('i', 'coin guide'); guide.setAttribute('aria-hidden', 'true'); document.body.append(guide); }
  const target = $('#calcScale');
  if (!target) return;
  let a = null, b = null, side = null;
  const ss = (p, f, t) => { const k = clamp((p - f) / (t - f), 0, 1); return k * k * (3 - 2 * k); };
  const spot = () => { const m = aq.mouth(), r = target.getBoundingClientRect(); a = { x: m.x, y: m.y + scrollY }; b = { x: r.left + r.width * .24, y: r.top + scrollY + r.height * .5 };
    const box = target.closest('.crex'); if (getComputedStyle(box).position === 'sticky') b.y += box.parentNode.getBoundingClientRect().top - box.getBoundingClientRect().top; // its place in the page, not under the header
    const w = document.documentElement.clientWidth; side = w < 1000 ? (b.x < w / 2 ? 13 : w - 13) : null; };   // narrow pages: roll down the margin, never over the texts
  const g = ST.create({
    trigger: '#top', start: () => 'bottom 92%', endTrigger: target, end: 'top 65%', scrub: true, onRefresh: spot,
    onUpdate: s => {
      if (!a) spot();
      const p = s.progress, q = outCubic(p) * .35 + p * .65, x = side === null ? a.x + (b.x - a.x) * p * p * (3 - 2 * p) + Math.sin(p * Math.PI * 3) * 26 * (1 - p) : a.x + (side - a.x) * ss(p, 0, .13) + (b.x - side) * ss(p, .9, 1), y = a.y + (b.y - a.y) * q;
      guide.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(p * 540).toFixed(0)}deg) scaleX(${Math.max(.2, Math.abs(Math.cos(p * 14))).toFixed(2)})`;
      guide.style.opacity = p <= .001 || p >= .995 ? 0 : Math.min(1, p * 14, (1 - p) * 60);
      clearTimeout(parked); guide.classList.remove('parked');
      if (p > .001 && p < .985) parked = setTimeout(() => guide.classList.add('parked'), 200); // at rest halfway it steps aside: never on top of a field
      const landed = p > .985;
      if (landed !== this_landed) { this_landed = landed; target.dispatchEvent(new CustomEvent('guide', { detail: landed })); }
    },
  });
  triggers.push(g);
}
let this_landed = false, parked = 0;

/** Rex stands on the rim of the channel, at every size. */
function ground() {
  const y = n => { let t = 0; for (; n; n = n.offsetParent) t += n.offsetTop; return t; }, host = $('.hero .aq'), box = N.rex.offsetParent;
  if (!box || !aq.canal.offsetHeight) return;
  const rim = y(host) + aq.canal.offsetTop;
  N.rex.style.setProperty('--foot', Math.round(y(box) + box.clientHeight - rim - 5) + 'px');
}

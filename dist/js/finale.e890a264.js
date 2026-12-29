// FAQ (the calm zone) and the footer: Rex heals the crack and the channel runs full again.
import { $, $$, clamp, el, rnd } from './utils.e890a264.js';
import { Q, ticker } from './quality.e890a264.js';
import { rex } from './rex.e890a264.js';
import { audio } from './audio.e890a264.js';
import { hasG, once, watch, scroll } from './scroll.e890a264.js';
import { Aqueduct } from './aqueduct.e890a264.js';
import { setFooterOn } from './hero.e890a264.js';

const G = window.gsap, ST = window.ScrollTrigger;
let offs = [];

/* ---------- FAQ ---------- */
const OPEN = 260, items = new Map();
let ring, rate = 0, offSpin = null, sealSeen = false, calm;

function initFaq() {
  calm = rex('.grex');
  ring = $('.gring').animate?.([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 24000, iterations: Infinity });
  ring?.pause();
  $$('.faq-list details').forEach(d => {
    const s = $('summary', d), it = { d, s, open: d.open, an: null };
    const click = e => { if (Q.still || !d.animate) return; e.preventDefault(); move(it, !it.open, e); };
    const sync = () => { if (!it.an && it.open !== d.open) { it.open = d.open; spin(); scroll.refresh(); } }; // opened by the browser itself
    s.addEventListener('click', click); d.addEventListener('toggle', sync);
    offs.push(() => { s.removeEventListener('click', click); d.removeEventListener('toggle', sync); });
    items.set(d, it);
  });
  offs.push(watch($('.gseal'), v => { sealSeen = v; spin(); }));
}
/** Opens or closes from wherever the row is now, so quick clicks can never lock it. */
function move(it, open, e) {
  const { d, s } = it, from = d.offsetHeight;
  it.an?.cancel();
  it.open = d.open = true;
  d.classList.add('f-move'); d.classList.toggle('f-shut', !open);
  const line = d.offsetHeight - d.clientHeight, to = (open ? d.scrollHeight : s.offsetHeight) + line;
  it.open = open;
  it.an = d.animate({ height: [from + 'px', to + 'px'] }, { duration: OPEN, easing: 'cubic-bezier(.2,.8,.2,1)' });
  $('.ans', d).animate(open ? { opacity: [0, 1], transform: ['translateY(-8px)', 'none'] } : { opacity: [1, 0] }, { duration: open ? OPEN : OPEN * .6, easing: 'ease-out', fill: open ? 'none' : 'forwards' });
  it.an.onfinish = () => rest(it);
  if (open) { audio.play('open', { x: e?.clientX || undefined }); calm.nod(); }
  spin();
}
function rest(it) {
  it.an?.cancel(); it.an = null;
  $('.ans', it.d).getAnimations().forEach(a => a.cancel());
  it.d.classList.remove('f-move', 'f-shut');
  it.d.open = it.open;
  scroll.refresh();
}
/** The ring turns once every 24 s while it is on screen and every question is closed; it eases to rest. */
function spin() {
  if (!ring) return;
  const to = [...items.values()].some(i => i.open) ? 0 : 1;
  offSpin?.(); offSpin = null;
  if (Q.still || !sealSeen) { rate = 0; ring.pause(); return; }
  if (to === rate) return;
  ring.play();
  offSpin = ticker.add(dt => {
    rate += (to - rate) * Math.min(1, dt * 6);
    if (Math.abs(to - rate) < .02) { rate = to; offSpin(); offSpin = null; }
    ring.playbackRate = rate;
    if (!rate) ring.pause();
  });
}

/* ---------- footer ---------- */
const CALM = 34, DRY = .15;
let foot, scene, host, node, owl, aq, band, tl = null, st = null, offFlow = null, offPlay = null, phase = 'leak', front = 0, seen = false;

function initFoot() {
  foot = $('footer.foot'); scene = $('.fscene', foot); host = $('.aq', scene); node = $('.frex', scene);
  owl = rex(node);
  aq = new Aqueduct(host, { crack: crackX });
  band = $('.aq-wave b', host);
  aq.field.hold = 1500; aq.field.quietLoss = true;
  // after the repair no coin leaves the channel, whatever the window does
  const place = aq.place.bind(aq);
  aq.place = () => { place(); if (phase === 'leak' || !aq.field.stream) return; aq.field.stream.exit = null; if (Q.still) aq.field.drawStill(); };
  offs.push(watch(foot, v => {
    seen = v; foot.classList.toggle('f-on', v); setFooterOn(v);
    const h = $('.hero .aq')?.getBoundingClientRect();
    audio.ambience(v || !!(h && h.bottom > 0 && h.top < innerHeight));
    if (!v && tl) finish();
    flowing();
  }));
  if (Q.still || !hasG) return finish();
  host.classList.add('flowing'); aq.crack({ quiet: true });
  if (aq.field.stream) aq.field.stream.speed = CALM + 8;
  offPlay = once(host, play, .5, '-12% 0px 0px 0px');
  // jumped straight to the end of a phone page: part of the aqueduct is on screen, so it plays there too
  offs.push(once($('.fine', foot), () => { if (host.getBoundingClientRect().bottom > 90) play(); }, .9));
  drift();
}
/** On the solid pier nearest to Rex's left, so the crack never crosses an empty arch. */
function crackX() {
  const tile = $('.aq-arch', host).offsetHeight * 220 / 210;
  return Math.round((node.offsetLeft - node.offsetWidth * .5 + 80) / tile) * tile - 80;
}
function drift() { if (hasG && !st) st = ST.create({ trigger: scene, start: 'top bottom', end: 'bottom bottom', onUpdate: s => { aq.scroll = 1 - s.progress; } }); }
function flowing() {
  if (seen && !Q.still) offFlow ??= ticker.add(flow);
  else { offFlow?.(); offFlow = null; }
}
/** Which coins may show: a few that all drop through the crack, then everything the filling front has passed. */
function flow() {
  const f = aq.field, s = f.stream, z = f.size;
  if (!s) return;
  s.fill = s.target = s.enter = s.k = 1;
  f.lanes.forEach((c, i) => {
    const x = f.laneX(c);
    if (!c.mine) { c.mine = true; c.r = phase === 'full' || (phase === 'leak' && i * .618034 % 1 < DRY) ? 0 : 2; c.k = c.r ? 0 : 1; }
    if (phase === 'leak') {
      if (c.r || c.lost || x < s.exit - z * .3) return;
      c.lost = true;
      if (x < s.exit + z) f.spawn(s.exit + rnd(-3, 3), s.rim + z * .5, rnd(-18, 26), 20, { grow: .16, quiet: true, floor: () => null });
    } else if (phase === 'fill') { if (x < front) c.r = 0; }
    else if (front) { const d = front - x; if (d > 0 && d < 120) c.k = 1 + .7 * Math.sin(Math.PI * d / 120); } // the light lifts each coin once
  });
}

/** Centre of the lens relative to Rex's centre, for a wing angle and a lean of the body (Rex is mirrored). */
function lensAt(wing, lean) {
  const w = node.offsetWidth, h = w * 820 / 935, a = wing * Math.PI / 180, l = lean * Math.PI / 180, dx = .387 * w, dy = -.323 * h;
  const x = w / 2 - (.7358 * w + dx * Math.cos(a) - dy * Math.sin(a)), y = .5256 * h + dx * Math.sin(a) + dy * Math.cos(a) - h / 2;
  return { x: x * Math.cos(l) - y * Math.sin(l), y: x * Math.sin(l) + y * Math.cos(l) };
}
const bez = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };

function play() {
  offPlay?.(); offPlay = null;
  if (Q.still || phase !== 'leak' || tl) return;
  const cta = $('.fcta', scene), W = node.offsetWidth, H = node.offsetHeight, X = node.offsetLeft + W / 2, Y = node.offsetTop + H / 2, w = host.clientWidth;
  const L = lensAt(62, -9), mx = aq.cx, my = host.offsetTop + aq.canal.offsetTop + aq.canal.offsetHeight * .22;
  const T = { x: mx - L.x - X, y: my - L.y - Y }, S = { x: w - X + W * .8, y: -H * .35 }, up = clamp(node.offsetTop - (getComputedStyle(foot).getPropertyValue('--sink') > .4 ? cta.offsetTop + cta.offsetHeight - 14 : 70), 24, H * 1.25);
  const o = { p: 0, q: 0, f: 0, w: 0 }, set = (x, y, r) => G.set(node, { x, y, rotation: r });
  set(S.x, S.y, -20);
  foot.classList.add('f-run'); node.classList.add('air'); owl.pose('fly');
  const sx = () => node.getBoundingClientRect().left;
  tl = G.timeline({ onComplete: finish });
  // Rex comes from the right on an arc and puts the lens on the crack
  tl.add(() => audio.play('wing', { x: innerWidth }), .05)
    .to(o, { p: 1, duration: 1.35, ease: 'power1.out', onUpdate: () => { const t = o.p; set(bez(S.x, S.x * .55, T.x + W * .5, T.x, t), bez(S.y, -up * 1.15, -up * 1.1 + T.y * .4, T.y, t), -20 + 11 * t); } }, 0)
    .add(() => node.classList.add('dive'), .7)
    .add(() => audio.play('wing', { x: sx() }), .65)
    .to(node, { y: T.y + 7, duration: .1, ease: 'power1.in' }, 1.36)
    .add(mend, 1.46)
    // the lens follows the crack down while it closes
    .to(node, { y: T.y + 18, duration: .6, ease: 'sine.inOut' }, 1.46)
    // the channel fills from the left
    .add(() => { phase = 'fill'; }, 2.06)
    .to(o, { f: 1, duration: 1.15, ease: 'sine.inOut', onUpdate: () => { front = o.f * (w + 60); } }, 2.06)
    .to(aq.field.stream, { speed: 300, duration: .25, ease: 'none' }, 2.06)
    .to(aq.field.stream, { speed: CALM, duration: 1.1, ease: 'power2.out' }, 2.75)
    // Rex takes his place on the edge
    .add(() => { node.classList.remove('dive'); audio.play('wing', { x: sx() }); }, 2.2)
    .to(o, { q: 1, duration: .62, ease: 'sine.in', onUpdate: () => { const t = o.q; set(bez(T.x, T.x * .8, T.x * .1, 0, t), bez(T.y + 18, T.y - H * .5, -H * .5, 0, t), -9 * (1 - t)); } }, 2.2)
    .add(land, 2.82)
    // one wave of light, once
    .add(() => { phase = 'full'; }, 3.24)
    .fromTo(band, { x: () => -band.offsetWidth }, { x: w, xPercent: 0, duration: 1.15, ease: 'sine.inOut', onUpdate() { front = Number(G.getProperty(band, 'x')) + band.offsetWidth * .5; } }, 3.3)
    .add(() => owl.hop(), 3.3 + .8);
}
/** The lens touches the stone: the crack closes in 600 ms. */
function mend() {
  phase = 'mend';
  aq.field.lanes.forEach(c => { if (c.lost) { c.r = 2; c.k = 0; } });
  aq.repair();
  if (aq.field.stream) aq.field.stream.exit = null;
  audio.play('repair', { x: aq.mouth().x });
  const b = el('div', 'fspark', '<b></b>' + '<i></i>'.repeat(8));
  b.setAttribute('aria-hidden', 'true');
  b.style.cssText = `left:${aq.cx}px;top:${host.offsetTop + aq.canal.offsetHeight * .22}px`;
  scene.append(b); setTimeout(() => b.remove(), 900);
}
function land() {
  node.classList.remove('air'); owl.pose('lens');
  $('.rx-move', node).animate([{ transform: 'none' }, { transform: 'scale(1.06,.93)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
  const p = el('div', 'puff', '<i></i>'.repeat(9));
  p.setAttribute('aria-hidden', 'true');
  [...p.children].forEach((c, i) => { const a = Math.PI * i / 8, d = rnd(34, 74); c.style.cssText = `--x:${(-Math.cos(a) * d).toFixed(0)}px;--y:${(-Math.sin(a) * d * .3).toFixed(0)}px;--z:${rnd(8, 16).toFixed(0)}px`; });
  node.append(p); setTimeout(() => p.remove(), 800);
}
/** The end of the story, at once and without sound: whole channel, Rex on the edge. */
function finish() {
  tl?.kill(); tl = null; offPlay?.(); offPlay = null;
  if (hasG) G.set([node, band], { clearProps: 'transform' });
  node.classList.remove('air', 'dive'); owl.pose('lens');
  $$('.fspark,.puff', scene).forEach(n => n.remove());
  foot.classList.remove('f-run'); foot.classList.add('f-done');
  phase = 'full'; front = 0;
  host.classList.add('flowing', 'cracked'); aq.repair();
  const s = aq.field.stream;
  if (s) { s.exit = null; s.speed = CALM; }
  aq.field.lanes.forEach(c => { c.mine = true; c.r = 0; c.lost = false; });
  if (Q.still) aq.still({ cracked: true, healed: true });
}

export default {
  init() { initFaq(); initFoot(); },
  pause() {
    items.forEach(rest); spin();
    st?.kill(); st = null; aq.scroll = 0;
    finish(); flowing();
  },
  resume() {
    spin(); drift();
    aq.field.lanes.forEach(c => { c.sp = rnd(.8, 2.4) * (Math.random() < .5 ? -1 : 1); });
    flowing();
  },
  destroy() {
    this.pause(); offs.forEach(f => f()); offs = []; ring?.cancel(); offFlow?.(); aq.destroy();
  },
};

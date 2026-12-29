// Social: three short scenes in a turning carousel, the struck REX coins, and the example comment.
// Every scene rests on its last frame in plain HTML and CSS; the timelines leave it and come back to it.
import { $, $$, clamp, replay } from './utils.js';
import { Q, ticker } from './quality.js';
import { EXAMPLE } from './config.js';
import { rex, popCoins } from './rex.js';
import { audio } from './audio.js';
import { hasG, once, watch } from './scroll.js';

const G = window.gsap, SPREAD = .52, DEEP = .62, TURN = 27, SIN = Math.sin(Math.PI * 2 / 3);
const mod = i => ((i % 3) + 3) % 3;
const pct = (v, size) => v / size * 100; // cqw as a percentage of an element that is `size` cqw wide
let N, off = [], loop, pos = 0, vel = 0, target = 0, shown = 0, seen = false, loud = false, drag = null, leaving = null, waveT;
const films = [];

export default {
  init() {
    const flow = $('#flow');
    if (!flow || N) return;
    N = { flow, stage: $('.fstage', flow), cards: $$('.vcard', flow), dots: $$('.fdots button', flow), rex: $('.srex'), says: $('#rexSays'), word: $('.rexword') };
    $$('.rex', flow).forEach(rex);
    rex(N.rex).pose('calm');
    place(); bindCarousel(); bindComment();
    off.push(once(N.word, () => { if (!Q.still) N.word.classList.add('spin'); }, .9));
    off.push(watch(N.stage, v => { seen = v; v ? play() : hold(); }, .35));
  },
  /** Motion off: every scene on its last frame. */
  pause() {
    stopLoop(); leaving?.();
    films.forEach((f, i) => { if (f) { f.kill(); f.revert(); films[i] = null; } });
    N.cards.forEach((c, i) => { c.classList.remove('on'); finish(i); });
    N.says.classList.remove('typing'); clearTimeout(waveT);
    N.word.classList.remove('spin'); // the coins turn once, not again after a pause
    pos = target; place();
  },
  resume() { play(); },
  destroy() { if (!N) return; this.pause(); off.forEach(f => f()); off = []; N = null; },
};

/* ---------- carousel: three cards on a ring ---------- */
function place() {
  N.cards.forEach((c, i) => {
    let d = mod(i - pos); if (d > 1.5) d -= 3;
    const a = d * Math.PI * 2 / 3, s = Math.sin(a) / SIN, z = (Math.cos(a) - 1) / 1.5;
    c.style.transform = `translateX(calc(var(--cw)*${(s * SPREAD).toFixed(4)})) translateZ(calc(var(--cw)*${(z * DEEP).toFixed(4)})) rotateY(${(-s * TURN).toFixed(2)}deg)`;
    c.style.zIndex = Math.round(20 + z * 10);
  });
}
/** Bring card `t` to the front. t can run past 0..2: the ring has no end. */
function go(t, byHand = true) {
  target = t;
  if (byHand) loud = true;
  const n = mod(t);
  if (n !== shown) {
    leave(shown); shown = n;
    N.cards.forEach((c, i) => c.classList.toggle('front', i === n));
    N.dots.forEach((d, i) => i === n ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
    if (byHand) $('#flowLive').textContent = N.dots[n].getAttribute('aria-label');
  }
  if (Q.still) { pos = target; place(); return; }
  startLoop();
}
function startLoop() {
  if (loop) return;
  N.stage.classList.add('move');
  loop = ticker.add(dt => {
    const h = Math.min(dt, .033);
    if (!drag?.on) {
      vel += ((target - pos) * 130 - vel * 21) * h; pos += vel * h;
      if (Math.abs(target - pos) < .002 && Math.abs(vel) < .02) { pos = target = mod(target); vel = 0; place(); stopLoop(); play(); return; }
    }
    place();
  });
}
function stopLoop() { loop?.(); loop = null; vel = 0; drag = null; N.stage.classList.remove('move', 'drag'); }

function bindCarousel() {
  const st = N.stage, step = () => N.cards[0].offsetWidth * SPREAD * 1.3, on = (n, k, f, o) => { n.addEventListener(k, f, o); off.push(() => n.removeEventListener(k, f, o)); };
  $$('.fnav .ib', N.flow).forEach((b, i) => on(b, 'click', () => go(target + (i ? 1 : -1))));
  N.dots.forEach((d, i) => on(d, 'click', () => { let k = mod(i - target); if (k === 2) k = -1; go(target + k); }));
  on(N.flow, 'keydown', e => {
    const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (k && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); go(target + k); }
  });
  // drag: starts after 6 px sideways, so taps and vertical scrolling stay untouched
  on(st, 'pointerdown', e => { if (e.button || drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p0: pos, on: false, v: 0, t: e.timeStamp, lx: e.clientX }; });
  on(st, 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(e.clientY - drag.y) > 10 && Math.abs(dx) < 10) { drag = null; return; }
      if (Math.abs(dx) < 6) return;
      drag.on = true; drag.x = e.clientX; drag.p0 = pos; st.setPointerCapture(e.pointerId); st.classList.add('drag');
      if (!Q.still) startLoop();
      return;
    }
    const w = step(), dt = Math.max(1, e.timeStamp - drag.t);
    drag.v = drag.v * .4 + (-(e.clientX - drag.lx) / w / dt * 1000) * .6; drag.t = e.timeStamp; drag.lx = e.clientX;
    pos = drag.p0 + clamp(-dx / w, -1.2, 1.2);
    if (Q.still) place();
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.on) { const c = e.type === 'pointerup' && e.target.closest('.vcard'); if (c && +c.dataset.i !== shown) { const k = mod(+c.dataset.i - target); go(target + (k === 2 ? -1 : k)); } return; }
    st.classList.remove('drag');
    if (e.timeStamp - d.t > 90) d.v = 0;
    vel = clamp(d.v, -7, 7);
    const from = Math.round(d.p0);
    go(clamp(Math.round(pos + vel * .3), from - 1, from + 1), true);
  };
  on(st, 'pointerup', end); on(st, 'pointercancel', end);
  on(st, 'dragstart', e => e.preventDefault());
}

/* ---------- which scene runs ---------- */
function play() {
  if (!N || !seen || Q.still || !hasG || loop) return;
  leaving?.();
  const i = shown, c = N.cards[i];
  c.classList.add('on');
  if (!films[i]) films[i] = FILMS[i](c);
  films[i].play();
}
function hold() { films.forEach(f => f?.pause()); N.cards.forEach(c => c.classList.remove('on')); }
/** The card that leaves runs quickly to its last frame. */
function leave(i) {
  const f = films[i], c = N.cards[i];
  leaving?.();
  films[i] = null;
  if (!f) return;
  f.pause();
  const run = G.to(f, { time: f.duration() - .001, duration: .3, ease: 'power1.in', onComplete: () => leaving?.() });
  leaving = () => { leaving = null; run.kill(); f.kill(); f.revert(); c.classList.remove('on'); finish(i); };
}
const POSE = ['oh', 'lens', 'wave'];
function finish(i, pose = true) {
  const c = N.cards[i];
  if (pose) rex($('.rex', c)).pose(POSE[i]);
  if (i === 0) { $('.n1 b', c).textContent = '$' + EXAMPLE.sales; $('.n2 b', c).textContent = '$' + EXAMPLE.bank; $('.tag b', c).textContent = '−$' + EXAMPLE.leak; }
}
/** A looping timeline that starts and ends on the resting picture. Sounds only once, and only if the visitor chose the scene. */
function film(len) {
  const t = G.timeline({ paused: true, repeat: -1, repeatDelay: 1, defaults: { ease: 'power2.out', immediateRender: false, autoRound: false } }), sound = loud;
  t.fx = (name, at, node) => t.add(() => { if (sound && t.iteration() === 1 && !t.paused()) { const r = node.getBoundingClientRect(); audio.play(name, { x: r.left + r.width / 2 }); } }, at);
  t.set({}, {}, len);
  return t;
}
const jolt = (t, cam, at, k = 1) => t.to(cam, { keyframes: { xPercent: [0, -.9 * k, .9 * k, -.5 * k, .3 * k, 0], yPercent: [0, .6 * k, -.4 * k, .3 * k, 0, 0] }, duration: .2, ease: 'none' }, at);

/* 1 · 7 s: $820 rises, the channel cracks, $690 is left, −$130 is on the floor */
function profit(c) {
  const q = s => $$(s, c), t = film(7), cam = q('.cam'), owl = rex($('.rex', c)), S = EXAMPLE, o = { s: 0, l: 0 };
  const [n1, n2, tag] = ['.n1 b', '.n2 b', '.tag b'].map(s => $(s, c)), coins = q('.pile .coin'), rw = q('.rxw');
  const lines = q('.crk g path'), hole = q('.crk .hole'), thread = q('.thread path');
  // clear the stage
  t.add(() => finish(0, false), .001).to(q('.n1,.n2,.tag'), { opacity: 0, duration: .22 }, 0).to([...coins, ...q('.oh')], { opacity: 0, duration: .2 }, 0)
    .to(lines, { strokeDashoffset: 1.08, duration: .25 }, 0).to(hole, { scale: 0, duration: .25 }, .05).to(thread, { strokeDashoffset: 1.08, duration: .2 }, 0)
    .to(q('.chan'), { xPercent: 104, duration: .45, ease: 'power2.in' }, 0)
    .to(rw, { xPercent: 26, duration: .45, ease: 'power2.inOut' }, .05).add(() => owl.pose('point'), .1)
    .set(q('.cr i:last-child'), { y: 0, yPercent: 0 }, .47)
  // coins arrive, $820 rises out of the channel
    .fromTo(q('.chan'), { xPercent: -104 }, { xPercent: 0, duration: .95 }, .5)
    .fromTo(q('.chan i:not(.few)'), { xPercent: -44.444 }, { xPercent: 0, duration: 5.9, ease: 'power1.out' }, .5).fromTo(q('.few'), { xPercent: -44.444 }, { xPercent: 0, duration: 5.9, ease: 'power1.out' }, .5)
    .set(q('.n1'), { xPercent: -45.7, scale: 2.308, opacity: 1 }, .5).set(q('.n1 .ic'), { scale: .6, xPercent: 62 }, .5)
    .fromTo(q('.n1'), { yPercent: 560 }, { yPercent: 119.8, duration: .95, ease: 'power3.out' }, .65)
    .fromTo(o, { s: 0 }, { s: S.sales, duration: .95, onUpdate: () => { n1.textContent = '$' + Math.round(o.s / 4) * 4; } }, .65)
    .add(() => owl.hop(), 1.55)
  // the crack
    .set(q('.n2 b'), { opacity: 1 }, 2).fromTo(hole, { scale: 0 }, { scale: 1, duration: .16, ease: 'back.out(2)' }, 2.32)
    .fromTo(lines, { strokeDashoffset: 1.08 }, { strokeDashoffset: 0, duration: .32, stagger: .03 }, 2.3);
  jolt(t, cam, 2.32);
  t.to(cam, { scale: 1.035, transformOrigin: '75% 66%', duration: .18 }, 2.3).to(cam, { scale: 1, duration: 1.3, ease: 'power2.inOut' }, 2.9)
    .add(() => owl.pose('oh'), 2.38)
    .to(rw, { xPercent: 0, duration: .46, ease: 'power1.out' }, 2.4).to(rw, { yPercent: -26, duration: .23, ease: 'power2.out' }, 2.4).to(rw, { yPercent: 0, duration: .23, ease: 'power2.in' }, 2.63)
    .to(rw, { scaleY: .94, scaleX: 1.04, duration: .06 }, 2.86).to(rw, { scaleY: 1, scaleX: 1, duration: .12 }, 2.92)
    .fromTo(q('.oh'), { opacity: 1, scale: .3, transformOrigin: '0% 100%' }, { scale: 1, duration: .22 }, 2.5)
  // what was sold steps back, what is left takes its place and counts down
    .fromTo(q('.n2'), { opacity: 0, yPercent: 22 }, { opacity: 1, yPercent: 0, duration: .28 }, 2.95).add(() => { n2.textContent = '$' + S.sales; }, 2.69)
    .to(q('.n1'), { xPercent: 0, yPercent: 0, scale: 1, opacity: .82, duration: .45, ease: 'power3.inOut' }, 2.65).to(q('.n1 .ic'), { scale: 1, xPercent: 0, duration: .45, ease: 'power3.inOut' }, 2.65)
    .fromTo(o, { l: 0 }, { l: S.leak, duration: 1.2, ease: 'power1.inOut', onUpdate: () => { const v = Math.round(o.l); n2.textContent = '$' + (S.sales - v); tag.textContent = '−$' + v; } }, 3.1)
    .to(q('.cr i:last-child'), { yPercent: 100, duration: .8, ease: 'power1.in' }, 2.6)
    .fromTo(q('.tag'), { opacity: 0, scale: .4, yPercent: 70, transformOrigin: '56% 100%' }, { opacity: 1, scale: 1, yPercent: 0, duration: .5, ease: 'back.out(1.4)' }, 3.05)
    .fromTo(thread, { strokeDashoffset: -1.08 }, { strokeDashoffset: 0, duration: .3 }, 3.25);
  // coins fall through the crack and pile up below
  coins.forEach((k, i) => {
    const at = 2.55 + i * .17 + (i > 5 ? .5 : 0), x = 75 - parseFloat(getComputedStyle(k).getPropertyValue('--x')) - 3.5;
    t.set(k, { opacity: 1 }, at).fromTo(k, { yPercent: -360 }, { yPercent: 0, duration: .72, ease: 'bounce.out' }, at)
      .fromTo(k, { xPercent: pct(x, 7), rotation: x * 14 }, { xPercent: 0, rotation: 0, duration: .8, ease: 'power1.out' }, at);
    if (i % 2) t.fx('coin', at + .28, k);
  });
  t.to(rw, { keyframes: { rotation: [0, -3, 2.5, -2, 1.5, 0] }, duration: .7, ease: 'none' }, 3.3).add(() => rex($('.rex', c)).blink(), 5.1)
    .to(q('.blob'), { rotation: 7, scale: 1.03, duration: 3.5, ease: 'sine.inOut' }, 0).to(q('.blob'), { rotation: 0, scale: 1, duration: 3.5, ease: 'sine.inOut' }, 3.5);
  t.fx('crack', 2.3, c);
  return t;
}

/* 2 · 7 s: three stops along the dotted trail */
function trail(c) {
  const q = s => $$(s, c), t = film(7), rw = q('.rxw'), dots = q('.trail mask path'), wing = q('.rx-wli'), W = 37, H = W * 820 / 935;
  const at = [[2, -44.5, 1], [47, -21.5, -1], [0, 0, 1]].map(([x, y, m]) => ({ xPercent: pct(x, W), yPercent: pct(y, H), m }));
  const flap = (s, d) => t.to(wing, { rotation: 34, duration: d / 6, repeat: 5, yoyo: true, ease: 'sine.inOut' }, s);
  t.to(rw, { xPercent: -130, rotation: -10, duration: .42, ease: 'power2.in' }, 0).to(q('.stop,.spill .coin'), { opacity: 0, duration: .25 }, .05).to(dots, { strokeDashoffset: -1.08, duration: .4 }, .05)
    .set(dots, { strokeDashoffset: 1.08 }, .5)
    .to(q('.blob'), { rotation: -6, duration: 3.5, ease: 'sine.inOut' }, 0).to(q('.blob'), { rotation: 0, duration: 3.5, ease: 'sine.inOut' }, 3.5)
    .fromTo(q('.chan i'), { xPercent: -44.444 }, { xPercent: 0, duration: 6.6, ease: 'sine.out' }, .1)
    // in from the left
    .fromTo(rw, { xPercent: -125, yPercent: at[0].yPercent + 24, rotation: 9 }, { xPercent: at[0].xPercent, yPercent: at[0].yPercent, rotation: 0, duration: .75 }, .5)
    .to(dots, { strokeDashoffset: .74, duration: .7, ease: 'power1.inOut' }, .55);
  flap(.5, .7);
  // from stop to stop: up, over, turn, down
  [[2.55, 1, .4], [4.4, 2, 0]].forEach(([s, k, d]) => {
    const a = at[k - 1], b = at[k], dir = Math.sign(b.xPercent - a.xPercent);
    t.to(rw, { xPercent: b.xPercent, duration: .85, ease: 'power1.inOut' }, s)
      .to(rw, { yPercent: a.yPercent - 14, duration: .3, ease: 'sine.out' }, s).to(rw, { yPercent: b.yPercent, duration: .55, ease: 'power2.in' }, s + .3)
      .to(rw, { rotation: dir * 10, duration: .3 }, s).to(rw, { rotation: 0, duration: .3 }, s + .6)
      .set(rw, { scaleX: b.m }, s + .52)
      .to(rw, { scaleY: .94, duration: .06 }, s + .85).to(rw, { scaleY: 1, duration: .12 }, s + .91)
      .to(dots, { strokeDashoffset: d, duration: .85, ease: 'power1.inOut' }, s);
    flap(s, .84); t.fx('wing', s, c);
  });
  // each leak: the drop, the amount, the coins on the trail
  [1.3, 3.5, 5.35].forEach((s, i) => {
    const k = `.k${i + 1}`;
    t.fromTo(q(k), { opacity: 0, scale: .5, transformOrigin: i === 1 ? '100% 50%' : '0% 50%' }, { opacity: 1, scale: 1, duration: .42, ease: 'back.out(1.5)' }, s)
      .fromTo(q(k + ' .ic'), { scale: .2 }, { scale: 1, duration: .5, ease: 'back.out(2.4)' }, s)
      .set(q(`.p${i + 1} .coin`), { opacity: 1 }, s + .08)
      .fromTo(q(`.p${i + 1} .coin`), { yPercent: -150, xPercent: i === 1 ? -190 : 190, scale: .4, rotation: 200 }, { yPercent: 0, xPercent: 0, scale: 1, rotation: 0, duration: .6, ease: 'bounce.out', stagger: .07 }, s + .08);
    t.fx('coin', s + .2, c);
  });
  t.add(() => rex($('.rex', c)).nod(), 5.95);
  return t;
}

/* 3 · 6 s: a blank falls, the die strikes $19 */
function price(c) {
  const q = s => $$(s, c), t = film(6), owl = rex($('.rex', c)), big = q('.big'), toss = q('.toss'), die = q('.die'), rw = q('.rxw'), hit = 1.98;
  const sparks = q('.sparks i');
  t.add(() => owl.pose('point'), .05)
    .to(toss, { yPercent: -135, duration: .45, ease: 'power2.in' }, 0).to(big, { rotationY: 360, duration: .45, ease: 'power1.in' }, 0)
    .set(q('.fc b'), { opacity: 0 }, .46)
    .fromTo(toss, { yPercent: -135 }, { yPercent: 0, duration: .85, ease: 'bounce.out' }, .6).fromTo(big, { rotationY: -540 }, { rotationY: 0, duration: .7 }, .55)
    .fromTo(die, { yPercent: 0 }, { yPercent: 5, duration: .2, ease: 'power1.out' }, 1.5).to(die, { yPercent: pct(63, 70), duration: .23, ease: 'power3.in' }, hit - .23)
    .set(q('.fc b'), { opacity: 1 }, hit).to(die, { yPercent: pct(63, 70), duration: .16 }, hit).to(die, { yPercent: 0, duration: .5, ease: 'power2.inOut' }, hit + .18)
    .to(toss, { scaleY: .93, yPercent: 3, duration: .07 }, hit).to(toss, { scaleY: 1, yPercent: 0, duration: .11, ease: 'power2.out' }, hit + .08)
    .to(rw, { yPercent: -13, duration: .18 }, hit + .03).to(rw, { yPercent: 0, duration: .2, ease: 'power2.in' }, hit + .21)
    .fromTo(q('.halo'), { scale: .9, opacity: 1 }, { scale: 1.7, opacity: 0, duration: .6 }, hit)
    .add(() => owl.pose('wave'), hit + .45)
    .to(q('.rays'), { rotation: 30, duration: 6, ease: 'none' }, 0)
    .fromTo(q('.gl'), { xPercent: 0 }, { xPercent: 1300, duration: .7, ease: 'power1.inOut' }, 2.95).fromTo(q('.gl'), { xPercent: 0 }, { xPercent: 1300, duration: .7, ease: 'power1.inOut' }, 4.7)
    .to(big, { rotationY: 16, duration: .7, ease: 'sine.inOut' }, 3.4).to(big, { rotationY: 0, duration: .8, ease: 'sine.inOut' }, 4.1);
  jolt(t, q('.cam'), hit, 1.2);
  sparks.forEach((s, i) => {
    const a = (i / sparks.length) * Math.PI * 2 + .3, r = i % 2 ? 39 : 33;
    t.fromTo(s, { rotation: a * 180 / Math.PI, xPercent: pct(Math.cos(a) * 25, 6), yPercent: pct(Math.sin(a) * 25, 1.2), scaleX: .5, opacity: 1 }, { xPercent: pct(Math.cos(a) * r, 6), yPercent: pct(Math.sin(a) * r, 1.2), scaleX: 1.2, duration: .45 }, hit)
      .to(s, { opacity: 0, duration: .2 }, hit + .3);
  });
  t.fx('stamp', hit, c); t.fx('coin', .95, c);
  return t;
}
const FILMS = [profit, trail, price];

/* ---------- tap Rex: one example of what to write ---------- */
function bindComment() {
  let last = -1e9;
  const show = () => {
    if (performance.now() - last < 900) return;
    last = performance.now();
    if (N.rex.getAttribute('aria-expanded') === 'true') { N.says.classList.remove('on', 'typing'); N.rex.setAttribute('aria-expanded', 'false'); return; }
    N.says.classList.add('on'); N.rex.setAttribute('aria-expanded', 'true');
    rex(N.rex).pose('wave');
    if (Q.still) return;
    replay(N.says, 'typing');
    clearTimeout(waveT); waveT = setTimeout(() => rex(N.rex).pose('calm'), 3200);
  };
  const click = e => {
    // the keyboard gets the same answer as a tap
    if (!Q.still && e.detail === 0 && performance.now() - last > 900) { const b = N.rex.getBoundingClientRect(); rex(N.rex).hop(); popCoins(b.left + b.width * .48, b.top + b.height * .35, 6); audio.play('hoot', { x: b.left + b.width / 2 }); }
    show();
  };
  // the word REX and the empty field answer too; keyboard and screen readers have the Rex button
  const word = () => N.rex.click();
  N.rex.addEventListener('rextap', show); N.rex.addEventListener('click', click); N.word?.addEventListener('click', word); N.says.addEventListener('click', word);
  off.push(() => { N.rex.removeEventListener('rextap', show); N.rex.removeEventListener('click', click); N.word?.removeEventListener('click', word); N.says.removeEventListener('click', word); });
}

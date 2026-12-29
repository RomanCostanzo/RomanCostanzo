// Ads on, test small, or off: the bronze dial, its verdict, and the sluice that lets the coins through.
import { $, clamp, rnd, el, money, replay } from './utils.e890a264.js';
import { Q, ticker } from './quality.e890a264.js';
import { rex } from './rex.e890a264.js';
import { audio } from './audio.e890a264.js';
import { CoinField } from './coins.e890a264.js';
import { once, scroll } from './scroll.e890a264.js';
import { readCalc, readAds, bindFields, roll, stamp, dustAt, announcer } from './fields.e890a264.js';

const LOOK = {
  on: { label: 'ADS ON', cls: 'v-good', glow: 'rgba(47,180,99,.16)', say: 'Rex: ads pay here. Scale slowly and keep an eye on ROAS.' },
  test: { label: 'TEST SMALL', cls: 'v-thin', glow: 'rgba(232,176,28,.16)', say: 'Rex: barely above break-even. Test with a small daily budget.' },
  off: { label: 'ADS OFF', cls: 'v-bad', glow: 'rgba(229,72,58,.16)', say: 'Rex: every ad sale loses money. Fix price or margin first.' },
};
const NO_PROFIT = 'Rex: there\'s no profit left to spend on ads. Fix price or costs first.';
const ratio2 = v => isFinite(v) ? v.toFixed(2) : '—', dollars = v => isFinite(v) ? money(v) : '—';

const N = {}, off = [];
let owl, say, field = null, view = null, waiting = false, cancelEnter = null, flight = null, timers = [], stampIn = null;

/* ---------- the needle: a spring with weight. Settles in 600 ms, stops against the pins at both ends ---------- */
const K = 230, DAMP = 20.5, needle = { a: 10.8, v: 0, to: 10.8, stop: null };
function paint(a) {
  N.needle.setAttribute('transform', `rotate(${a.toFixed(2)} 160 152)`);
  let from = -90;
  N.lit.forEach(p => { // each colour lights up to the needle
    const len = +p.getAttribute('pathLength');
    p.setAttribute('stroke-dashoffset', a <= from ? len + 2 : (len - clamp(a - from, 0, len)).toFixed(2));
    from += len;
  });
}
function rest(to) { needle.stop?.(); needle.stop = null; needle.a = needle.to = to; needle.v = 0; paint(to); }
function swing(to) {
  needle.to = to;
  if (Q.still) return rest(to);
  needle.stop ??= ticker.add(dt => {
    const n = needle, h = dt / 4;
    for (let i = 0; i < 4; i++) {
      n.v += (K * (n.to - n.a) - DAMP * n.v) * h;
      n.a += n.v * h;
      if (Math.abs(n.a) > 90) { n.a = 90 * Math.sign(n.a); n.v *= -.3; }
    }
    if (Math.abs(n.to - n.a) < .1 && Math.abs(n.v) < 4) rest(n.to); else paint(n.a);
  });
}

/* ---------- the channel: closed by the gate, a thin line, or a regular flow ---------- */
const Z = 20, RIM = 34, SPEED = { empty: 60, off: 170, test: 44, on: 60 };
// where coins rest against the gate: [lane (2 = front), distance from the stone in coin steps]
const HEAP = [[2, 0], [0, .1], [1, .5], [2, 1], [0, 1.2], [1, 1.6], [2, 2.05], [0, 2.4], [1, 2.75], [2, 3.2], [1, 3.9], [2, 4.5]];
class Channel extends CoinField {
  constructor(host, gate, mode) {
    super(host, { size: Z });
    this.gate = gate; this.mode = mode; this.heap = [];
    this.setStream({ rim: RIM, density: .5, speed: SPEED[mode], fill: 1, target: 1, enter: 1, k: 1 });
    this.draw(0);
  }
  layStream() { // also runs after every resize: straight to the finished picture
    super.layStream();
    this.base = this.lanes; this.gx = this.gate(); this.heap = [];
    const per = this.base.length / 3;
    this.base.forEach((c, i) => { c.thin = c.l === 2; c.u = (i % per + c.l * .37 + rnd(-.1, .1)) * this.stream.gap; });
    this.front = this.mode === 'off' ? this.gx : 1e9;
    this.base.forEach(c => { c.r = this.mode !== 'off' && this.wants(c) ? 0 : 2; c.k = c.r ? 0 : 1; });
    if (this.mode === 'off') HEAP.forEach(([l, d]) => this.heap.push({ l, x: this.spot(d), v: 0, lim: this.spot(d), ph: rnd(0, 12), sp: 0, wob: 0, k: 1, r: 0 }));
    this.link();
  }
  wants(c) { return this.mode === 'on' || (this.mode === 'test' && c.thin); }
  spot(d) { return this.gx - Z * .5 - d * Z * .78; }
  link() { this.lanes = this.base.concat(this.heap).sort((a, b) => a.l - b.l); }
  laneX(c) { // one speed for all lanes keeps the flow regular; each coin only sways a little
    const len = this.stream.len;
    return c.x ?? ((c.u + this.off) % len + len) % len - Z + Math.sin(this.off / 38 + c.wob) * 2.5;
  }
  to(mode) {
    if (mode === this.mode) return;
    const shut = this.mode === 'off' || this.mode === 'empty';
    this.mode = mode;
    if (mode === 'off') return this.pile();
    this.front = 0;
    if (shut) this.stream.speed = 330; // held back until now: it rushes, then calms down
    this.heap.forEach(c => { c.lim = 1e9; });
  }
  /** The gate is down: the coins nearest to it come to rest on the stone, the others leave the channel. */
  pile() {
    const free = this.heap.filter(c => c.x < this.gx), gone = this.heap.filter(c => c.x >= this.gx);
    this.heap = gone;
    HEAP.forEach(([l, d], i) => {
      let c = free.find(c => c.l === l);
      if (c) free.splice(free.indexOf(c), 1);
      else {
        const b = this.base.filter(b => b.l === l && b.r === 0 && b.k > .5 && this.laneX(b) < this.gx && this.laneX(b) > 0).sort((a, b) => this.laneX(b) - this.laneX(a))[0];
        c = { l, x: b ? this.laneX(b) : -Z - i * 16, v: b ? 60 : 300, ph: rnd(0, 12), sp: 0, wob: 0, k: 1, r: 0 };
        if (b) { b.k = 0; b.r = 2; }
      }
      c.lim = this.spot(d);
      this.heap.push(c);
    });
    this.link();
  }
  step(dt, now) {
    const s = this.stream, shut = this.mode === 'off', rush = shut ? 260 : s.speed * 1.15;
    s.speed += (SPEED[this.mode] - s.speed) * Math.min(1, dt * 2.6);
    this.front = shut ? this.gx : this.front + dt * 620;
    for (const c of this.base) if (this.laneX(c) < this.front) c.r = this.wants(c) ? 0 : 2;
    let left = false;
    for (const c of this.heap) {
      if (c.x > c.lim + .5) { c.v = 0; c.x += (c.lim - c.x) * Math.min(1, dt * 10); continue; }
      c.v += (rush - c.v) * Math.min(1, dt * 5);
      c.x += c.v * dt; c.ph += c.v * dt * .06;
      if (c.x >= c.lim) { c.x = c.lim; c.v = Math.abs(c.v) < 40 ? 0 : -c.v * .32; }
      if (c.x > this.w + Z) left = c.out = true;
    }
    if (left) { this.heap = this.heap.filter(c => !c.out); this.link(); }
    super.step(dt, now);
  }
}
/** The canvas runs on mid and high. Low, motion off and no scripts show the drawing in the CSS. */
function channel() {
  const run = Q.level === 'high' || Q.level === 'mid';
  if (run && !field) field = new Channel(N.run, () => N.gate.offsetLeft, waiting ? 'empty' : view.verdict);
  if (!run && field) { field.destroy(); field = null; }
  N.flow.classList.toggle('run', run);
}
function gate(v, user) {
  if (N.dial.dataset.v === v) return;
  N.dial.dataset.v = v; // moves the stone, lights the face
  if (user) audio.play('stone', { gain: .35, x: N.gate.getBoundingClientRect().left });
  later(() => field?.to(v), v === 'off' ? 330 : 190, 'flow');
}
/** One pending call for each name. */
function later(fn, ms, name) {
  timers = timers.filter(t => { if (t.name === name) clearTimeout(t.id); return t.name !== name; });
  timers.push({ name, id: setTimeout(fn, ms) });
}

/* ---------- the result ---------- */
function put(node, v, fmt, ms) {
  roll(node, v, fmt, ms);
  const n = fmt(v).length;
  node.classList.toggle('mid', n > 7); node.classList.toggle('long', n > 10);
}
function render({ user = false, ms = 0 } = {}) {
  const r = view = readAds(), L = LOOK[r.verdict], text = r.prof <= 0 ? NO_PROFIT : L.say, before = N.roas._v;
  put(N.roas, r.roas, ratio2, ms); put(N.be, r.be, ratio2, ms); put(N.max, r.max, dollars, ms); put(N.cps, r.cps, dollars, ms);
  if (user && !Q.still && !ms && ratio2(before) !== ratio2(r.roas)) replay(N.stats, 'upd');
  if (user) stampIn?.cancel();
  N.say.textContent = text;
  N.dial.style.setProperty('--glow', L.glow);
  owl.pose('ref', { verdict: r.verdict });
  stamp(N.stamp, L.label, L.cls, { quiet: !user, shake: N.dial });
  if (!waiting) {
    if (user && Math.abs(r.angle - needle.to) > .8) audio.play('needle', { from: (needle.a + 90) / 180, to: (r.angle + 90) / 180, x: N.needle.getBoundingClientRect().left });
    swing(r.angle);
    gate(r.verdict, user);
  }
  if (user) say(`${L.label}. ${isFinite(r.be) ? `Your ROAS is ${ratio2(r.roas)}, break-even is ${ratio2(r.be)}.` : text.replace('Rex: ', '')}`);
}
/** First sight: the needle rises from OFF, the gate lifts and the verdict lands. Once. */
function enter() {
  waiting = false;
  stampIn = N.stamp.animate([{ transform: 'rotate(-5deg) scale(1.6)', opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'rotate(-5deg) scale(1)', opacity: 1 }], { duration: 180, delay: 800, fill: 'backwards', easing: 'cubic-bezier(.5,0,.9,.6)' });
  later(() => {
    swing(view.angle); gate(view.verdict);
    if (view.verdict === 'off') field?.to('off');
  }, 320, 'enter');
  later(() => { if (stampIn.playState === 'finished') dustAt(N.stamp, 8); }, 990, 'dust');
}

/* ---------- "Use my calculator numbers" ---------- */
function useCalc() {
  if (flight) return;
  const r = readCalc(), vals = [r.total.toFixed(2), Math.max(0, r.keep).toFixed(2)], ins = [N.price, N.profit];
  const land = () => {
    clearTimeout(flight?.id); flight?.tags.forEach(t => t.remove()); flight = null;
    ins.forEach((n, i) => { n.value = n.dataset.last = vals[i]; if (!Q.still) replay(n.parentNode, 'got'); });
    render({ user: true, ms: 300 });
  };
  if (Q.still) land();
  else {
    const b = N.use.getBoundingClientRect(), tags = ins.map((n, i) => tag(vals[i], b, n.getBoundingClientRect(), i));
    flight = { tags, land, id: setTimeout(land, 450) };
  }
  const s = N.sec.getBoundingClientRect(), top = $('.top')?.offsetHeight || 0, room = innerHeight - top;
  if (Math.min(s.bottom, innerHeight) - Math.max(s.top, top) < .6 * Math.min(s.height, room)) scroll.goTo(N.sec);
}
/** A price tag that flies from the button to its field. */
function tag(text, from, to, i) {
  const t = el('b', 'ntag');
  t.textContent = '$' + text; t.setAttribute('aria-hidden', 'true');
  document.body.append(t);
  const w = t.offsetWidth, h = t.offsetHeight, x0 = from.left + from.width * (.3 + i * .4) - w / 2, y0 = from.top + from.height / 2 - h / 2 + scrollY;
  const x1 = Math.min(to.left - 16, innerWidth - w - 8), y1 = to.top + to.height / 2 - h / 2 + scrollY, at = (x, y, z, a) => `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${a}deg) scale(${z})`;
  t.animate([
    { transform: at(x0, y0, .5, 0), opacity: 0, easing: 'cubic-bezier(.3,0,.3,1)' },
    { transform: at(x0 + (x1 - x0) * .25, y0 - 34, 1.08, i ? 7 : -7), opacity: 1, offset: .38, easing: 'cubic-bezier(.5,0,.3,1)' },
    { transform: at(x1, y1, 1, 0), opacity: 1 },
  ], { duration: 420, delay: i * 30, fill: 'both' });
  return t;
}

const listen = (node, type, fn) => { node.addEventListener(type, fn); off.push(() => node.removeEventListener(type, fn)); };
function finish() {
  waiting = false; cancelEnter?.(); stampIn?.cancel();
  timers.forEach(t => clearTimeout(t.id)); timers = [];
  flight?.land();
  N.dial.dataset.v = view.verdict;
  rest(view.angle);
}

export default {
  init() {
    Object.entries({ sec: 'ads', form: 'adsForm', price: 'aPrice', profit: 'aProfit', use: 'aUse', needle: 'needle', stamp: 'aStamp', flow: 'adsFlow', say: 'aSay', roas: 'aRoas', be: 'aBe', max: 'aMax', cps: 'aCps' }).forEach(([k, id]) => { N[k] = document.getElementById(id); });
    N.dial = $('.dial', N.sec); N.stats = $('.stats', N.dial); N.lit = [...N.dial.querySelectorAll('.lit path')]; N.run = $('.sl-run', N.flow); N.gate = $('.sl-gate', N.flow);
    owl = rex(document.getElementById('adsRex')); say = announcer(document.getElementById('adsLive'));
    bindFields(N.form);
    listen(N.form, 'input', () => render({ user: true }));
    listen(N.form, 'submit', e => e.preventDefault());
    listen(N.use, 'click', useCalc);
    const g = N.needle.ownerSVGElement, r = g.getBoundingClientRect();
    waiting = !Q.still && (r.top > innerHeight || r.bottom < 0);
    render();
    if (waiting) { rest(-88); N.dial.dataset.v = 'off'; cancelEnter = once(g, enter, .6); } else finish();
    channel();
    off.push(Q.on(() => { if (!Q.still) channel(); }));
  },
  pause() { finish(); channel(); },
  resume() { channel(); },
  destroy() { finish(); off.splice(0).forEach(f => f()); field?.destroy(); field = null; N.flow.classList.remove('run'); },
};

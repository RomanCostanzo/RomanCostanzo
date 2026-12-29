// The coin engine: one drawing of a coin in 12 phases, a pooled mini physics, one active field at a time.
import { clamp, rnd, el, lerp } from './utils.e890a264.js';
import { Q, ticker } from './quality.e890a264.js';
import { audio } from './audio.e890a264.js';

const PHASES = 12, G = 1700, BOUNCE = .35;
const sheets = new Map();

/** Draws the coin once, in 12 steps of a half turn, on an off-screen strip. */
export function coinSheet(size, dpr = 1) {
  const s = Math.max(8, Math.round(size * dpr)), key = s;
  if (sheets.has(key)) return sheets.get(key);
  const pad = Math.ceil(s * .12), cell = s + pad * 2, c = document.createElement('canvas');
  c.width = cell * PHASES; c.height = cell;
  const x = c.getContext('2d'), r = s / 2;
  for (let i = 0; i < PHASES; i++) {
    const a = i / PHASES * Math.PI, w = Math.max(.06, Math.abs(Math.cos(a))), e = s * .13 * Math.sin(a), back = i > PHASES / 2;
    x.save(); x.translate(cell * i + cell / 2, cell / 2);
    const disc = (dx, rx, ry, fill) => { x.beginPath(); x.ellipse(dx, 0, rx, ry, 0, 0, 7); x.fillStyle = fill; x.fill(); };
    // edge
    disc(e / 2, r * w, r, '#7d5a10');
    x.fillStyle = '#7d5a10'; x.fillRect(-e / 2, -r, e, r * 2);
    // face
    disc(-e / 2, r * w, r, '#d4af37');
    disc(-e / 2, r * w * .8, r * .8, '#a8740a');
    disc(-e / 2, r * w * .74, r * .74, '#ffd56b');
    if (w > .2) {
      x.save(); x.translate(-e / 2, 0); x.scale(w * (back ? -1 : 1), 1);
      x.fillStyle = '#a8740a'; x.font = `900 ${s * .62}px Nunito,"Arial Rounded MT Bold",Arial,sans-serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('$', 0, s * .035);
      x.restore();
      x.beginPath(); x.ellipse(-e / 2, 0, r * w * .87, r * .87, 0, Math.PI * 1.08, Math.PI * 1.42);
      x.strokeStyle = '#fff6e0'; x.lineWidth = Math.max(1, s * .055); x.lineCap = 'round'; x.stroke();
    }
    x.restore();
  }
  const sheet = { c, cell, s, dpr, size };
  sheets.set(key, sheet);
  return sheet;
}
let coinUrl;
/** One coin as an image URL, for DOM coins. */
export function coinImage() {
  if (coinUrl) return coinUrl;
  const sh = coinSheet(48, 1), c = document.createElement('canvas');
  c.width = c.height = 48;
  c.getContext('2d').drawImage(sh.c, (sh.cell - 48) / 2, (sh.cell - 48) / 2, 48, 48, 0, 0, 48, 48);
  coinUrl = c.toDataURL();
  document.documentElement.style.setProperty('--coin', `url(${coinUrl})`);
  return coinUrl;
}
document.fonts?.ready.then(() => { sheets.clear(); coinUrl = null; coinImage(); });

/* ---------- which field may draw ---------- */
const fields = new Set();
let active = null, offTick = null;
function choose() {
  let best = null, score = 0;
  fields.forEach(f => {
    if (!f.visible || !f.wants) return;
    const s = f.area * (f.bodies.length ? 1.6 : 1) + (f === active ? .02 : 0) + (f.priority || 0);
    if (s > score) { score = s; best = f; }
  });
  active = best;
}
function tick(dt, now) {
  if (Q.still) return;
  choose();
  active?.step(dt, now);
}

/**
 * A place where coins live.
 * host: positioned element. pad: extra canvas room around it {t,r,b,l}. size(): coin diameter in px.
 */
export class CoinField {
  constructor(host, { pad = {}, size = 24, share = 1, floor = null, hold = 900, priority = 0 } = {}) {
    this.host = host;
    this.pad = { t: 0, r: 0, b: 0, l: 0, ...pad };
    this.sizeOpt = size; this.share = share; this.floorFn = floor; this.hold = hold; this.priority = priority;
    this.bodies = []; this.pool = []; this.stream = null; this.lanes = []; this.visible = false; this.area = 0;
    this.w = this.h = 0; this.off = 0; this.queue = [];
    this.canvas = el('canvas', 'coins'); this.canvas.setAttribute('aria-hidden', 'true');
    this.dom = null;
    host.append(this.canvas);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.io = new IntersectionObserver(es => { const e = es[es.length - 1]; this.visible = e.isIntersecting; this.area = e.intersectionRatio; if (!e.isIntersecting) this.settle(); }, { threshold: [0, .1, .25, .5, .75, 1] });
    this.io.observe(this.canvas);
    this.offQ = Q.on(() => { this.resize(); }); // also restores spin and the DOM coins after a still picture
    fields.add(this);
    if (!offTick) offTick = ticker.add(tick);
    this.resize();
  }
  get size() { return typeof this.sizeOpt === 'function' ? this.sizeOpt() : this.sizeOpt; }
  get wants() { return !!(this.stream && this.stream.fill > .001) || this.bodies.length > 0 || this.queue.length > 0 || this.dirty; }
  get cap() { return Math.max(0, Math.floor(Q.caps.coins * this.share)); }
  resize() {
    const p = this.pad, w = Math.round(this.host.clientWidth + p.l + p.r), h = Math.round(this.host.clientHeight + p.t + p.b);
    if (!w || !h) return;
    this.dpr = Math.min(Q.caps.dpr, window.devicePixelRatio || 1);
    this.w = w; this.h = h;
    const s = this.canvas.style;
    s.left = -p.l + 'px'; s.top = -p.t + 'px'; s.width = w + 'px'; s.height = h + 'px';
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    this.ctx = this.canvas.getContext('2d');
    this.sheet = coinSheet(this.size, this.dpr);
    this.useDom(Q.level === 'low');
    if (this.stream) this.layStream();
    this.dirty = true;
    if (Q.still) this.drawStill();
  }
  /* ----- low level: up to 16 <i> elements moved with transforms ----- */
  useDom(on) {
    if (on && !this.dom) {
      coinImage();
      this.dom = el('div', 'coins-dom'); this.dom.setAttribute('aria-hidden', 'true');
      this.host.append(this.dom);
      this.nodes = Array.from({ length: 16 }, () => { const i = el('i', 'coin'); this.dom.append(i); return i; });
    } else if (!on && this.dom) { this.dom.remove(); this.dom = null; }
    if (this.dom) {
      const p = this.pad, z = this.size;
      this.dom.style.cssText = `left:${-p.l}px;top:${-p.t}px;width:${this.w}px;height:${this.h}px`;
      this.nodes.forEach(n => { n.style.width = n.style.height = z + 'px'; n.style.margin = -z / 2 + 'px'; });
      this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }
  /**
   * Continuous flow in a channel. rim: y of the channel edge (coins are hidden below it).
   * x0,x1: ends. speed: px per second. exit: x where lost coins leave the channel.
   */
  setStream(o) {
    this.stream = { x0: 0, x1: null, rim: 0, speed: 52, density: 1, lanes: 3, fill: 0, target: 0, enter: 0, enterT: 0, k: 0, exit: null, ...o };
    this.layStream();
    if (Q.still) this.drawStill();
  }
  layStream() {
    const st = this.stream, z = this.size, x1 = st.x1 ?? this.w, len = x1 - st.x0 + z * 2, max = Math.floor(this.cap * .78);
    const lanes = Q.level === 'low' ? 1 : st.lanes;
    let gap = z * .82 / st.density;
    if (max > 0 && len / gap * lanes > max) gap = len * lanes / max;
    if (Q.still) gap = Math.max(z * .82 / st.density, len * lanes / 90);
    const per = Math.max(1, Math.round(len / gap));
    st.len = len; st.gap = len / per; st.nl = lanes;
    this.lanes = [];
    for (let l = 0; l < lanes; l++) for (let i = 0; i < per; i++)
      this.lanes.push({ l, u: (i + (l % 2) * .5 + rnd(-.12, .12)) * st.gap, ph: rnd(0, PHASES), sp: rnd(.8, 2.4) * (Math.random() < .5 ? -1 : 1), wob: rnd(0, 6.3), lost: false, k: 0 });
  }
  /** Fill the channel from the left in `ms`, then keep the normal speed. */
  fillStream(ms = 900) { const s = this.stream; if (!s) return; s.fill = s.target = 1; s.enter = s.k = 0; s.enterT = ms / 1000; }
  setFill(v) { if (this.stream) { this.stream.target = v; if (this.stream.fill < .01 && v > 0) this.stream.fill = .02; } }
  /** Take n coins out of the channel at the exit point, one after another. */
  lose(n = 1, every = .06) { for (let i = 0; i < n; i++) this.queue.push({ at: i * every, fn: () => this.loseOne() }); }
  loseOne() {
    const s = this.stream;
    if (!s || s.exit === null) return;
    let best = null, d = 1e9;
    for (const c of this.lanes) { if (c.lost) continue; const dx = s.exit - this.laneX(c); if (dx > -this.size * .4 && dx < d) { d = dx; best = c; } }
    if (best) best.lost = true;
    this.spawn(s.exit + rnd(-4, 4), s.rim + this.size * .55, rnd(-46, 46), rnd(10, 60), { grow: .16, quiet: this.quietLoss });
  }
  laneX(c) {
    const s = this.stream, spd = 1 + (c.l - 1) * .13, u = ((c.u + this.off * spd) % s.len + s.len) % s.len;
    return s.x0 - this.size + u - (1 - s.enter) * s.len;
  }
  spawn(x, y, vx, vy, { grow = 0, floor = null, life = null, quiet = false, delay = 0 } = {}) {
    if (Q.still || (!this.visible && !this.priority)) return;
    if (this.bodies.length >= Math.max(3, Math.floor(this.cap * (this.stream ? .22 : 1)))) { this.pool.push(this.bodies.shift()); }
    const b = this.pool.pop() || {};
    Object.assign(b, { x, y, vx, vy, ph: rnd(0, PHASES), sp: rnd(9, 20) * (Math.random() < .5 ? -1 : 1), t: -delay, rest: 0, grow, floor, life: life ?? this.hold / 1000, quiet, a: 1, hits: 0 });
    this.bodies.push(b);
  }
  /** Throw n coins from a point. */
  burst(x, y, n, { vx = 0, vy = -260, sx = 120, sy = 80, every = .03, ...rest } = {}) {
    for (let i = 0; i < n; i++) this.queue.push({ at: i * every, fn: () => this.spawn(x + rnd(-3, 3), y, vx + rnd(-sx, sx), vy + rnd(-sy, sy), rest) });
  }
  settle() { this.queue.length = 0; while (this.bodies.length) this.pool.push(this.bodies.pop()); }
  clear() { this.settle(); if (this.stream) this.stream.fill = this.stream.target = 0; this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height); }

  step(dt, now) {
    if (!this.ctx) return;
    const s = this.stream, z = this.size;
    if (this.queue.length) { for (const q of this.queue) q.at -= dt; const due = this.queue.filter(q => q.at <= 0); this.queue = this.queue.filter(q => q.at > 0); due.forEach(q => q.fn()); }
    if (s) {
      s.fill = Math.abs(s.target - s.fill) < .005 ? s.target : lerp(s.fill, s.target, Math.min(1, dt * 3.2));
      if (s.enter < 1 && s.fill > .001) { s.k = clamp(s.k + dt / (s.enterT || .9), 0, 1); s.enter = 1 - Math.pow(1 - s.k, 2.4); }
      this.off += s.speed * dt;
    }
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      b.t += dt;
      if (b.t < 0) continue;
      b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.ph += b.sp * dt;
      const f = (b.floor ?? this.floorFn)?.(b.x, b) ?? (b.floor === null && !this.floorFn ? this.h - z * .5 - 4 : null);
      if (f !== null && b.y > f && b.vy > 0) {
        b.y = f;
        if (b.vy > 90) { if (!b.hits && !b.quiet) audio.play('coin', { x: this.screenX(b.x) }); b.hits++; b.vy *= -BOUNCE; b.vx *= .72; b.sp *= .6; }
        else { b.vy = 0; b.vx *= Math.pow(.02, dt); b.sp *= Math.pow(.01, dt); b.rest += dt; }
      }
      if (b.rest > b.life) b.a -= dt / .35;
      if (b.a <= 0 || b.y > this.h + z || b.x < -z * 2 || b.x > this.w + z * 2) { this.pool.push(b); this.bodies.splice(i, 1); }
    }
    this.draw(now);
    this.dirty = false;
  }
  screenX(x) { return this.canvas.getBoundingClientRect().left + x; }
  draw(now) {
    if (this.dom) return this.drawDom(now);
    const x = this.ctx, d = this.dpr, s = this.stream, z = this.size, sh = this.sheet, cell = sh.cell;
    x.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const put = (px, py, ph, k = 1) => {
      const i = ((Math.floor(ph) % PHASES) + PHASES) % PHASES, w = cell * k;
      x.drawImage(sh.c, cell * i, 0, cell, cell, px * d - w / 2, py * d - w / 2, w, w);
    };
    if (s && s.fill > .001) {
      x.save(); x.beginPath(); x.rect(0, 0, this.canvas.width, s.rim * d); x.clip();
      const x1 = s.x1 ?? this.w, keep = s.fill;
      for (const c of this.lanes) {
        const px = this.laneX(c);
        if (px < s.x0 - z) continue;
        if (c.lost && px < s.x0) c.lost = false;            // back at the source: whole again
        if (c.lost || px > x1 + z) continue;
        c.k += ((this.rank(c) < keep ? 1 : 0) - c.k) * .12;
        if (c.k < .03) continue;
        const depth = s.nl - 1 - c.l, bob = Math.sin(now * 2.1 + c.wob) * z * .035;
        put(px, s.rim - z * (.02 + depth * .2) + bob + (1 - c.k) * z, c.ph + now * c.sp * (s.enter < 1 ? 4 : 1), 1 - depth * .05);
      }
      x.restore();
    }
    for (const b of this.bodies) {
      if (b.t < 0) continue;
      x.globalAlpha = Math.max(0, b.a);
      put(b.x, b.y, b.ph, b.grow ? clamp(.45 + b.t / b.grow * .55, .45, 1) : 1);
    }
    x.globalAlpha = 1;
  }
  rank(c) { return c.r ?? (c.r = Math.random()); }
  drawDom(now) {
    let i = 0;
    const s = this.stream, z = this.size, put = (px, py, ph, a, below) => {
      const n = this.nodes[i++];
      if (!n) return;
      n.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) scaleX(${Math.max(.12, Math.abs(Math.cos(ph / PHASES * Math.PI))).toFixed(2)})`;
      n.style.opacity = a; n.style.clipPath = below > 0 ? `inset(0 0 ${below.toFixed(1)}px 0)` : '';
    };
    for (const b of this.bodies) if (b.t >= 0) put(b.x, b.y, b.ph, Math.max(0, b.a), 0);
    if (s && s.fill > .001) for (const c of this.lanes) {
      const px = this.laneX(c);
      if (c.lost && px < s.x0) c.lost = false;
      if (c.lost || px < s.x0 - z || px > (s.x1 ?? this.w) + z || this.rank(c) >= s.fill) continue;
      put(px, s.rim - z * .02, c.ph + now * c.sp, 1, z * .48);
    }
    for (; i < this.nodes.length; i++) this.nodes[i].style.opacity = 0;
  }
  /** Motion off: one calm picture, coins at rest in the channel. */
  drawStill() {
    this.settle();
    if (!this.ctx) return;
    this.useDom(false);
    const s = this.stream;
    if (s) { s.enter = 1; s.k = 1; s.fill = s.target; this.lanes.forEach(c => { c.k = 1; c.sp = 0; c.lost = !!(s.exit !== null && this.laneX(c) > s.exit && this.rank(c) < .3); }); }
    this.draw(0);
  }
  destroy() { this.ro.disconnect(); this.io.disconnect(); this.offQ(); this.canvas.remove(); this.dom?.remove(); fields.delete(this); if (active === this) active = null; }
}

// All sounds are synthesised here with the Web Audio API. No files, no samples, no voices.
// Nothing is created until the visitor turns the sound on.
import { store, clamp, rnd } from './utils.e890a264.js';

const MASTER = 0.35, MAX_VOICES = 6;
let ctx = null, master = null, bus = null, amb = null, wantAmb = false, armed = false;
let voices = [];
const lastAt = {};
const GAP = { tick: 1 / 14, coin: .06, tap: .05, stamp: .3, crack: .3, stone: .25, seal: .1, needle: .16, wing: .2, hoot: .4, open: .08, coinPour: .3, repair: 1, mint: .5 };

/* ---------- building blocks: they work on any context, so checks can render them offline ---------- */
const buffers = new WeakMap();
export function noise(c, kind) {
  let m = buffers.get(c);
  if (!m) buffers.set(c, m = {});
  if (m[kind]) return m[kind];
  const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  let last = 0, p0 = 0, p1 = 0, p2 = 0, sum = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'brown') { last = (last + .02 * w) / 1.02; d[i] = last; }
    else if (kind === 'pink') { p0 = .99765 * p0 + w * .099046; p1 = .963 * p1 + w * .2965164; p2 = .57 * p2 + w * 1.0526913; d[i] = p0 + p1 + p2 + w * .1848; }
    else d[i] = w;
    sum += d[i] * d[i];
  }
  const k = .3 / Math.sqrt(sum / n); // same loudness every time, whatever the random draw
  for (let i = 0; i < n; i++) d[i] = clamp(d[i] * k, -1, 1);
  return m[kind] = b;
}
function osc(c, out, type, f0, f1, t, dur, vol, attack = .002) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + .02);
  return o;
}
function hiss(c, out, kind, type, f0, f1, q, t, dur, vol, attack = .002, bell = false) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise(c, kind); s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t);
  if (bell) { g.gain.linearRampToValueAtTime(vol, t + dur * .45); g.gain.linearRampToValueAtTime(.0001, t + dur); }
  else { g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur); }
  s.connect(f).connect(g).connect(out);
  s.start(t, rnd(0, 1.2)); s.stop(t + dur + .02);
}

/** name → [duration, (context, output, startTime, options)]. Gains are the peak level of each sound. */
export const RECIPES = {
  coin: [.18, (c, o, t, { gain = 1 } = {}) => {
    const k = rnd(.96, 1.04);
    osc(c, o, 'sine', 1760 * k, 1760 * k, t, .18, .11 * gain);
    osc(c, o, 'sine', 2637 * k, 2637 * k, t, .15, .07 * gain);
  }],
  mint: [.42, (c, o, t) => {
    hiss(c, o, 'white', 'bandpass', 900, 900, 1.2, t, .07, .5);
    osc(c, o, 'sine', 220, 220, t, .24, .17);
    osc(c, o, 'sine', 1320, 1320, t + .015, .4, .1);
  }],
  crack: [.26, (c, o, t) => [[0, 1], [.045, .7], [.11, .85]].forEach(([d, g]) => hiss(c, o, 'white', 'bandpass', 1800, 400, 1.1, t + d, .13, .96 * g))],
  stone: [.8, (c, o, t) => {
    hiss(c, o, 'brown', 'lowpass', 240, 180, .7, t, .8, .28, .08);
    osc(c, o, 'sine', 55, 48, t, .7, .1, .08);
  }],
  seal: [.16, (c, o, t) => {
    hiss(c, o, 'white', 'highpass', 2500, 2500, .7, t, .09, .15);
    osc(c, o, 'triangle', 500, 180, t, .16, .11);
  }],
  stamp: [.19, (c, o, t) => {
    osc(c, o, 'sine', 140, 60, t, .19, .26);
    hiss(c, o, 'white', 'lowpass', 3200, 3200, .7, t, .012, .16, .001);
  }],
  tick: [.025, (c, o, t) => { osc(c, o, 'triangle', 1200, 1200, t, .025, .07, .001); }],
  tap: [.06, (c, o, t) => { osc(c, o, 'sine', 420, 300, t, .06, .1); }],
  needle: [.35, (c, o, t, { from = .3, to = .6 } = {}) => {
    const f = k => 260 + clamp(k, 0, 1) * 360;
    osc(c, o, 'triangle', f(from), f(to), t, .35, .08, .02);
  }],
  hoot: [.38, (c, o, t) => {
    const v = c.createOscillator(), vg = c.createGain();
    v.frequency.value = 6.5; vg.gain.value = 5;
    v.connect(vg); v.start(t); v.stop(t + .42);
    vg.connect(osc(c, o, 'sine', 392, 388, t, .19, .16, .03).frequency);
    vg.connect(osc(c, o, 'sine', 330, 322, t + .16, .22, .16, .03).frequency);
  }],
  wing: [.22, (c, o, t) => hiss(c, o, 'white', 'bandpass', 700, 560, .9, t, .22, .5, .01, true)],
  open: [.11, (c, o, t) => { osc(c, o, 'sine', 330, 440, t, .11, .08, .008); }],
  repair: [1.2, (c, o, t) => [220, 277.18, 329.63, 440].forEach((f, i) => {
    osc(c, o, 'sine', f, f, t + i * .07, 1.2 - i * .07, .09, .02);
    osc(c, o, 'triangle', f * 2, f * 2, t + i * .07, .5, .012, .01);
  })],
};

/* ---------- live playback ---------- */
function boot() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = MASTER;
  bus = ctx.createDynamicsCompressor();
  bus.threshold.value = -14; bus.ratio.value = 6; bus.attack.value = .003; bus.release.value = .16;
  master.connect(bus).connect(ctx.destination);
  return true;
}
function voice(name, opts, at) {
  const now = ctx.currentTime;
  voices = voices.filter(v => v.end > now);
  if (voices.length >= MAX_VOICES) {
    if (name === 'coin' || name === 'tick') return;
    const old = voices.shift();
    old.g.gain.setTargetAtTime(0, now, .01);
  }
  const [dur, make] = RECIPES[name], g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (p) { p.pan.value = clamp(((opts.x ?? innerWidth / 2) / innerWidth - .5) * .7, -.35, .35); g.connect(p).connect(master); }
  else g.connect(master);
  if (name !== 'coin') g.gain.value = opts.gain ?? 1; // the coin recipe scales itself
  make(ctx, g, at, opts);
  voices.push({ end: at + dur, g });
  setTimeout(() => { g.disconnect(); p?.disconnect(); }, (at - now + dur) * 1000 + 250);
}

export const audio = {
  enabled: false,
  /** play('coin', {x: screenX, delay: seconds, ...recipe options}). Silent unless the visitor turned sound on. */
  play(name, opts = {}) {
    if (!this.enabled || !ctx || ctx.state !== 'running' || document.hidden) return;
    const now = ctx.currentTime;
    if (now - (lastAt[name] ?? -9) < (GAP[name] || 0)) return;
    lastAt[name] = now;
    const t = now + (opts.delay || 0) + .005;
    if (name === 'coinPour') {
      const n = Math.round(rnd(5, 8));
      let at = t;
      for (let i = 0; i < n; i++) { const g = .78 * (1 - i / (n + 2)), when = at; setTimeout(() => { if (audio.enabled && ctx.state === 'running') voice('coin', { ...opts, gain: g }, ctx.currentTime + .003); }, (when - now) * 1000); at += rnd(.035, .09); }
      return;
    }
    voice(name, opts, t);
  },
  /** Soft water, only while the hero or the footer is on screen. */
  ambience(on) {
    wantAmb = on;
    if (!ctx || !this.enabled) return;
    if (on && !amb) {
      const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      s.buffer = noise(ctx, 'pink'); s.loop = true;
      hp.type = 'highpass'; hp.frequency.value = 300; lp.type = 'lowpass'; lp.frequency.value = 900;
      g.gain.value = 0; l.frequency.value = .23; lg.gain.value = .24;
      const wave = ctx.createGain(); l.connect(lg).connect(wave.gain); l.start(); // the wave sits before the on/off gain, so off is silent
      s.connect(hp).connect(lp).connect(wave).connect(g).connect(bus); s.start();
      amb = { s, g, l };
    }
    if (amb) { amb.g.gain.cancelScheduledValues(ctx.currentTime); amb.g.gain.setTargetAtTime(on ? .025 : 0, ctx.currentTime, .27); }
  },
  haptic() {
    if (this.enabled && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) { try { navigator.vibrate(8); } catch (e) { /* unsupported */ } }
  },
  async set(on, { remember = true, greet = true } = {}) {
    if (remember) store.set('re-sound', on ? 'on' : 'off');
    if (on) {
      if (!ctx && !boot()) return false;
      this.enabled = true;
      try { await ctx.resume(); } catch (e) { /* needs a gesture */ }
      if (greet) this.play('mint');
      this.ambience(wantAmb);
    } else {
      this.enabled = false;
      armed = false;
      if (ctx) {
        if (amb) { try { amb.s.stop(); amb.l.stop(); amb.g.disconnect(); } catch (e) { /* already stopped */ } amb = null; }
        voices = [];
        try { await ctx.suspend(); } catch (e) { /* closed */ }
      }
    }
    return this.enabled;
  },
  /** Wires the header button. A saved "on" waits for the visitor's first gesture. */
  bind(btn) {
    const paint = on => {
      btn.setAttribute('aria-pressed', String(on));
      const name = on ? 'Turn sound off' : 'Turn sound on';
      btn.setAttribute('aria-label', name); btn.title = name;
    };
    let on = store.get('re-sound') === 'on';
    paint(on);
    btn.addEventListener('click', async () => {
      if (armed) { armed = false; }
      on = !on; paint(on);
      await this.set(on);
    });
    if (on) {
      armed = true;
      const wake = e => {
        if (e.type === 'pointerdown' && btn.contains(e.target)) return;
        removeEventListener('pointerup', wake); removeEventListener('keydown', wake);
        if (armed && on) { armed = false; this.set(true, { remember: false, greet: false }); }
      };
      addEventListener('pointerup', wake); addEventListener('keydown', wake);
    }
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend(); else if (this.enabled) ctx.resume();
    });
    addEventListener('pagehide', () => ctx?.suspend());
  },
  get state() { return ctx ? ctx.state : 'none'; },
};

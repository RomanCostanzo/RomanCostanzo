// Rex: the three approved images, posed with CSS variables. Nothing here redraws him.
import { $$, clamp, rnd, replay, el } from './utils.e890a264.js';
import { Q, ticker } from './quality.e890a264.js';
import { audio } from './audio.e890a264.js';

const A = 'assets/';
const LENS = '<svg class="lens" viewBox="0 0 100 100" aria-hidden="true"><path d="M8 92 37 63" stroke="#7a4f12" stroke-width="13" stroke-linecap="round"/><path d="M8 92 37 63" stroke="#e8b01c" stroke-width="6.5" stroke-linecap="round"/><circle cx="62" cy="38" r="27" fill="rgba(255,255,255,.3)" stroke="#e8b01c" stroke-width="8"/><circle cx="62" cy="38" r="31" fill="none" stroke="#8a5a0e" stroke-width="1.6"/><path d="M47 27a18 18 0 0 1 16-7" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".9"/></svg>';
// Eyelids traced from the artwork, so they cover exactly the white of each eye.
const LID_L = 'M157,196 151,198 148,202 148,209 150,212 151,218 147,223 143,225 139,225 138,226 125,226 124,225 116,225 115,224 110,224 109,223 98,221 92,223 85,230 78,240 72,252 68,263 68,266 66,270 66,276 65,277 64,297 65,298 66,313 74,337 80,348 90,361 98,369 114,380 133,389 143,391 144,392 148,392 149,393 173,394 174,393 182,393 183,392 194,390 203,387 217,380 229,371 244,355 253,341 260,324 261,317 263,313 263,307 264,306 264,282 263,281 263,275 262,274 261,267 257,255 251,243 244,233 230,219 216,209 204,203 193,199 190,199 185,197 180,197 179,196Z';
const LID_R = 'M373,165 357,170 343,177 334,183 322,194 312,207 303,225 299,239 299,243 298,244 298,277 299,278 299,282 303,296 311,313 318,321 326,327 340,344 360,355 376,360 389,361 390,362 399,362 400,361 415,360 431,355 448,346 463,333 475,316 483,298 483,295 485,291 486,281 487,280 487,257 486,256 486,249 485,248 484,239 481,232 481,229 479,226 479,223 472,209 461,194 448,182 442,178 434,175 409,186 406,186 402,188 397,188 396,189 387,189 384,187 382,183 382,178 383,177 383,171 382,169 378,166Z';
const LIDS = '<svg class="lids" viewBox="0 0 546 795" aria-hidden="true"><g fill="#f3c01b"><path d="' + LID_L + '"/><path d="' + LID_R + '"/></g><g fill="none" stroke="#b27d0c" stroke-width="7" stroke-linecap="round"><path d="M84 322q82 44 162 -8"/><path d="M318 292q78 38 152 -14"/></g></svg>';

const LAYERS = '<div class="rx-shadow"></div><div class="rx-move"><div class="rx-look"><div class="rx-idle"><div class="rx-flip"><div class="rx-wl"><div class="rx-wli"><img src="' + A + 'rex_wingL.e890a264.webp" alt="" width="220" height="233" draggable="false"></div></div><div class="rx-wr"><div class="rx-wri"><img src="' + A + 'rex_wingR.e890a264.webp" alt="" width="274" height="224" draggable="false"></div></div><img class="rx-b" src="' + A + 'rex_body.e890a264.webp" alt="" width="546" height="795" draggable="false"></div></div></div></div>';

const all = new Map();
let liveIO, offTick, nextBlink = 0, inited = false;

class Rex {
  constructor(node) {
    this.el = node;
    if (!node.querySelector('.rx-move')) node.innerHTML = LAYERS;
    if ((node.dataset.pose === 'lens' || node.dataset.lens !== undefined) && !node.querySelector('.lens')) node.querySelector('.rx-wri').insertAdjacentHTML('beforeend', LENS);
    if (!node.querySelector('.lids')) node.querySelector('.rx-flip').insertAdjacentHTML('beforeend', LIDS);
    this.look = node.querySelector('.rx-look');
    this.a = 0; this.t = 0; this.lastTap = -1e9;
  }
  /** pose: point calc lens present ref wave calm fly. extra: {mood} or {verdict} */
  pose(name, extra = {}) {
    if (name && this.el.dataset.pose !== name) this.el.dataset.pose = name;
    for (const k in extra) if (this.el.dataset[k] !== extra[k]) this.el.dataset[k] = extra[k];
    return this;
  }
  hop() { if (!Q.still) replay(this.el, 'hop'); return this; }
  nod() { if (!Q.still) replay(this.el, 'nod1'); return this; }
  blink() {
    if (Q.still) return;
    this.el.classList.add('blink');
    setTimeout(() => this.el.classList.remove('blink'), 90);
  }
  /** Lean the whole owl toward a point on screen, 3 degrees at most. */
  lookAt(x, y) {
    const r = this.el.getBoundingClientRect();
    if (!r.width) return;
    this.t = clamp((x - (r.left + r.width / 2)) / innerWidth * 9, -3, 3);
  }
  rest() { this.t = 0; }
  get live() { return this.el.classList.contains('live'); }
}

/** Controller for a .rex element (creates it if needed). */
export function rex(node) {
  if (typeof node === 'string') node = document.querySelector(node);
  if (!node) return null;
  if (!all.has(node)) { const r = new Rex(node); all.set(node, r); liveIO?.observe(node); bindTap(r); }
  return all.get(node);
}

function bindTap(r) {
  r.el.addEventListener('pointerdown', e => {
    if (Q.still || !e.target.closest('.rx-b, .rx-wl, .rx-wr')) return;
    const now = performance.now();
    if (now - r.lastTap < 1000) return;
    r.lastTap = now;
    r.hop();
    const b = r.el.getBoundingClientRect();
    if (!r.el.closest('#faq')) popCoins(b.left + b.width * .48, b.top + b.height * .35, 6); // no falling coins in the calm part
    audio.play('hoot', { x: b.left + b.width / 2 });
    r.el.dispatchEvent(new CustomEvent('rextap', { bubbles: true }));
  });
}

/** A handful of coins thrown from a screen point. DOM only, removed when done. */
export function popCoins(x, y, n = 6, { spread = 90, up = 120, size = 20 } = {}) {
  if (Q.still || !document.body.animate) return;
  const box = el('div', 'pop');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `left:${x}px;top:${y + scrollY}px`;
  document.body.append(box);
  let done = 0;
  for (let i = 0; i < n; i++) {
    const c = el('i', 'coin');
    c.style.cssText = `width:${size}px;height:${size}px;margin:${-size / 2}px`;
    box.append(c);
    const dx = (n > 1 ? i / (n - 1) - .5 : 0) * 2 * spread + rnd(-12, 12), h = up * rnd(.75, 1.15), dur = rnd(680, 860);
    c.animate([
      { transform: 'translate(0,0) rotateY(0) scale(.4)', opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: `translate(${dx * .55}px,${-h}px) rotateY(300deg) scale(1)`, opacity: 1, offset: .42, easing: 'cubic-bezier(.6,0,.9,.5)' },
      { transform: `translate(${dx}px,${h * .55}px) rotateY(720deg) scale(.9)`, opacity: 0 },
    ], { duration: dur, delay: i * 18, fill: 'both' }).onfinish = () => { if (++done === n) box.remove(); };
  }
}

export const rexes = {
  init() {
    if (inited) return;
    inited = true;
    liveIO = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('live', e.isIntersecting)), { rootMargin: '80px' });
    $$('.rex').forEach(rex);
    addEventListener('pointermove', onMove, { passive: true });
    offTick = ticker.add((dt, now) => {
      if (Q.still) return;
      all.forEach(r => {
        if (!r.live || Math.abs(r.t - r.a) < .02) return;
        r.a += (r.t - r.a) * Math.min(1, dt * 7);
        r.look.style.transform = `rotate(${r.a.toFixed(2)}deg)`;
      });
      if (now > nextBlink) {
        nextBlink = now + rnd(2.6, 5.2);
        const live = [...all.values()].filter(r => r.live);
        if (live.length) live[Math.floor(Math.random() * live.length)].blink();
      }
    });
  },
  pause() { all.forEach(r => { r.a = r.t = 0; r.look.style.transform = ''; r.el.classList.remove('blink', 'hop', 'nod1'); }); },
  resume() {},
  destroy() { removeEventListener('pointermove', onMove); offTick?.(); liveIO?.disconnect(); inited = false; },
};
function onMove(e) {
  if (Q.still || e.pointerType === 'touch') return;
  all.forEach(r => { if (r.live) r.lookAt(e.clientX, e.clientY); });
}

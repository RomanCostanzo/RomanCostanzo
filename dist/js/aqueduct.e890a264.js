// The aqueduct: three CSS planes, a crack that opens and heals, and the coins in the channel.
import { $, el, clamp, fine } from './utils.e890a264.js';
import { Q, ticker } from './quality.e890a264.js';
import { CoinField } from './coins.e890a264.js';
import { audio } from './audio.e890a264.js';

const CRACK = `<svg class="aq-crack" viewBox="0 0 120 150" aria-hidden="true">
<path class="hole" d="M47 0H75L70 13 78 27 66 40 57 36 49 41 44 25 51 12Z" fill="#060504"/>
<path class="hl" d="M47 0 51 12 44 25 49 41" fill="none" stroke="#fff6e0" stroke-width="2.5" stroke-linejoin="round"/>
<g class="ln" fill="none" stroke="#1c1304" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
<path pathLength="1" d="M60 36 54 54 66 68 57 84 67 100 60 118 64 138"/><path pathLength="1" d="M66 68 82 76 88 92 102 98"/><path pathLength="1" d="M57 84 40 90 33 106 18 112"/><path pathLength="1" d="M73 20 90 18 101 28 113 26"/><path pathLength="1" d="M46 24 30 20 21 30 8 28"/></g>
<g class="seam" fill="none" stroke="#fff6e0" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
<path pathLength="1" d="M61 0 56 14 64 27 60 36 54 54 66 68 57 84 67 100 60 118 64 138"/><path pathLength="1" d="M66 68 82 76 88 92 102 98"/><path pathLength="1" d="M57 84 40 90 33 106 18 112"/><path pathLength="1" d="M64 24 90 18 101 28 113 26"/><path pathLength="1" d="M58 22 30 20 21 30 8 28"/></g></svg>`;

export class Aqueduct {
  /** host: .aq element. crack: 0..1 position or a function returning px. */
  constructor(host, { crack = .7, share = 1 } = {}) {
    this.host = host; this.crackAt = crack; this.scroll = 0; this.px = 0; this.cx = 0;
    host.setAttribute('aria-hidden', 'true');
    if (!$('.aq-canal', host)) host.innerHTML = '<i class="aq-far"></i><i class="aq-arch"></i><i class="aq-lip"></i><i class="aq-canal"></i><i class="aq-fade"></i>';
    this.far = $('.aq-far', host); this.arch = $('.aq-arch', host); this.canal = $('.aq-canal', host);
    host.insertAdjacentHTML('beforeend', CRACK + '<i class="aq-wave"><b></b></i>');
    this.crackEl = $('.aq-crack', host);
    this.head = 46;
    this.field = new CoinField(host, { pad: { t: this.head }, size: () => clamp(this.canal.offsetHeight * .56, 15, 30), share });
    host.insertBefore(this.field.canvas, this.crackEl.nextSibling);
    this.place();
    this.ro = new ResizeObserver(() => this.place()); this.ro.observe(host);
    this.off = ticker.add(() => this.parallax());
    this.onMove = e => { if (fine()) this.mx = (e.clientX / innerWidth - .5) * 2; };
    addEventListener('pointermove', this.onMove, { passive: true });
  }
  place() {
    const w = this.host.clientWidth, c = this.crackAt;
    if (!w) return;
    this.cx = Math.round(typeof c === 'function' ? c() : w * c);
    this.host.style.setProperty('--cx', this.cx + 'px');
    const rim = this.head + this.canal.offsetTop, st = this.field.stream;
    if (st) { st.rim = rim; st.exit = this.host.classList.contains('healed') ? null : this.cx; st.x1 = null; this.field.layStream(); if (Q.still) this.field.drawStill(); }
    else this.field.setStream({ rim, exit: this.cx, speed: 46 });
  }
  /** Page coordinates of the crack mouth. */
  mouth() { const b = this.host.getBoundingClientRect(); return { x: b.left + this.cx, y: b.top + this.canal.offsetTop + this.canal.offsetHeight * .3 }; }
  /** Far plane 0.15, arches 0.4, channel 1. At most 60 px of travel. */
  parallax() {
    if (Q.still || Q.level === 'low') return;
    this.px += ((this.mx || 0) * 14 - this.px) * .06;
    const k = clamp(this.scroll, 0, 1) * 46 + this.px;
    if (Math.abs(k - (this.lk ?? 999)) < .1) return;
    this.lk = k;
    this.arch.style.transform = `translate3d(${(k * .6).toFixed(1)}px,0,0)`;
    this.far.style.transform = `translate3d(${(k * .85).toFixed(1)}px,${(clamp(this.scroll, 0, 1) * 22).toFixed(1)}px,0)`;
  }
  fill(ms = 900) { this.field.fillStream(ms); this.host.classList.add('flowing'); }
  crack({ quiet = false } = {}) {
    this.host.classList.add('cracked'); this.host.classList.remove('healed');
    if (!quiet) audio.play('crack', { x: this.mouth().x });
  }
  repair() {
    this.host.classList.add('healed');
    this.field.quietLoss = true;
    this.stopLeak();
    if (this.field.stream) { this.field.stream.exit = null; this.field.lanes.forEach(c => { c.lost = false; }); }
  }
  leakEvery(sec) { this.stopLeak(); let t = sec; this.offLeak = ticker.add(dt => { if (Q.still || !this.field.visible) return; t -= dt; if (t <= 0) { t = sec; this.field.quietLoss = true; this.field.loseOne(); } }); }
  stopLeak() { this.offLeak?.(); this.offLeak = null; }
  /** Jump to a finished state without motion. */
  still({ cracked = true, healed = false } = {}) {
    this.stopLeak();
    this.host.classList.add('flowing');
    this.host.classList.toggle('cracked', cracked); this.host.classList.toggle('healed', healed);
    this.arch.style.transform = this.far.style.transform = ''; this.lk = null;
    const s = this.field.stream;
    if (s) { s.enter = 1; s.k = 1; s.fill = s.target = 1; s.exit = healed ? null : this.cx; }
    this.field.drawStill();
  }
  destroy() { this.stopLeak(); this.off(); this.ro.disconnect(); removeEventListener('pointermove', this.onMove); this.field.destroy(); }
}

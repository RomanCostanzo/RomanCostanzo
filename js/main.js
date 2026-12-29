// Entry point: starts the shared systems, then the sections as they come near.
import { $ } from './utils.js';
import { applyConfig } from './config.js';
import { Q, ticker, armMeasure } from './quality.js';
import { rexes } from './rex.js';
import { audio } from './audio.js';
import { coinImage } from './coins.js';
import { scroll, dust } from './scroll.js';
import { hero } from './hero.js';

window.__reOK = true;
applyConfig();
coinImage();
if (!Q.still) dust();

const live = [rexes, scroll, hero];
const run = (m, k) => { try { m[k]?.(); } catch (e) { console.error(e); } };

/* header switches */
const motion = $('#motionBtn'), sound = $('#soundBtn');
if (motion) {
  const paint = () => motion.setAttribute('aria-pressed', String(Q.still));
  if (Q.reduced) motion.hidden = true;
  motion.hidden = Q.reduced;
  paint();
  motion.addEventListener('click', () => { Q.setStill(!Q.still); paint(); });
  Q.on(paint);
}
if (sound) audio.bind(sound);
document.addEventListener('click', e => { if (e.target.closest('.btn')) audio.play('tap', { x: e.clientX }); });

ticker.start();
live.forEach(m => run(m, 'init'));
setTimeout(armMeasure, 2600);

Q.on((now, before) => {
  if (now === 'still') live.forEach(m => run(m, 'pause'));
  else if (before === 'still') live.forEach(m => run(m, 'resume'));
});

/* sections: loaded when close, or quietly after the hero has started */
const parts = [['#calculator', './calculator.js'], ['#leaks', './leaks.js'], ['#tools', './tools.js'], ['#ads', './ads.js'], ['#comment-rex', './stage.js'], ['#faq', './finale.js']];
const loaded = new Map();
function load([sel, url]) {
  if (loaded.has(url)) return loaded.get(url);
  const p = import(url).then(m => { const s = m.default; live.push(s); run(s, 'init'); scroll.refresh(); }).catch(e => console.error(e));
  loaded.set(url, p);
  return p;
}
const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); const p = parts.find(p => $(p[0]) === e.target); if (p) load(p); } }), { rootMargin: '90% 0px' });
parts.forEach(p => { const n = $(p[0]); if (n) near.observe(n); });
const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
setTimeout(() => { (async () => { for (const p of parts) { await new Promise(r => idle(r, { timeout: 600 })); await load(p); } document.documentElement.dataset.ready = '1'; })(); }, 1500);

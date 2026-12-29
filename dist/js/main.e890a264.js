// Entry point: starts the shared systems, then the sections as they come near.
import { $ } from './utils.e890a264.js';
import { applyConfig } from './config.js';
import { Q, ticker, armMeasure } from './quality.e890a264.js';
import { rexes } from './rex.e890a264.js';
import { audio } from './audio.e890a264.js';
import { coinImage } from './coins.e890a264.js';
import { scroll, dust } from './scroll.e890a264.js';
import { hero } from './hero.e890a264.js';

window.__reOK = true;
document.documentElement.classList.add('js'); // on a very slow line the safety timer in <head> has already taken it away
applyConfig();
coinImage();
dust();

const live = [rexes, scroll, hero];
const run = (m, k) => { try { m[k]?.(); } catch (e) { console.error(e); } };

/* header switches */
const motion = $('#motionBtn'), sound = $('#soundBtn');
if (motion) {
  let want = Q.still;
  const paint = () => { want = Q.still; motion.setAttribute('aria-pressed', String(want)); };
  if (Q.reduced) motion.hidden = true;
  motion.hidden = Q.reduced;
  paint();
  motion.addEventListener('click', () => {
    want = !want; motion.setAttribute('aria-pressed', String(want));
    requestAnimationFrame(() => setTimeout(() => { if (Q.still !== want) Q.setStill(want); })); // answer first, then the heavier work
  });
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
const parts = [['#calculator', './calculator.e890a264.js'], ['#leaks', './leaks.e890a264.js'], ['#tools', './tools.e890a264.js'], ['#ads', './ads.e890a264.js'], ['#comment-rex', './stage.e890a264.js'], ['#faq', './finale.e890a264.js']];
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

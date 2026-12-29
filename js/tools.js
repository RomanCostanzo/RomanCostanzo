// The tools: three slabs of black marble, a light that circles the main one, and one living miniature at a time.
import { $, $$, clamp, el, fine, lerp, rnd } from './utils.js';
import { Q, ticker } from './quality.js';
import { rex } from './rex.js';
import { audio } from './audio.js';
import { hasG, watch } from './scroll.js';

const G = window.gsap;
const LAP = 9000, ENTER = 700, TOUCH = .7; // one lap of light; the slab touches the ground at 70% of its entry
let root, cards = [], offs = [], owl, lap = null, ac, offTilt = null, hot = null, playing = null, next = null, seen = false, landed = false, nodAt = 0, pickAt = 0, pickT = 0;

export default {
  init() {
    root = $('#tools');
    if (!root) return;
    ac = new AbortController();
    owl = rex($('.trex', root));
    cards = $$('.tw', root).map((tw, i) => {
      const c = { tw, tool: $('.tool', tw), slab: $('.tool-in', tw), mini: $('.mini', tw), t: [0, 0, 0, 0], a: [0, 0, 0, 0] };
      c.glow = c.slab.appendChild(el('i', 't-glow'));
      c.film = hasG ? [sheet, dial, keys][i](c.mini) : null;
      bindEntry(c); bindHand(c);
      return c;
    });
    makeLap(cards[0].slab);
    addEventListener('scroll', soon, { passive: true, signal: ac.signal });
    addEventListener('resize', soon, { passive: true, signal: ac.signal });
    offs.push(watch($('.tgrid', root), v => { seen = v; pick(); }, 0));
    if (Q.still) this.pause();
  },
  /** Motion off: the slabs are down, every miniature shows its finished state. */
  pause() {
    cards.forEach(c => { c.tw.classList.add('set'); c.t = [0, 0, 0, 0]; c.a = [0, 0, 0, 0]; c.slab.style.transform = ''; c.tool.classList.remove('hot'); $$('.tdust', c.tw).forEach(d => d.remove()); });
    offTilt?.(); offTilt = null; hot = null; landed = true;
    pick(); lap?.pause();
  },
  resume() { pick(); if (seen) lap?.play(); },
  destroy() {
    ac?.abort(); clearTimeout(pickT); offs.forEach(f => f()); offs = []; offTilt?.();
    playing = null; next?.kill(); cards.forEach(c => c.film?.end()); lap?.cancel();
    cards.forEach(c => c.glow.remove()); $('.t-lap', root)?.remove(); cards = [];
  },
};

/* ---------- entry: css lowers the slab, this adds the dust, the thud and Rex's little jump ---------- */
function bindEntry(c) {
  const { tw } = c, set = () => { tw.classList.add('set'); pick(); };
  if (tw.classList.contains('in') && !tw.getAnimations().length) set();
  tw.addEventListener('animationstart', e => {
    if (e.target !== tw || e.animationName !== 'slab') return;
    setTimeout(() => { if (!Q.still && !tw.classList.contains('set')) touch(c); }, ENTER * TOUCH - 30);
  }, { signal: ac.signal });
  tw.addEventListener('animationend', e => { if (e.target === tw) set(); }, { signal: ac.signal });
}
function touch({ tw }) {
  const r = tw.getBoundingClientRect(), on = y => y > 0 && y < innerHeight + 10;
  if (on(r.bottom)) dustLine(tw, 1); else if (on(r.top)) dustLine(tw, -1);
  if (landed || r.top > innerHeight || r.bottom < 0) return;
  landed = true;
  audio.play('stone', { x: r.left + r.width / 2, gain: .35 });
  owl?.hop();
}
/** Dust pressed out from under one edge (-1 top, 1 bottom): a thin line, and a cloud at each corner. */
function dustLine(tw, side) {
  const box = el('div', 'tdust', '<b></b>' + '<i></i>'.repeat(18)), w = tw.offsetWidth, [line, ...puffs] = box.children;
  box.setAttribute('aria-hidden', 'true');
  box.style[side < 0 ? 'top' : 'bottom'] = side < 0 ? '3px' : '-8px';
  line.animate([{ transform: 'scaleX(.5)', opacity: 0 }, { transform: 'scaleX(.96)', opacity: .8, offset: .25 }, { transform: 'scaleX(1.05)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' });
  puffs.forEach((n, i) => {
    const dir = i % 2 ? 1 : -1, u = Math.floor(i / 2) / 8, far = 1 - u * u * .9, z = lerp(7, 24, far * far) * rnd(.8, 1.15); // u 0 = corner, 1 = middle
    n.style.cssText = `width:${z.toFixed(1)}px;height:${z.toFixed(1)}px;left:${(w / 2 + dir * (w / 2 - 6) * far - z / 2).toFixed(1)}px;top:${(-z / 2).toFixed(1)}px;background:${['#d9c48e', '#a98d52', '#efe0b4'][i % 3]}`;
    const x = dir * far * rnd(18, 62), y = side * rnd(4, 20) * (.6 + far * .5), at = (p, s, o) => ({ transform: `translate(${(x * p).toFixed(1)}px,${(y * p).toFixed(1)}px) scale(${s})`, opacity: 1, offset: o });
    n.animate([at(0, .3, 0), at(.62, 1, .3), at(1, 0, 1)], { duration: rnd(460, 680), easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' });
  });
  tw.append(box);
  setTimeout(() => box.remove(), 720);
}

/* ---------- a light runs along the gold rim: a spot behind the stone, so only the rim shows it ---------- */
function makeLap(slab) {
  const c = el('i', 't-lap', '<i></i>');
  slab.append(c);
  if (!c.animate) return;
  const frames = () => {
    const w = slab.offsetWidth || 1, h = slab.offsetHeight || 1, k = w / (w + h) / 2;
    return [['0%', '0%', 0], ['100%', '0%', k], ['100%', '100%', .5], ['0%', '100%', .5 + k], ['0%', '0%', 1]].map(([x, y, offset]) => ({ transform: `translate(${x},${y})`, offset }));
  };
  lap = c.animate(frames(), { duration: LAP, iterations: Infinity });
  lap.pause();
  const ro = new ResizeObserver(() => lap.effect.setKeyframes?.(frames()));
  ro.observe(slab);
  offs.push(() => ro.disconnect(), watch(slab, v => { if (v && !Q.still) lap.play(); else lap.pause(); }, 0));
}

/* ---------- pointer: tilt up to 5 degrees and a light under it; on touch the slab is only pressed ---------- */
function bindHand(c) {
  const o = { passive: true, signal: ac.signal }, { tool, slab } = c;
  const leave = () => { if (hot === c) hot = null; c.t[0] = c.t[1] = 0; tool.classList.remove('hot'); pick(); };
  const press = v => { slab.classList.add('t-tap'); slab.classList.toggle('t-press', v); };
  tool.addEventListener('pointerenter', e => {
    if (Q.still || e.pointerType !== 'mouse' || !fine()) return;
    hot = c; slab.classList.remove('t-tap'); tool.classList.add('hot'); aim(c, e); c.a[2] = c.t[2]; c.a[3] = c.t[3];
    const r = tool.getBoundingClientRect(), now = performance.now();
    owl?.lookAt(r.left + r.width / 2, r.top);
    if (now - nodAt > 2400) { nodAt = now; owl?.nod(); }
    pick();
  }, o);
  tool.addEventListener('pointermove', e => { if (hot === c) aim(c, e); }, o);
  tool.addEventListener('pointerleave', leave, o);
  tool.addEventListener('pointerdown', e => { if (!Q.still && e.pointerType !== 'mouse' && !e.target.closest('a')) press(true); }, o);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => tool.addEventListener(k, () => { if (slab.classList.contains('t-press')) press(false); }, o));
}
function aim(c, e) {
  const r = c.tool.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  c.t = [clamp((x / r.width - .5) * 10, -5, 5), clamp((.5 - y / r.height) * 10, -5, 5), x, y];
  offTilt ||= ticker.add(tilt);
}
function tilt(dt) {
  let busy = false;
  const k = Math.min(1, dt * 7);
  cards.forEach(c => {
    if (c.t.every((v, i) => v === c.a[i])) return;
    busy = true;
    c.a = c.t.map((v, i) => Math.abs(v - c.a[i]) < .03 ? v : lerp(c.a[i], v, i > 1 ? Math.min(1, k * 2) : k));
    const [ry, rx, x, y] = c.a;
    c.slab.style.transform = ry || rx ? `perspective(1700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)` : '';
    c.glow.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  });
  if (!busy) { offTilt?.(); offTilt = null; }
}

/* ---------- miniatures: only one plays, the one under the pointer or nearest to the centre of the screen ---------- */
function soon() {
  if (!seen) return;
  clearTimeout(pickT);
  if (performance.now() - pickAt > 150) pick(); else pickT = setTimeout(pick, 160);
}
function pick() {
  pickAt = performance.now();
  let best = null, near = 1e9;
  if (seen && !Q.still) cards.forEach(c => {
    if (!c.film || !c.tw.classList.contains('set')) return;
    const r = c.mini.getBoundingClientRect(), y = r.top + r.height / 2;
    if (y < 60 || y > innerHeight - 20) return;
    const d = c === hot ? -1 : Math.hypot(r.left + r.width / 2 - innerWidth / 2, y - innerHeight / 2);
    if (d < near - 1) { near = d; best = c; }
  });
  if (best === playing) return;
  next?.kill(); next = null;
  // the old one hurries to its finished state, or jumps there when nobody sees it
  if (playing) { if (seen && !Q.still) playing.film.hurry(); else playing.film.end(); }
  playing = best;
  if (best) next = G.delayedCall(.6, () => run(best));
}
function run(c) {
  if (playing !== c || Q.still) return;
  c.film.play(() => { if (playing === c) next = G.delayedCall(c.film.rest, () => run(c)); });
}
const clean = nodes => { G.set(nodes, { clearProps: 'all' }); nodes.forEach(n => n.removeAttribute('style')); };
/** A film starts and ends on the finished picture that is already in the page. */
function film(rest, build, finish) {
  let tl = null;
  const end = () => { tl?.kill(); tl = null; finish(); };
  return {
    rest,
    end,
    play(done) { end(); tl = G.timeline({ onComplete: () => { end(); done?.(); } }); build(tl); },
    hurry() { if (tl) { tl.eventCallback('onComplete', end); tl.timeScale(5); } },
  };
}

// The sheet: four rows type in, then the green one lights up.
function sheet(mini) {
  const box = $('.t-scrn', mini), rows = $$('.r', mini), amount = rows.map(r => $('b', r));
  const cover = rows.map(r => r.appendChild(el('i', 't-cv'))), light = rows[3].appendChild(el('i', 't-hi')), cur = box.appendChild(el('i', 't-cur'));
  return film(3.4, tl => {
    tl.set(cur, { y: 78 }).to(cur, { opacity: 1, duration: .15 });
    [3, 2, 1, 0].forEach((i, n) => { tl.set(cover[i], { x: 0, opacity: 1 }, .25 + n * .09).set(amount[i], { opacity: 0 }, '<').to(cur, { y: i * 26, duration: .08, ease: 'none' }, '<'); });
    rows.forEach((r, i) => {
      const t = .95 + i * .78;
      tl.to(cur, { y: i * 26, duration: .16, ease: 'power2.out' }, t - .12)
        .set(cover[i], { attr: { class: 't-cv on' } }, t - .1)
        .to(cover[i], { x: 74, duration: .4, ease: 'steps(9)' }, t)
        .set(cover[i], { opacity: 0 }, t + .5)
        .fromTo(amount[i], { opacity: 0, scale: .7, transformOrigin: '100% 50%' }, { opacity: 1, scale: 1, duration: .16, ease: 'power2.out', immediateRender: false }, t + .5);
    });
    tl.to(light, { opacity: 1, duration: .16, ease: 'none' }, 4.05).to(light, { opacity: 0, duration: .8, ease: 'power1.in' }, 4.35).to(cur, { opacity: 0, duration: .3 }, 4.6);
  }, () => { cover.forEach(n => { n.className = 't-cv'; }); clean([...cover, ...amount, light, cur]); });
}

// The dial: OFF, TEST, ON. The segment under the needle steps forward.
function dial(mini) {
  const hand = $('.t-ndl', mini), segs = $$('.t-seg', mini), hub = { svgOrigin: '0 0' };
  const show = (tl, i, at) => tl.to(segs[i], { ...hub, scale: 1.035, opacity: 1, duration: .24, ease: 'power2.out' }, at).to(segs.filter((s, k) => k !== i), { ...hub, scale: 1, opacity: .38, duration: .24, ease: 'power1.out' }, at);
  return film(3.6, tl => {
    tl.fromTo(hand, { ...hub, rotation: 57 }, { rotation: -57, duration: .75, ease: 'power3.inOut' }, 0);
    show(tl, 0, .5);
    tl.to(hand, { rotation: 0, duration: .6, ease: 'back.out(1.9)' }, 1.75);
    show(tl, 1, 1.85);
    tl.to(hand, { rotation: 57, duration: .6, ease: 'back.out(1.7)' }, 3.2);
    show(tl, 2, 3.3);
    tl.to(segs, { ...hub, scale: 1, opacity: 1, duration: .4, ease: 'power1.inOut' }, 4.6);
  }, () => { clean([...segs, hand]); hand.setAttribute('transform', 'rotate(57)'); });
}

// The calculator: what the buyer pays, the fees, the costs; then the display shows what is left.
function keys(mini) {
  const scr = $('.t-lcd', mini), caps = $$('.t-cap', mini), lit = $('.t-lit', mini), eq = $('.t-eq', mini), result = scr.textContent;
  const steps = $$('.sheet .r:not(.g) b', root).map(b => b.textContent);
  const say = t => () => { scr.textContent = t; };
  return film(3.6, tl => {
    tl.to(scr, { opacity: 0, duration: .15 }, 0);
    caps.forEach((c, i) => {
      const t = .6 + i * .8;
      tl.to(c, { y: 4, duration: .08, ease: 'power1.in' }, t).call(say(steps[i]), null, t + .08).set(scr, { opacity: 1 }, t + .08).to(c, { y: 0, duration: .2, ease: 'power2.out' }, t + .3);
    });
    tl.to(eq, { opacity: 1, duration: .1 }, 3.05).call(say(result), null, 3.12).fromTo(lit, { opacity: 0 }, { opacity: 1, duration: .1, ease: 'none' }, 3.12)
      .to(lit, { opacity: 0, duration: .6, ease: 'power1.in' }, 3.4).to(eq, { opacity: 0, duration: .5 }, 3.5);
  }, () => { clean([scr, ...caps, lit, eq]); scr.textContent = result; });
}

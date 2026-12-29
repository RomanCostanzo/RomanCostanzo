// The calculator: live numbers, the paper receipt, and the Roman scale beside it.
import { $, $$, clamp, money, signed, replay } from './utils.e890a264.js';
import { Q, ticker } from './quality.e890a264.js';
import { hasG, once, watch } from './scroll.e890a264.js';
import { audio } from './audio.e890a264.js';
import { rex } from './rex.e890a264.js';
import { CoinField } from './coins.e890a264.js';
import { num, readCalc, bindFields, roll, settle, stamp, announcer } from './fields.e890a264.js';

const ROLL = 300, id = k => document.getElementById(k);
const pct = v => (v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(1) + '%';
const N = {}, seen = {}, offs = [];
let owl, say, ac, first = true, band = 'thin', calm = 'thin', calmT = 0;

/* ---------- verdict texts: same words as the approved page ---------- */
function verdict(r) {
  if (r.total <= 0) return ['NO SALE YET', 'Rex: add a price to see what you keep.'];
  if (r.keep < 0) return ['LOSING MONEY', 'Rex: every order costs you ' + money(-r.keep) + '. Raise the price or cut the discount.'];
  if (r.margin < .15) return ['LEAK ALERT', 'Rex: fees and costs eat almost everything. You keep only ' + money(r.keep) + '.'];
  if (r.margin < .3) return ['THIN MARGIN', 'Rex: you keep ' + money(r.keep) + '. One more coupon and it\'s gone.'];
  return ['PRICED RIGHT', 'Rex: healthy. You keep ' + money(r.keep) + ' on every order.'];
}
function targetLine(r) {
  const mp = Math.round(r.m * 100);
  if (r.total > 0 && r.margin >= r.m) return `Your price already keeps more than a <b>${mp}%</b> margin.`;
  if (r.target === null || r.target <= 0 || !isFinite(r.target)) return `A <b>${mp}%</b> margin isn't reachable with these fees and this discount.`;
  return `List at <b>${money(r.target)}</b> to keep a ${mp}% margin with this discount.`;
}

/** Writes everything. ms = 0 while typing, ROLL for sliders, switches, arrow steps and blur. */
function render(ms = 0, target = false) {
  const r = readCalc();
  if (Math.abs(r.keep) < .005) { r.keep = 0; r.margin = 0; } // less than half a cent is $0.00, not a loss
  if (!isFinite(r.keep) || !isFinite(r.margin) || !isFinite(r.gift)) return; // more digits than a price can have: keep the last true result
  const [label, words] = verdict(r), put = (k, v, f = money) => roll(id(k), v, x => f(x), ms);
  put('oKeep', r.keep, signed); put('oKeep2', r.keep, signed); put('oMargin', r.margin, pct); put('oTotal', r.total); put('oFees', -r.fees, signed);
  put('oLf', r.lf); put('oTx', r.fTx); put('oPp', r.fPp); put('oOff', r.fOff); put('oCost', -r.K, signed); put('oGift', r.gift);
  N.keep.classList.toggle('neg', r.keep < 0);
  N.keep.style.setProperty('--n', Math.max(5, signed(r.keep).length));
  id('liOff').hidden = !r.off;
  id('oGiftNote').textContent = r.gift > 0 ? `The ${money(r.gift)} discount is already inside the ${money(r.total)} the buyer pays. Don't subtract it twice. ` : '';
  // the bar: three layers from the left, moved with scaleX only
  const k = Math.max(r.keep, 0), sum = k + r.K + r.fees, w = v => `scaleX(${sum > 0 ? clamp(v / sum, 0, 1).toFixed(5) : 0})`;
  id('bK').style.transform = w(k); id('bC').style.transform = w(k + r.K); id('bF').style.transform = w(sum);
  id('oSay').textContent = words;
  id('oTm').textContent = Math.round(r.m * 100) + '%';
  id('oTarget').innerHTML = targetLine(r);
  slide(N.tm);
  stamp(N.stamp, label, 'v-' + r.band, { quiet: first || !seen.stamp, shake: N.out });
  if (r.band !== band) { band = r.band; owl.pose('calc', { mood: band }); N.scale.dataset.band = band; }
  weigh(r);
  if (first) { calm = band; return; }
  clearTimeout(calmT);
  if (band !== calm) calmT = setTimeout(() => { calm = band; if (band === 'good') pour(); else if (band === 'bad') slip(); }, 240);
  say(target ? N.targ.textContent : `You keep per order: ${signed(r.keep)}. Margin: ${pct(r.margin)}. ${label}.`);
}

/* ---------- sliders ---------- */
function slide(n) {
  const at = v => (v - n.min) / (n.max - n.min), k = at(n.value);
  n.style.setProperty('--k', k.toFixed(4));
  n.setAttribute('aria-valuetext', n.value + '%');
  n.style.setProperty('--turn', ((k - at(n.defaultValue)) * (n.clientWidth - 44) / (Math.PI * 34) * 360).toFixed(0)); // a coin that really rolls
}
function syncDisc(fromSlider) {
  if (fromSlider) N.disc.value = N.discR.value; else N.discR.value = clamp(num(N.disc), 0, 60);
  slide(N.discR);
}
let glowT = 0, owed = false;
/** The discount note lights up once per drag; on phones, when it comes into view. */
function glow() {
  const fresh = !glowT, end = () => { glowT = N.discR.matches(':active') ? setTimeout(end, 300) : 0; };
  clearTimeout(glowT); glowT = setTimeout(end, 700);
  if (fresh && !Q.still) { if (seen.note) replay(N.note, 'lit'); else owed = true; }
}

/* ---------- the scale: a soft spring that stops when settled ---------- */
const PAD = { t: 96, r: 10, b: 30, l: 30 }; // room around the scale for flying coins
const ARM = 83.2, PX = 160, PY = 70, DROP = 113, S = { a: 0, v: 0, to: 0, live: false, off: null };
function weigh(r) {
  const right = r.K + r.fees, ref = Math.max(r.total, right), n = ref > 0 ? clamp(2 * Math.sqrt(ref), 3, 12) : 0, part = v => v > 0 ? Math.max(1, Math.round(n * v / ref)) : 0;
  pile(N.paid, S.coins = part(r.total)); pile(N.fees, part(r.fees));
  N.weight.style.transform = `translateY(${DROP}px) scale(${ref > 0 ? (1.25 * Math.sqrt(r.K / ref * n / 12)).toFixed(3) : 0})`;
  // level = the order breaks even; the real margin leans the beam, 12 degrees at most
  S.to = r.total > 0 ? 12 * Math.tanh(r.margin * 3.2) : right > 0 ? -12 : 0;
  wake();
}
const pile = (list, n) => list.forEach((c, i) => c.classList.toggle('on', i < n));
function place() {
  const t = S.a * Math.PI / 180, x = ARM * Math.cos(t), y = ARM * Math.sin(t);
  N.beam.setAttribute('transform', `translate(${PX} ${PY}) rotate(${(-S.a).toFixed(2)})`);
  N.panL.setAttribute('transform', `translate(${(PX - x).toFixed(2)} ${(PY + y).toFixed(2)})`);
  N.panR.setAttribute('transform', `translate(${(PX + x).toFixed(2)} ${(PY - y).toFixed(2)})`);
}
function rest() { S.off?.(); S.off = null; S.a = S.to; S.v = 0; place(); }
function wake() {
  if (Q.still) return rest();
  if (S.off || !S.live) return;
  S.off = ticker.add(dt => {
    S.v += ((S.to - S.a) * 40 - S.v * 5.6) * dt;
    S.a += S.v * dt;
    if (Math.abs(S.a) > 12) { S.a = clamp(S.a, -12, 12); S.v *= -.25; }
    if (Math.abs(S.v) < .06 && Math.abs(S.to - S.a) < .02) rest(); else place();
  });
}
const kick = v => { if (!Q.still && S.live) { S.v += v; wake(); } };

/* ---------- coins on the scale ---------- */
const unit = () => N.scale.clientWidth / 320;
const panX = () => PX - ARM * Math.cos(S.a * Math.PI / 180), panY = () => PY + ARM * Math.sin(S.a * Math.PI / 180) + DROP;
// from canvas px to scale units, and back
const toU = x => (x - PAD.l) / unit() - panX(), cx = u => PAD.l + (panX() + u) * unit(), cy = v => PAD.t + v * unit();
/** Good verdict: 12 coins fall on the heap, once per change. */
function pour() {
  if (Q.still || !S.live) return;
  const u = unit(), h = S.coins > 9 ? 38 : S.coins > 5 ? 24 : 10;
  N.field.burst(cx(0), 24, 12, {
    vx: 0, vy: 140, sx: 44 * u, sy: 70, every: .045, life: .5, quiet: true,
    floor: x => Math.abs(toU(x)) < 48 ? cy(panY() - 7 - h * (1 - (toU(x) / 50) ** 2)) : null,
  });
  setTimeout(() => { if (!S.live || Q.still) return; kick(16); audio.play('coinPour', { x: N.scale.getBoundingClientRect().left + panX() * u }); }, 430);
}
/** Bad verdict: one coin slides off the pan. Nothing else happens. */
function slip() {
  if (Q.still || !S.live) return;
  const u = unit();
  N.field.spawn(cx(-8), cy(panY() - 8), -216 * u, 0, { life: .45, floor: x => cy(Math.abs(toU(x)) < 48 ? panY() - 8 : 350) });
}
/** The coin that travels with the visitor from the hero arrives in the left pan. */
function landed(on, quiet) {
  N.landed.classList.toggle('on', on);
  if (!on || quiet || !S.live) return;
  kick(24);
  if (!seen.coin) audio.play('coin', { x: N.scale.getBoundingClientRect().left + panX() * unit(), gain: .6 });
  seen.coin = true;
}
const guideIsHere = () => !hasG || Q.still || N.scale.getBoundingClientRect().top <= innerHeight * .75;

/* ---------- the receipt unrolls once ---------- */
function unroll() {
  if (!N.out.classList.contains('furled')) return;
  N.out.classList.remove('furled');
  if (Q.still) return;
  N.out.classList.add('unfurl');
  setTimeout(() => N.out.classList.remove('unfurl'), 740);
}

export default {
  init() {
    Object.assign(N, { form: id('calcForm'), disc: id('cDisc'), discR: id('cDiscR'), tm: id('cTm'), targ: id('oTarget'), keep: id('oKeep'), stamp: id('oStamp'), out: $('#calculator .cout'), note: $('#calculator .exn'), scale: id('calcScale'), beam: id('sBeam'), panL: id('sPanL'), panR: id('sPanR'), weight: id('sWeight'), landed: id('sLanded') });
    N.paid = $$('.pile use', N.panL).reverse(); N.fees = $$('.pile use', N.panR).reverse();
    owl = rex('#calcRex'); say = announcer(id('calcLive'));
    N.field = new CoinField(N.scale, { pad: PAD, size: () => clamp(19 * unit(), 13, 20) });
    bindFields(N.form);
    ac = new AbortController();
    const on = (n, k, f) => n.addEventListener(k, f, { signal: ac.signal });
    on(N.form, 'submit', e => e.preventDefault());
    on(N.form, 'input', e => {
      const t = e.target, slider = t === N.discR;
      if (slider || t === N.disc) syncDisc(slider);
      if (slider) { glow(); tick(e); }
      if (t.type === 'checkbox') audio.play('tap', { x: t.getBoundingClientRect().left });
      render(t.type === 'text' && e.isTrusted ? 0 : ROLL); // real typing answers at once; arrow steps and blur are sent by bindFields
    });
    on(N.tm, 'input', e => { tick(e); render(ROLL, true); });
    on(N.scale, 'guide', e => landed(e.detail));
    // keyboard: open the receipt at once and bring the focused control back into view
    on(N.out, 'focusin', e => { if (!N.out.classList.contains('furled')) return; N.out.classList.remove('furled'); e.target.scrollIntoView({ block: 'center', behavior: 'instant' }); });
    offs.push(watch(N.stamp, v => { seen.stamp = v; }, .6), watch(N.note, v => { seen.note = v; if (v && owed) { owed = false; replay(N.note, 'lit'); } }, .6));
    offs.push(watch(N.scale, v => { S.live = v; if (v) { S.met = true; wake(); } else { clearTimeout(calmT); calm = band; if (S.met) rest(); } }, .25));
    if (!Q.still && N.out.getBoundingClientRect().top > innerHeight * .8) { N.out.classList.add('furled'); offs.push(once(N.out, unroll, 0, '0px 0px -30% 0px')); }
    const ro = new ResizeObserver(() => { slide(N.discR); slide(N.tm); });
    ro.observe(N.discR); offs.push(() => ro.disconnect());
    // typed before this file arrived? it stays
    syncDisc(N.disc.value === N.disc.defaultValue); render(); first = false;
    landed(guideIsHere(), true);
    S.a = 0; place(); // it starts level and leans when the visitor arrives
    if (Q.still) rest();
  },
  pause() { clearTimeout(calmT); calm = band; owed = false; settle(); unroll(); N.out.classList.remove('unfurl'); N.note.classList.remove('lit'); N.field.clear(); rest(); landed(true, true); },
  resume() { landed(guideIsHere(), true); },
  destroy() { this.pause(); ac.abort(); offs.splice(0).forEach(f => f()); N.field.destroy(); },
};
function tick(e) { const r = e.target.getBoundingClientRect(); audio.play('tick', { x: r.left + r.width * e.target.style.getPropertyValue('--k') }); }

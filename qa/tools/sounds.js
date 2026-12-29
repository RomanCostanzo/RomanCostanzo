// Renders every sound offline and compares its measured peak and length with the brief. Usage: node qa/tools/sounds.js
const { chromium } = require('playwright'), { serve } = require('./serve');
const SPEC = { coin: [180, .18], mint: [420, .22], crack: [260, .24], stone: [800, .22], seal: [160, .18], stamp: [190, .26], tick: [25, .07], tap: [60, .10], needle: [350, .08], hoot: [380, .16], wing: [220, .10], open: [110, .08], repair: [1200, .20] };
(async () => {
  const s = await serve('.'), b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log(e.message));
  await p.goto(s.url + 'robots.txt');
  const r = await p.evaluate(async names => {
    const { RECIPES } = await import('/js/audio.js'), out = {};
    const run = async (fn, len) => { const c = new OfflineAudioContext(1, 48000 * len, 48000), f = c.createBiquadFilter(), g = c.createGain(); fn(c, c.destination); return (await c.startRendering()).getChannelData(0); };
    const weigh = async d => { // rough ear weighting: cut the lows, lift 2-4 kHz
      const c = new OfflineAudioContext(1, d.length, 48000), bf = c.createBuffer(1, d.length, 48000); bf.copyToChannel(d, 0);
      const n = c.createBufferSource(), h = c.createBiquadFilter(), h2 = c.createBiquadFilter(), k = c.createBiquadFilter(); n.buffer = bf; h.type = h2.type = 'highpass'; h.frequency.value = h2.frequency.value = 130; k.type = 'highshelf'; k.frequency.value = 1500; k.gain.value = 4;
      n.connect(h).connect(h2).connect(k).connect(c.destination); n.start(); return (await c.startRendering()).getChannelData(0); };
    for (const n of names) {
      let peak = 0, ms = 0, loud = 0, N = 6;
      for (let i = 0; i < N; i++) {
        const d = await run((c, o) => RECIPES[n][1](c, o, .01, {}), 1.6), w = await weigh(d); let pk = 0, end = 0, best = 0;
        for (let k = 0; k < d.length; k++) { const a = Math.abs(d[k]); if (a > pk) pk = a; }
        for (let k = d.length - 1; k > 0; k--) if (Math.abs(d[k]) > pk * .01) { end = k; break; }
        for (let k = 0; k + 2400 < w.length; k += 1200) { let e = 0; for (let j = k; j < k + 2400; j++) e += w[j] * w[j]; best = Math.max(best, e / 2400); }
        peak += pk / N; ms += (end / 48 - 10) / N; loud += 10 * Math.log10(best) / N;
      }
      out[n] = [Math.round(ms), +peak.toFixed(3), +loud.toFixed(1)];
    }
    return out;
  }, Object.keys(SPEC));
  console.log('sound'.padEnd(9), 'ms (brief)'.padEnd(14), 'peak (brief)'.padEnd(16), 'ear level dB');
  let bad = 0;
  for (const [n, [ms, pk, l]] of Object.entries(r)) { const ok = Math.abs(pk / SPEC[n][1] - 1) < .3 && ms <= SPEC[n][0] * 1.15; if (!ok) bad++; console.log(n.padEnd(9), `${ms} (${SPEC[n][0]})`.padEnd(14), `${pk} (${SPEC[n][1]})`.padEnd(16), l, ok ? '' : '  <-- check'); }
  console.log(bad ? bad + ' to check' : 'all within 30% of the brief'); await b.close(); s.close();
})();

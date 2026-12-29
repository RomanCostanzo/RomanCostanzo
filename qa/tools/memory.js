// Three minutes on the page: scrolls slowly up and down, samples heap, nodes and listeners after a forced clean-up.
const { chromium } = require('playwright'), { serve } = require('./serve');
(async () => {
  const s = await serve(process.env.SITE_ROOT || 'dist'), b = await chromium.launch({ args: ['--js-flags=--expose-gc'] }), p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await p.goto(s.url + '?q=mid'); const c = await p.context().newCDPSession(p); await c.send('Performance.enable'); await c.send('HeapProfiler.enable');
  await p.waitForTimeout(8000); const T = +(process.argv[2] || 180) * 1000, t0 = Date.now(), out = [];
  await p.evaluate(() => { let y = 0, d = 1; window.__t = setInterval(() => { const m = document.documentElement.scrollHeight - innerHeight; y += d * 90; if (y > m || y < 0) d = -d; scrollTo(0, y); }, 60); });
  while (Date.now() - t0 < T) {
    await p.waitForTimeout(Math.min(20000, T)); await c.send('HeapProfiler.collectGarbage');
    const m = Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
    out.push({ s: Math.round((Date.now() - t0) / 1000), heapMB: +(m.JSHeapUsedSize / 1e6).toFixed(2), nodes: m.Nodes, listeners: m.JSEventListeners });
  }
  console.table(out); const a = out[1] || out[0], z = out.at(-1);
  console.log(`heap ${a.heapMB} → ${z.heapMB} MB, nodes ${a.nodes} → ${z.nodes}, listeners ${a.listeners} → ${z.listeners}, errors ${errors.length} ${errors[0] || ''}`);
  await b.close(); s.close(); process.exit(errors.length || z.heapMB > a.heapMB * 1.25 + 1 || z.nodes > a.nodes * 1.15 + 50 ? 1 : 0);
})();

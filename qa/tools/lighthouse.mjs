// Real Lighthouse run, simulated phone (default throttling). Usage: LH=/path/to/node_modules node qa/tools/lighthouse.mjs [runs] [mobile|desktop]
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import fs from 'fs'; import path from 'path';
const req = createRequire(import.meta.url), base = process.env.LH || path.resolve('qa/node_modules');
const lighthouse = (await import(pathToFileURL(base + '/lighthouse/core/index.js'))).default, launcher = await import(pathToFileURL(base + '/chrome-launcher/dist/index.js'));
const { serve } = req('./serve.js');
const runs = +(process.argv[2] || 3), form = process.argv[3] || 'mobile', s = await serve(process.env.SITE_ROOT || 'dist'), rows = []; let best;
for (let i = 0; i < runs; i++) {
  const c = await launcher.launch({ chromePath: '/opt/pw-browsers/chromium', chromeFlags: ['--headless', '--no-sandbox', '--disable-gpu'] });
  const r = await lighthouse(s.url + (process.env.Q ? '?q=' + process.env.Q : ''), { port: c.port, output: ['html', 'json'], logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] }, form === 'desktop' ? (await import(pathToFileURL(base + '/lighthouse/core/config/desktop-config.js'))).default : undefined);
  const L = r.lhr, a = L.audits; await c.kill();
  rows.push({ perf: Math.round(L.categories.performance.score * 100), a11y: Math.round(L.categories.accessibility.score * 100), best: Math.round(L.categories['best-practices'].score * 100), seo: Math.round(L.categories.seo.score * 100), LCP: +(a['largest-contentful-paint'].numericValue / 1000).toFixed(2), FCP: +(a['first-contentful-paint'].numericValue / 1000).toFixed(2), CLS: +a['cumulative-layout-shift'].numericValue.toFixed(3), TBT: Math.round(a['total-blocking-time'].numericValue), KB: Math.round(a['total-byte-weight'].numericValue / 1024) });
  if (!best || L.categories.performance.score > best.lhr.categories.performance.score) best = r;
}
s.close(); console.table(rows);
const med = k => rows.map(r => r[k]).sort((a, b) => a - b)[Math.floor(rows.length / 2)]; console.log(form, 'median:', Object.fromEntries(Object.keys(rows[0]).map(k => [k, med(k)])));
const fails = Object.values(best.lhr.audits).filter(a => a.score !== null && a.score < 1 && !['informative', 'manual', 'notApplicable'].includes(a.scoreDisplayMode)).map(a => `${a.id} ${a.score} ${a.displayValue || ''}`);
console.log('below full score:', fails.join(' | '));
fs.mkdirSync('qa/report', { recursive: true }); fs.writeFileSync(`qa/report/lighthouse-${form}${process.env.Q ? '-' + process.env.Q : ''}.html`, best.report[0]);
fs.writeFileSync(`qa/report/lighthouse-${form}${process.env.Q ? '-' + process.env.Q : ''}.json`, JSON.stringify({ runs: rows, version: best.lhr.lighthouseVersion, notes: fails }, null, 1));

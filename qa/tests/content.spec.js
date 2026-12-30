const fs = require('fs'), path = require('path');
const { test, expect, open, ready, jump, LABEL } = require('./helpers');
const ROOT = path.join(__dirname, '..', '..'), SITE = path.join(ROOT, process.env.SITE_ROOT || 'dist');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => /^(node_modules|qa|dist|\.git)$/.test(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const decode = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&nbsp;/g, ' ');

const SAME = [
  'Etsy Seller Profit & Pricing OS, Rex Edition',
  'Etsy launch price $19 until Jan 31, 2027. Full price $29 (Gumroad now, Etsy after). Same file. USD.',
  'If you see euros, that is conversion plus VAT where required. It is not a second price.',
  LABEL,
  'Rex Ads Break-Even Calculator, $9.99. Not the Profit & Pricing OS. Break-even ROAS, max CPC, and an ads verdict only. No Rex File Review.',
  "It's free, for sellers who haven't bought. Send 3 numbers: your sales, what reached your bank, and your costs. Rex names your single biggest leak. No file, no password.",
  "It's included once with the Etsy Seller Profit & Pricing OS, Rex Edition. Send your completed Money Leak Finder and you get your 3 biggest leaks and the first fixes, with a target of 3 to 5 business days. It isn't included with the free calculator or the Rex Ads Break-Even Calculator.",
  "Instant downloads can't be returned. If the file won't open, or a formula doesn't match the description, message Roman Empire within 14 days and we'll correct the file or refund the order. This isn't a promise of profit or a change-of-mind return.",
  'Yes, for as long as Roman Empire sells and supports the workbook.',
];
test('official sentences are in the HTML, word for word', () => {
  const html = decode(fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'));
  for (const s of SAME) expect(html, s).toContain(s);
});

// every sentence of the approved page must still be there
test('every text of the approved page is still on the page', async ({ page }) => {
  const texts = h => page.evaluate(h => {
    const d = new DOMParser().parseFromString(h, 'text/html'), out = [];
    d.querySelectorAll('script,style,svg').forEach(e => e.remove());
    const w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const t = w.currentNode.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push(t); }
    return out;
  }, h);
  const before = await texts(fs.readFileSync(path.join(ROOT, 'qa/baseline-index.html'), 'utf8')), now = await texts(fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'));
  const set = new Set(now), all = now.join(' ').replace(/\s+/g, ' ');
  // the running total starts from −$0 only when scripts can count; without them all cards are open and it reads −$130
  expect(before.filter(t => !set.has(t) && !all.includes(t) && t !== '−$0')).toEqual([]);
  await open(page, { q: 'mid' }); await ready(page); await expect(page.locator('#leakTotal')).toHaveText('−$0');
});

test('forbidden words appear nowhere: pages, code, images, metadata', () => {
  const bad = [/\$39(?!\d)/, /\$590/, /lifetime/i, /profit detective/i, /you sold/i, /aggregaterating/i, /"@type":\s*"review"/i, /just bought/i,
    new RegExp(['chat' + 'gpt', 'open' + 'ai', 'clau' + 'de', 'anthro' + 'pic', 'mid' + 'journey', 'co' + 'pilot', 'gem' + 'ini', 'dall' + '-e', 'stable diff' + 'usion'].join('|'), 'i')];
  const hits = [];
  for (const f of [...new Set([...walk(SITE), ...walk(ROOT)])].filter(f => !/\.zip$/.test(f))) {
    const s = fs.readFileSync(f, 'latin1') + fs.readFileSync(f, 'utf8');
    const own = /[\\/]vendor[\\/]|\.woff2$/.test(f) ? bad.slice(-1) : /\.(webp|jpg|png|ico|mp4)$/.test(f) ? bad.slice(3) : bad;
    for (const re of own) if (re.test(s)) hits.push(path.relative(ROOT, f) + ' ' + re);
  }
  expect(hits).toEqual([]);
});

const LINKS = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/links-before.json'), 'utf8'));
const ext = l => l.map(x => x.href).filter(h => /^https?:/.test(h)).sort();
test('all Etsy, Gumroad, Instagram and TikTok links are unchanged', async ({ page }) => {
  await open(page); await ready(page);
  const now = await page.$$eval('a[href]', a => a.map(x => ({ href: x.getAttribute('href') })));
  expect(ext(now)).toEqual(ext(LINKS));
});
test.describe('scripts off', () => {
  test.use({ javaScriptEnabled: false });
  test('links are unchanged without JavaScript', async ({ page }) => {
    await page.goto('/');
    const now = []; for (const a of await page.locator('a[href]').all()) now.push({ href: await a.getAttribute('href') });
    expect(ext(now)).toEqual(ext(LINKS));
  });
});

// While the page plays and while the visitor scrolls, no example amount may show before its label.
for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  test(`example label is never later than the example numbers (${name})`, async ({ page }) => {
    test.setTimeout(75000);
    await page.setViewportSize(viewport);
    await page.addInitScript(label => {
      const seen = {}, bad = new Set(), RE = /\$(820|690|130)\b|−\$(78|32|20|110)\b/; window.__label = { bad, n: 0, nums: 0 };
      const op = e => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden' || c.display === 'none') return 0; o *= +c.opacity; if (o < .05) return 0; } return o; };
      const on = e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && op(e) > .05; };
      const area = e => { const s = e.closest('.vcard, section, footer, header, #intro'); return !s ? 'other' : s.classList.contains('vcard') ? 'card' + s.dataset.i : s.id || s.className; };
      const tick = () => {
        if (document.body && !document.documentElement.matches('.intro:not(.intro-skip)')) {
          const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), L = [], N = [];
          while (w.nextNode()) { const t = w.currentNode, e = t.parentElement; if (!e || e.closest('script,style')) continue; if (t.textContent.includes(label)) L.push(e); else if (RE.test(t.textContent) && !e.closest('.sr')) N.push(e); }
          L.forEach(e => { if (on(e)) seen[area(e)] = 1; });
          N.forEach(e => { if (!on(e)) return; window.__label.nums++; if (e.closest('.case') && !e.closest('.case').matches('.open,.opened,[data-open]') && e.closest('.case').querySelector('.seal[aria-expanded=false]')) return; if (!seen[area(e)]) bad.add(area(e) + ': ' + e.textContent.trim().slice(0, 60)); });
          window.__label.n++;
        }
        setTimeout(tick, 40);
      };
      tick();
    }, LABEL);
    await open(page, { q: 'mid', wait: 'commit' });
    await page.waitForTimeout(6500);
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += viewport.height * .45) { await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(420); }
    const r = await page.evaluate(() => ({ bad: [...window.__label.bad], n: window.__label.n, nums: window.__label.nums }));
    expect(r.n).toBeGreaterThan(100); expect(r.nums).toBeGreaterThan(50);
    expect(r.bad).toEqual([]);
  });
}

test('head: title, one h1, canonical, share card, structured data', async ({ page }) => {
  await open(page);
  expect(await page.locator('h1').count()).toBe(1);
  const m = await page.evaluate(() => ({ can: document.querySelector('link[rel=canonical]')?.href, og: document.querySelector('meta[property="og:image"]')?.content, tw: document.querySelector('meta[name="twitter:card"]')?.content, theme: document.querySelector('meta[name=theme-color]')?.content, lang: document.documentElement.lang,
    ld: [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(s => { const j = JSON.parse(s.textContent); return j['@graph'] || [j]; }),
    faq: [...document.querySelectorAll('.faq-list details')].map(d => [d.querySelector('summary').textContent.trim(), d.querySelector('.ans').textContent.replace(/\s+/g, ' ').trim()]) }));
  expect(m.can).toBe('https://romanempiretools.netlify.app/'); expect(m.og).toMatch(/^https:\/\/romanempiretools\.netlify\.app\/assets\//); expect(m.tw).toBe('summary_large_image'); expect(m.theme).toBe('#050505'); expect(m.lang).toBe('en');
  expect(fs.statSync(path.join(SITE, new URL(m.og).pathname)).size).toBeLessThan(300 * 1024);
  expect(m.ld.map(x => x['@type']).sort()).toEqual(['FAQPage', 'Organization']);
  expect(m.ld.find(x => x['@type'] === 'FAQPage').mainEntity.map(q => [q.name, q.acceptedAnswer.text])).toEqual(m.faq);
});

for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  test(`dashboard, cards and scenes never show the example numbers without their label (${name})`, async ({ page }) => {
    await page.setViewportSize(viewport); await open(page, { q: 'mid' }); await ready(page);
    // the whole count of the first scene: no forbidden amount, not even for one frame
    await page.evaluate(() => { window.__v = new Set(); new MutationObserver(l => l.forEach(m => window.__v.add(m.target.textContent.trim()))).observe(document.body, { subtree: true, childList: true, characterData: true }); });
    const bad = await page.evaluate(async label => {
      const bad = new Set(), hd = document.querySelector('.top').getBoundingClientRect().bottom, w = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const op = e => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden' || c.display === 'none') return 0; o *= +c.opacity; } return o; };
      const on = e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.bottom > hd + 6 && r.top < innerHeight - 4 && op(e) > .05; };
      for (let y = 0; y < document.querySelector('#calculator').offsetTop; y += 24) {
        scrollTo({ top: y, behavior: 'instant' }); await w(); await new Promise(r => setTimeout(r, y < 900 ? 90 : 10));
        const l = document.querySelector('.panel .ill');
        for (const id of ['hvSales', 'hvBank', 'hvLeak']) { const e = document.getElementById(id); if (on(e) && /[1-9]/.test(e.textContent) && !on(l) && l.getBoundingClientRect().top < innerHeight - 4) bad.add(id + ' at ' + y); }
      }
      return [...bad];
    }, LABEL);
    expect(bad).toEqual([]);
    await page.waitForTimeout(1500);
    const shown = await page.evaluate(() => [...window.__v]);
    expect(shown.length).toBeGreaterThan(8); // slow machines paint fewer steps
    expect(shown.filter(t => /\$590(?!\d)|\$39(?!\d)/.test(t))).toEqual([]);
  });
}
test('Rex is never squashed for more than 200 ms or 8%', async ({ page }) => {
  await open(page, { q: 'mid' }); await ready(page); await jump(page, '#tools'); await page.waitForTimeout(1500);
  const r = await page.evaluate(() => new Promise(done => {
    const n = document.querySelector('.trex .rx-idle'), t0 = performance.now(); let from = null, worst = 0, min = 1;
    const k = now => { const m = new DOMMatrix(getComputedStyle(n).transform), sq = Math.abs(m.d - m.a) > .004; min = Math.min(min, m.d); if (sq) { from ??= now; worst = Math.max(worst, now - from); } else from = null; now - t0 > 5000 ? done({ worst, min }) : requestAnimationFrame(k); };
    requestAnimationFrame(k);
  }));
  expect(r.worst).toBeLessThan(200); expect(r.min).toBeGreaterThanOrEqual(.92);
});

test('other sites cannot frame the page, and foreign scripts do not run', async ({ page }) => {
  const { open, ready } = require('./helpers');
  const res = await page.request.get('/'), h = res.headers();
  expect(h['x-frame-options']).toBe('DENY'); expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  const errors = await open(page); await ready(page); expect(errors).toEqual([]);
  await page.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.__foreign=1'; document.body.append(s); });
  expect(await page.evaluate(() => window.__foreign)).toBeUndefined();
});

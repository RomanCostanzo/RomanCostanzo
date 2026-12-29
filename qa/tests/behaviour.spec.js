const { test, expect, open, ready, jump, LABEL } = require('./helpers');
const fs = require('fs');

test('no sound before the visitor turns it on; it stops when the tab is hidden', async ({ page }) => {
  await page.addInitScript(() => {
    window.__ctx = [];
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const W = new Proxy(A, { construct(t, a) { const c = Reflect.construct(t, a); window.__ctx.push(c); return c; } });
    window.AudioContext = W; if (window.webkitAudioContext) window.webkitAudioContext = W;
  });
  await open(page, { q: 'mid' }); await ready(page);
  await page.mouse.click(700, 500); await page.mouse.wheel(0, 1500); await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.__ctx.length)).toBe(0);
  const b = page.locator('#soundBtn');
  await expect(b).toHaveAttribute('aria-pressed', 'false'); await expect(b).toHaveAccessibleName('Turn sound on');
  const box = await b.boundingBox(); expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
  await b.click();
  await expect(b).toHaveAttribute('aria-pressed', 'true'); await expect(b).toHaveAccessibleName('Turn sound off');
  // a computer without a sound card cannot start any sound: check with a bare context, outside the site's code
  const card = await page.evaluate(async () => { const c = new (window.__AC || AudioContext)(); c.resume(); await new Promise(r => setTimeout(r, 1500)); const on = c.state === 'running'; c.close(); window.__ctx = window.__ctx.filter(x => x !== c); return on; });
  test.skip(!card, 'this computer has no sound output for this browser');
  await expect.poll(() => page.evaluate(() => window.__ctx.map(c => c.state).join())).toBe('running');
  const hide = v => page.evaluate(v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  await hide(true); await expect.poll(() => page.evaluate(() => window.__ctx[0].state)).toBe('suspended');
  await hide(false); await expect.poll(() => page.evaluate(() => window.__ctx[0].state)).toBe('running');
  // remembered, but silent again until the first gesture of the next visit
  await page.reload(); await ready(page);
  expect(await page.evaluate(() => window.__ctx.length)).toBe(0);
});

/** Pixels that differ visibly between two screenshots, counted in a blank page. */
const changed = async (page, a, b) => {
  if (!Buffer.compare(a, b)) return 0;
  const t = await page.context().newPage();
  try {
    return await t.evaluate(async ([a, b]) => {
      const px = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const p = await px(a), q = await px(b); let n = 0;
      for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 6) n++;
      return n;
    }, [a.toString('base64'), b.toString('base64')]);
  } finally { await t.close(); }
};
const frozen = async page => {
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0);
  for (const s of ['#top', '#calculator', '#leaks', '#tools', '#ads', '#comment-rex', '#faq', 'footer.foot']) {
    await jump(page, s); await page.waitForTimeout(350);
    const a = await page.screenshot(); await page.waitForTimeout(450); const b = await page.screenshot();
    let n = await changed(page, a, b);
    // WebKit redraws the edge of a curve once after a jump: a few pixels, one time. Real motion is still there at the next look.
    if (n >= 60 && n < 600) { await page.waitForTimeout(450); const c = await page.screenshot(); n = await changed(page, b, c); }
    if (n >= 60) { fs.writeFileSync(test.info().outputPath('a.png'), a); fs.writeFileSync(test.info().outputPath('b.png'), b); }
    expect(n, s + ' moves: pixels changed').toBeLessThan(60); // edges may settle once after a jump
  }
};
test('reduced motion: everything is there and nothing moves', async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await open(page); await ready(page);
  await frozen(page);
  const s = await page.evaluate(() => ({ hidden: [...document.querySelectorAll('.rv')].filter(e => +getComputedStyle(e).opacity < 1).length, sales: hvSales.textContent, bank: hvBank.textContent, leak: hvLeak.textContent, total: leakTotal.textContent, doors: [...document.querySelectorAll('.seal')].map(e => e.getAttribute('aria-expanded')), pins: document.querySelectorAll('.pin-spacer').length }));
  expect(s).toEqual({ hidden: 0, sales: '$820', bank: '$690', leak: '−$130', total: '−$130', doors: ['true', 'true', 'true'], pins: 0 });
  expect(errors).toEqual([]);
});
test('the Pause motion button stops everything, is remembered, and can be undone', async ({ page }) => {
  test.setTimeout(60000);
  await open(page, { q: '' }); await ready(page); await page.waitForTimeout(2500);
  const b = page.locator('#motionBtn'); await expect(b).toHaveAttribute('aria-pressed', 'false');
  await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(300); await frozen(page);
  await page.reload(); await ready(page);
  await expect(page.locator('#motionBtn')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#motionBtn').click(); await page.waitForTimeout(800);
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBeGreaterThan(0);
});

test.describe('scripts off', () => {
  test.use({ javaScriptEnabled: false });
  test('texts, prices, links and FAQ work without JavaScript', async ({ page }) => {
    await page.goto('/');
    for (const t of ['Your Etsy profit is', '$820', '$690', '−$130', LABEL, 'Etsy fees stack up', 'Discounts eat the margin', 'Ads & hidden costs', 'Get it on Etsy · $19', 'Gumroad · $29', '$9.99', '$0+']) await expect(page.getByText(t).first(), t).toBeVisible();
    for (const c of await page.locator('.case-in').all()) { await c.scrollIntoViewIfNeeded(); const box = await c.boundingBox(); expect(box.height).toBeGreaterThan(100); }
    expect(await page.locator('.door:visible, .seal:visible').count()).toBe(0);
    for (const d of await page.locator('.faq-list details').all()) { await d.locator('summary').click(); await expect(d.locator('.ans')).toBeVisible(); }
  });
});

test('scrolling fast up and down five times leaves a clean, complete page', async ({ page }) => {
  test.setTimeout(90000);
  const errors = await open(page, { q: 'mid' }); await ready(page); await page.waitForTimeout(3000);
  await page.evaluate(async () => {
    const max = document.documentElement.scrollHeight - innerHeight, w = ms => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 5; i++) { for (let k = 0; k <= 12; k++) { window.scrollTo({ top: max * k / 12, behavior: 'instant' }); await w(45); } for (let k = 12; k >= 0; k--) { window.scrollTo({ top: max * k / 12, behavior: 'instant' }); await w(45); } }
  });
  await page.waitForTimeout(5000);
  await jump(page, '#leaks'); await page.waitForTimeout(2500); await jump(page, 'footer.foot', 0); await page.waitForTimeout(5500);
  const s = await page.evaluate(() => ({ loose: [...document.querySelectorAll('.pop, .sdust, .puff')].map(n => n.className), sales: hvSales.textContent, bank: hvBank.textContent, leak: hvLeak.textContent, hidden: [...document.querySelectorAll('.rv')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && +getComputedStyle(e).opacity < .99; }).length, running: [...document.querySelectorAll('canvas')].length, ids: [...document.querySelectorAll('[id]')].map(e => e.id).filter((v, i, a) => a.indexOf(v) !== i) }));
  expect(s.loose).toEqual([]); expect(s.hidden).toBe(0); expect(s.ids).toEqual([]); expect(s.running).toBeLessThanOrEqual(8);
  await jump(page, '#top', 0); await page.waitForTimeout(6000);
  expect(await page.evaluate(() => [hvSales.textContent, hvBank.textContent, hvLeak.textContent, document.querySelectorAll('.pop, .sdust').length])).toEqual(['$820', '$690', '−$130', 0]);
  expect(errors).toEqual([]);
});

test('every door opens from the keyboard and the total follows', async ({ page }) => {
  await open(page, { q: 'mid' }); await ready(page); await page.waitForTimeout(500);
  const seal = page.locator('.seal');
  expect(await seal.count()).toBe(3);
  await seal.nth(2).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(2600);
  await expect(seal.nth(2)).toHaveAttribute('aria-expanded', 'true');
  for (const i of [0, 1]) { if (await seal.nth(i).getAttribute('aria-expanded') !== 'true') { await seal.nth(i).focus(); await page.keyboard.press('Enter'); } await page.waitForTimeout(2600); }
  for (let i = 0; i < 3; i++) await expect(seal.nth(i)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#leakTotal')).toHaveText('−$130');
});

test('FAQ opens and closes, also with impatient clicks', async ({ page }) => {
  await open(page, { q: 'mid' }); await ready(page);
  const d = page.locator('.faq-list details').first(), s = d.locator('summary');
  await s.scrollIntoViewIfNeeded(); await page.waitForTimeout(700);
  for (let i = 0; i < 5; i++) { await s.click({ delay: 0 }); await page.waitForTimeout(70); }
  await page.waitForTimeout(700); expect(await d.evaluate(e => e.open)).toBe(true); await expect(d.locator('.ans')).toBeVisible();
  const h = await d.evaluate(e => [e.offsetHeight, e.querySelector('summary').offsetHeight + e.querySelector('.ans').scrollHeight]); expect(Math.abs(h[0] - h[1])).toBeLessThan(6);
  await s.click(); await page.waitForTimeout(700); expect(await d.evaluate(e => e.open)).toBe(false);
});

test('the skip link and the whole page work from the keyboard, with a visible focus', async ({ page, browserName }) => {
  await open(page, { q: 'mid' }); await ready(page); await page.waitForTimeout(2500);
  const key = browserName === 'webkit' ? 'Alt+Tab' : 'Tab', seen = new Set();
  let first = true;
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press(key);
    const f = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const c = getComputedStyle(e), n = e.nextElementSibling, cn = n && getComputedStyle(n); return { t: (e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 40), id: e.id, cls: String(e.className), ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0 || c.boxShadow !== 'none' || !!(e.closest('.inp') && getComputedStyle(e.closest('.inp')).boxShadow !== 'none') || !!(cn && cn.outlineStyle !== 'none') }; });
    if (!f) continue;
    if (first) { expect(f.t).toBe('Skip to content'); first = false; }
    expect(f.ring, 'no focus ring on ' + JSON.stringify(f)).toBe(true); seen.add(f.id || f.t);
  }
  for (const id of ['motionBtn', 'soundBtn', 'cPrice', 'cDiscR', 'cOff', 'aPrice', 'aUse']) expect([...seen]).toContain(id);
});

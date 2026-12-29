const { test, expect, open, ready } = require('./helpers');
/** Texts that are cut, out of the screen, or covered by something else. */
const audit = page => page.evaluate(async () => {
  const bad = [], w = document.documentElement.clientWidth, wait = ms => new Promise(r => setTimeout(r, ms));
  if (document.documentElement.scrollWidth > w) bad.push('page scrolls sideways: ' + document.documentElement.scrollWidth + ' > ' + w);
  const vis = e => { for (let n = e; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .05) return false; } return true; };
  const skip = '[aria-hidden=true],.sr,.skip,script,style,.rex,.vcard:not(.front),option';
  const nodes = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const t = tw.currentNode; const shut = t.parentElement.closest('details:not([open])'); if (t.textContent.trim() && !t.parentElement.closest(skip) && !(shut && !t.parentElement.closest('summary'))) nodes.push(t); }
  const label = t => JSON.stringify(t.textContent.trim().slice(0, 46));
  const rects = t => { const r = document.createRange(); r.selectNodeContents(t); return [...r.getClientRects()].filter(r => r.width > 1 && r.height > 1); };
  let y = -1;
  for (const t of nodes) {
    const e = t.parentElement; if (!vis(e)) continue;
    let rs = rects(t); if (!rs.length) continue;
    const air = parseFloat(getComputedStyle(e).fontSize) * .26; // line boxes are taller than the letters
    if (rs[0].top < 90 || rs[rs.length - 1].bottom > innerHeight - 10) { window.scrollTo({ top: Math.max(0, scrollY + rs[0].top - innerHeight * .4), behavior: 'instant' }); await wait(30); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); rs = rects(t); if (!rs.length) continue; }
    for (const r of rs) if (r.left < -1 || r.right > w + 1) { bad.push('off screen ' + label(t) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); break; }
    for (let n = e; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (/hidden|clip/.test(c.overflowX + c.overflowY) && !n.matches('.hero-pin,.foot,section,main')) { const b = n.getBoundingClientRect(); if (rs.some(r => r.right > b.right + 2 || r.left < b.left - 2 || r.bottom > b.bottom + air || r.top < b.top - air)) { bad.push('cut ' + label(t) + ' by .' + n.className); break; } } }
    const r = rs[0], x = r.left + Math.min(r.width / 2, 60), yy = r.top + r.height / 2;
    if (yy > 80 && yy < innerHeight - 4 && x > 0 && x < w) { const top = document.elementsFromPoint(x, yy).find(vis); if (top && !top.contains(e) && !e.contains(top) && !top.closest('.top') && !(top.control || 0) && getComputedStyle(e).pointerEvents !== 'none') { const c = getComputedStyle(top); if (!e.closest('label')?.contains(top)) bad.push('covered ' + label(t) + ' by <' + top.tagName.toLowerCase() + ' class="' + (top.className.baseVal ?? top.className) + '">'); } }
  }
  return [...new Set(bad)];
});
const SIZES = [[320, 640], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]];
for (const [width, height] of SIZES) for (const q of ['still', 'mid']) {
  test(`${width} px (${q}): no text cut, covered or off screen`, async ({ page }) => {
    test.setTimeout(80000);
    await page.setViewportSize({ width, height });
    await open(page, { q }); await ready(page);
    if (q === 'mid') { const h = await page.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < h; y += height * .5) { await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(260); } await page.waitForTimeout(3500); }
    expect(await audit(page)).toEqual([]);
  });
}
test('200% zoom (720 px wide) and rotation keep the layout right', async ({ page }) => {
  test.setTimeout(90000);
  const errors = await open(page, { q: 'mid' }); await ready(page); await page.waitForTimeout(3000);
  for (const [width, height] of [[720, 450], [390, 844], [844, 390], [390, 844], [1440, 900], [1000, 720], [1000, 640]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(900);
    const h = await page.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < h; y += height * .8) { await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(70); }
    await page.waitForTimeout(700);
    expect((await audit(page)), `${width}x${height}`).toEqual([]);
  }
  expect(errors).toEqual([]);
});
test('title and main button are in the first screen of a 390x844 phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await open(page, { q: 'mid' }); await page.waitForTimeout(3000);
  for (const s of ['h1', '.hero .btn-gold']) { const b = await page.locator(s).first().boundingBox(); expect(b.y).toBeGreaterThan(60); expect(b.y + b.height).toBeLessThan(844); }
});

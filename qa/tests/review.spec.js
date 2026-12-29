/* What the final review found: each fix stays fixed. */
const { test, expect, open, ready, jump } = require('./helpers');
const top = (page, sel) => page.evaluate(s => document.querySelector(s).getBoundingClientRect().top, sel);

for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }], ['zoom 200%', { width: 720, height: 450 }]]) {
  test(`keyboard: the target margin slider is on screen when it takes focus (${name})`, async ({ page }) => {
    await page.setViewportSize(viewport); await open(page, { q: 'mid' }); await ready(page);
    await page.evaluate(() => document.querySelector('#calcForm details summary').focus());
    for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement.id === 'cTm')) break; }
    expect(await page.evaluate(() => document.activeElement.id)).toBe('cTm');
    await page.waitForTimeout(900);
    const r = await page.evaluate(() => { const b = document.activeElement.getBoundingClientRect(); return { t: b.top, b: b.bottom, h: innerHeight, hit: document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.id }; });
    expect(r.t).toBeGreaterThan(0); expect(r.b).toBeLessThanOrEqual(r.h); expect(r.hit).toBe('cTm');
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(700);
    expect(await page.locator('#calcLive').textContent()).toMatch(/^List at \$[\d.]+ to keep a 31% margin with this discount\.$/);
    expect(await page.locator('#cTm').getAttribute('aria-valuetext')).toBe('31%');
  });
}
test('desktop: the verdict is in view while the price is edited, no coin parks on the form', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await open(page, { q: 'mid' }); await ready(page);
  await page.locator('.nav a[href="#calculator"]').click(); await page.waitForTimeout(2200);
  await page.locator('#calcForm input[type=text]').first().fill('40'); await page.waitForTimeout(500);
  const b = await page.locator('#oStamp').boundingBox(); expect(b.y).toBeGreaterThan(70); expect(b.y + b.height).toBeLessThan(900);
  expect(await page.evaluate(() => +getComputedStyle(document.querySelector('.guide')).opacity)).toBeLessThan(.05);
});
test('phone: scale, result and Rex stay in view while the discount moves', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await open(page, { q: 'mid' }); await ready(page);
  await page.evaluate(() => scrollTo({ top: document.querySelector('#cDiscR').getBoundingClientRect().top + scrollY - 420, behavior: 'instant' })); await page.waitForTimeout(700);
  const before = await page.locator('#oKeep2').textContent(); await page.locator('#cDiscR').fill('5'); await page.waitForTimeout(700);
  for (const s of ['#calcScale', '#calcRex', '#oKeep2']) { const r = await page.locator(s).boundingBox(); expect(r.y, s).toBeGreaterThan(40); expect(r.y + r.height, s).toBeLessThan(230); }
  const after = await page.locator('#oKeep2').textContent(); expect(after).not.toBe(before); expect(after).toBe(await page.locator('#oKeep').textContent());
  expect(await page.evaluate(() => +getComputedStyle(document.querySelector('.guide')).opacity)).toBeLessThan(.05);
});
test('doors: all three and the finale finish while the section is held, at a normal scroll pace', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await open(page, { q: 'mid' }); await ready(page);
  await page.evaluate(() => scrollTo({ top: document.querySelector('#leaks').getBoundingClientRect().top + scrollY - 500, behavior: 'instant' })); await page.waitForTimeout(500); await page.mouse.move(700, 450);
  await page.evaluate(() => { window.__done = null; const k = () => { if (document.querySelector('#leaks').classList.contains('done')) window.__done = getComputedStyle(document.querySelector('.leaks-pin')).position; else requestAnimationFrame(k); }; k(); });
  for (let i = 0; i < 40 && !(await page.evaluate(() => window.__done)); i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(260); }
  expect(await page.evaluate(() => window.__done)).toBe('fixed');
});
test('phone: the hero story waits for the visitor and nothing is blank meanwhile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await open(page, { q: 'mid' }); await ready(page); await page.waitForTimeout(3500);
  expect(await page.locator('#hvSales').textContent()).toBe('$0');
  expect(await page.evaluate(() => +getComputedStyle(document.querySelector('.dash-scene')).opacity)).toBe(1);
  await page.evaluate(() => scrollTo({ top: document.querySelector('.hero-visual').getBoundingClientRect().top + scrollY - 90, behavior: 'instant' })); await page.waitForTimeout(4200);
  expect(await page.locator('#hvLeak').textContent()).toBe('−$130');
});
for (const width of [390, 768, 1440]) test(`Rex stands on the channel in the hero (${width})`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 }); await open(page, { q: 'still' }); await ready(page); await page.waitForTimeout(400);
  const d = await page.evaluate(() => document.querySelector('.hero-rex .rx-b, .hero-rex').getBoundingClientRect().bottom - document.querySelector('.hero .aq-canal').getBoundingClientRect().top);
  expect(d).toBeGreaterThan(-6); expect(d).toBeLessThan(16);
});
test('text spacing: the example label stays readable in every scene', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 }); await open(page, { q: 'still' }); await ready(page);
    await page.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}' }); await jump(page, '#comment-rex'); await page.waitForTimeout(400);
    const cut = await page.evaluate(() => [...document.querySelectorAll('.scn .ill, .pline, .ltotal')].filter(n => n.offsetHeight && n.scrollHeight > n.clientHeight + 2).map(n => n.className));
    expect(cut, String(width)).toEqual([]);
  }
});
test('forced colours: fields, switch and focus stay visible', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'forced colours do not exist in WebKit');
  await page.emulateMedia({ forcedColors: 'active' }); await open(page, { q: 'still' }); await ready(page);
  const r = await page.evaluate(() => { const f = document.querySelector('#calcForm input[type=text]'); f.focus(); const c = getComputedStyle(f.closest('.inp')), s = getComputedStyle(document.querySelector('.tog .sw')); return { b: c.borderTopWidth, o: c.outlineStyle, s: s.borderTopWidth }; });
  expect(r).toEqual({ b: '1px', o: 'solid', s: '1px' });
});
test('screen readers: scenes are named, the comment bubble opens and closes', async ({ page }) => {
  await open(page, { q: 'mid' }); await ready(page); await jump(page, '#comment-rex'); await page.waitForTimeout(900);
  await page.locator('.fnav button').last().click(); await expect(page.locator('#flowLive')).toHaveText(/^Scene 2/);
  const rex = page.locator('.srex'); await rex.focus(); await page.keyboard.press('Enter'); await expect(rex).toHaveAttribute('aria-expanded', 'true');
  await page.waitForTimeout(1000); await page.keyboard.press('Enter'); await expect(rex).toHaveAttribute('aria-expanded', 'false');
});

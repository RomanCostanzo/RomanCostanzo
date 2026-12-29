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
  await page.evaluate(() => { const n = document.querySelector('#leakTotal'); window.__t = new Set(); new MutationObserver(() => window.__t.add(n.textContent)).observe(n, { childList: true, characterData: true, subtree: true }); });
  await page.evaluate(() => { window.__done = null; const k = () => { if (document.querySelector('#leaks').classList.contains('done')) window.__done = getComputedStyle(document.querySelector('.leaks-pin')).position; else requestAnimationFrame(k); }; k(); });
  for (let i = 0; i < 40 && !(await page.evaluate(() => window.__done)); i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(260); }
  expect(await page.evaluate(() => window.__done)).toBe('fixed');
  const seen = await page.evaluate(() => [...window.__t]); expect(seen).toEqual(expect.arrayContaining(['−$78', '−$110', '−$130'])); expect(seen).not.toContain('−$39');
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
test('screen readers: scenes are named, the example comment is spoken', async ({ page }) => {
  await open(page, { q: 'mid' }); await ready(page); await jump(page, '#comment-rex'); await page.waitForTimeout(900);
  await page.locator('.fnav button').last().click(); await expect(page.locator('#flowLive')).toHaveText(/^Scene 2/);
  const rex = page.locator('.srex'); await rex.focus(); await page.keyboard.press('Enter'); await expect(page.locator('#flowLive')).toHaveText(/REX/); await expect(page.locator('#rexSays')).toHaveClass(/on/);
});

/* ---------- second round: code and phone ---------- */
test.describe('touch', () => {
  test.skip(({ browserName }) => browserName === 'firefox', 'touch emulation is not available in Firefox');
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('phone: right after the calculator link every field answers a tap', async ({ page }) => {
    await open(page, { q: 'mid' }); await ready(page);
    await page.locator('.hero-copy a[href="#calculator"]').first().tap(); await page.waitForTimeout(1900);
    await page.locator('#cPrice').tap(); expect(await page.evaluate(() => document.activeElement.id)).toBe('cPrice');
    const s = await page.locator('#cDiscR').boundingBox(); await page.touchscreen.tap(s.x + s.width * .8, s.y + s.height / 2);
    await expect(page.locator('#cDisc')).not.toHaveValue('20');
    await page.locator('.tog').first().tap(); expect(await page.locator('#cOff').isChecked()).toBe(true);
    await page.locator('#calcForm summary').tap(); expect(await page.locator('#calcForm details').evaluate(d => d.open)).toBe(true);
  });
});
for (const id of ['tools', 'ads', 'comment-rex', 'faq']) test(`a link straight to #${id} lands on it, a reload stays there`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, { q: 'mid', hash: '#' + id }); await ready(page); await page.waitForTimeout(500);
  expect(Math.abs(await top(page, '#' + id) - 72)).toBeLessThan(24);
  await page.reload(); await ready(page); await page.waitForTimeout(500);
  expect(Math.abs(await top(page, '#' + id) - 72)).toBeLessThan(24);
});
test('header link clicked early still lands; Ctrl+click is left alone; Back returns', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await open(page, { q: 'mid', wait: 'load' }); await page.waitForTimeout(400);
  await page.locator('.nav a[href="#faq"]').click(); await ready(page); await page.waitForTimeout(1800);
  expect(Math.abs(await top(page, '#faq') - 72)).toBeLessThan(24); expect(await page.evaluate(() => location.hash)).toBe('#faq');
  await page.goBack(); await page.waitForTimeout(700); expect(await page.evaluate(() => location.hash + (scrollY < 400))).toBe('true');
  expect(await page.evaluate(() => { const a = document.querySelector('.nav a[href="#ads"]'); let kept = null; addEventListener('click', e => { kept = !e.defaultPrevented; e.preventDefault(); }, { once: true }); a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })); return kept; })).toBe(true);
});
test('numbers typed the US way or with a decimal comma mean what the visitor means', async ({ page }) => {
  await open(page, { q: 'still' }); await ready(page);
  const type = async (id, v) => { await page.locator(id).fill(''); await page.locator(id).pressSequentially(v); await page.locator(id).blur(); return page.locator(id).inputValue(); };
  expect(await type('#cPrice', '1,200')).toBe('1200.00'); expect(await page.locator('#oTotal').textContent()).toBe('$960.00');
  expect(await type('#cPrice', '1,234.50')).toBe('1234.50'); expect(await type('#cPrice', '12,50')).toBe('12.50'); expect(await type('#cPrice', '0,125')).toBe('0.13'); expect(await type('#cPrice', '25.00')).toBe('25.00');
  await page.locator('#calcForm summary').click(); await page.locator('#fTx').fill('0'); for (let i = 0; i < 3; i++) await page.locator('#fTx').press('ArrowDown');
  expect(+(await page.locator('#fTx').inputValue())).toBe(0);
});
test('less than half a cent is not a loss', async ({ page }) => {
  await open(page, { q: 'still' }); await ready(page);
  await page.locator('#cPrice').fill('18.59'); await page.locator('#cCost').fill('13.01'); await page.waitForTimeout(100);
  expect(await page.locator('#oKeep').textContent()).toBe('$0.00'); expect(await page.locator('#oSay').textContent()).not.toContain('costs you');
});
test('typed before the calculator script arrives: kept', async ({ page }) => {
  await page.route(/js\/calculator[^/]*\.js/, async r => { await new Promise(f => setTimeout(f, 2500)); r.continue(); });
  await open(page, { q: 'mid' }); await page.locator('#cDisc').fill('45'); await page.locator('#cPrice').fill('12,50'); await ready(page);
  expect(await page.locator('#cDisc').inputValue()).toMatch(/^45/); expect(await page.locator('#oTotal').textContent()).toBe('$6.88');
});
test('Pause: the button answers at once, Rex is on his feet, motion comes back', async ({ page }) => {
  await open(page, { q: 'mid' }); await page.waitForFunction(() => window.__reOK); await page.waitForTimeout(700);
  const b = page.locator('#motionBtn'); await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true'); await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.documentElement.classList.contains('still'))).toBe(true);
  await b.click(); await page.waitForTimeout(600);
  expect(await page.evaluate(() => [document.documentElement.classList.contains('still'), document.querySelector('.hero-rex').dataset.pose])).toEqual([false, 'point']);
});

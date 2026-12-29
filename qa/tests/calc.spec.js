const { test, expect, open, ready } = require('./helpers');
const set = async (page, vals) => { for (const [id, v] of Object.entries(vals)) await page.fill('#' + id, String(v)); };
const read = (page, ids) => page.evaluate(ids => Object.fromEntries(ids.map(i => [i, document.getElementById(i).textContent.trim()])), ids);
const OUT = ['oKeep', 'oMargin', 'oTotal', 'oFees', 'oLf', 'oTx', 'oPp', 'oOff', 'oCost', 'oGift', 'oGiftNote', 'oStamp', 'oSay', 'oTarget', 'oTm'], ADS = ['aRoas', 'aBe', 'aMax', 'aCps', 'aStamp', 'aSay'];

for (const q of ['high', 'still']) {
  test(`calculator: $25, 20% off, free shipping, $13 costs (${q})`, async ({ page }) => {
    const errors = await open(page, { q }); await ready(page);
    await set(page, { cPrice: '30', cPrice: '25', cDisc: '20', cShip: '0', cCost: '13' }); await page.waitForTimeout(500);
    expect(await read(page, ['oTotal', 'oFees', 'oKeep', 'oMargin'])).toEqual({ oTotal: '$20.00', oFees: '−$2.35', oKeep: '$4.65', oMargin: '23.2%' });
    expect(errors).toEqual([]);
  });
  test(`ads: $35, $14, $0.35, 2.8% (${q})`, async ({ page }) => {
    const errors = await open(page, { q }); await ready(page);
    await set(page, { aPrice: '35', aProfit: '14', aCpc: '0.35', aCr: '2.8' }); await page.waitForTimeout(900);
    expect(await read(page, ['aRoas', 'aBe', 'aMax', 'aCps', 'aStamp'])).toEqual({ aRoas: '2.80', aBe: '2.50', aMax: '$0.39', aCps: '$12.50', aStamp: 'TEST SMALL' });
    expect(errors).toEqual([]);
  });
}

const ODD = ['', '0', '12,5', '0.01', '99999999999', '1e9', 'abc', '-5', '.', '25'];
test('odd values never show NaN or Infinity, and match the approved page', async ({ page, browser }) => {
  test.setTimeout(90000);
  const old = await browser.newPage(); // the approved page, with motion off so numbers are immediate
  await old.emulateMedia({ reducedMotion: 'reduce' });
  await old.route('**/*', r => /127\.0\.0\.1/.test(r.request().url()) ? r.continue() : r.abort());
  await old.route('**/baseline', r => r.fulfill({ path: require('path').join(__dirname, '../baseline-index.html'), contentType: 'text/html' }));
  await old.goto('/baseline', { waitUntil: 'domcontentloaded' });
  await open(page, { q: 'still' }); await ready(page);
  const sets = [];
  for (const id of ['cPrice', 'cShip', 'cDisc', 'cCost', 'fTx', 'fLf', 'fPp', 'fPf', 'fOf', 'fCap']) for (const v of ODD) sets.push({ [id]: v });
  sets.push({ cPrice: '40', cDisc: '100' }, { cPrice: '0', cShip: '0' }, { cPrice: '80', cCost: '20', cDisc: '0' }, { cPrice: '14' }, { cDisc: '250' }, { cPrice: '999999999', cCost: '999999999' });
  const run = (p, sets, out, off) => p.evaluate(([sets, out, off]) => {
    const d = document, g = i => d.getElementById(i), base = {}, fire = e => e.dispatchEvent(new Event('input', { bubbles: true })), res = [];
    d.querySelectorAll('input[data-dec]').forEach(e => { base[e.id] = e.defaultValue; });
    if (off) { g('cOff').checked = true; fire(g('cOff')); }
    for (const s of sets) {
      for (const [k, v] of Object.entries({ ...base, ...s })) if (g(k).value !== v) { g(k).value = v; fire(g(k)); }
      res.push(out.map(i => g(i).textContent.trim()).concat(g('calcRex').dataset.mood, g('adsRex').dataset.verdict));
    }
    return res;
  }, [sets, out, off]);
  const ads = []; for (const id of ['aPrice', 'aProfit', 'aCpc', 'aCr']) for (const v of ODD) ads.push({ [id]: v });
  for (const off of [false, true]) {
    const all = [...sets, ...ads], a = await run(old, all, [...OUT, ...ADS], off), b = await run(page, all, [...OUT, ...ADS], off);
    expect(b.flat().filter(t => /NaN|Infinity|undefined|null/.test(t))).toEqual([]);
    b.forEach((r, i) => expect(r, JSON.stringify(all[i]) + (off ? ' offsite' : '')).toEqual(a[i]));
  }
  await old.close();
});

test('numbers and verdict follow the sliders and the "Use my calculator numbers" button', async ({ page }) => {
  await open(page, { q: 'high' }); await ready(page);
  await page.evaluate(() => { const r = document.getElementById('cDiscR'); r.value = 0; r.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(700);
  const r = await read(page, ['oTotal', 'oKeep', 'oStamp']);
  expect(r).toEqual({ oTotal: '$25.00', oKeep: '$9.18', oStamp: 'PRICED RIGHT' });
  await page.locator('#aUse').scrollIntoViewIfNeeded(); await page.click('#aUse'); await page.waitForTimeout(1400);
  expect(await page.inputValue('#aPrice')).toBe('25.00'); expect(await page.inputValue('#aProfit')).toBe('9.18');
});

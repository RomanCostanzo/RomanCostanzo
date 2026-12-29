// Provisional social image, made only from the approved Rex, logo, aqueduct and texts.
const { chromium } = require('playwright'), { serve } = require('./serve');
(async () => { const s = await serve('.'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', e => console.log(e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
  await p.goto(s.url + 'qa/tools/cover.html'); await p.waitForSelector('body[data-ready]'); await p.waitForTimeout(500);
  await p.screenshot({ path: 'assets/social-cover.jpg', type: 'jpeg', quality: 84 }); await b.close(); s.close();
  console.log(require('fs').statSync('assets/social-cover.jpg').size); })();

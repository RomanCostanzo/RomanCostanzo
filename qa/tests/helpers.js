const { test, expect } = require('playwright/test');
const LABEL = 'Illustrative example, not a customer result';
/** Opens the page and collects every console and page error. */
async function open(page, { q = '', path = '', hash = '', wait = 'load' } = {}) {
  const errors = [];
  page.on('pageerror', e => errors.push('page: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', r => { if (!/ERR_ABORTED|NS_BINDING_ABORTED|cancelled/i.test(r.failure()?.errorText || '')) errors.push('request: ' + r.url()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  await page.goto('/' + path + (q ? '?q=' + q : '') + hash, { waitUntil: wait });
  return errors;
}
/** Waits until every section module has started. */
const ready = page => page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 20000 });
const jump = (page, sel, off = -70) => page.evaluate(([s, o]) => { const e = document.querySelector(s); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY + o, behavior: 'instant' }); }, [sel, off]);
module.exports = { test, expect, open, ready, jump, LABEL };

// The two calculations, as pure functions. Same formulas as the approved page: do not edit without a test.
const pos = v => Math.max(0, v);

/** price, ship, cost, pf, lf, cap in dollars. disc, tx, pp, of, target in percent. off = Offsite Ad sale. */
export function profit({ price: p, ship, disc, cost, off, tx: txp, pp: ppp, pf: pfd, lf: lfd, of: ofp, cap: capd, target: tm }) {
  const P = pos(p), S = pos(ship), d = Math.min(100, pos(disc)) / 100, K = pos(cost);
  const tx = pos(txp) / 100, pp = pos(ppp) / 100, pf = pos(pfd), lf = pos(lfd), of = pos(ofp) / 100, cap = pos(capd);
  const item = P * (1 - d), total = item + S;
  const fTx = total * tx, fPp = total > 0 ? total * pp + pf : 0, fOff = off ? Math.min(total * of, cap) : 0, fees = fTx + fPp + lf + fOff;
  const keep = total - fees - K, margin = total > 0 ? keep / total : 0, gift = P * d, m = tm / 100, k = 1 - tx - pp - (off ? of : 0);
  let target = null;
  if (k - m > 0 && d < 1) target = ((pf + lf + K) / (k - m) - S) / (1 - d);
  const band = total <= 0 || keep < 0 || margin < .15 ? 'bad' : margin < .3 ? 'thin' : 'good';
  return { P, S, d, K, total, fTx, fPp, lf, fOff, fees, keep, margin, gift, m, target, off, band };
}

/** price, profit, cpc in dollars. cr in percent. */
export function breakEven({ price: p, profit: prof, cpc: c, cr: r }) {
  const price = pos(p), cpc = pos(c), cr = pos(r) / 100;
  const be = prof > 0 ? price / prof : Infinity, roas = cpc > 0 ? price * cr / cpc : 0, max = pos(prof * cr), cps = cr > 0 ? cpc / cr : Infinity;
  const ratio = isFinite(be) && be > 0 ? roas / be : 0;
  const verdict = prof <= 0 || price <= 0 ? 'off' : ratio >= 1.25 ? 'on' : ratio >= 1 ? 'test' : 'off';
  return { price, prof, cpc, cr, be, roas, max, cps, ratio, verdict, angle: Math.max(-88, Math.min(88, (ratio - 1) * 90)) };
}

/* Pure calculations. k = money value of a 1.0 price move for 1 lot. No rounding here except the lot step. */
(function (g) {
  'use strict';
  const C = {
    gross: (entry, exit, dir, lots, k) => (exit - entry) * (dir === 'sell' ? -1 : 1) * lots * k,
    risk: (entry, sl, lots, k) => (sl == null || isNaN(sl) || sl === entry) ? 0 : Math.abs(entry - sl) * lots * k,
    r: (gross, risk) => risk > 0 ? gross / risk : null,
    /* lot is rounded DOWN to 0.01 so the risk limit is never exceeded; 0 means "no valid size" */
    lot: (balance, riskPct, stop, k) => {
      if (!(balance > 0 && riskPct > 0 && stop > 0 && k > 0)) return null;
      const risk = balance * riskPct / 100, raw = risk / (stop * k), lots = Math.floor(raw * 100 + 1e-9) / 100;
      return { risk, raw, lots, lotRisk: lots * stop * k, minRisk: 0.01 * stop * k };
    }
  };
  g.RCCalc = C; if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);

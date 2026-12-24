/* Dashboard definitions. Pure (no DOM, no storage). No rounding here. */
(function (g) {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day = t => String(t.date).slice(0, 10);
  const net = list => list.reduce((x, t) => x + t.pnl, 0);
  /* finite and >= 0, otherwise "not set" (null). Accepts numeric strings from restored data. */
  const startBal = v => {
    if (typeof v !== 'number' && typeof v !== 'string') return null;
    if (String(v).trim() === '') return null;
    const n = Number(v); return isFinite(n) && n >= 0 ? n : null;
  };
  /* inclusive day bounds; '' = open side. today is "YYYY-MM-DD". Week is Monday..Sunday. */
  function bounds(kind, todayStr, from, to) {
    const [y, m, d] = todayStr.split('-').map(Number), at = (yy, mm, dd) => ymd(new Date(yy, mm, dd));
    if (kind === 'today') return { from: todayStr, to: todayStr };
    if (kind === 'week') { const mon = d - ((new Date(y, m - 1, d).getDay() + 6) % 7); return { from: at(y, m - 1, mon), to: at(y, m - 1, mon + 6) }; }
    if (kind === 'month') return { from: at(y, m - 1, 1), to: at(y, m, 0) };
    if (kind === 'year') return { from: y + '-01-01', to: y + '-12-31' };
    if (kind === 'custom') return (from && to && from > to) ? { error: 'order' } : { from: from || '', to: to || '' };
    return { from: '', to: '' };
  }
  const inRange = (t, b) => (!b.from || day(t) >= b.from) && (!b.to || day(t) <= b.to);
  const periodNet = (list, kind, todayStr) => { const b = bounds(kind, todayStr); return net(list.filter(t => inRange(t, b))); };
  /* sum of starting balances; null total when any account has none (never a partial total) */
  function starting(accounts) {
    const missing = accounts.filter(a => startBal(a.startBal) == null);
    return { total: accounts.length && !missing.length ? accounts.reduce((x, a) => x + startBal(a.startBal), 0) : null, missing: missing.map(a => a.name) };
  }
  /* trades must already be limited to the same accounts */
  function balance(accounts, trades) {
    const s = starting(accounts);
    return { value: s.total == null ? null : s.total + net(trades), start: s.total, missing: s.missing };
  }
  /* list must be in curve order (open date). Peak starts at 0. */
  function drawdown(list, start) {
    let eq = 0, peak = 0, max = 0;
    list.forEach(t => { eq += t.pnl; peak = Math.max(peak, eq); max = Math.max(max, peak - eq); });
    const cur = peak - eq, base = start == null ? 0 : start + peak;
    return { cur, max, peak, curPct: base > 0 ? cur / base * 100 : null };
  }
  /* realised loss only */
  function dailyRisk(todayNet, lim) {
    const loss = Math.max(0, -todayNet), l = Number(lim) > 0 ? Number(lim) : null;
    return { loss, lim: l, pct: l == null ? null : loss / l * 100 };
  }
  g.RCM = { startBal, bounds, inRange, periodNet, starting, balance, drawdown, dailyRisk, net };
  if (typeof module !== 'undefined') module.exports = g.RCM;
})(typeof window !== 'undefined' ? window : globalThis);

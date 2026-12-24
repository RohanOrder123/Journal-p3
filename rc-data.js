/* Schema v2: models, validation, migration. Pure (no DOM, no storage).
   Legacy trades are never rewritten: a trade without "acc" belongs to the default account. */
(function (g) {
  'use strict';
  const SCHEMA = 2, DEF = 'main';
  const TYPES = ['personal', 'evaluation', 'funded'];
  const STATUS = ['Active', 'Phase 1', 'Phase 2', 'Funded', 'Payout eligible', 'Payout received', 'Breached', 'Closed'];
  const obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const num = v => (v === '' || v == null || !isFinite(+v) || +v < 0) ? 0 : +v;
  const M = {
    account: o => ({ id: o.id || uid('a'), name: String(o.name || '').trim(), type: TYPES.includes(o.type) ? o.type : 'personal', currency: 'USD', status: STATUS.includes(o.status) ? o.status : 'Active', firmId: o.firmId || null, created: o.created || new Date().toISOString() }),
    firm: o => ({ id: o.id || uid('f'), name: String(o.name || '').trim() }),
    /* filled by the Prop Firm Center (Phase 4); null means "not given", never "no limit" */
    challenge: o => ({ id: o.id || uid('c'), accountId: o.accountId, name: o.name || '', cost: o.cost ?? null, startDate: o.startDate || null, phase: o.phase || null }),
    ruleProfile: o => ({ id: o.id || uid('r'), accountId: o.accountId, version: o.version || 1, profitTarget: o.profitTarget ?? null, dailyDD: o.dailyDD ?? null, maxDD: o.maxDD ?? null, ddMode: o.ddMode || null, basis: o.basis || null, resetTime: o.resetTime || null, resetTz: o.resetTz || null }),
    payout: o => ({ id: o.id || uid('p'), accountId: o.accountId, requested: o.requested || null, expected: o.expected ?? null, received: o.received ?? null, fees: o.fees ?? null, status: o.status || 'requested', notes: o.notes || '' }),
    riskProfile: o => { const r = {}; ['dt', 'mt', 'lim', 'wt', 'wl', 'goal', 'yt', 'bal', 'rk', 'cool'].forEach(k => r[k] = num(o[k])); return r; }
  };
  const okId = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(s) && s !== '__proto__';
  const okMeta = v => obj(v) && v.schema === SCHEMA && Array.isArray(v.accounts) && v.accounts.every(a => obj(a) && okId(a.id) && typeof a.name === 'string' && TYPES.includes(a.type)) && obj(v.risk) && Object.values(v.risk).every(obj);
  /* complete a stored (or missing) meta object; unknown fields are kept */
  function normalize(meta, trades) {
    const m = Object.assign({ schema: SCHEMA, accounts: [], view: 'all', risk: {}, firms: [], challenges: [], rules: [], payouts: [], audit: [] }, meta || {});
    if (!m.accounts.some(a => a.id === DEF)) m.accounts.unshift(M.account({ id: DEF, name: 'Personal' }));
    (trades || []).forEach(t => { if (t.acc && okId(t.acc) && !m.accounts.some(a => a.id === t.acc)) m.accounts.push(M.account({ id: t.acc, name: 'Recovered ' + t.acc.slice(-4) })); });
    if (!['all', 'personal', 'prop'].includes(m.view) && !m.accounts.some(a => a.id === m.view)) m.view = 'all';
    return m;
  }
  const accOf = t => t.acc || DEF;
  const members = (m, view) => m.accounts.filter(a => view === 'all' ? true : view === 'personal' ? a.type === 'personal' : view === 'prop' ? a.type !== 'personal' : a.id === view);
  function audit(m, e) { m.audit = (m.audit || []).concat(Object.assign({ at: new Date().toISOString(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone }, e)).slice(-100); }
  const tradeError = t => !(t.lots > 0) ? 'lots' : !(t.entry > 0) ? 'entry' : !(t.exit > 0) ? 'exit' : !isFinite(t.pnl) ? 'pnl' : null;
  g.RCData = { SCHEMA, DEF, TYPES, STATUS, M, okId, okMeta, normalize, accOf, members, audit, tradeError };
  if (typeof module !== 'undefined') module.exports = g.RCData;
})(typeof window !== 'undefined' ? window : globalThis);

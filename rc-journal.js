/* Phase 3 journal rules. Pure: no DOM, no storage. */
(function (g) {
  'use strict';
  const NUM = ['commission', 'swap', 'otherFees', 'maePrice', 'mfePrice'], TXT = ['strategy', 'preNote', 'review'];
  const KEYS = NUM.concat(TXT, 'tags'), has = v => v != null && v !== '';
  const J = {
    KEYS, IDS: KEYS.map(k => 'f-' + k),
    /* form strings -> only the filled fields */
    read(get) {
      const o = {};
      NUM.forEach(k => { const v = get('f-' + k); if (has(v)) o[k] = Number(v); });
      TXT.forEach(k => { const v = String(get('f-' + k) || '').trim(); if (v) o[k] = v; });
      const t = String(get('f-tags') || '').split(',').map(s => s.trim()).filter(Boolean); if (t.length) o.tags = t;
      return o;
    },
    /* total cost from the breakdown; null when all three are empty. swap: + credit, - charge */
    fee: o => ['commission', 'swap', 'otherFees'].some(k => has(o[k])) ? +((o.commission || 0) + (o.otherFees || 0) - (o.swap || 0)).toFixed(8) : null,
    typeOk: t => NUM.every(k => t[k] == null || Number.isFinite(t[k])) && TXT.every(k => t[k] == null || typeof t[k] === 'string') &&
      (t.tags == null || (Array.isArray(t.tags) && t.tags.every(s => typeof s === 'string'))),
    /* name of the first invalid field, or null */
    error(t) {
      if (!J.typeOk(t)) return 'type';
      if (t.commission < 0) return 'commission';
      if (t.otherFees < 0) return 'otherFees';
      if ((t.strategy || '').length > 60) return 'strategy (max 60)';
      if (t.tags && (t.tags.length > 10 || t.tags.some(s => s.length > 30 || s.includes('|')))) return 'tags (max 10, 30 chars, no |)';
      const s = t.dir === 'sell' ? -1 : 1;
      if (t.maePrice != null && !(t.maePrice > 0 && (t.entry - t.maePrice) * s >= 0)) return 'MAE price';
      if (t.mfePrice != null && !(t.mfePrice > 0 && (t.mfePrice - t.entry) * s >= 0)) return 'MFE price';
      return null;
    },
    /* startBal + net of same-account trades closed before this one opened; null = insufficient data.
       Phase 4 subtracts payouts here. */
    balanceBefore(t, startBal, all, inst) {
      if (typeof startBal !== 'number' || !Number.isFinite(startBal)) return null;
      const acc = x => x.acc || 'main', open = inst(t.date, t.imp), day = t.date.slice(0, 10);
      if (!Number.isFinite(open)) return null;
      let b = startBal;
      for (const x of all) {
        if (x === t || acc(x) !== acc(t)) continue;
        if (x.sum) { if (x.date.slice(0, 10) <= day) return null; continue; }
        if (inst(x.cdate || x.date, x.imp) < open) b += x.pnl;
      }
      return b;
    }
  };
  /* CSV: [column, key, type] with type n=number, s=text */
  const COLS = 'open:date pair:sym dir:dir lots:lots:n entry:entry:n sl:sl:n tp:tp:n exit:exit:n fees:fee:n pnl:pnl:n r:r:n planned_rr:prr:n session:ses setup:tag grade:grade mistake:mis mood:mood news:news note:note duration_min:dur:n account:account id:id commission:commission:n swap:swap:n other_fees:otherFees:n strategy:strategy pre_note:preNote review:review tags:tags mae_price:maePrice:n mfe_price:mfePrice:n imp:imp:n close_session:cses session_day:sday:n checklist:chk:n typed_pnl:ov:n rule_break:ot:n'
    .replace('open:date', 'open:date close:cdate').split(' ').map(c => c.split(':'));
  const risky = /^'*[=+\-@]/;
  J.toCSV = (list, extra) => [COLS.map(c => c[0]).join(',')].concat(list.filter(t => !t.sum).map(t => {
    const x = Object.assign({}, t, extra(t), { tags: (t.tags || []).join('|') });
    return COLS.map(([, k, ty]) => { let v = x[k] == null ? '' : String(x[k]); if (!ty && risky.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(',');
  })).join('\n');
  function cells(text) {
    const rows = []; let row = [], v = '', q = false, line = 1, start = 1;
    const s = text.replace(/^\uFEFF/, '');
    for (let i = 0; i <= s.length; i++) {
      const c = s[i];
      if (c === '\n') line++;
      if (q && c !== undefined) { if (c !== '"') v += c; else if (s[i + 1] === '"') { v += '"'; i++; } else q = false; }
      else if (c === '"' && !v) q = true;
      else if (c === ',') { row.push(v); v = ''; }
      else if (c === '\n' || c === undefined) { row.push(v.replace(/\r$/, '')); if (row.length > 1 || row[0]) rows.push({ line: start, row, open: q }); row = []; v = ''; start = line; }
      else v += c;
    }
    return rows;
  }
  const isDate = s => /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s) && !isNaN(Date.parse(s));
  /* -> {add, dup, bad:[{line,why}], other} ; writes nothing */
  J.plan = (text, all, acc, accName, check) => {
    const out = { add: [], dup: 0, bad: [], other: 0 }, rows = cells(text), head = rows.length ? rows.shift().row : [];
    if (['open', 'pair', 'dir', 'lots', 'entry', 'exit', 'pnl'].some(h => !head.includes(h))) { out.bad.push({ line: 1, why: 'header' }); return out; }
    const key = t => [t.date, t.sym, t.dir, t.lots, t.entry, t.exit, t.cdate || ''].join('|');
    const ids = new Set(all.map(t => t.id)), same = new Set(all.filter(t => (t.acc || 'main') === acc).map(key));
    rows.forEach(({ line, row, open }, n) => {
      const bad = why => out.bad.push({ line, why });
      if (open || row.length !== head.length) return bad('columns/quotes');
      const t = {}; let name = '', err = '';
      COLS.forEach(([h, k, ty]) => {
        let v = row[head.indexOf(h)]; if (v === undefined) v = '';
        if (ty) { if (v !== '') { t[k] = Number(v); if (!Number.isFinite(t[k])) err = h; } return; }
        if (/^'+[=+\-@]/.test(v)) v = v.slice(1);
        if (k === 'account') name = v; else if (k === 'tags') { if (v) t.tags = v.split('|'); } else if (!J.KEYS.includes(k) || v) t[k] = v;
      });
      ['cdate', 'cses'].forEach(k => t[k] = t[k] || null);
      ['sl', 'tp', 'r', 'prr', 'dur', 'chk'].forEach(k => { if (t[k] === undefined) t[k] = null; });
      t.imp = t.imp || 0; t.shot = 0;
      if (!err && (!isDate(t.date) || (t.cdate && !isDate(t.cdate)) || (t.cdate && t.cdate < t.date))) err = 'date';
      if (!err && t.dir !== 'buy' && t.dir !== 'sell') err = 'dir';
      if (!err && t.id && !/^[\w.-]+$/.test(t.id)) err = 'id';
      if (!err) err = check(t) || J.error(t);
      if (err) return bad(err);
      if (t.id ? ids.has(t.id) : same.has(key(t))) { out.dup++; return; }
      if (same.has(key(t))) { out.dup++; return; }
      t.id = t.id || 'c' + Date.now().toString(36) + '_' + n; ids.add(t.id);
      if (acc !== 'main') t.acc = acc;
      if (name && name !== accName) out.other++;
      out.add.push(t);
    });
    return out;
  };
  J.filter = (list, f, b) => list.filter(t => (!f.sym || t.sym === f.sym) && (!f.dir || t.dir === f.dir) &&
    (!f.res || (f.res === 'w' ? t.pnl > 0 : f.res === 'l' ? t.pnl < 0 : t.pnl === 0)) && (!f.strategy || t.strategy === f.strategy) &&
    (!f.tag || t.tag === f.tag) && (!f.ses || t.ses === f.ses) && (!f.mis || t.mis === f.mis || (t.tags || []).includes(f.mis)) &&
    (!b.from || t.date.slice(0, 10) >= b.from) && (!b.to || t.date.slice(0, 10) <= b.to))
    .sort((x, y) => f.sort === 'pnl' ? y.pnl - x.pnl : f.sort === 'r' ? (y.r == null ? -Infinity : y.r) - (x.r == null ? -Infinity : x.r) || 0 : y.date.localeCompare(x.date));
  g.RCJ = J; if (typeof module !== 'undefined') module.exports = J;
})(typeof window !== 'undefined' ? window : globalThis);

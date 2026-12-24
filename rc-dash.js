/* Dashboard rendering. Uses app globals (stats, sorted, AT, prof, guard, L, money ...) at call time. */
'use strict';
/* date filter is kept in memory only */
const DR = { kind: 'all', from: '', to: '', df: '', dt: '', err: false };
/* true while the user is inside the date filter, so the timer does not rebuild it */
const dashBusy = () => !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#dr-box'));
const dNA = '–';
const dMoney = (v, has) => has ? `<b class="${cls(v)}">${money(v)}</b>` : `<b>${dNA}</b>`;
const dCell = (label, html, note) => `<div class="card"><div class="eb">${label}</div><div class="k">${html}</div>${note ? `<div class="sub">${note}</div>` : ''}</div>`;
const noData = () => L('is filter mein trade nahi', 'no trades in this filter');

function dRangeBox() {
  const kinds = [['all', L('Sab', 'All')], ['today', L('Aaj', 'Today')], ['week', L('Is hafte', 'This week')], ['month', L('Is mahine', 'This month')], ['year', L('Is saal', 'This year')], ['custom', 'Custom']];
  return `<div class="card" id="dr-box"><label for="dr-k" style="margin-top:0">${L('Date range', 'Date range')}</label><select id="dr-k">${kinds.map(k => `<option value="${k[0]}"${k[0] === DR.kind ? ' selected' : ''}>${k[1]}</option>`).join('')}</select>` +
    (DR.kind === 'custom' ? `<div class="grid"><div><label for="dr-from">${L('Se', 'From')}</label><input type="date" id="dr-from" value="${esc(DR.df)}"></div><div><label for="dr-to">${L('Tak', 'To')}</label><input type="date" id="dr-to" value="${esc(DR.dt)}"></div></div><button type="button" class="btn ghost" id="dr-go">${L('Lagao', 'Apply')}</button>` : '') +
    (DR.err ? `<div class="sub dn" id="dr-err">${L('"Se" date "Tak" date ke baad hai. Pichhla range hi laga hai.', '"From" is after "To". The previous range is still applied.')}</div>` : '') + '</div>';
}

function dBalance(view, mine, tdy) {
  const b = RCM.balance(view, mine), has = mine.length > 0;
  const hint = b.value == null ? L('Starting balance set kijiye: ', 'Set starting balance: ') + esc(b.missing.join(', ')) : L('Journal balance: deposit, withdrawal aur payout abhi track nahi hote.', 'Journal balance: deposits, withdrawals and payouts are not tracked yet.');
  return `<div class="card" id="d-bal"><div class="eb">${L('Current balance', 'Current balance')}</div><div class="k" id="d-balv">${b.value == null ? dNA : money(b.value)}</div><div class="sub">${hint}</div><div class="sub">Equity: ${dNA} (${L('open trades track nahi hote', 'open trades are not tracked')})</div>` +
    `<div class="grid dk" style="margin-top:10px">${[['today', L('Aaj', 'Today'), RCM.periodNet(mine, 'today', tdy)], ['week', L('Hafta', 'Week'), RCM.periodNet(mine, 'week', tdy)], ['month', L('Mahina', 'Month'), RCM.periodNet(mine, 'month', tdy)], ['all', L('Overall', 'Overall'), RCM.net(mine)]].map(x => `<div data-p="${x[0]}"><span class="sub">${x[1]}</span><br>${dMoney(x[2], has)}</div>`).join('')}</div></div>`;
}

/* per account: limits and targets are never added together */
function dGoals(view, tdy) {
  return view.map(a => {
    const K = prof(a.id), mine = T.filter(t => accOf(t) === a.id), p = k => RCM.periodNet(mine, k, tdy);
    const today = p('today'), r = RCM.dailyRisk(today, K.lim), n = mine.filter(t => day(t) === tdy && !t.sum).length;
    const risk = r.lim == null ? `<span class="sub">${L('limit set nahi', 'limit not set')}</span>` : `<b class="${r.pct >= 100 ? 'dn' : ''}">${r.pct.toFixed(0)}%</b> <span class="sub">${money(r.loss)} / ${money(r.lim)}</span>`;
    return `<div class="card d-goal" data-acc="${esc(a.id)}"><div class="eb">${L('Risk aur goals', 'Risk and goals')}${view.length > 1 ? ': ' + esc(a.name) : ''}</div>` +
      `<div class="row"><span>${L('Aaj ka risk used', 'Daily risk used')}</span><span class="d-risk">${risk}</span></div>${r.lim == null ? '' : `<div class="bar"><i style="width:${Math.min(100, r.pct)}%;background:var(--dn)"></i></div>`}<div class="sub">${L('Sirf band trades ka loss; open exposure nahi.', 'Realised loss only; not open exposure.')}</div>` +
      gbar('Daily', today, K.dt) + gbar('Weekly', p('week'), K.wt) + gbar('Monthly', p('month'), K.goal) + gbar('Yearly', p('year'), K.yt) +
      `<div class="sub" style="margin-top:8px">${L('Aaj ke trades', 'Trades today')}: <b>${n}${K.mt > 0 ? ' / ' + K.mt : ''}</b></div></div>`;
  }).join('');
}

function dCompare(B) {
  const groups = ['personal', 'prop'].map(v => RCData.members(V, v));
  if (!groups.every(g => g.length)) return '';
  const col = groups.map(g => {
    const ids = new Set(g.map(a => a.id)), mine = T.filter(t => ids.has(accOf(t)));
    const list = mine.filter(t => (!FS || t.sym === FS) && RCM.inRange(t, B)).sort(byDate), s = stats(list), bal = RCM.balance(g, mine);
    return [bal.value == null ? dNA : money(bal.value), list.length ? money(s.net) : dNA, s.n, s.n ? s.wr.toFixed(0) + '%' : dNA, s.pf == null ? dNA : s.pf.toFixed(2), s.n ? money(s.exp) : dNA, list.length ? money(-s.dd) : dNA];
  });
  const names = [L('Balance', 'Balance'), 'Net P&amp;L', 'Trades', 'Win rate', 'Profit factor', 'Expectancy', 'Max DD'];
  return `<div class="card" id="d-cmp"><div class="eb">Personal vs Prop Firm</div><table class="cmp"><tr><th></th><th>Personal</th><th>Prop</th></tr>${names.map((n, i) => `<tr><td class="sub">${n}</td><td>${col[0][i]}</td><td>${col[1][i]}</td></tr>`).join('')}</table><div class="sub">${L('Sab accounts se. Range aur pair filter lagta hai; balance par nahi. "–" = data ya starting balance nahi.', 'Uses all accounts. Range and pair filters apply, except to balance. "–" = no data or starting balance.')}</div></div>`;
}

function dash() {
  const tdy = today(), view = inView(), mine = AT().slice().sort(byDate);
  let B = RCM.bounds(DR.kind, tdy, DR.from, DR.to); if (B.error) B = { from: '', to: '' };
  const a = sorted().filter(t => RCM.inRange(t, B)), s = stats(a), d = disc(a), has = a.length > 0;
  const hasR = a.some(t => !t.sum && t.r != null), dd = RCM.drawdown(mine, RCM.starting(view).total);

  const found = view.flatMap(acc => { const x = guard(acc.id); return view.length > 1 ? x.r.map(r => [r[0], acc.name + ': ' + r[1]]) : x.r; });
  const hint = (text, tab) => `<div class="alert in">${text} <button type="button" class="btn ghost sm" data-go="${tab}">${L('Set karo', 'Set')}</button></div>`;
  const noStart = RCM.starting(view).missing, noLim = view.filter(acc => !(prof(acc.id).lim > 0)).map(acc => acc.name);
  const warn = alerts({ r: found }) + (noStart.length ? hint(L('Starting balance nahi hai: ', 'Starting balance missing: ') + esc(noStart.join(', ')) + ' (Tools → Accounts).', 'tools') : '') +
    (noLim.length ? hint(L('Daily loss limit nahi hai: ', 'No daily loss limit: ') + esc(noLim.join(', ')) + ' (Goals).', 'goals') : '');

  const g = { n: mine.filter(t => day(t) === tdy && !t.sum).length };
  const recent = a.filter(t => !t.sum).slice(-5).reverse();
  $('#v-dash').innerHTML = warn +
    `<button type="button" class="tip" data-a="nq">${esc(coach(g) || L(...QS[QI]))} ›</button>` + dRangeBox() + dBalance(view, mine, tdy) +
    `<div class="card hero"><div class="eb">Net P&amp;L ${FS ? '· ' + esc(FS) : ''}</div><div class="big ${has ? cls(s.net) : ''}" id="d-net">${has ? money(s.net) : dNA}</div><div class="sub"><span id="d-n">${s.n}</span> trades</div>${chart(a)}</div>` +
    `<div class="card"><div class="g3">${ring(s.wr, 100, 'Win rate', s.n ? s.wr.toFixed(0) + '%' : dNA, 'var(--gold)')}${ring(Math.min(s.pf || 0, 3), 3, 'Profit factor', s.pf == null ? dNA : s.pf.toFixed(2), 'var(--up)')}${ring(d || 0, 100, 'Discipline', d == null ? dNA : d + '%', 'var(--gold)')}</div>${s.pf == null ? `<div class="sub" id="d-pfn" style="margin-top:8px">Profit factor ${dNA}: ${s.n ? L('koi loss nahi', 'no losses') : noData()}</div>` : ''}</div>` +
    '<div class="grid">' +
    dCell('Expectancy', `<span id="d-exp">${s.n ? money(s.exp) : dNA}</span>`, s.n ? '' : noData()) +
    dCell('Average R', `<span id="d-r">${hasR ? s.avgR.toFixed(2) + 'R' : dNA}</span>`, hasR ? '' : L('R ka data nahi (SL chahiye)', 'no R data (needs a stop loss)')) +
    dCell('Current drawdown', `<span class="dn" id="d-cdd">${mine.length ? money(-dd.cur) : dNA}</span>`, L('poori history', 'all history') + (mine.length && dd.curPct != null ? ' · ' + dd.curPct.toFixed(1) + '%' : '')) +
    dCell('Max drawdown', `<span class="dn" id="d-mdd">${has ? money(-s.dd) : dNA}</span>`, L('chuna hua range', 'selected range')) +
    dCell('Avg hold time', fmtDur(s.hold == null ? null : Math.round(s.hold)), s.hold == null ? L('time ka data nahi', 'no timing data') : '') +
    '</div>' + dGoals(view, tdy) + dCompare(B) +
    `<div class="card" id="d-recent"><div class="eb">${L('Recent trades', 'Recent trades')}</div>${recent.length ? recent.map(rowT).join('') : `<div class="sub">${noData()}</div>`}</div>` +
    (T.length ? '' : `<div class="card sub">${L('Abhi koi trade nahi hai. Add tab se pehla trade daalo ya Tools mein MT5 report import karo.', 'No trades yet. Add your first trade or import an MT5 report from Tools.')}</div>`);
}

document.addEventListener('change', e => { if (e.target.id !== 'dr-k') return; DR.kind = e.target.value; DR.err = false; e.target.blur(); dash(); });
document.addEventListener('input', e => { if (e.target.id === 'dr-from') DR.df = e.target.value; if (e.target.id === 'dr-to') DR.dt = e.target.value; });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'dr-go') {
    DR.df = document.querySelector('#dr-from').value; DR.dt = document.querySelector('#dr-to').value;
    DR.err = !!RCM.bounds('custom', today(), DR.df, DR.dt).error;
    if (!DR.err) { DR.from = DR.df; DR.to = DR.dt; }
    b.blur(); dash();
  }
  if (b.dataset.go) {
    gotoTab(b.dataset.go);
    const c = b.dataset.go === 'tools' && document.querySelector('#acc-mgr');
    if (c) { c.closest('.card').classList.add('open'); c.closest('.card').scrollIntoView(); }
  }
});

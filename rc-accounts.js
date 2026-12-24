/* Account scope, per-account limits and the account screens. Uses the app globals T, S, LIM, V at call time. */
'use strict';
const DEF_ACC = RCData.DEF, accOf = RCData.accOf;
let V;
const accounts = () => V.accounts;
const accName = id => (accounts().find(a => a.id === id) || {}).name || id;
const inView = () => RCData.members(V, V.view);
const one = () => { const m = inView(); return m.length === 1 ? m[0].id : null; };
/* AT = trades of the accounts being viewed */
const AT = () => { const ids = new Set(inView().map(a => a.id)); return T.filter(t => ids.has(accOf(t))); };
/* limits of one account. The default account keeps using the old settings, so nothing moves. */
function prof(id) {
  if (id === DEF_ACC) return { dt: S.dt, mt: S.mt, lim: LIM, wt: S.wt, wl: S.wl, goal: S.goal, yt: S.yt, bal: S.bal, rk: S.rk, cool: S.cool };
  return RCData.M.riskProfile(V.risk[id] || {});
}
function setProf(id, k, v) {
  if (id === DEF_ACC) { if (k === 'lim') LIM = v; else S[k] = v; }
  else (V.risk[id] = V.risk[id] || {})[k] = v;
}
const newAcc = () => { const f = document.querySelector('#f-acc'); return (f && f.value) || one() || DEF_ACC; };
const pickAcc = () => `<div class="card sub">${L('Targets aur limits har account ke alag hain. Upar se ek account chuniye.', 'Targets and limits are per account. Choose one account at the top.')}</div>`;
const accOpts = sel => accounts().map(a => `<option value="${esc(a.id)}"${a.id === sel ? ' selected' : ''}>${esc(a.name)}</option>`).join('');
function accFill() {
  const bar = document.querySelector('#acc-view'), f = document.querySelector('#f-acc'), many = accounts().length > 1;
  if (bar) {
    bar.innerHTML = [['all', L('Sab accounts', 'All accounts')], ['personal', L('Sab Personal', 'All personal')], ['prop', L('Sab Prop Firm', 'All prop firm')]].map(x => `<option value="${x[0]}">${x[1]}</option>`).join('') + accOpts();
    bar.value = V.view; bar.style.display = many ? '' : 'none';
  }
  if (f) {
    const keep = f.value; f.innerHTML = accOpts();
    f.value = accounts().some(a => a.id === keep) ? keep : (one() || DEF_ACC);
    f.parentElement.style.display = many ? '' : 'none';
  }
}
function accUI() {
  const el = document.querySelector('#acc-mgr'); if (!el) return;
  const typ = { personal: 'Personal', evaluation: 'Prop evaluation', funded: 'Prop funded' };
  el.innerHTML = accounts().map(a => {
    const n = T.filter(t => accOf(t) === a.id).length, firm = (V.firms.find(x => x.id === a.firmId) || {}).name;
    return `<div class="row"><div style="flex:1"><input data-acn="${esc(a.id)}" value="${esc(a.name)}" maxlength="40"><div class="sub">${typ[a.type]}${firm ? ' · ' + esc(firm) : ''} · ${n} trades · USD</div>${a.type === 'personal' ? '' : `<select data-acst="${esc(a.id)}">${RCData.STATUS.map(s => `<option${s === a.status ? ' selected' : ''}>${s}</option>`).join('')}</select>`}${startRow(a)}</div>${a.id !== DEF_ACC && !n ? `<button type="button" class="btn ghost sm" data-acdel="${esc(a.id)}">${L('Delete', 'Delete')}</button>` : ''}</div>`;
  }).join('') +
    `<label>${L('Naya account: naam', 'New account: name')}</label><input id="ac-name" maxlength="40"><label>Type</label><select id="ac-type">${Object.entries(typ).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><label>${L('Starting balance (USD)', 'Starting balance (USD)')}</label><input id="ac-bal" type="number" min="0"><label>${L('Prop firm ka naam (prop account ke liye)', 'Prop firm name (for prop accounts)')}</label><input id="ac-firm" maxlength="40"><button type="button" class="btn" id="ac-add">${L('Account add karo', 'Add account')}</button><div class="sub" id="ac-msg"></div>`;
}
/* starting balance = balance BEFORE the first trade in this journal. Only the user's own typing sets it:
   the risk-sizing balance may already include profit/loss, so it is never offered here. */
function startRow(a) {
  const v = RCM.startBal(a.startBal);
  return `<label>Starting balance (USD)</label><input type="number" min="0" step="any" inputmode="decimal" data-acsb="${esc(a.id)}" value="${v == null ? '' : v}">` +
    `<div class="sub">${L('Is journal ke pehle trade se PEHLE ka balance likhiye, aaj ka balance nahi.', 'Enter the balance from BEFORE the first trade in this journal, not today\'s balance.')}</div>`;
}
function setStart(id, n) { return accChange(() => { const a = accounts().find(x => x.id === id); if (!a) return; if (n == null) delete a.startBal; else a.startBal = n; }); }
/* every change is all-or-nothing: if saving fails the old accounts come back */
function accChange(fn) { const prev = JSON.stringify(V); fn(); const ok = save(); if (!ok) V = JSON.parse(prev); render(); accUI(); return ok; }
function accAdd() {
  const q = id => document.querySelector(id).value.trim(), name = q('#ac-name'), type = q('#ac-type'), firm = q('#ac-firm');
  const msg = t => { document.querySelector('#ac-msg').textContent = t; };
  if (!name || accounts().some(a => a.name.toLowerCase() === name.toLowerCase())) return msg(L('Naya, alag naam likhiye.', 'Enter a new, unique name.'));
  accChange(() => {
    let firmId = null;
    if (type !== 'personal' && firm) { let f = V.firms.find(x => x.name.toLowerCase() === firm.toLowerCase()); if (!f) V.firms.push(f = RCData.M.firm({ name: firm })); firmId = f.id; }
    const a = RCData.M.account({ name, type, firmId });
    /* a new account has no trades yet, so the balance typed here is its starting balance */
    const sb = RCM.startBal(q('#ac-bal')); if (sb != null) a.startBal = sb;
    V.accounts.push(a); V.risk[a.id] = RCData.M.riskProfile({ bal: q('#ac-bal'), rk: 0.5 });
  });
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'ac-add') accAdd();
  const id = b.dataset.acdel;
  if (id && !T.some(t => accOf(t) === id) && confirm(L('Yeh khali account delete karein?', 'Delete this empty account?'))) accChange(() => { V.accounts = V.accounts.filter(a => a.id !== id); delete V.risk[id]; if (V.view === id) V.view = 'all'; });
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset || {};
  if (t.id === 'acc-view') accChange(() => { V.view = t.value; const f = document.querySelector('#f-acc'); if (f && !EDIT) f.value = one() || DEF_ACC; });
  if (t.id === 'f-acc') addGuard();
  if (d.acn && t.value.trim()) accChange(() => { accounts().find(a => a.id === d.acn).name = t.value.trim(); });
  if (d.acsb) {
    const n = RCM.startBal(t.value);
    /* badInput: the field looks empty to scripts but holds unreadable text */
    if ((t.validity && t.validity.badInput) || (t.value !== '' && n == null)) { accUI(); document.querySelector('#ac-msg').textContent = L('Starting balance 0 ya usse bada number ho. Kuch nahi badla.', 'Starting balance must be 0 or more. Nothing changed.'); }
    else setStart(d.acsb, n);
  }
  if (d.acst) accChange(() => { accounts().find(a => a.id === d.acst).status = t.value; });
});

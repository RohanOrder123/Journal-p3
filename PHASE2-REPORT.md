# Phase 2 report: Professional Dashboard (23 Dec 2026)

## Files
| File | Change | Why |
| --- | --- | --- |
| rc-metrics.js | added | Pure metric definitions, node-testable |
| rc-dash.js | added | Dashboard rendering; `dash()` now lives here |
| index.html | changed | Old `dash()` removed, two script tags, CSS for `.cmp/.dk/#dr-box`, 30 s timer skips while date filter has focus |
| rc-accounts.js | changed | Starting balance input and confirm button |
| sw.js | changed | v24, two new files |
| .github/workflows/build.yml | changed | Required files and test loop |
| package.json | changed | metrics test in `npm test` |
| CHANGELOG.md | changed | Phase 2 entry |
| tests/metrics.test.js, tests/dashboard.py | added | Phase 2 tests |
| tests/safety.py | one selector | `delete` test now clicks `#v-list [data-open="a"]`. Recent trades on the (hidden) dashboard reuse the same attribute. The assertion is unchanged. |

## New globals
`RCM` {startBal, bounds, inRange, periodNet, starting, balance, drawdown, dailyRisk, net}; `DR`, `dashBusy`, `dNA`, `dMoney`, `dCell`, `noData`, `dRangeBox`, `dBalance`, `dGoals`, `dCompare`, `dash`; `startRow`, `setStart`.

## Stored data
One new optional field: `V.accounts[].startBal` (number >= 0; absent = not set). Written only through `accChange`. Trades are not migrated or rewritten by this phase. The date filter is not stored.

## Final definitions
- Balance = startBal + net of all the account's trades. Combined only if every account in view has startBal. No date/pair filter.
- Equity: not available.
- Today/Week/Month: by open date, account selector only. Week = Monday to Sunday. Overall = all trades of viewed accounts.
- Range metrics: account + pair + range. Custom is inclusive; an empty side is open; from > to keeps the previous range.
- Win rate, PF, expectancy, avg R, max DD, hold: existing `stats()` (not duplicated in rc-metrics).
- Current drawdown: all history of viewed accounts (no date/pair filter), peak starts at 0. Percent = amount / (startBal total + peak), only when all have startBal and the base is > 0.
- Daily risk used = max(0, -today's net) / daily loss limit, per account. Limit 0 = "limit not set".
- Goals: daily, weekly, monthly, yearly, max trades, per account, never summed.
- Personal vs Prop: all accounts (ignores the selector), range + pair (balance unfiltered), shown when both types exist.
- Recent trades: last 5 by open date in the filtered list; daily summaries excluded.

## Deviations and interpretations
- Current drawdown can exceed max drawdown when a date range or pair is selected (different scope; both are labelled).
- Suggested starting balance is a "Use $X" button, not a pre-filled input, so it cannot be saved by accident.
- Win rate / PF / expectancy edge cases are tested in the browser test, since `stats()` stays in index.html.
- Week has an upper bound (Sunday); `guard()` weekly alerts do not. They differ only for future-dated trades.
- "Missing loss limit" hints are shown for every account in view.

## Not verified
APK build, GitHub workflow run, any real phone (including the native date picker and keyboard), service worker update. Screenshots were inspected for dark/Hinglish and light/English only; the other two combinations were checked for width and errors only.

## Known issues (not fixed, out of scope)
- Restoring an old backup without `meta` keeps the current accounts and startBal while replacing trades, so check the balance afterwards.
- Drawdown curve is ordered by open date (existing behaviour), not close date.
- Open items listed in HANDOVER-PHASE2.md section 8 remain.

## Open question
Should current drawdown follow the date/pair filter instead of all history?

## Test commands and output
```
$ npm test

> rohan-journal@1.2.0 test
> node tests/nlu-quick.js && node tests/va-tests.js && node tests/calc.test.js && node tests/metrics.test.js

nlu-quick: passed
va-tests: passed
calc.test: passed
metrics.test: passed
exit=0
$ python3 tests/safety.py
PASS boot
PASS corrupt
PASS full
PASS delete
PASS pf
PASS allwin_tabs
PASS r
PASS partial
PASS restore_cancel
PASS restore_bad
PASS xss
PASS roundtrip
PASS old_backup
PASS lot
PASS lot_ok
15/15 passed
exit=0
$ python3 tests/accounts.py
PASS old trades untouched
PASS old limits stay with Personal
PASS single account: selector hidden
PASS trade linked to account
PASS audit recorded
PASS accounts not mixed
PASS limits per account
PASS all views render
PASS combined view blocks import
PASS backup keeps accounts
PASS survives restart
PASS edit keeps unknown fields
PASS no sideways scroll
exit=0
$ python3 tests/dashboard.py
PASS empty app shows dashes, not zeros
PASS no comparison with one account type
PASS old data byte-identical
PASS current 20, max 30
PASS bal is not used silently
PASS balance = start + net
PASS trades untouched after setting balance
PASS negative start rejected
PASS startBal survives restart
PASS backup/restore keeps startBal
PASS partial startBal gives no total
PASS accounts not mixed (main)
PASS accounts not mixed (eval) and only losses
PASS comparison and per-account goals
PASS risk: over 100% and limit not set
PASS pair filter
PASS range today
PASS range week
PASS range month
PASS range year
PASS range all with summary
PASS only wins: PF dash
PASS recent excludes summaries
PASS custom inclusive
PASS from > to rejected
PASS timer paused inside date filter
PASS 360px dark hi
PASS 360px dark en
PASS 360px light hi
PASS 360px light en
PASS hint opens Accounts card
PASS no page errors

exit=0
```

## Review addendum (24 Dec 2026)
The "Use $X" button described above (and `data-acsbuse`) was removed; handover section 6.2 allowed it, which was wrong. New accounts now set `startBal` from the creation form. Test: tests/review.py.

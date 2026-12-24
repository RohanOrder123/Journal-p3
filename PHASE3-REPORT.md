# Phase 3 report (24 Dec 2026)

## Done
| File | Change |
| --- | --- |
| rc-journal.js (new) | Field reading, fee formula, validation, balance-before |
| index.html | New fields in add/edit/reset/detail/search/backup check; live total fee; imp-aware duration and session day; edit no longer changes checklist, empty mood/setup/mistake/news or rounds P&L |
| va-app.js | Estimate keeps a computed negative fee; clear also clears new fields |
| sw.js, build.yml, package.json | New file and test registered, cache version raised |
| tests/journal.test.js, journal.py (new) | New tests |

New global: `RCJ`. New optional trade fields: commission, swap, otherFees, maePrice, mfePrice, strategy, preNote, review, tags (meanings as in the handover).

## Added in part 2
- Trades list: symbol, direction, result, strategy, setup, session, mistake/tag, date filters; sort by date, P&L, R; count, net, win rate, average win/loss, hold.
- RC CSV: all/filtered export, import with preview, duplicates, line-numbered errors, undo of last import. Extra columns: close_session, session_day, checklist, typed_pnl, rule_break.
- MT5 import: new imports store the signed fee. CHANGELOG entry.

## Deviations and limits
- Any invalid CSV row blocks the whole import.
- CSV rows on a day that has a daily summary are warned about, not blocked.
- MT5 fee breakdown is not stored (optional in the handover).
- Some new labels are English only.
- CSV round trip: duration is the computed value, so it can differ from a stale stored one.

## Open question
Should CSV import block days that already have a daily summary?

## Interpretation
When all three fee inputs are cleared, the total returns to the saved trade's fee (0 for a new trade).

## Known issue
Old MT5 imports store `abs(commission + swap)`, so a net swap credit has the wrong sign in `fee`. P&L is right. Not rewritten.

## Tests run
`npm test`: 5 files passed. `tests/journal.py`: passed. safety 15, accounts 13, dashboard 32, review 2: all PASS.

## Not verified
CSV buttons and file picker by clicking (import logic was tested, undo was not), filtered export, most filters and sorting, fixed-clock date runs, new UI in light theme.
APK build, GitHub workflow, real phone, voice by microphone.

## Phone test (pehle Backup lo, app uninstall mat karna)
1. Naya trade: commission 7, swap 2 daalo. Total fee 5 dikhna chahiye.
2. Ek imported trade edit karke bina badle save karo. P&L, duration aur checklist same rehne chahiye.
3. Export CSV, wapas Preview karo: sab Duplicate dikhne chahiye.
4. Trade detail mein Risk %, MAE, MFE dekho.

# qa capability R1.105 — after #5861 and #5716, 8 Dec 2026 (for Lead 62)

**Run.** Lead 62's brief (lead-watch, P-728: R1.105 merged in #5861, no qa proof PR after 217 min). Cloud qa, Opus 5.5 medium. Live AI off, US$0, no dispatch. Main: **aca33ad88f** (after #5861 = b2c26c428c and #5716 = de1824c4ed).

## Verdict
**Works (unchanged). j_105 22/22 three times, 1 HELD each** (the 90-day close, R1.22-later by P-916 and A601). All 3 clauses still hold. Bugs: 0 new.

| What | Result |
|---|---|
| `walk.mjs j_105`, walk 1, fresh isolated copy | 22 PASS, 0 FAIL, 1 HELD, exit 0 (`2026-12-08-capability-R1.105-after5861-run/j105_walk1.txt`) |
| `walk.mjs j_105`, walk 2, fresh isolated copy | 22 PASS, 0 FAIL, 1 HELD, exit 0 (`j105_walk2.txt`) |
| `HEADED=1 xvfb-run -a walk.mjs j_105`, walk 3, fresh copy | 22 PASS, 0 FAIL, 1 HELD, exit 0 (`j105_walk3_headed.txt`) |
| `run-suites.sh --only` the R1.105 suites | check_aud5_keep_periods 57/57, check_pf11_firm_export 82/82, check_pf11c_close 48/48, check_pf21d_fo_eraser 85/85 (`suites.txt`) |
| `clauses.py check` | 0 problems |

## On GitHub's runners (P-339)
* #5861's merge b2c26c428c: walks [47951702393](https://github.com/expat-ready/xpatready/actions/runs/47951702393) job 147091375761 **walk j_105 success**; item-proof [47951702174](https://github.com/expat-ready/xpatready/actions/runs/47951702174) job 147091354981 **prove (R1.105) success**.
* Main's head aca33ad88f: walks 47981979747 planned no j_105 job (no R1.105 file changed). From b2c26c428c to aca33ad88f only the mailbox and messages code (#5716, PF-19mi-2b) and tests changed under `prototype/`; no keep-period, eraser, export or closure file. The three local walks above are on aca33ad88f itself.

## Underneath
W2 drives PF-21d's real erasure on the copy: approved (200), the daily job on day 7 keeps the activity-log line by its 7-year floor ("KEPT — Kept (kept by a floor): activity log lines (7 years) 1"), the request ends HELD, the line count stays 1 → 1. W3 the held firm's reads answer 402 with the on-hold words, Plan and billing 200. W4 the Owner's firm export is READY and downloads from the hold page. W6 no sideways scroll, axe clean at 1440 px; no page error, no request to stripe.com.

## Could not test
* The shared demo :4400 (not reachable from a cloud copy).
* The 90-day close (HELD by A601).

## Notes
* The headed walk's Chromium tried www.google.com 12 times (the browser's own background calls); the egress proxy refused them; no journey step depends on them.

## Questions for the Lead
None.

## Suggestions
None new.

Title: records: CUTLIST-MUST, cut list and forecast for the 1,106 uncovered Must ids (10 Dec)

**CUTLIST-MUST** (founder, via desk 7, 8 Dec; due Wed 10 Dec 18:00 IST). The work is records and design files only, with no app code. Live AI was off and the cost was US$0. The files are in `product/design/cutlist-forecast-2026-12-10/`: `README.md` (one page first), `rows.csv` (345 rows), `check-rows.py` and `measure-throughput.py` (both read-only, `python3 -I`).

## Summary (README §1)
| Proposal | Rows | Ids | Lane-days |
|---|---|---|---|
| Keep (R1), covered, cite only | 122 | 466 | 0 |
| Keep (R1), to build | 107 | 333 | 131 (AG-17/CP-9 26 given; AG7109-0 spike 2; AG-7-109 build unsized) |
| Later (R2), the proposed cut | 111 | 301 | 110.5 |
| Won't | 5 | 6 | (5.5 avoided) |

* **42% of the "uncovered" ids are already built.** They need citations, not work.
* **Capacity from 10 Dec to 15 Jan** is 427 lane-days for row work at last week's pace. A slower pace gives 315, and taking the holiday out gives 285.
* **Keep fits in every case with the size model.** With the Works model (2.84 lane-days per row), Keep is 317.7: it fits at last week's pace, but falls short at the slower pace (−3) and with the holiday out (−33).
* **Building all of it, with no cut, fits only with the size model.** The Works model is short by 206 to 348 lane-days.
* Committed work outside the list still has to come out of the margin: the AG-7-109 build, CS-98, FORMS-80, production inputs and I18N-1.
* The 9 golden journeys stay whole, and nothing in Charter V2's or P-954's named scope is cut.
* The triage's top-20 ids that are proposed Later are named: AG-3-42, SA-4-2 and SA-8-49 (P-607).
* The 10 biggest cuts, each with its reason, are in README §1.

## Throughput sample (P-500), named
* **App-code PRs** merged to main from 1 Dec 00:00 to 8 Dec 00:00 IST: 202 of 581 merges, 28.9 a day. They come from main's first-parent merges that changed `prototype/studio/{api/src,web/src,engine,prisma,contracts,samples,packages}`, the paths in `tools/app-code-prs.sh`.
* **Lanes:** 15.4 in-flight app-code branches on average (Little's law), which gives 1.87 PRs per lane-day.
* **qa Works:** R1 rows went from 68 to 106 of 110 (+38), so 2.84 lane-days per Works.
* **`tools/flow-measure.py`** was run on the same window. The full run hit its own 900 s limit (exit 124) while reading CI jobs, and the `--lead` run hit its 600 s limit (exit 143), so the numbers above come from git. Little's-law lanes include time waiting for review and the merge queue. The tool is reproducible with `measure-throughput.py`.

```
$ python3 -I product/design/cutlist-forecast-2026-12-10/measure-throughput.py --from 2026-12-01 --to 2026-12-08
window 01 Dec 00:00 - 08 Dec 00:00 IST (7 days)
merged PRs 581; app-code PRs 202 (28.9/day)
per day: 12-01 20, 12-02 13, 12-03 30, 12-04 22, 12-05 30, 12-06 46, 12-07 41
branches behind them 193
by title: row work 155, defect or qa fix 33, titled records or qa 14; row-work share 77%
average in-flight app-code branches (lanes) 15.4; app-code PRs per lane-day 1.87
qa Works on R1 rows: 68/110 at 26cdc1f31 -> 106/110 at 8b73ef8e3: +38 (5.4/day); app-code PRs per Works 5.3; lane-days per Works 2.84
```

## Every one of the 1,106 ids is in exactly one row
```
$ python3 -I product/design/cutlist-forecast-2026-12-10/check-rows.py
triage Must ids with built?=No: 1106 (unique 1106)
rows: 345; ids in rows: 1106 (unique 1106)
missing: 0 []
in more than one row: 0 []
not in the 1,106: 0 []
duplicate row codes: 0 []
Keep (R1): 107 rows, 333 ids, 131 lane-days
Keep (R1) · cite only: 122 rows, 466 ids, 0 lane-days
Later (R2): 111 rows, 301 ids, 110.5 lane-days
Won't: 4 rows, 5 ids, 5.5 lane-days
Won't · cite only: 1 rows, 1 ids, 0 lane-days
PASS
```

## Rules kept
* **Rulings:** Charter V2, P-954, P-955, P-956/P-952, P-958, P-566, P-567, P-568 and P-925 are applied and never overridden. P-960, which came after the triage, is applied as well.
* **No immigration fact is asserted.** Legal points read "Unconfirmed: no counsel". There are no personal names (`names-check.sh`: clean).
* **Nothing is cut without the founder (P-958).** The founder's three questions are in README §4.
* **This PR opens as a draft.** It holds a `.csv` and two `.py` files, so it is not a records-only PR under P-915, and it needs a hand Ready.

## Review
* **Round 1:** an Opus reviewer (P-303) reviewed 0ac2f8e0 in a fresh context and asked for changes.
  * **Blocking:** four cuts went against Charter V2 or P-954 without being flagged, and three top-20 ids were moved to Later without saying so.
  * **Nits:** cite-only rows leaning on R1.5, which is Partial; the 77% share and the 193 branches were not printed by the script; the lanes definition; the order of the top-10 table.
* **Round 2:** all of these are fixed (README §3, "Changes after the Opus review"), and a diff-only re-review follows.
* The exact-head Approve line comes at the end of the lane's turn.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxR5gn8CecYQrZS4UW

# DORA snapshot (our side), 8 Dec 2026

**Method:** skill `cto-review`, section "Reads" item 1 and report item 2 (DORA's five metrics, each side on its own against the bands, never ranked). **Tool:** `python3 tools/measures.py --days 7 --ref origin/main` (read-only: main's git history, `qa/CAPABILITIES.md`, GitHub's runs API), run 8 Dec 04:50 IST in a cloud lane, US$0, after `git fetch --shallow-since=2026-11-25 origin main`. **Window:** 1 Dec 04:50 IST → 8 Dec 04:50 IST, main 471857333. **Baseline:** `design/dora-baseline-2026-11-28.md` (21–28 Nov, same tool, same window length).

| # | DORA metric | This week | Baseline (21–28 Nov) |
|---|---|---|---|
| 1 | Deployment frequency (merge to main = demo update) | **577 merges = 82.4 a day**; app code 201 = 28.7 a day | 575 = 82.1 a day; app code 238 = 34.0 a day |
| 2 | Lead time for changes (first commit → merge, proxy) | **median 2.4 h, p90 22.2 h** (n = 577) | median 3.0 h, p90 23.9 h |
| 3 | Change failure rate (a Works capability turning Partial, or a revert, per app-code deployment; proxy) | **2% (5 of 201)**: R1.29, R1.48 (1 Dec), R1.6 held (3–5 Dec), R1.75 (5 Dec), R1.60 (7 Dec) | 1% (3 of 238) |
| 4 | Time to restore (failed deployment recovery) | **median 5.9 h** (5 recovered, 0 open) | median 15.9 h, n = 1 (too few to judge) |
| 5 | Deployment rework rate (titles Revert, fix, hotfix, regression or qa bug; proxy) | **6% (37 of 577)** | 6% (37 of 575) |

Second reading of the deploy job (`demo-update.yml` on main, this week): success 385, failure 50, cancelled (replaced by a newer merge) 142. Flow: 38 capabilities newly Works (5.4 a day), 106 of 110 Release 1 capabilities Works.

## Reading it
* **Bands: not checked this run** (the skill's rule: DORA bands come from the newest DORA report, cited with page and date, or are not stated). No band is claimed.
* "Deployment" here is a merge that updates the founder's demo, not a production release: production is not deployed yet (R1.1 Partial). An acquirer should read rows 1 and 2 as delivery speed of the reference build, not production change cadence.
* Rows 2, 3 and 5 are proxies, labelled as the skill requires.
* **The partner team's side is not in this public pack:** the skill keeps it in the private notes folder, shown only as the founder decides (share version).

Title: runtime: SUITE-SHARD-BALANCE — deal CI's parts by fresh suite times (main's range: largest part 63 → 40 min)

Pipeline files only (run-suites.sh, its times file, the new suite-times.mjs, check-flaky.sh): **the founder merges** (pipeline file). No migration, no shared contract.

## What and why
Three suite parts ran past their 50-minute limit on 15 Dec (main part 5, run 49543241838; #6896 part 6; #7017 part 6). `run-suites.sh --shard i/n` already deals units longest first into the lightest part, by `tools/suite-times.tsv`. That file was last refreshed on 21 Nov: it timed 634 suites, and 507 of today's 1130 counted as 30 s each. The heaviest of them landed together: main's part 5 held `check_pl2_golden.ts` (493 s that run) and `check_all_screens_sweep_browser.ts` (473 s), both dealt as 30 s; #7017's part 6 held `check_pl2_golden.ts` (465 s) and `check_ir2a_sample_ribbon_browser.ts` (213 s), also untimed.

This PR:
1. **Refreshes `suite-times.tsv`** from main's own runs: the median of each suite's PASS rows in the parts' summary tables of 12 runs on main (11 green pushes on 15 Dec and the 14 Dec nightly). The committed file (its header says the same): 1141 rows, 1132 measured from 102 part logs; 507 suites that main's 21 Nov file did not time now have a time. The 9 quarantined suites keep their rows (CI's checks skip them): 6 keep main's times (`check_b78_section_names.ts` keeps 1230 s, its hang weight), and 3 (`check_fo3st2_availability_browser.ts`, `check_fo9s_merge_browser.ts`, `check_pf21rs_browser.ts`), which main's file did not time, carry the time the first pass measured from the 14 Dec nightly (24, 12 and 32 s). The first pass read 113 logs, 11 of them the `pr-suites` summary jobs with no table; the fixed tool reads only the parts' logs, and the rows came out identical.
2. **Adds `tools/suite-times.mjs`**, which writes that file from any runs' logs (`--runs <id>,...` through `gh api`, or `--logs <files>`), so the file stays refreshable: `node product/tools/suite-times.mjs --runs <ids> --write`.
3. **`run-suites.sh --list --shard i/n`** prints only part i's units (no caller used the pair before), for the test. The deal itself is unchanged: the same inline awk as main, byte for byte (review round 1, I1: it stays in run-suites.sh, on the founder-merge list).

**Deviation from the ruling, with reason:** the ruling asked to fall back to "today's every-n-th" for a unit with no time. Today's split is not every-n-th: it is already longest-first with 30 s for an untimed unit. This PR keeps that fallback unchanged; the cause was the stale times, not the method.

## Proof: the 24 parts, before and after
Each run's own deal was replayed with today's times file, and it reproduces what CI really did: 957/957 and 1130/1130 units in the same part. Then the same units were dealt with the refreshed file. Every unit counts at the time it took **in that run** (main's part 5 printed no table: its units count from its "starts, N s into this part" lines, and the 9 it never reached count at the refreshed median). These evaluation runs are not among the 12 the refresh read.

**main's range 1b355d62..b3d8c6f5 (run 49543241838, 965 units; the real deal replayed exactly: 957/957 units in the same part).** Suite seconds per part, each unit at the time it took in that run; minutes add the part's set-up (391 s, the median of its parts' job time less their suites).

| Part | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | Largest |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Before (today's file) | 2223 | 1903 | 1891 | 1524 | 3401 | 2066 | 2002 | 2227 | 2243 | 1817 | 1867 | 1429 | 1923 | 1456 | 1583 | 1616 | 1749 | 1768 | 1675 | 2289 | 1631 | 1725 | 1462 | 1668 | **3401 s = 63.2 min** |
| After (refreshed) | 1833 | 1894 | 1864 | 1922 | 1813 | 1843 | 1871 | 1807 | 1912 | 1724 | 1958 | 1843 | 1941 | 1999 | 1856 | 1864 | 1955 | 1948 | 1866 | 1971 | 1837 | 1956 | 1776 | 1885 | **1999 s = 39.8 min** |

Smallest part before 1429 s, after 1724 s. The floor: the mean part is 1881 s = 37.9 min; a deal made with that run's own times peaks at 1881 s = 37.9 min.

**#7017's full set (run 49520924198, 1130 units, full=true; replayed exactly: 1130/1130).** Suite seconds per part, each unit at the time it took in that run; minutes add the part's set-up (388 s, the median of its parts' job time less their suites).

| Part | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | Largest |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Before (today's file) | 2173 | 1856 | 1557 | 2432 | 2491 | 2748 | 1913 | 1419 | 2122 | 2201 | 1796 | 1482 | 1829 | 2265 | 1900 | 2135 | 1864 | 2018 | 1407 | 1835 | 2377 | 1656 | 1645 | 2230 | **2748 s = 52.3 min** |
| After (refreshed) | 2045 | 1976 | 1957 | 2086 | 1830 | 1832 | 1953 | 2074 | 1835 | 1904 | 2012 | 1952 | 2070 | 2050 | 1901 | 1889 | 1932 | 2104 | 1987 | 1897 | 1858 | 2013 | 2164 | 2030 | **2164 s = 42.5 min** |

Smallest part before 1407 s, after 1830 s. The floor: the mean part is 1973 s = 39.3 min; a deal made with that run's own times peaks at 1973 s = 39.4 min.

**Result.** Main's range: largest part 63.2 → **39.8 min** (under 40, by 12 s). #7017's full set: 52.3 → **42.5 min: not under 40**, and no deal can get it there. Its parts average 39.3 min (32.9 min of suites plus 6.5 min of set-up), and a deal made with that run's own times still peaks at 39.4 min. The rest of the gap is run-to-run noise against the medians. With the timeout, the part count and full=true's rules fixed, a full set at 24 parts sits at about 39–43 min. That is inside the 50-minute limit, but not under 40.

## Checks
* `bash product/tools/check-flaky.sh`: 92 passed, 0 failed (exit 0). New 7f: for n = 1, 2 and 24, every unit of the real full set (1130) is in exactly one part; the suites that overran are timed (fail-before: main's file had no row); suite-times.mjs takes the median of the PASS rows, one per part, ignores FAIL rows, replaces an old time, keeps a quarantined suite's row and an unmeasured one's, drops a suite with no file (from a log or from the old file, fed by `SUITE_TIMES_FILE`), and exits 2 with no input. Mutation: a deal that hands a unit to two parts fails n = 2 and n = 24; the old times file fails the "timed" line (84 passed, 5 failed); removing suite-times.mjs's file-exists filter fails the "no file" line (91 passed, 1 failed).
* Other tool checks that call run-suites.sh: check-full-suites-when.sh 24/0, check-risk-suites.sh 12/0, test-spd-2.sh 104/0, check-main-smoke.sh 16/0, check-select-suites.sh 106/0 (all exit 0); `node P/tools/graph.mjs --check` exit 0; explicit any 413, unchanged (`count-any.mjs --against origin/main`).
* Isolated copy (`isolated.sh runtime_shard 4911 start --ttl 60`, stopped in the same command): check-flaky.sh 91 passed, 0 failed; a real two-part run, `run-suites.sh --only "check_engine.ts check_w1_structure.ts check_ir12_claims.ts" --shard i/2`: part 1 ran check_w1_structure.ts, part 2 check_engine.ts and check_ir12_claims.ts; each once, all PASS, both exit 0.
* 7e's fixture now uses quarantined `check_b78_section_names.ts` in place of `check_screen01_api.ts`: the refresh measured `check_dv_backbone_browser.cjs` at 20 s, above screen01_api's 19, and 7e needs a quarantined suite timed above it.
* Done when: the 24 part totals for both inputs, before and after, are in this body (above), with the largest part under 40 minutes: met for main's range, not met for the full set (see Result and Questions); the exactly-once test passes for n = 1, 2, 24 (check-flaky.sh 7f). Stop after 3 tries on the same test.

## Hard limits kept
No change to the 50-minute timeout, the number of parts (24), QUARANTINE, full=true's rules (full-suites-when.py), or any workflow or gate file.

Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, qa/BUGS.md, the 61 open PRs (none touches run-suites.sh, suite-times.tsv or check-flaky.sh) and main's code; none (B190 is the broad CI-minutes row, not this).
Docs read: none (no new library API).
Mutation: a deal handing a unit to two parts fails 7f at n = 2 and 24; the 21 Nov times file fails 7f's "timed" line; dropping suite-times.mjs's file-exists filter fails 7f's "no file" line.
Explainer: CI splits each check into 24 parts by how long each suite takes; the list of times was three weeks old, so the slowest new suites piled into one part. This refreshes the times from main's own runs and adds a tool that does it again.
On the demo: nothing visible (CI only).
Cost: US$0 (reads CI logs; no suite run beyond the checks).

## Review
* Round 1 (fresh reviewer, a61063ea): Changes. I1 (the deal in a new file, off the founder-merge list): fixed, the deal is back inline in run-suites.sh, unchanged from main. I2 (7f did not test a gone suite): fixed, a gone suite from a log and from an old file (SUITE_TIMES_FILE), both asserted dropped; mutation-checked. Nits: the b78 header line is generated only while b78 is quarantined, with its kept time; the job-name pattern is `/^(parts|suites)\b/i` and the usage line says ci.yml's shard jobs are not read; the header has its colon. The times file was regenerated with the fixed tool: rows identical.
* Round 2 (fresh reviewer, whole head c3da7cf6): Approve, 0 Important, 1 Nit: the body's refresh counts predated the regenerated file (113 logs, 1135 measured, 6 kept); restated above from the committed header (102 logs, 1132 measured, 9 kept and why). Pre-existing (no part checks that the n parts together cover every unit): left for a later row.

## Questions
* **Question for the tech lead:** the full set cannot get under 40 min at 24 parts. Its floor is the average part, 39.3 min (6.5 min of that is set-up). Options, all outside this row's limits: (a) accept ~39–43 min against the 50-minute limit for full runs; (b) cut the per-part set-up (~390 s: checkout, database, web build); (c) more parts. My recommendation: (a) now, then (b) as its own row, since set-up is 17% of every part.
* **Question for the tech lead:** the times file is refreshed by hand (`suite-times.mjs --runs ... --write`); a scheduled refresh needs a workflow, outside this row's limits. It went stale in three weeks this time. Recommendation: a later pipeline row for a weekly refresh, or the Lead's watch refreshes it when a part passes 40 minutes.
* **For the Lead to confirm:** the deviation above (keep the 30 s fallback, not every-n-th).

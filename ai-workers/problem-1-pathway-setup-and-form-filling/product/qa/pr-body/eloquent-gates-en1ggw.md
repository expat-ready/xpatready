**qa capability R1.106 after #5556 and #5563 (Lead 46), cloud qa lane, Opus 5.5 medium (P-930). Live AI off, US$0.** Records and one qa check only. No app code.

Duplicate check: fresh fetch at 11:37 IST, origin/main aa8cca580. No open PR names R1.106 or QA-906. #5479 (the earlier R1.106 records) is merged.

## Verdict
**Partial: clauses 1 and 2 confirmed, by screens and underneath, twice. QA-906 is fixed and closed.** Works waits only on a GitHub walk of j_106 on main's head (P-339): no walks run after #5563's merge (22d6d81d0f), main's head 47758945861 included, has a j_106 job.

| Run (fresh isolated copies, main aa8cca580) | Result |
|---|---|
| j_106 | 11/11 ×4 |
| `tests/qa/r1106_screens_walk.ts` | 34/34 ×2 |
| `tests/qa/r1106_answers_walk.ts` | 13/13 ×2 (was 12/14: A3 now holds, and A3b only runs on a stored wrong answer) |
| `tests/qa/r1106_qa906_api_probe.ts` (new) | 6/6 ×2: "abc", 150 and "maried" are refused at `facts.0.value` in words, nothing stored; age alone earns FSW Age, CRS Age stays missing, marital status named |

## Re-walk on main 735c64b6d (Q-106, Lead 50)
After the dequeue (batch #5678, run 47764164459: `check_fo4p2b_prospect_activity_browser.ts` PA6 in shard (16), a screens suite outside this records PR), main was merged in. One conflict: `qa/clauses.tsv`. Main's R1.105 lines (A601) are kept, with this PR's R1.106 lines. j_106 11/11 ×2, screens walk 34/34, answers walk 13/13 on fresh copies. Clauses 1-2 are confirmed at 735c64b6d. Works still waits on a j_106 walk on main's head.

Batch failures covered: 47764164459: shard (16), ci

## Changes
* `product/qa/reports/2026-12-07-capability-R1.106-qa906.md`: the report.
* `product/qa/CAPABILITIES.md` R1.106 row (Partial, Works awaits walks); `product/qa/clauses.tsv` R1.106 lines 1-2 confirmed.
* QA-906 moved from `qa/BUGS.md` to `qa/BUGS-CLOSED.md`.
* `prototype/studio/tests/qa/r1106_qa906_api_probe.ts` (new) and its line in `tests/qa/README.md`.

## Review
Reviewer (diff-only, fresh context): **Approve 16d5a90a3266fd64cf85739da0c5fc56b4259139**. 0 Important, 3 Nits, answered here with no code change:
1. "Every other FSW line is missing" does not require such lines to exist. The step before it requires `fsw.age`, so the grid is present. A tighter filter is a later tidy-up.
2. FSW Age is asserted as a number, not as 12. The 12 in the records is the value the run printed twice, the official FSW points for age 29 (the grid file, cited). Asserting `=== 12` would write an immigration value into a check, which the journeys avoid (P-170).
3. The probe's usage line differs in style from its index line (path root, no `isolated.sh` wrapper). Both say to run it after j_106 on the same copy.

The commit after the approved one adds only this body file (records).

## Question for the tech lead
1. Please run walks with `journeys="j_106"` on main (`gh workflow run walks.yml --ref main -f journeys="j_106"`, or `/run walks j_106` on #5514). A PASS on main's head moves R1.106 to Works with that run id.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKots8VDCWHzGubs35c6

qa: capability R1.106 — Partial, all parts merged, both clauses not on screens (QA-899..QA-902); j_106 11/11 ×4, no walk on main's head

**qa capability R1.106 re-walk for Works (Lead 41), cloud qa lane, Opus 5.5 medium (P-930). Live AI off, US$0.** Records and qa's own checks only. No app code.

Duplicate check: fresh fetch at 21:57 IST, origin/main b8eb29a41. Main moved to 8983bc27e (#5466, records only), merged in at 22:05 IST, and again at the push (main's newest five, records and R1.36 qa). No open PR is an R1.106 re-walk: the 9 open qa or records PRs were read (#5466, #5429, #5420, #5219, #5217, #5176, #5044, #5038, #4987). QA-899 to QA-902 were free: the highest on main is QA-893, the highest in open PRs QA-898.

## Verdict
**Partial.** All four parts are on main (#4993 AS-1x, #5296 AS-1c parts 2-4, #5263 FO-15s, #5303 CS-106c), so the row is scored. Both clauses are **not**, on screens. Underneath, both hold.

| Run (fresh isolated copies) | Result |
|---|---|
| j_106 on qa106a, qa106b, qa106c, qa106d | 11/11 each (the AS-1c lane's 11/11 verified, not copied; W5 is a code grep, Question 2) |
| `tests/qa/r1106_fo15b_probe.ts` on qa106c, qa106d | 12/12 twice. Before the fix it was 8/9 twice: its own FSW-name regex was wrong, the app was not |
| `tests/qa/r1106_screens_walk.ts` (new) on qa106s, qa106t, qa106u | 22/32 twice, then 22/34 with the QA-902 step added |

* **Clause 1, "scores from cited official rules (page, quote, date), each with its parts": not.** The scores come with their parts and all 354 grid nodes are cited. But the panel shows every factor and grid as a data key (QA-899, Major), no score line shows its source, and the rules show no quote (QA-900, Minor).
* **Clause 2, "a missing answer says what is needed": not.** 21 of the 30 missing answers read like `Answer: person.age_years` (QA-901, Major). Both totals read "0" under all-"—" lines (QA-902, Major).
* **P-170 spot-check against canada.ca: refused, not worked around.** WebFetch answered `getaddrinfo ENOTFOUND www.canada.ca`. curl was refused with "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Undermining Oversight]". The sample's stored page, quote and date are in the report.
* **P-339:** walks run 47647902950 has a green j_106 job (146077080623) on cf2845d62, whose app tree is identical to main's head. No walk of j_106 has run on main's head itself.

## Changes
* `product/qa/CAPABILITIES.md`: the R1.106 row only. `product/qa/clauses.tsv`: R1.106's two lines (not, this report, b8eb29a41).
* `product/qa/BUGS.md`: new rows QA-899, QA-900, QA-901, QA-902.
* `product/qa/reports/2026-12-06-capability-R1.106.md`: the report.
* `prototype/studio/tests/qa/r1106_screens_walk.ts` (new; fails today) and `r1106_fo15b_probe.ts` (FSW name, run steps, one lint fix). Both are added to the `tests/qa/README.md` index.

## Lead 41's rulings (relayed by the Founder desk)
* (a) The Lead does the canada.ca spot-check. The report lists the page, section, stored quote and date for FSW age 36 = 11 and CRS age 18 = 90 (with a spouse) / 99 (without).
* (b) j_106 W5 is kept as it is: CS-106c's row still requires both things it asserts (scores stored, "From the lead" shown).
* (c) Works needs a GitHub walks.yml run on main's head; the local passes are evidence only. The row stays Partial in any case, on QA-899 to QA-902.

## Push
The push was refused with 403 from 22:0x to 22:4x IST, while cloud sessions had no working GitHub access. It was pushed after the canary push proved access (22:5x IST). Main was merged in then (one conflict in `tests/qa/README.md`'s index, both sides kept).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKots8VDCWHzGubs35c6

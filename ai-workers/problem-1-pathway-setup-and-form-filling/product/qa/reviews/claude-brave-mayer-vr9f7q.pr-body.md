qa: capability R1.107 — Works on Lead 43's narrowed clause 2 (stored and attached under Documents)

**qa capability R1.107 (records only), started by Founder desk 2 for Lead 43, 00:14 IST 7 Dec.** Main bf5a63b10 (head). Fresh isolated copies, live AI off, US$0. Report: `qa/reports/2026-12-07-capability-R1.107-narrowed.md`.

## Explainer
What changed: R1.107 moves from Partial to **Works**. Its clause 2 now reads "the reviewed client copy is stored and attached under the person's Documents". This follows Lead 43's ruling on [#5494, comment 7462524100](https://github.com/expat-ready/xpatready/pull/5494#issuecomment-7462524100), taken on the founder's never-block order (the founder may overrule). Send by email moves to R1.107-later, after PF-19s.
Why: every named part had merged (AS-2cs #5282 on 6 Dec 22:59 IST). The only gap was Send by email, which the ruling moved out of this row.
What could break: nothing in the app (records and a qa walk only). If the founder overrules, R1.107 goes back to Partial with clause 2 "not".

## What and why
* `qa/CAPABILITIES.md` R1.107: the narrowed Done when, citing the comment. Status Works, tested on bf5a63b10 7 Dec. Evidence: walks run [47685170207](https://github.com/expat-ready/xpatready/actions/runs/47685170207), job 146195040621, j_107 23/23 on main 215294434 (P-339). Main's head bf5a63b10 adds only #5376 (billing emails, j_91), which touches no assessment file.
* `qa/clauses.tsv`: clause 2 re-split by `clauses.py seed`. Both clauses confirmed against the new report. `clauses.py check`: 0 problems.
* `prototype/studio/tests/qa/walk_r1107_five_streams_screens.ts` (qa harness): S4 "Send by email" is now a NOTE that cites the ruling and is no longer scored as a FAIL. The screenshot folder follows `QA_REPORT`.
* Report and run logs in `qa/reports/2026-12-07-capability-R1.107-narrowed{.md,/}`.

## Checks and results (on bf5a63b10)
* `tests/journeys/j_107.ts`: 23/23, run twice, each on a fresh isolated copy.
* qa walk by screens: 32/32 at each of 1440, 1024 and 400 px.
  * Five streams, Qualifies and Does not qualify, each with its cited rule.
  * 6 shares stored and listed under Documents.
  * axe clean, no page error.
* No new bugs. QA-889 (Minor) is still open.

## Questions for the tech lead
None.

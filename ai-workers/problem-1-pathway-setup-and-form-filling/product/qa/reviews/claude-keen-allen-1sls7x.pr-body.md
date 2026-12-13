Title: forms: C4.11 — QA497-LIST-STABLE, Visitor visa's question list is the same on 20 of 20 fresh resets (QA-497)

## What and why
Row **QA497-LIST-STABLE**, for open Major bug QA-497 (Bug · Major, 16 Nov). The bug: the held-conditions suite once built a different Visitor visa question list on the same "Reset to the six" data. It approved and placed 186/155 questions, not 185/154. The list's hash then changed, so the saved AI run no longer matched.

This PR adds a loop step to `tests/check_forms_qa237_qa239_held.ts`:
* `questionList()`: Reset to the six, then Visitor visa's people and forms, then its questions by the people's steps. These are the same steps `needQuestions` runs on the six, and `needQuestions` is then called as before. It returns the planned list and the approved/placed counts.
* `QA497_RUNS=N` runs it N times, each from a fresh reset. One check asserts that every run gives `vv.single-ae2133b8a398` and 185/154. A run that differs is listed with the questions its list adds or drops, read from the two list files.
* The last run feeds the suite's existing checks, which are unchanged.
* The default is 1 run, so the suite in CI takes the same time as before (about 40 s). 20 runs take about 13 min.

**Cause (most likely, not proven):** qa's reproduction ran on main `fd2dee855` (16 Nov 08:39Z). That commit does not contain the C4.11-G5 fix, `9f2d34cdfa` (16 Nov 13:16Z, P-641): "pack 2's setup applies a batch's field maps in its plan's order, never by start time". The fix's own comment in `acceptance/lib/pack2.ts` describes the same kind of failure. Before it, Visitor visa's 7 field maps, started a millisecond apart in one batch, could be applied in either order. When IMM 5257's Schedule 1 went first, it renamed the library's fields and added `person.uci_number`. That is one extra question, which matches 186/155 against 185/154. Every run since the fix gives 185/154: 4 of 4 by the records lane on 13 Dec, and 20 of 20 here. No product code changes.

## Plan
1. Duplicate check, then read the row's task spec.
2. Loop step in the held suite (the only file the row names; `pack2.ts` is touched only if a fix is needed, and none was).
3. 20 runs on an isolated copy, a mutation run, review, then the pack on a fresh isolated copy.

## Done when (from the row), with evidence
> A loop step runs `pack2(…).needQuestions` 20 times from a fresh reset and asserts one hash (`vv.single-ae2133b8a398`) and 185/154 each time. If any run differs, the diff of the two list files names the extra question and the fix makes its accept deterministic (the suite then 20/20). If all 20 agree, the PR says so and qa closes QA-497 on that evidence.

RESULTS_HERE

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md, open PRs (titles, branches, bodies for QA497/QA-497), remote branches, main's code and qa/BUGS.md; none (QA-497 is open in qa/BUGS.md and points to this row).
Docs read: none (no new library API; node:fs and node:path only, already used in pack2.ts).
Cost: US$0, live AI off (saved answers and rules only; the suite asserts the ledger is unchanged).

## Questions
Question for the tech lead: should CI run the loop at 20? My recommendation is no. CI keeps the default of 1 run, so its time does not grow by about 13 min. The loop is there for qa or for a re-check whenever the list changes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotod9Q5wxDkmJLFo44

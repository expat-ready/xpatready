Title: records: SHAPE-GJ7 follow-up (R1.98) — review round 1 fixes: the RQ-07 table conflict named (Q5), GJ7 dates per lane plan (22 Dec needs four lanes; 24 Dec with three)

Records only: an edit to `product/design/shape-gj7-2026-12-13.md`, merged in #6630, plus this body. No app code, no BACKLOG.md edit (P-314), no RULES.md, STATE.md or DECISIONS.md edit. No migration. No shared contract changed. Live AI off, US$0. Item: R1.98 (corporate clients, employers, LMIA). Branch from origin/main 529f51a041.

## Explainer
#6630 merged on claude[bot]'s approval of 463c7e8a65 before this lane's own Opus reviewer finished. That reviewer returned Changes on the same commit, with 3 Important findings. This PR fixes all of them. (1) The file now names a recorded conflict instead of settling it silently. Lead 6's 12 Dec answer on #6546 says CS-98a reuses RQ-07's `case_link`, but CS-98a merged on 9 Dec with its own `corp_case_link`, and AG17-LINK reads that table. The new question Q5 asks which stands, with a recommendation. §5 C dates the other reading. (2) The pass dates are recomputed per lane. Tue 22 Dec needs four lanes, two of them screens; with one screens lane it is Thu 24 Dec. "As shaped", 27 Dec, is a lower bound that needs five or more lanes. (3) Each of the tech lead's changes is recomputed alone through every branch. Q1 alone gives Fri 25 Dec, not 8 days off GJ7. Q3 read as the ZIP gives 25 or 27 Dec, not 24 Dec. The Nits are fixed too: the charter lines (423–427), the CS-98d brief cited for its three parts, and "four lane-days" for 13–16 Dec. 16 Dec stays unreachable.

## Done when
* The reviewer's three Important findings on 463c7e8a65 are each fixed or answered in the file (§2 conflict bullet; §5 A, B, C and "each change alone"; Q1, Q3, Q5): the reviewer approves the head.
* `tools/check-docs.sh` exits 0; `tools/names-check.sh` exits 0 on this title and body; `pr-body-check.py` exits 0.
* Stop after 3 tries on any refused step, then "Question for the tech lead" on the PR.

Mutation: records only, no code to mutate.
Size: one records file, about 40 lines changed.
Docs read: none (no new library API).

Duplicate check: the follow-up of #6630, which merged it; no other open PR touches `design/shape-gj7-2026-12-13.md` (the 21 open PRs read 12 Dec).

## Review rounds
* Round 1 (#6630's head 463c7e8a65): Changes, with 3 Important, 3 Nit and 1 Pre-existing. All are fixed here. The Pre-existing finding (RQ-07's row still says CS-98a's `corp_case_link` is "not built") is put to the Lead in Q5, because builders do not edit BACKLOG.md.

* Round 2 on 69109ac97c: Block, with 1 Important and 1 Nit. I1: §5 C misread RQ-04's size and left out RQ-05's waits on FO-9b and CS-K2. Fixed in the next commit: C is now a lower bound with RQ-04 at S 0.5, CS-K2 named, and a variant where RQ-07 follows RQ-04 directly. The Nit (line 21's "GJ5 and GJ14") is fixed too. Under REVIEW.md §6 the next round needs the Lead's `Lead allows round 3:` line or a fresh reviewer's whole-head review.
* Fresh reviewer, whole head 0e1e3e4a09: Changes, with 2 Important and 2 Nit. I1: two reading (b) dates were off by one day by the file's own counting rule. I2: the reading (b) chain left out RQ-03 and RQ-06, which RQ-07 waits on (data wait and baton). Both are fixed in the next commit: §5 C is now RQ-04 → RQ-03 → RQ-06 → RQ-07 (4.5, plan A holds) or with RQ-05 ahead (23 Dec; 24 Dec at best with CS-K2), and in series 28 or 29 Dec. The Nits are fixed: FO-9b is done, and lane counts now say build lanes plus qa. This is the third review try on §5 C, so under the stop rule (LR-121) the next review waits for the Lead (question below).

## Questions for the tech lead
Question for the tech lead: Q0 to Q5 are in the file's §6, each with a recommendation. The new one is Q5: keep `corp_case_link` for LMIA-file links as built on main (recommended), or let Lead 6's `case_link` answer stand, which owes a move row and puts RQ-04 → RQ-05 → RQ-07 ahead of CS-98e. Stop rule reached on §5 C after 3 review tries (round 1, round 2, fresh reviewer). The head's last change is limited to §5 C, Q5 and two lane-count lines. Please give `Lead allows round 3:` for a diff-only check of 0e1e3e4a09..head, or name another reviewer. Plans A and B and reading (a) were approved as correct by both reviewers. Also a note on the gate: #6630 merged on the bot's approval while this lane's reviewer held Changes on the same commit.

## Hand-over
Nothing is in flight but this PR. Next step (Lead): answer Q0–Q5, copy the approved rows, and start CS-98b (it waits on nothing) and CP9-2 in two lanes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSfkUYpLqhbxb5EVpW

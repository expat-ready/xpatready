Title: runtime: QA1081-FAMILY-READY — after the golden reset the family case reads finished: no form copy out of date, one filing waiting (R1.80, R1.82)

**What and why.** QA-1081 (Conflict · Major, demo rehearsal of 12 Dec, scenes 6, 8, 10): `tools/demo-golden.sh` printed PASS while the family case showed "Readiness: Not ready · 77%" and Forms opened on "Out of date: Facts changed since this copy was made". Cause, found on a fresh isolated copy of main: the configured checkpoint makes a copy of every form on release 1; after the move to release 2 and the new facts, the story's "forms" stage (`api/src/finished-story.ts`) made a new copy of every **PDF** form but skipped the three **Online** IMM 5257 forms. Their only copy stayed the release-1 one, so Forms showed it "Out of date". The story is fixed, not the screen: the "forms" stage now also makes a copy of each Online IMM 5257 from today's confirmed facts ("for checking, not for filing", P-145), as the case officer pressing "Generate a new copy" would.

The readiness half is the story working as designed: three filings are recorded; the fourth (the fourth applicant's Paper IMM 5257, Sample) waits for its validated copy. Validate in Adobe is a person's step on the Mac (P-46, P-171) and is never simulated, so per the row the fourth filing ends "waiting for the validated copy" in plain words (the story's "paper" stage already says "it waits for its validated copy"). Its open lines after the reset: the block "no validated copy read back for today's facts", "Must fix: the representative has not reviewed this filing", "Must fix: IMM 5257 must be signed in pen" (given only on the printed validated copy, B132's order, so it belongs to the validated-copy line) and a by-hand warning (not a Must fix).

**Plan.** (1) Story: copy the Online forms in the "forms" stage. (2) `checkGolden` (`api/src/demo-golden-check.ts`) gains the two reads, made through the product's own routes as the case officer (`GET /runtime/cases/:id/forms` and `/prepare`, the same answers Forms and Ready to file show): (a) `outOfDateCopies`: the newest copy of each applying form (and a locked one if stale) is not out of date; (b) `familyReadiness`: exactly one filing is not submitted, the case header names it, and it has no Must fix other than the representative's review and the validated-copy line. `ok` needs both. (3) `demo-golden.sh` prints two more lines (`forms: …`, `readiness: …`). (4) `tests/check_pl2_golden.ts` gains a pass and a fail step for each read.

**Done when** (the row's own column, word for word): `checkGolden` (`api/src/demo-golden-check.ts:77`) gains two reads and `tests/check_pl2_golden.ts` a pass and a fail step for each: (1) no form copy of the family case is "Out of date" after the reset; (2) the case's readiness names only the fourth filing, with no "Must fix" other than the representative's review (or the validated-copy line above). Both steps FAIL on main 96c929c9b (the rehearsal's screenshots 06, 08, 10). `demo-golden.sh` on a fresh isolated copy exits 0 twice; `tests/qa/check_demo_rehearsal_20261212.ts` scenes 6, 8, 10 pass on the script's first words ("read back equal", "Ready to file").

Stop after 3 tries.

**Checks and results** (live AI off, US$0):
- In progress: `tests/check_pl2_golden.ts` on a fresh isolated copy from this branch (results follow in the next push).

Mutation: finished-story.ts without the new Online copy loop -> tests/check_pl2_golden.ts fails "QA-1081 pass: no form copy of the family case is Out of date" (the IMM 5257 of the three Online applicants) and the golden command exits 1, as on main.

**Before and after:** before, Forms › IMM 5257 for each Online applicant showed "Out of date" (newest copy from release 1). After, each shows "Generated" from today's facts; the earlier release-1 copy stays under "Earlier copies".

**On the demo:** after `bash studio/tools/demo-golden.sh` on :4400, open the family case › Forms: no "Out of date"; Ready to file: three filings recorded, the fourth applicant's filing waiting for its validated copy and the representative.

**Cost:** US$0. **Context share:** about 30% of this session.

**Risk:** low. Demo story only; one more copy per Online form (no filing, no lock); the golden check is stricter (it can now fail where it passed).

**How to revert:** revert this PR.

**Explainer**
What changed: the demo's finished story now also refreshes the copy of each Online visitor-visa form after the rules move, and the golden reset checks that no form reads out of date and that only the one waiting filing is open.
Why: the reset said PASS while the case looked unfinished on screen.
What could break: nothing outside the demo story; the golden reset now fails if the family case does not read finished.

Docs read: none (no new library API)

Card unchanged: no entry point, table or invariant of `MODULE.demo.md` changes; `tests/check_pl2_golden.ts` is already PL-2's suite.

Duplicate check: searched BACKLOG*.md (only this row; PL-2, IR-2, SE-3 named in the row and none fixes it), open PRs (34 open; none names QA1081, QA-1081, golden, finished story or rehearsal), remote branches (none for this row), `qa/BUGS.md` (QA-1081 itself); none.

**Questions for the tech lead** (each with a recommendation):
1. The rehearsal scenes 8 and 10 say "after the move to Release 7, the forms marked out of date (QA-1081)" and "'Not ready · 77%' with the filing waiting for the representative". The script (`product/design/demo-script-2026-12.md`) is not in this row's Touch list. Recommendation: the Lead re-words scene 8 to "each form's newest copy made from today's facts" and scene 10 to "the fourth filing waits for its validated copy (Validate in Adobe, a person's step) and the representative" in a records PR.
2. "Must fix: IMM 5257 must be signed in pen" is counted as part of the validated-copy line (the pen signature is given on the printed validated copy). Recommendation: accept; say if you read the row more strictly.

Title: runtime: QA1081-FAMILY-READY — after the golden reset the family case reads finished: no form copy out of date, one filing waiting (R1.80, R1.82)

**What and why.** QA-1081 (Conflict · Major, demo rehearsal of 12 Dec, scenes 6, 8, 10): `tools/demo-golden.sh` printed PASS while the family case showed "Readiness: Not ready · 77%" and Forms opened on "Out of date: Facts changed since this copy was made". Cause, found on a fresh isolated copy of main: the configured checkpoint makes a copy of every form on release 1; after the move to release 2 and the new facts, the story's "forms" stage (`api/src/finished-story.ts`) made a new copy of every **PDF** form but skipped the three **Online** IMM 5257 forms. Their only copy stayed the release-1 one, so Forms showed it "Out of date". The story is fixed, not the screen: the "forms" stage now also makes a copy of each Online IMM 5257 from today's confirmed facts ("for checking, not for filing", P-145), as the case officer pressing "Generate a new copy" would.

The readiness half is the story working as designed: three filings are recorded; the fourth (the fourth applicant's Paper IMM 5257, Sample) waits for its validated copy. Validate in Adobe is a person's step on the Mac (P-46, P-171) and is never simulated, so per the row the fourth filing ends "waiting for the validated copy" in plain words (the story's "paper" stage already says "it waits for its validated copy"). Its open lines after the reset: the block "no validated copy read back for today's facts", "Must fix: the representative has not reviewed this filing", "Must fix: IMM 5257 must be signed in pen" (given only on the printed validated copy, B132's order, so it belongs to the validated-copy line) and a by-hand warning (not a Must fix).

**Plan.** (1) Story: copy the Online forms in the "forms" stage. (2) `checkGolden` (`api/src/demo-golden-check.ts`) gains the two reads, made through the product's own routes as the case officer (`GET /runtime/cases/:id/forms` and `/prepare`, the same answers Forms and Ready to file show): (a) `outOfDateCopies`: the newest copy of each applying form (and a locked one if stale) is not out of date; (b) `familyReadiness`: exactly one filing is not submitted, the case header names it, and it has no Must fix other than the representative's review and the validated-copy line. `ok` needs both. (3) `demo-golden.sh` prints two more lines (`forms: …`, `readiness: …`). (4) `tests/check_pl2_golden.ts` gains a pass and a fail step for each read.

**Done when** (the row's own column, word for word): `checkGolden` (`api/src/demo-golden-check.ts:77`) gains two reads and `tests/check_pl2_golden.ts` a pass and a fail step for each: (1) no form copy of the family case is "Out of date" after the reset; (2) the case's readiness names only the fourth filing, with no "Must fix" other than the representative's review (or the validated-copy line above). Both steps FAIL on main 96c929c9b (the rehearsal's screenshots 06, 08, 10). `demo-golden.sh` on a fresh isolated copy exits 0 twice; `tests/qa/check_demo_rehearsal_20261212.ts` scenes 6, 8, 10 pass on the script's first words ("read back equal", "Ready to file").

Stop after 3 tries.

**Checks and results** (live AI off, US$0):
Each on a fresh isolated copy built from this branch (started and stopped in the same command), at 5e1f3d8980 unless named:
- `tests/check_pl2_golden.ts 4431`: **31 passed, 0 failed**, exit 0 (at 75bb47b6d5; 10 new QA-1081 steps: 4 pass, 6 fail twins). `demo-golden.sh` ran twice in it, **exit 0 both times**; its output now reads `forms: no copy out of date` and `readiness: open: <the fourth filing>; waits for the validated copy and the representative's review`.
- Re-run at 84dc60d541 after review round 1: `tests/check_pl2_golden.ts 4431` **32 passed, 0 failed**, exit 0. (At 8089b90bb4 it was 31/1: the thin-case twin, made explicit for review Nit 3, showed that it had read the thin case of the load before `demo-golden.sh` reset it, so both routes answered 404 and the twin had passed on "could not be read". Fixed in 84dc60d541: it reads the thin case of the reset it checks and asserts both routes answered; try 2 of 3 on that step.)
- Mutation run (the new Online copy loop removed): `demo-golden.sh` prints `forms: out of date: IMM 5257 for <the three Online applicants>` and `FAIL`, **exit 1**: the step fails as on main 96c929c9b.
- `tests/check_c102_copy_values.ts`: 19 passed, 0 failed, exit 0 (its setup line now also accepts the Online IMM 5257's copies for checking; their choice values are read like the rest).
- `tests/check_c102_finished_story_refusals.ts`: 20 passed, 0 failed, exit 0.
- `tests/check_m4_demo_smoke.ts`: 13/13, exit 0.
- `tests/check_ir2d_finished_story_browser.ts`: 11 passed, 0 failed, exit 0.
- `tests/qa/check_demo_rehearsal_20261212.ts rt_reh 4435` (1440 x 900, its own fresh copy, reset by `demo-golden.sh`): **12 of 12 scenes PASS**, exit 0 (no video: this container lacks Playwright's ffmpeg; screenshots kept on this copy). Scene 8's screenshot: each Online IMM 5257 shows "Generated · Copy of 13 Dec" (release 1's copy under "Earlier copies (1)"); scene 6: "Readiness: Not ready · 77% (lowest: the fourth filing)", "3 submitted · 1 not ready".
- `bash product/tools/run-suites.sh --changed origin/main..HEAD` selects ALL (1063 suites: `finished-story.ts` is shared), so per `/next` §4 only the suites of the touched files were run, above; the PR's GitHub check runs the rest.
- `node product/tools/graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0). `count-any.mjs --against origin/main`: 413, the same as the base.

Done when, line by line: (1) out-of-date read with its pass and fail steps: PASS, and it FAILS on main's story (the mutation run above); (2) readiness read with its pass and fail steps: PASS, but it does **not** FAIL on main's story: on main the case already had one open filing waiting for the validated copy and the representative (the rehearsal report's scene 10), so the row's "Both steps FAIL on main" holds for (1) only. By design, not a fault: the readiness half of QA-1081 was the story working as the row allows ("or the validated-copy line above"); see Question 3. `demo-golden.sh` exits 0 twice: PASS; rehearsal scenes 6, 8, 10: PASS (the capture's own verdict; the script's words are Question 1). **PASS 4 / FAIL 0 / not met by design 1 (step (2) failing on main).**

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
3. Done when says both new steps FAIL on main 96c929c9b; step (2) passes on main, because main's story already leaves one filing open waiting only for the validated copy and the representative (review round 1, Important 1). Recommendation: accept step (2) as a guard that keeps it so (its unit fail twins prove it fails on any other Must fix, a second open filing, or a signature line other than "signed in pen").

**Review round 1** (`qa/reviews/claude-runtime-qa1081-family-ready.review.md`, on 72c774bce6): Changes.
- Important 1 (the body claimed step (2) fails on main): fixed in the body above (Done when line by line, Question 3).
- Nit 2 (the exemption also covered a "how it is signed is not set" line): fixed; only a `missing_signature` line that says "signed in pen" on the unvalidated barcode item is excused, with a new fail twin.
- Nit 3 (the thin-case twin did not say why): fixed in 84dc60d541; it reads the thin case the reset just loaded and asserts both routes answered and named its Must fix lines (the thin case has one filing, so the first fix's "more than one filing open" was wrong).
- The reviewer's questions (earlier copies under the fold; the Forms "Out of date (n)" banner of submitted filings; the script's words) are for the tech lead; the first is the same reading as this PR (Forms' newest and locked copies, P-65 keeps earlier ones as they were).

**Fresh reviewer (whole head, a1554dee24): Approve**, 0 Important, 3 Nits listed here as follow-ups (WAY-OF-WORKING step 4; none changes what the golden copy does today):
- N1: `tests/check_c102_copy_values.ts:118` setup could also require `onRelease.some((c) => c.channel === "PDF_UPLOAD")`.
- N2: `demo-golden-check.ts:87` could excuse the representative-review line only when `owes === "representative"` (the "representative left the firm" line is staff's; the story never raises it).
- N3: `demo-golden.sh` prints a Must fix with the server's "CRITICAL: " prefix on FAIL; strip it for plain words.
Recommendation: one small follow-up PR for the three, after this merges.

**After Ready: pr-suites part 20** failed `check_qa391_kept_forms_browser.cjs` step QA-391b (it relied on the story leaving the Online IMM 5257 copies out of date, the bug this PR fixes). Fixed in 3341f559b0, test only: the test makes its own out-of-date "Copy, not for filing" through the product's routes (the open filing's Paper IMM 5257 filed Online with a reason, then the client changes one of that person's text answers). Fresh isolated copy: 25 PASS, exit 0 (builder and reviewer each ran it). Fresh reviewer: Approve 3341f559b0, 0 Important, 1 Nit (name the changed fact in the step's failure detail; follow-up with the three above).

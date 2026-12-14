# PR #6905 (qa milestone M3-UI scorecard): steps for the Lead (P-911)

1. No label needed (Lead 7, 13 Dec): the PR stays ready.
2. Replace the PR body with `qa/pr-body/nice-turing-lcld4e.md` on the branch. It now has the counts line (scored 20, counting 18, of 28), the QA1160-STEP-FRAME row and your answers. Lanes cannot PATCH a PR body (P-911), so the same counts line is also in a PR comment.
3. **Add the fix row QA1160-STEP-FRAME to `BACKLOG.md`** (your ask on #6905), under "SEC-2c and the P-1012 fix rows", right after PL16C1-FIELD-ERROR. The qa copy may not edit BACKLOG.md (P-314, P-521, P-387: the Stop check refused it), so the row is here, ready to paste:

| QA1160-STEP-FRAME | screens (shared step frame, ADOPT-28; Item: R1.29 duplicates and merge, R1.35 import) | **A double-click on Next in a step frame moves one step and never closes the dialog (QA-1160, UX · Minor; Lead 7, 13 Dec, on #6905).** Today, as the Owner on Sales › People to merge › Merge…, a double-click on Next reaches step 2, which is shorter, so the second click lands on the backdrop and the dialog closes. Nothing is merged, but step 1's keep/drop choices are lost and Merge… reopens at step 1. Fix it once in `web/src/components/ui/step-frame.tsx`: Next ignores a second press while the step changes, or the dialog keeps its footer in place, so the import flow gets the same fix. | The QA-1160 line of `studio/tests/qa/check_qa1160_qa1164_m3_ui.cjs` passes on an isolated copy (it FAILS on main e57e8e959: 0 dialogs after the double-click); `check_adopt28_step_frame_browser.ts`, `check_fo9s_merge_browser.ts` and `check_pf10s_import_browser.ts` pass unchanged; a single Next still moves one step; axe 0 violations on each step at 1440, 1024 and 375. Stop after 3 tries. | QA-1160 · #6905 `qa/ui-proven-2026-12-13-m3.md` §ADOPT-28 · Dup: ADOPT-28 (merged #6816; the frame), none for the double click · Touch: `components/ui/step-frame.tsx` (maybe `duplicates/merge-dialog.tsx`), a test · Waits on: nothing · Size S |


4. **Reviewer (fresh, Opus, P-303) on 07e9b4f102:** no Blocker, no Major. Post this line, alone, on #6905:

Reviewer: Approve 07e9b4f102dbf525bef7d9f2a2daeea3d687f4b8

   Minors, left as they are so the approved content does not change (this commit adds only these lines to this file; P-277: a re-review reads only this diff):
   * `qa/ui-proven-2026-12-13-m3.md` §ADOPT-28 says the pair was "found by the app itself as a duplicate". `walks.cjs` seeds the `fo_dup_review` row by SQL, so it should say "a seeded Sample pair".
   * The output of `check_qa1160_qa1164_m3_ui.cjs` (6 lines, 6 FAIL on e57e8e959) is quoted in the PR but not stored as a log; rerun it to see it.
   * The QA-1164 line's crumb selector falls back to `main nav`, which could match another nav.
   * STATE's 28 holds PL-22a as one row (K4 and K5), so "scored 20" counts 19 distinct rows of the 28. "Counting 18" is unaffected.

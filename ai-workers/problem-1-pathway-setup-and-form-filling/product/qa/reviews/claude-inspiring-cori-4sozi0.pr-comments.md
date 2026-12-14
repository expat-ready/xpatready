<!-- IRCC-FACTS-168-324 (branch claude/inspiring-cori-4sozi0): lines for the qa PR opener, the Lead or the Founder desk to post, each as its own PR comment, in this order. -->

1. Review rounds (full history in the PR body's "## Reviews"):
   * Round 1 on 668685d68c (Opus reviewer): Changes, with 3 Important, 2 Nit and 1 Pre-existing. Report: product/qa/reviews/claude-inspiring-cori-4sozi0.review.md.
   * Round 2, diff only 668685d68c..edbef48432 (Opus reviewer): **Approve**, with 0 Important and 2 Nit. Its text is below.
     * Nit 1: the release-move "Enter it in …" wiring has no effectsOf step with place.
     * Nit 2: case-prepare.ts:629 should read the place from prev.snapshot.
     * Both are left open. Fixing them would move the head and need a round 3 (Lead allows round 3:). Recommendation: fold both into a small follow-up row.
   * The commit after edbef48432 stages only this file and claude-inspiring-cori-4sozi0.approve. Check that `git diff edbef48432f0522bb986d510c30bbe3634e26e6f..<PR head> --stat` shows only those two files, then post:

Reviewer: Approve edbef48432f0522bb986d510c30bbe3634e26e6f

2. Then ready, and the label `review: approved`. No breaker: there is no money, schema or permissions path.

3. Question for the tech lead: re-check after the merge. Close QA-168 and QA-324 in qa/BUGS.md at merge. The questions in the PR body cover the APR Portal's official name and sample-rules.json's "another adult" reading.

---
## Round 2 (diff 668685d68c..edbef48432)

Head reviewed: edbef48432f0522bb986d510c30bbe3634e26e6f. I read only `git diff 668685d68c..edbef48432`: commit de4b561238 has the code, and edbef48432 changes only the PR body. Reviewer: Claude (Opus). I did not change the code or the git state. Live AI was off and the cost was US$0. I used isolated copies only (:4478 for the head, :4479 for main's code), never :4400.

**0 Important, 2 Nit, 0 Pre-existing** (round 1's Pre-existing 1 still stands; I do not repeat it here)

### Round 1 findings
* **Important 1: fixed, at the root cause.**
  * `contracts/forms.ts:49` adds `placeOf`, built on `accountSubject`. `channelMeans` (`:52-53`) replaces both "the IRCC account" forms in `CHANNEL_MEANS`.
  * The dialog uses them at `web/src/runtime/item-channels.tsx:160`, with the case's pinned `portal`.
  * The engine takes `labels.place` (`engine/runtime/release-update.ts:165,267`). Callers:
    * `api/src/release-update.ts:102` (preview) takes it from the target release.
    * `api/src/release-update.ts:118` (last move) takes it from the current release.
    * `api/src/case-prepare.ts:625,629` take it from the pinned release.
  * Paper or no account still gives "the IRCC account".
  * R3-3 opens the dialog at 1440 px, and R2-2 and R2-3 cover the words.
* **Important 2: fixed.** `tests/check_ircc_facts_168_324.ts:103-109` waits for the row, with no fallback that passes, then waits for its words. On main, R3-2 now FAILS (below).
* **Important 3: fixed.** R2-4 (`:83-88`) generates the IMM 5257 copy, POSTs its lock and asserts a 409 with "Type the answers into the APR Portal from the answer sheet." It FAILS on main.
* **Nit 1 (duplicated logic): fixed.** `fill-case.ts:465` and `case-prepare.ts:58` use `placeOf`.
* **Nit 2 (weakened assertion): fixed.** C6.4-8e and 8e2 (`C6.4.test.ts:77`) and R1-3 run with the child travelling alone. At the head, R1-3 shows the adoption papers and no custody line.

### Runs
* **Head :4478:** `check_ircc_facts_168_324.ts` 12/12, exit 0. `check_c95_release_update.ts` 34/34 (pure, `--tsconfig api/tsconfig.json`).
* **Main's code, b98370b0e5:** I unpacked it with `git archive` into the scratchpad, so the shared clone was untouched. It ran on :4479 with the head's check file. Main has no `placeOf` or `channelMeans`, so the unmodified check fails at import. To see each step, I defined both helpers inside the scratch copy of the test.
  * Result: 5/12.
  * These FAIL: R1-1, R2-1, R2-2, R2-4, R3-1, R3-2 and R3-3, exactly the PR body's list.
  * R2-3 passed only because of the shim; without it, the import fails on main.

### New findings (in this diff)
**Nit 1: the "Enter it in …" line and the place passed by the callers have no test that fails if they are reverted.**
* Where:
  * `engine/runtime/release-update.ts:165` (`effectsOf`, "Enter it in … from the answer sheet").
  * `api/src/release-update.ts:102,118`, `api/src/case-prepare.ts:625,629`.
* Bug class: wiring untested.
* Evidence:
  * R2-2 calls `draftNote` with `place` given by hand, so it would still pass if all four callers dropped `place`.
  * `check_c95_release_update.ts:64,117` call `effectsOf` with no `place`.
  * The PR body says the release-move notes "now read 'Enter it in the APR Portal…'".
* Why a Nit and not Important: by reading, the code is right at all four sites. Round 1 asked for a test only for the dialog, and R3-3 is that test. The engine's "typed into" half is proven by R2-2.
* Fix (optional): in `check_c95_release_update.ts`, add an `effectsOf(..., { to, place: placeOf("APR_PORTAL") })` step for the Online "filed another way" line. Or add an API step that moves an APR Portal case and reads the note.

**Nit 2: the "entered before the move" note names the place by the new release.**
* Where: `api/src/case-prepare.ts:629`.
* Bug class: wrong snapshot read.
* Evidence: those sections were entered before the move, under `prev`, but the place is read from `relSnap`, the release the case is on now. Only a move that also changed the combination's account would show it.
* Fix: `onlinePlace(releasedAccount(prev.snapshot))`.

### Questions (left-out work, P-582)
* None new. The PR body now carries round 1's question about a child travelling with another adult, as a question for the tech lead.

### Journey test (reviewer role, re-scored for the diff)
* I did not walk the journey by hand again. R3-1 to R3-3 ran the browser steps at 1440 px on :4478, and R2-4 ran the lock refusal through the API.
* Plain words goes to 1: the dialog, the sheet and the Online line now give one name.
* Error recovery stays ½: the lock refusal is proven through the API, but no one walked it on a screen.
* Visual quality stays ½.
* **Journey score: 9/10** (pass, no 0). A real screen reader and an unaided user walk stay with the founder (D17/D20).

**Round 2 verdict: Approve.** Every round 1 Important is fixed and proven by a check that fails on main, and the two Nits do not block.

Reviewer: Approve edbef48432f0522bb986d510c30bbe3634e26e6f

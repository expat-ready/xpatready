# PR comments for branch claude/busy-maxwell-91l9xj (PL-16-RELAND, PR #6041)

The gate reads only `claude-busy-maxwell-91l9xj.approve` (one line, naming the code head 9c226e7fa363071c53f5042fb0d99d3a37c7fcea; this staging-only commit is its child). This file is the reviewer's prose for people.

Fresh reviewer 2 (Opus, whole head 1f60321689, `screens/PL-16-client-words/review-reland-2.md`): round 1 Changes, 1 Important (I1), 1 Nit (N1), 1 Pre-existing (P1). I1 and N1 fixed in 9c226e7fa363071c53f5042fb0d99d3a37c7fcea. Round 2, on the diff 1f60321689..9c226e7fa3, is below, as the reviewer wrote it:


## Round 2 (diff only, P-277): `git diff 1f60321689..9c226e7fa3`

**0 Important, 0 Nit, 1 Pre-existing** (P1 unchanged, now on the PR's follow-up-row question).

* **I1: fixed, at the root cause.** `acceptance/lib/m3.ts:154`: `sample()` calls `picked()` only when `Object.hasOwn(COUNTRY_LIST_OF, q.fact)`, so only citizenship, birth country and passport issuer. Every other pick list keeps `options[0].key`, as on main. The new test (`tests/check_pl16_client_words.ts:86-89`) fails without the fix: the old `value_type === "country"` guard gives "India" for the `[Canada]` list. It also keeps citizenship at India, so Afghanistan cannot come back. Checked on my own copy `rv2b_pl16` on :4448, stopped afterwards:
  * `check_pl16_client_words.ts`: 59/59, exit 0, including the new line ("… gives "Canada"").
  * `GATE_B_DATA=checkpoint acceptance/C9.2.test.ts`: 19/19.
  * A new `wp.lmia_inside` case filled with `m3.fillEverything`: residence `"Canada"`, no problems. IMM 5710 no longer shows "needs a fix" for the residence. `fillEverything` still returns false on that bare case, for a reason this PR does not touch: the employer's name and address wait on the employer link (C9.2 makes that link first). Main behaves the same.
* **N1: fixed.** The PR body's explainer now says only the three `COUNTRY_LIST_OF` facts are picked, and every other list keeps its first entry, as on main.
* **P1:** named in the PR's follow-up-row question. Not for this PR.
* Nothing new in the diff. The m3.ts → client-words.ts → country-lists.ts import is pure data, with no cycle back to m3. The records files in the diff are skipped (REVIEW.md §2).

Reviewer: Approve 9c226e7fa363071c53f5042fb0d99d3a37c7fcea

Earlier (superseded): fresh reviewer 1 approved 4dc4b10 (`screens/PL-16-client-words/review-reland.md`).

Question for the tech lead (from both fresh reviews): five suites keep their own copy of `sample` with `options[0]`, so they now put Afghanistan on country facts: `runtime/check_runtime_r1d.ts:170`, `runtime/check_runtime_r1c.cjs:406`, `qa/check_qa_golden_2.cjs:186`, `qa/check_qa_r1d_walk.cjs:32`, `runtime/check_case_engine.ts:162`; and `api/src/finished-story.ts:140` ("Load the finished story") answers an unanswered pick list with its first entry (P1). None checks for India, so all pass. Recommendation: one small follow-up row pointing them at the Sample family's country (`acceptance/lib/m3.ts` `picked()`), rather than widening this PR.

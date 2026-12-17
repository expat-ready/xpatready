# Review round 5: PR #6891 (CP1-ACTIVITY), diff-only 65d4a32909..0ee3e0311d

0 Important, 0 Nit, 0 Pre-existing

Scope: only `git diff 65d4a32909 0ee3e0311d` (REVIEW.md round rule, P-277 diff-only rounds / P-293 a push after Approve is a counted round). The diff touches the test file `tests/check_pff4_file_type.ts` (4 lines) and the PR records: `pr-body.md`, `pr-comments.md`, and `review-r4.md` added. No production code changed (`git diff --stat` on non-test `.ts`/`.tsx` is empty).

## Checks

* **eslint:** `npx eslint tests/check_pff4_file_type.ts api/src/platform/files/file-type.ts` returns exit 0. The `no-control-regex` finding at the old `check_pff4_file_type.ts:207` is gone, and eslint reports nothing else.
* **Suite:** `npx tsx tests/check_pff4_file_type.ts` gives 83 passed, 0 failed, exit 0.
* **The equivalence check still means something:**
  * None of the 10 edge names holds a character in U+0000-U+001F or U+007F. The old reference copy without the control-character step gives the same result on every edge name as the full old pattern, so the dropped step does nothing here.
  * The comparison still tells correct code from broken code. A dots-only trailing drop would differ on 5 of the 10 names.
  * The tab became U+2003 (em space). It still matches `\s`, so that name still checks that trailing Unicode whitespace is dropped after a dot. It no longer checks how a tab is handled. That matches the old pattern, because tabs were removed before that step. The long tabs case in `longNames` keeps the regression check.
  * A scratch script checked the same names against the exported `cleanBase`.
* **Round 4 Nit (test comment at `check_pff4_file_type.ts:197`) is fixed.** The comment now names only spaces as the slow case, and calls the tabs case a regression check because `cleanBase` removes control characters first. That is accurate.
* **PR body:**
  * The round 4 line is accurate: Approve 65d4a32909, 0 Important, 1 Nit, 65,536 single characters plus 300,000 random strings, and 82/1 when the `correctedName` check fails alone.
  * The `gates` line is accurate: the failure was eslint `no-control-regex` in the test only, the control-character step was dropped from the copy, tab became U+2003, the Nit was fixed, eslint exits 0, and the suite is 83/0. All of this matches what I ran.
* **pr-comments.md:** the added `Reviewer: Approve 65d4a32909…` line matches round 4.

## Findings

None.

**Verdict: Approve**

Reviewer: Approve 0ee3e0311d1ff03e10e5246f50d46591fd32355c

# IR-15: review of the second merge commit ee6a0fd544 (PR #5775)

Diff-only review of the merge of origin/main (8b73ef8e38) into the branch (5246325321), under root `REVIEW.md` §6 ("a push
after Approve gets a diff-only review of that push"). The last approved code head is b8a48916f8 (`review-merge.md`), and
5246325321 changed only review and records files. This review looks only at what the merge decides. It does not reopen
code that was already approved.

**0 Important, 0 Nit, 0 Pre-existing**

## 1. The merge brings in no extra change
* `git diff --name-only ee6a0fd544^2 ee6a0fd544` lists the 65 files of `git diff --name-only b8a48916f8^2 b8a48916f8`, plus
  `screens/IR-15/review-merge.md`, which 5246325321 added. I compared the `+`/`-` lines of the two full diffs against
  main. They differ only in three records files: the PR body, the PR comments and the new `review-merge.md`. Every code
  and test line that IR-15 changes is the same as at b8a48916f8.
* Git auto-merged two files that both sides changed, and both read correctly:
  * `tests/journeys/j_50.ts`: main's change (b8a48916f8^2..ee6a0fd544^2) is `{ name: "Sign in", exact: true }` in
    `signIn` (line 92). This is needed because the new passkey sign-in page adds a second "Sign in…" button. IR-15's change
    is still present: the `autoConfirm` import (line 43) and `await autoConfirm(p, false)` in `newPage` (line 87), right
    after the native `p.on("dialog", …)`.
  * `tests/qa/check_qa_r13_two_firm_walk.ts`: main's `exact: true` sign-in click (line 45) and IR-15's import (line 16)
    plus `await autoConfirm(p, true)` (line 42) are both there. They sit on neighbouring lines and do not overlap.
* There was no conflict, and the merge made no hand edits.

## 2. Nothing main brought in breaks IR-15
* `git grep -l 'window\.confirm(' ee6a0fd544 -- studio/web/src` lists only `components/workspace.tsx`,
  `modules/platform/saas/address-panel.tsx` and `modules/system/template-page.tsx`, the three files IR-15 skipped. The
  IR-15 check's step S agrees.
* Main's test changes since the last merge (`git diff b8a48916f8^2 ee6a0fd544^2 --name-only -- '*tests*'`, 87 files) add
  no native-dialog handler. No added line matches `"dialog"`/`'dialog'` except two `getByRole("dialog", …)` locators. Those
  find the app's own dialogs ("Confirm it's you" in `check_pf4bp_passkey_page_browser.ts`, and "Assess"). No added line
  calls `confirm(` or mentions "Discard". Most of the other test changes are the same one-line `exact: true` sign-in fix.
  So no new browser check from main answers a native dialog on a panel IR-15 converted.

## 3. Main's web changes do not meet IR-15's logic
* Main changed 8 web files: `account-page.tsx`, `passkey.ts`, `password-sign-in.tsx`, `staff/step-up.tsx`,
  `demo-finished-story.tsx` (wording only), the new `front-office/whatsapp/contract.ts` (zod types; its `Panel` is a
  schema name, not the UI component), and two MODULE.rows files. None of them touches `controls.tsx`, `confirm-dialog.tsx`
  or `main.tsx`.
* `step-up.tsx` only adds an `after` prop to `ConfirmItsYou`. It still calls `Dialog` with no `guard`, so IR-15's `change`
  closes it at once (the `!(guard && touched.current)` branch), as before. The new passkey page uses `ConfirmItsYou`, and
  main added no `confirmClose` or `guard`. IR-15 widened `confirmClose` to `boolean | Promise<boolean>`, which stays
  compatible with any caller main might add.

## Runs (isolated copy rev_ir15n on :4786, never :4400; AI_LIVE=off, US$0; stopped afterwards, worktree clean)
* Web `npx tsc --noEmit` at ee6a0fd544: **exit 0**.
* `tests/check_ir15_confirm_dialog_browser.ts 4786 xr_studio_rev_ir15n`: **15/15 passed, exit 0**.
* `tests/qa/check_qa_r13_two_firm_walk.ts rev_ir15n 4786` (an auto-merged file; CHROMIUM_PATH set to the installed
  headless shell): **32 passed, 1 failed**. Sign-in with `exact: true` and the `autoConfirm` hook ran without a hang. The
  single FAIL is W4 "A's case row is refused at the database" (`caseRead` 1). This is the same known database row-wall
  gap (QA-897, waiting on CS-W4 part 3) recorded in `review-merge.md`. It is not IR-15's and not this merge's.
* `journeys/j_50.ts` was not run: it writes screenshots into `product/screens/J-50/`, and this review may write only its
  own file. Its merged lines are checked by reading them (§1), and tsc covers the import.

## Journey score
No new journey for this round. The merge changes no screen behaviour beyond the approved head, so the score in
`journey-test-reviewer-2026-12-07.md` still applies.

Verdict: Approve ee6a0fd5443366e00a3c106a531e0ad8dcb318d8

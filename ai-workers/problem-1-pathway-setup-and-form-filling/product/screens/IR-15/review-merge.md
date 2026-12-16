# IR-15 — review of the merge commit b8a48916f8 (PR #5775)

Diff-only review of the merge of origin/main (ba9befcf53) into the branch (11b3b23a91), under root `REVIEW.md` §6
("a push after Approve gets a diff-only review of that push"). The code was approved at 222d0405e8; 222d0405e8..11b3b23a91
changed records only. This review looks only at what the merge decides. It does not reopen code that was already approved.

**0 Important, 0 Nit, 0 Pre-existing**

## 1. The conflict resolution (main.tsx)
* `git show --remerge-diff b8a48916f8`: the only conflict is `studio/web/src/main.tsx`, in two places (the import lines
  and the render line). The resolution keeps both sides line for line: IR-15's `ConfirmHost` import and IR-2a's
  `SampleRibbon` import, and `<ToastProvider><MaintenanceGate><SampleRibbon /><App /></MaintenanceGate><ConfirmHost /></ToastProvider>`.
  It drops nothing and invents nothing.
* `git diff b8a48916f8^2 b8a48916f8 -- main.tsx` (against main): +1 import, and the render line gains `<ConfirmHost />`
  as a sibling of `MaintenanceGate` inside `ToastProvider`. This is the same placement IR-15 had before the merge, so the
  approved design stays the same. `SampleRibbon` stays where IR-2a put it.
* Web `tsc --noEmit` at b8a48916f8: exit 0.

## 2. The merge brings in no extra change
* `git diff --name-only b8a48916f8^2 b8a48916f8` lists the same 65 files as `git diff --name-only b8a48916f8^2...b8a48916f8^1`
  (IR-15's own changes against the merge base).
* I compared the changed lines in each file between the two diffs. Every file matches except `main.tsx`, and main.tsx
  differs only by the resolution above. `tests/qa/check_qa_r13_two_firm_walk.ts` changed on both sides and auto-merged.
  Its diff against main is exactly IR-15's `autoConfirm` change.

## 3. Nothing main brought in breaks IR-15
* `git grep -l 'window\.confirm(' b8a48916f8 -- studio/web/src` lists only `components/workspace.tsx`,
  `modules/platform/saas/address-panel.tsx` and `modules/system/template-page.tsx`, the three files IR-15 skipped.
  None of main's added web lines contain `confirm(` (checked over `git diff 7990c28f76..ba9befcf53`). The bare
  `confirm(` hits elsewhere in web/src are local functions and were there before.
* New browser code from main that handles a native dialog: `tests/journeys/j_3.ts:50` (`p.on("dialog", d => d.accept())`
  with no `autoConfirm`). It is a copy of `check_qa_r13_two_firm_walk.ts`, which IR-15 gave `autoConfirm`. j_3 only
  saves the Add a lead panel and never closes it with typed text, so the app's own question never shows. I ran it to
  confirm (below): W1, both leads added through the panel, passes with no hang. No other new main check answers a
  native dialog on a panel IR-15 converted. The new mailbox checks use the app's `role="dialog"`, not native dialogs.

## Runs (isolated copy rev_ir15m on :4785, never :4400; AI_LIVE=off, US$0; stopped afterwards)
* `tests/check_ir15_confirm_dialog_browser.ts 4785 xr_studio_rev_ir15m`: **15/15 passed, exit 0**.
* `tests/journeys/j_3.ts rev_ir15m 4785`: 33 passed, 1 failed. The single FAIL is W4 "A's case row is refused at the
  database" (`runtime_case` reads 1). j_3's own header expects this failure until CS-W4 part 3 lands (QA-897). It is
  a database row-wall check and has nothing to do with IR-15 or this merge, so it is not a finding here.

## Journey score
No new journey for this round. The merge changes no screen behaviour beyond the approved head, so the earlier score
in `journey-test-reviewer-2026-12-07.md` still applies.

Verdict: Approve b8a48916f8331c9a937b57bc922c63a1a956b915

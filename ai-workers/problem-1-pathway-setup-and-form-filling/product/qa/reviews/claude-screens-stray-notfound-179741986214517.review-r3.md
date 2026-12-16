# Review r3 (diff only): PR #7410, STRAY-CASE-NOTFOUND (QA-1343)

Reviewed: `git diff 99ce1e3fb4..353fa57dc2` only (the whole head 99ce1e3fb4 was approved by a fresh reviewer).
Delta: `studio/tests/check_qa317_sheet_browser.ts` lines 143-145 (step "break F1") plus records (pr-body, pr-comments, review-fresh).

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## What was checked

1. **Right per the row (IR-12 BR-6, an address naming no case shows the one Page-not-found page).** The step now waits for `[data-not-found]` and asserts `[data-not-found-back]` href is `/cases`. That is exactly what `KnownCase` (`studio/web/src/runtime/case-address.tsx:36`, `NoSuchCase` at :49-52) renders for a well-formed id the server answers 404 for: `NotFoundBody back={BACK_TO_CASES}` (`studio/web/src/components/not-found-page.tsx:18,23`). The old expectation (`[data-sheet-error]="other-case"`) is the behaviour the row removes, so the test had to change.
2. **The step's original point kept (nothing of the item's sheet leaks).** Still asserts `[data-answer]` count 0 and adds `[data-answer-sheet]` count 0. Both attributes are real (`studio/web/src/runtime/answer-sheet.tsx:89,146`), and by this point in the run every fact of `ITEM` is answered and confirmed (QA-309 step above), so a leaked sheet would put rows in the DOM; the zero counts are meaningful. `KnownCase` returns `NoSuchCase` alone on 404, so the children (the sheet) are unmounted, not hidden.
3. **Not vacuous.** If the guard regressed and the sheet (or its "other-case" error) rendered instead, `[data-not-found]` never appears and the 30 s wait throws, failing the run; if a not-found page without the Cases way back rendered, `getAttribute` on a missing `[data-not-found-back]` times out / returns null and the check fails. The assertion is stronger than before (one more absent selector plus the back-link target).
4. **No other step depends on the old behaviour.** The only other uses of a zero id are line 161 (a known case with an unknown item), which stays inside `KnownCase` and still expects `[data-sheet-error]="404"`, and it passes. Line 141 (another case's item under this case's path) still expects `other-case` and passes; the case there exists, so the guard lets it through.
5. **Run.** `npx tsx studio/tests/check_qa317_sheet_browser.ts 4441 xr_studio_screens_stray` on the isolated copy (:4441, checkout at 353fa57): **34 passed, 0 failed**, including "QA-317 (break F1, fail): ... only Page not found" and "no page or console error on the way". :4400 and staging not touched.

Journey test: not re-run for this round; the delta is a test-only change and the journey score stands from the fresh reviewer's review of 99ce1e3fb4.

**Verdict: Approve**

Reviewer: Approve 353fa57dc21e6edcfd446d2eea5c76a4dbd058ea

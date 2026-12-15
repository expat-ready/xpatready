# Review: QA52-TOAST-SELECTOR (branch claude/runtime-qa52-toast)

Reviewed commit: a016094f3c5f2c7289aba493346e54981a8450a4, diff-only against origin/main d85cec838d (`git diff d85cec838d..a016094f3c`). Round 1. Test-only main fix (P-214); not a risky PR (no money, permissions, schema/migration, CI or merge rules).

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

Root cause or symptom: root cause. The old read `p.getByText(/approved/).first()` was page-wide, so once routes load lazily (ADOPT-04) the Review page's standing line "1 approved library change waits for a release on Review and release" could match before the toast. Scoping the read to the toast stack takes that line out of reach; it does not just wait longer.

## Checks asked for

1. **Selector matches the app's single toast stack.** `web/src/components/frame.tsx:177`: `<div data-toaster …>` renders one `<p>` per toast (`frame.tsx:180`). The app mounts it in one place only (`frame.tsx:149`, the only `<Toaster` in `web/src`). Toasts come from `ToastProvider.push` in `web/src/lib/api.ts:125` (React state only, an "ok" toast lasts 4.5 s, the newest 4 are kept). Other checks use the same `[data-toaster] p` scope: `tests/check_minor_batch_r2_browser.ts:41,136` (including `.filter({ hasText })`) and `tests/check_ir1_recording_browser.ts:154,156`. Many more use `[data-toaster]` (bk4a, bk4c, bk5, fo7s3*, qa424_425). `Locator.innerText({ timeout })` waits for the filtered element, so the 10 s wait from the old read is kept. Pass.
2. **Expectations unchanged.** Neither `step("C11.9 QA-52 pass P-116: …")` nor `step("C11.9 QA-52 fail: …")` appears in the diff, so both match main word for word. Both reads keep `.catch(() => "")`, so a missing toast still fails the step with `""` in the detail instead of throwing. Pass.
3. **toast2 cannot read a stale toast.** Between the two approves, `p.goto(\`${BASE}/review/change/${ret.body?.id}\`)` moves from `/review/change/<delR id>` to a different path, not a hash-only change. Playwright `goto` does a full document navigation, so the SPA reloads and `ToastProvider`'s `useState` list starts empty. Toasts are not kept in storage (`api.ts:121-127`). The first toast ("approved and deleted …") cannot survive into toast2's read. Even if it could, toast2's step requires `/next release/` and rejects `/removed/`, so a stale toast would fail the step rather than pass it falsely. Pass.
4. **Nothing else changed.** The diff touches two files: `prototype/studio/tests/check_w1_qa51_52_54.cjs` (+5/-2: a two-line comment, one `approvedToast` helper, and the two call sites) and the PR body `product/qa/reviews/claude-runtime-qa52-toast.pr-body.md` (new). No app code, migration or shared contract is touched. Pass.

## Findings

None.

## Evidence trusted (per the ask, not rerun)

From the PR body: 3 runs of 21/21, exit 0, on a fresh isolated copy (`runtime_qa52 4452`). The mutation (old selector plus a 1.5 s pause) fails C11.9 QA-52 fail with CI's exact line, 20/21, exit 1. The fix with the same pause gives 21/21. That is a fair stand-in for CI's slower timing: the 1.5 s pause is under the 4.5 s toast life, so the toast is still in the stack when the fix reads it.

## Journey test

Not applicable. This is a test-only change with no screen change, so there is no user journey to walk and no journey score is given for this PR. The changed check itself walks the approver's page at 1440 px.

**Verdict: Approve** a016094f3c5f2c7289aba493346e54981a8450a4

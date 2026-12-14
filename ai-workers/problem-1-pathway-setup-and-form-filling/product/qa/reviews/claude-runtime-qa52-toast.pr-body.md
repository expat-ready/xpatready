Title: runtime: QA52-TOAST-SELECTOR — main fix: check_w1_qa51_52_54 reads the approve toast in the toast stack, not page-wide (P-214)

Main fix (P-214): main's `pr-suites` is red on `check_w1_qa51_52_54.cjs`, step "C11.9 QA-52 fail" ([run 49386158010](https://github.com/expat-ready/xpatready/actions/runs/49386158010), part 3), since #6866 (ADOPT-04) made routes load lazily. Test only; no app change, no migration, no shared contract.

## Explainer
What changed: the check that approves a removal and a retire on the approver's page read "the first text on the page containing *approved*". Since routes load lazily, the page's own standing line ("1 approved library change waits for a release on Review and release") can be on the page before the approve toast, so the check read that line instead of the toast and failed. It now reads the toast in the one toast stack (`[data-toaster] p`, frame.tsx), as other checks in `tests/` do, for both toasts. The expectations are word for word the same.
Why: main is red; every PR's `pr-suites` part 3 fails on it.
What could break: nothing in the app; one test file changes.

## What and why
* `prototype/studio/tests/check_w1_qa51_52_54.cjs`: one helper `approvedToast()` = `p.locator("[data-toaster] p").filter({ hasText: /approved/ }).first().innerText({ timeout: 10000 })`, used for `toast` and `toast2`; the two `step(...)` lines unchanged.

## Plan
1. Replace the two page-wide reads with the toast-stack read. 2. Run 3 times on a fresh isolated copy. 3. Mutation. 4. Diff-only reviewer.

## Done when; stop after 3 tries
Done when: `check_w1_qa51_52_54.cjs` passes 3 times in a row on a fresh isolated copy from current main, and a mutation (the old `.first()` put back) fails C11.9.
Stop after 3 tries on the same failing test, then "Question for the tech lead".

## Checks
* `isolated.sh runtime_qa52 4452 start --ttl 60` … stop in the same command, branch = origin/main d85cec838d + this test change: run 1 **21/21 exit 0**, run 2 **21/21 exit 0**, run 3 **21/21 exit 0**.
* Mutation: the old page-wide `p.getByText(/approved/).first()` put back. Alone, it passed locally (this copy is fast: the toast renders before the standing line). With a 1.5 s pause before the read (CI's slower timing; the toast lives 4.5 s), it fails **C11.9 QA-52 fail** with CI's exact line (`"1 approved library change waits for a release on Review and release"`), 20/21, exit 1; the fix with the same 1.5 s pause: 21/21, exit 0. Both on a fresh isolated copy (`runtime_qa52m 4453`).
* Walk at 1440 px: no screen change (test only); the check itself walks the approver's page at 1440 px.

Duplicate check: searched `BACKLOG*.md`, `history/BACKLOG-done-*.md`, `qa/BUGS.md` (none), open PRs (#7151 is qa's milestone record and does not touch this file; #7032 does not touch it), `main`'s code; none.
Docs read: none (no new library API: Playwright `locator().filter({ hasText })` as already used in `tests/`).
Cost: US$0 (no model call).

## Review
* Round 1 (diff-only reviewer, `qa/reviews/claude-runtime-qa52-toast.review.md`) on a016094f3c: **Approve**, 0 Important, 0 Nit, 0 Pre-existing (selector is the one toast stack, used by other checks; expectations unchanged; toast2 cannot read a stale toast: a full page load between, and its step rejects "removed").
* Round 2 (diff since a016094f3c: this body and the review record only): see the PR comment.

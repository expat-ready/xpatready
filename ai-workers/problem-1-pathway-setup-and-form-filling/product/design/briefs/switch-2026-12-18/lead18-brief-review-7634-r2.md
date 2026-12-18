# Brief REVIEW-7634-R2: fresh reviewer, round 2, diff-only (cloud; Opus 5.5 medium; US$0; Lead 18, 18 Dec 13:0x IST)

PR: https://github.com/expat-ready/xpatready/pull/7634 (UI-6, UI-SHELL-POLISH: the case page header). Film 1 path, P-1107: `runtime/cases.tsx` chain #7627 → #7634 → #7679 → UI-9. Reviews by Opus (P-303); diff-only re-review (REVIEW.md §6); you did not build this PR.

Round 1 gave Changes on `aef6a513bb230e2859b28fbb961d783a11660dfd` (Must 1: RQ-07-P2 W2's access line could pass by seeing nothing). The lane's answer (PR comment, 07:13 UTC): new head `c025faf219…` (read the full sha from the PR). It changes tests and the PR body only: `caseMoreItems(page)` in `tests/lib/case-more.cjs` opens More actions, reads the `data-case-more-item` keys, closes the menu, and asserts `new-case-from` is absent; a control line shows a user with case create and edit is offered it. The lane's mutation: deleting the key check in `useNewCaseFromThisCase` gave 24/25, exit 1; reverted, 25/25.

**Do:** review only `aef6a513..<head>`. Re-run `check_case_rq07b_links_page_browser.ts` on a fresh isolated copy, and repeat the mutation yourself. Check that `clickCaseMoreAction` (used by GJ-14) is unchanged. Breaker: no (tests only).
**Post:** "Reviewer: Approve <full head sha>" or "Reviewer: Changes <full head sha>", alone at the start of the comment, with each finding (file:line, evidence). Questions as "Question for the tech lead" PR comments. Do not push, label or merge.
**Done when:** one verdict comment on the current head says whether Must 1 is fixed, with the run and mutation evidence. Stop after 3 tries on any step and report the refused text word for word on the PR.

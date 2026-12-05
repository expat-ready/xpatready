# PR #4873 comments to post (this session's `gh pr comment` is refused: GraphQL 403; the Lead posts)

## 1. Lead line needed first (REVIEW.md §6: the merge touched the PR's own files, so this is round 4)
Lead allows round 4: diff since f276a810cf27a5472b719e33a8add47e112402f2 (merge of origin/main, conflict resolution only)

## 2. Reviewer line (post after line 1)
Reviewer: Approve e8c42476c6328200abbde7ea8c7430286f3d8db5

## 3. Hand-over line
Hand-over (screens lane, 4 Dec, new account canary): origin/main merged into the branch (no rebase, no force push), merge commit e8c42476c6328200abbde7ea8c7430286f3d8db5. Conflicts with main's console-routes PR (placeholders for R1.113–R1.120): maintenance-page.tsx = this branch's built page replacing the placeholder; routes.tsx = main's; frame.tsx = main's Platform group (PLATFORM_SECTIONS) plus our maintenance band; check_console_routes_browser.ts: a built page (Maintenance) is checked by its own marker `[data-mm-main]`, not the "Coming soon" words (the merge broke that test's C1/C3; fixed). Suites on isolated copies, live AI off, first try: check_pf113_maintenance_web 13/13, check_pf113_maintenance 40/40, check_pf113_maintenance_browser 26/26, check_console_routes_browser 11/11 (all exit 0); web tsc exit 0; graph.mjs --check G1 0 G2 0 G4 0 G5 0; count-any 413 → 413. Reviewer round 4 (fresh context, diff since f276a810cf): Approve, 0 Important, 2 Nits as follow-ups (a misplaced comment at frame.tsx:58; the console-routes test checks a built page only when the Owner holds its key: fails safe). Records commit after e8c42476c6 (review.md, HANDOVER.md, this file) changes no code. Next step: the Lead posts lines 1 and 2; the PR stays a draft until the founder's ruling (not marked ready). Code head e8c42476c6328200abbde7ea8c7430286f3d8db5.

## 4. After Copilot's review on the ready PR (4 Dec, 13:21 UTC): code push 160d7711b5
Both Copilot findings were checked against the code and are real; both are fixed in 160d7711b5bd63d1769b6a2fb6551050296389e4 (this session's thread replies are refused: "Permission to use Bash with command gh api -X POST repos/expat-ready/xpatready/pulls/4873/comments/4800350931/replies … has been denied").

Reply on thread 4800350931 (High, gate on route change):
Fixed in 160d7711b5: `MaintenanceGate` re-reads the address on popstate (`useSyncExternalStore`), the only way the address changes while the page shows and the app is inert, so Back or Forward to a console address lifts the page there. While the page is hidden, an in-app move to a firm page is caught by that page's first closed call, which sets a new answer and re-renders the gate. New browser case in B5.

Reply on thread 4800351002 (Medium, BR-6 Retry):
Fixed in 160d7711b5: a save failure that is not a field's words, with no answer or a 5xx, now shows one line with a Retry button that sends the same draft again; typed words are kept. A 409 "Nothing changed" or a refusal gets no Retry. New browser cases in B1 (a 500 on the first save, then Retry saves).

Suites after the push (isolated copies, live AI off): check_pf113_maintenance_browser 29/29, check_console_routes_browser 11/11, check_pf113_maintenance_web 13/13; typecheck no new errors; ESLint clean.

## 5. Lead line needed (REVIEW.md §6: a code push after the round 4 Approve)
Lead allows round 5: diff since ad1b77d31478fc973ffb8d50afe8fc959a33cb31 (Copilot's two findings: popstate in the maintenance gate, Retry on a non-field save failure)

## 6. Lead 19's dequeue (batch shard 15): fixed in 2cba2fe0ff5e097fb5972f17030ba943428ba407
Batch failures covered: shard 15 `check_screen01_browser.cjs` ("locator('[aria-live=\"polite\"]') resolved to 2 elements"; cause: this PR's sr-only live region `data-mm-said` in web/src/components/maintenance-page.tsx was on every screen) — fixed in 2cba2fe0ff: the region is drawn only after a return and removed 7 s (Sample) later. Re-run by a second lane on an isolated copy at 4da7124ebc: check_screen01_browser 116/116 (exit 0); PF-113 suites: check_pf113_maintenance_browser 31/31 (exit 0, two new cases: no live region of the gate's own while off; the region leaves after "back"), check_pf113_maintenance_web 13/13, check_pf113_maintenance 40/40; web tsc exit 0. Rejoins the queue on a green full run.

## 7. Lead line needed (REVIEW.md §6: code pushes after the last Approve, ad1b77d314)
Lead allows round 6: diff since ad1b77d31478fc973ffb8d50afe8fc959a33cb31 (Copilot's two findings in 160d7711b5, the live region fix in 2cba2fe0ff). One reviewer can read both; round 5's line (section 5) folds into this one.

Note: two lanes worked this dequeue at the same time; the second lane's own fix (20 s region, same approach) was not pushed, to avoid a duplicate.

## 8. Fresh reviewer (REVIEW.md §6, whole head; covers 160d7711b5 and 2cba2fe0ff, so round 6's Lead line is not needed)
Fresh reviewer: Approve 2cba2fe0ff5e097fb5972f17030ba943428ba407
0 Important, 3 Nit (follow-ups, not this PR: the "back" words set within one frame; a stale page after Back-then-Forward checks at its next wait, 23.5 s; Retry loses focus on a second failure). Re-run on its own copies: PF-113 browser 31/31, web 13/13, part 1 40/40, check_screen01_browser 116/116; journey 9.5/10. Later commits (4da7124ebc, fb017028d3 and this one) change records only. Records: product/screens/PF-113/review.md, journey-test-fresh-reviewer-2026-12-04.md.

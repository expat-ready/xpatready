# PR #4873 comments to post (this session's `gh pr comment` is refused: GraphQL 403; the Lead posts)

## 1. Lead line needed first (REVIEW.md §6: the merge touched the PR's own files, so this is round 4)
Lead allows round 4: diff since f276a810cf27a5472b719e33a8add47e112402f2 (merge of origin/main, conflict resolution only)

## 2. Reviewer line (post after line 1)
Reviewer: Approve e8c42476c6328200abbde7ea8c7430286f3d8db5

## 3. Hand-over line
Hand-over (screens lane, 4 Dec, new account canary): origin/main merged into the branch (no rebase, no force push), merge commit e8c42476c6328200abbde7ea8c7430286f3d8db5. Conflicts with main's console-routes PR (placeholders for R1.113–R1.120): maintenance-page.tsx = this branch's built page replacing the placeholder; routes.tsx = main's; frame.tsx = main's Platform group (PLATFORM_SECTIONS) plus our maintenance band; check_console_routes_browser.ts: a built page (Maintenance) is checked by its own marker `[data-mm-main]`, not the "Coming soon" words (the merge broke that test's C1/C3; fixed). Suites on isolated copies, live AI off, first try: check_pf113_maintenance_web 13/13, check_pf113_maintenance 40/40, check_pf113_maintenance_browser 26/26, check_console_routes_browser 11/11 (all exit 0); web tsc exit 0; graph.mjs --check G1 0 G2 0 G4 0 G5 0; count-any 413 → 413. Reviewer round 4 (fresh context, diff since f276a810cf): Approve, 0 Important, 2 Nits as follow-ups (a misplaced comment at frame.tsx:58; the console-routes test checks a built page only when the Owner holds its key: fails safe). Records commit after e8c42476c6 (review.md, HANDOVER.md, this file) changes no code. Next step: the Lead posts lines 1 and 2; the PR stays a draft until the founder's ruling (not marked ready). Code head e8c42476c6328200abbde7ea8c7430286f3d8db5.

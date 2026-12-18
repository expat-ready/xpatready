Title: screens: CL-A — bug cluster A, the Shell's route guard: a case person's stray Content address is Page not found, Sign out lands on the front door, no 403 on every page (QA-1345, QA-1330, QA-1351)

**Bug cluster A (P-1114: before Film 1; R1.80).** Root cause (`reports/2026-12-18-bug-clusters.md`, cluster A): `App.tsx` still mounts the old demo frame and the simulated-person picker with no real session check, so wrong-role addresses open firm pages, and signing out lands on an error. Rows still open after the retest round on https://github.com/expat-ready/xpatready/pull/7756: QA-1345, QA-1330, QA-1351 (QA-1340 and QA-1341 closed there; QA-1342 is https://github.com/expat-ready/xpatready/pull/7630's).

## Plan (written before the build)
1. **The guard, once (new file `web/src/lib/shell-route-guard.ts`).** `STUDIO_PAGES` (the Shell's route table's paths) and `shellView(pathname, casePerson)`: a case person's "This page is for the configuration people" notice only on a Content page that exists; any other address Page not found with "Go to your home".
2. **QA-1345** through it: `App.tsx` Shell draws `NotFoundBody` (no `back`, so "Go to your home" from IR-12 BR-1's target) for `view === "not-found"`; the tab keeps "Page not found · ExpatReady".
3. **QA-1330** (`web/src/lib/api.ts`): an explicit Sign out (drafts.tsx `onForget`) ends every kept person at once (`releaseKept`). Cause, traced in a browser on main 05a5c7bc13: the case page's keeping holder (QA-1302 option 1) still counted as a chosen person when the front door `/` read its target in the same render, so `/` handed the signed-out visitor on to `/cases` (the simulated case area, no Sign in link). Now `/` shows the front door with **Sign in**. A session that ends by itself still keeps its page.
4. **QA-1351** (`api/src/main.ts`, one decorator): `GET /api/demo/status` is a case read (`@CaseRead()`): any known person, a case person too, gets the demo's state; nobody and an unknown name keep their 401 (the error page's test switch reads it). It was a configuration read: a case person got 403, one console error on every page. Local copy only (off one, every `/api/demo/*` is a bare 404 first, DEMO-OFF). The many suites that stand in for "off a local copy" by answering `/api/demo/status` with 404 keep working, as the address does not change.
5. New check `tests/check_cluster_a_shell_route_guard.ts` (browser, 1440 and 390 px, axe), one line per row; it fails on main.

Fixes QA-1345
Fixes QA-1330
Fixes QA-1351

## Done when
* `tsx studio/tests/check_cluster_a_shell_route_guard.ts <port> <db>` passes twice (exit 0) on a fresh isolated copy at 1440 and 390 px, axe 0 serious or critical, and fails on main.
* The breaker has no open Must; CI green on the head; `Reviewer: Approve <full head sha>` on the head from a fresh reviewer.
* Stop after 3 tries on any step; a refused text goes on this PR word for word.

## Checks
(filled in as they run)

Duplicate check: searched open PRs (53: titles and branches), origin branches, `qa/BUGS.md` and main's code for QA-1345, QA-1330, QA-1351, cluster A, route guard, `App.tsx`, `lib/api.ts` at 20:1x IST 18 Dec; none for this cluster. Overlap: https://github.com/expat-ready/xpatready/pull/7751 (CL-B, approved) edits the same `App.tsx` line (the case person's notice); this PR wires its line last and merges main on conflict.
Docs read: react-router@7.18.7 matchPath and PathPattern (the package's own type declarations, node_modules/react-router/dist/development/*.d.ts).
Card unchanged: the shell and the API keep their entry points and invariants; this row's items are on the cards' row files.
Breaker: yes (sign-in and permissions).
Cost: US$0 (no model call; live AI off).
On the demo: as the Case officer open `/library` (Page not found, Go to your home); signed in as the Owner, open a case and press Sign out (the front door with Sign in).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTRXEKVnu2pRKRFHuP

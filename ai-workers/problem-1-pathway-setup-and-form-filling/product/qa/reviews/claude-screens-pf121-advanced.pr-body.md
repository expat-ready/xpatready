Title: screens: R1.121 — PF-121 part 2, Settings › Advanced (Escalation, At-risk marks) and the At risk mark and filter on the case list and case page
Base: main · Head: claude/screens-pf121-advanced · open as a draft

**What and why.** R1.121 (firm capability switches), PF-121 part 2 (screens); part 1 (switches, the sweep, the API) is on main. A person can now open My account › **Advanced** and see the firm's two switches, Escalation and At-risk marks, each with one plain line (AG-16-57's Advanced area); an Owner or Admin flips one at once, by mouse or keyboard, no reason asked, and the server writes the audit line (AG-16-32, AG-16-29); everyone else sees both read-only. The case list shows an **"At risk"** mark (the word and a warning icon, never colour alone) and an **All cases | At risk (n)** filter (`?filter=at-risk`, kept in the address); the case page shows the mark in its header and on the step, and the step's history line "Marked at risk on <day>: the due date of <day> passed." With At-risk marks off, the filter is not offered, no row is marked and no new mark is made; marks made before stay on the case page (AG-16-37).

**Plan.** (1) Settings › Advanced: new `web/src/modules/platform/settings/advanced-page.tsx` over part 1's `GET|PUT /api/platform/firm-switches` (`role="switch"` buttons; the server's `canChange` decides read-only), route `/platform/advanced` in `routes.tsx`, menu entry "Advanced" in `account-sections.ts` (key null: every staff member reads). (2) The mark: `AtRiskMark`, `useCaseAtRisk` and the step's history line in `web/src/runtime/milestones.tsx`. (3) The case list (`web/src/runtime/cases.tsx`): reads `GET /api/runtime/at-risk` with the staff session; its 409 FEATURE_OFF (switch off) means no filter and no mark; the header pill on the case page. (4) One additive API read, `GET /api/runtime/cases/:id/at-risk` in part 1's `api/src/features/case-at-risk.ts`: one case's marks whatever the switch, in the person's case scope (another firm's or an unseen case: the one 404), because the list route refuses while the switch is off and the case must keep its old marks (Question 2). (5) `tests/check_pf121_switches_browser.ts`.

**Checks and results** (each command and its exit code):
* `zsh studio/tools/isolated.sh pf121b 4652 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf121_switches_browser.ts 4652 xr_studio_pf121b` → 35/35, exit 0; run again on the same copy → 35/35, exit 0 (re-run safe), at 6f07a2e5.
* Fails once each (three rules removed at once, web rebuilt, same command) → exit 1, 6 FAIL lines: the mark without its icon fails W1 on the list and on the case page; the filter offered whatever the switch fails W3 ("no At-risk filter" with it off); the switch not read-only for a Case Officer fails W2 (`aria-disabled` missing). Code restored, back to 23/23.
* `npx tsc --noEmit -p web` exit 0 · `npx tsc --noEmit -p api` exit 0 · `npx eslint` on the five changed code files exit 0.
* `node product/tools/graph.mjs --check` exit 0 · `count-any.mjs --against origin/main` 413 = 413.
* `run-suites.sh --changed origin/main..HEAD` selected ALL (a new route a web page calls), so the touched files' suites by their usage lines: `check_pf121_switches.ts` 37/37 · `check_pf28_inputs.ts` 51/51 · `check_csw3_firm_scope.ts` 48/48 · `check_pf1_module_routes.ts` 28/28 · `check_a24_2_case_list_browser.ts` 39/39 · `check_pf6a_frame_browser.ts` 52/52 · `check_csdl3_milestones_browser.ts` 22/22, each exit 0 on its own isolated copy (a24_2, csdl3 and pf1 re-run at 6f07a2e5, exit 0). The PR's GitHub check runs the rest.
* Walk at 1440 px like a person: My account › Advanced as the Owner (both on, flip At-risk marks off and on by Space and Enter, the toast), as a Case Officer (read-only); Cases → At risk (1) → the case → its header mark → Government steps' line; screenshots in `product/screens/PF-121/screenshots/` (git-ignored, on this copy for the reviewer).

* Review round 1 (6cf52895, Changes) and the breaker (Changes, 1 Major): every Important and the Major fixed in 6f07a2e5, each with a test line that fails without its fix (exit 1): r1 I1 a search under the At-risk filter now uses the server's search (a client's name finds the case); r1 I2 axe on `main` at 1024 and 1440 on every view; r1 I3 the new route's firm wall (firm A 200, another firm 404); break M1 a cancel takes the header mark away without a reload. Minors: m2/m4 one rule for the pill (switch on, case open; the history line stays), m5 the off filter's address says so, m3 = I1; m6 (two people flipping part 1's switch at once write two audit lines) is part 1's server code: Question 5.

* Review round 2 (diff since 6cf52895): **Approve 6f07a2e544ec5012ebe4f8d9e44a78c42fa4a6cf**, 0 Important, journey score 9.5/10. Nits listed, not fixed (a fix would need another round): N7 the search under the filter reads at most 50 pages of 100 matches; N8 after "Show all cases" the focus falls to the page body; N9 `markShown`'s comment says "a step still standing", which its callers check.

**Before and after:** Before: no Advanced page, no mark, no filter. After: `pf121-advanced-1440.png`, `pf121-advanced-off-1440.png`, `pf121-list-at-risk-1024.png`/`-1440.png`, `pf121-case-page-1024.png`/`-1440.png` (the copy's screenshots; CI keeps the suites' as artifacts).

**On the demo:** http://localhost:4400 → sign in as firm staff → My account › Advanced: two switches. On Cases, a case with a government step whose due date passed (record one with a past due date; the sweep runs every 10 minutes) shows "At risk" and the filter At risk (n).

**Cost:** US$0 (no model call; live AI off).

**Risk:** low. Read-only screens over part 1's routes plus one read route in the case scope; the switch change is part 1's (Owner/Admin key checked on the server). If the staff session is missing on the case list, the filter is simply not offered.

**How to revert:** revert this PR (no migration, no data).

**Explainer**
What changed: a Settings › Advanced page with the two firm switches; an "At risk" mark and filter on the case list and case page.
Why: R1.121 part 2 (AG-16-32, AG-16-57): the switches part 1 stored now have their screen, and the at-risk marks are visible.
What could break: a permission shown wrongly on screen; the server still refuses a non-Owner/Admin (W2 fail line), and one case's marks are read in the person's case scope.

**Questions** (each with your recommendation):
1. Question for the tech lead: the brief names `tests/check_pf121_screens_browser.ts`, the row's Done when names `tests/check_pf121_switches_browser.ts`; I used the row's name. Recommendation: keep it (the row is the record).
2. Question for the tech lead: "its history shows the event": the case's Notes and timeline reads audit lines, and part 1's mark writes an outbox event (`case.at_risk_marked`), not an audit line, so the event shows as the step's own history line under Government steps ("Marked at risk on …"), with the header mark linking there. To serve it I added one read route, `GET /api/runtime/cases/:id/at-risk`, to part 1's `features/case-at-risk.ts`, and the menu line in `account-sections.ts` (neither in the Touch list). Recommendation: accept; a follow-up row adds the event to the case timeline as a source (`case-notes/timeline.ts`) if the founder wants it there too.
3. Question for the tech lead: no `Completes: R1.121` here: there is no `tests/journeys/j_121.ts` yet, and the row's Question 2 (Escalation inert until AG-11) holds the Works verdict. Recommendation: a J-row for R1.121 next in this lane, carrying `Completes: R1.121`.

4. Question for the tech lead: with At-risk marks off, the "At risk" pill now shows nowhere (list, header, step), and each marked step keeps its history line "Marked at risk on …" (AG-16-37: the old marks stay in the case's history). Recommendation: keep this one rule; ask the founder only if they want old marks shown as current pills while the switch is off.
5. Question for the tech lead: the breaker found part 1's `PUT /api/platform/firm-switches/:name` read-then-write race (six PUTs at once wrote two "from off to off" lines; the stored value and the sweep stay right). Recommendation: a small follow-up row on part 1's `change()` (a row lock or a compare in writeSetting), not this screens PR.

**Done when:** `tests/check_pf121_switches_browser.ts` passes and fails once each: an Owner turns At-risk marks off on Settings › Advanced and the case list's filter is gone; a Case Officer sees both switches read-only (the API refuses them, 403, no audit line); an at-risk case shows the mark in words with an icon on the list and the page, and the event in its history; keyboard only, axe-core clean at 1024 and 1440. Reviewer Approve on the exact head; labelled. Stop after 3 tries on any step.
Docs read: none (no new library API; lucide-react's TriangleAlert, TanStack Query's useQuery and Playwright/axe calls are the ones already used in this app at the pinned versions)
Card unchanged: the web-shell and web-runtime cards' items go in their MODULE.rows/PF-121.md row files; the api cards' PF-121 rows name the new route
Mutation: the mark's icon removed -> tests/check_pf121_switches_browser.ts fails (exit 1)
Mutation: the At-risk filter offered with the switch off -> tests/check_pf121_switches_browser.ts fails (exit 1)
Mutation: a Case Officer's switch not read-only -> tests/check_pf121_switches_browser.ts fails (exit 1)
Mutation: the search under the filter by case number only -> tests/check_pf121_switches_browser.ts fails (exit 1)
Mutation: the one-case route without its case scope -> tests/check_pf121_switches_browser.ts fails (exit 1)
Mutation: the case's marks not re-read after a cancel -> tests/check_pf121_switches_browser.ts fails (exit 1)
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-121 only, part 1 merged #4743), open PRs (none on advanced-page, at-risk or firm-switches screens), main's web/src (no Advanced page, no at-risk mark) and qa/BUGS.md (none); none


🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSTK7m1NEr8TCYvUPg

Title: screens: R1.80 UI-SHELL-POLISH copy batch C-1 — shell and menu words (C-1b follows for held files)

**What and why.** This is copy batch C-1, "Shell and menu words", from `product/screens/UI-SHELL-POLISH/copy-audit.md` §5. The concept is #7537 and its addenda are #7559, both on main. The PR changes words only: no logic, data, route, API or gate file. It builds the C-1 rows whose files no open PR touches. The rows in held files are listed below and stay for a follow-up.

**Files left out because an open PR touches them** (lane brief; the open PRs were listed on 17 Dec through the GitHub API, 43 open):
* `web/src/modules/platform/frame.tsx`: touched by #7604 (sign-in), #7591, #7589 and #7540. Rows 13, 14, 15 and 16 are not built.
* `web/src/components/frame.tsx`: touched by #7590 and #7572. Rows 17, 20, 21 and 22 are not built.
* `web/src/components/workspace.tsx`: touched by #7604 and #7572. Rows 23 and 24 are not built, so `title={t.path}` is still there.
* `web/src/modules/platform/settings/support-page.tsx`: touched by #7595. Rows 2, 3 and 4 are not built.
* PRICING-APPLY (#7610) touches `saas/` and pricing files. None of them is in C-1, and `trial-banner.tsx` is not among its files.
* Tests touched by open PRs are not edited: `check_bk384_names_browser.ts` (#7590) and `check_stray_signin_gate_browser.ts` (#7604). Neither needs a change for this diff, because `check_bk384` clicks the Studio's Home link by `href`, not by name.

**Built (row → words).**
* Row 1, `account-sections.ts`: menu "Help & support" → "Help and support".
* Row 5, `help-button.tsx`: "We answer in Help & support." → "We answer in Help and support.", and the ticket-sent line likewise.
* Row 6, `help-button.tsx`: "We'll note the page you're on: `<path>`" → "We'll tell the team which page you were on." The path no longer shows on screen. It is still sent with the ticket (`form.set("page", page)`, unchanged) and kept on the line as `data-raise-page`, which the tests now read.
* Row 8: "Unmatched" → "Unmatched emails".
* Row 9: "Licence" (own) → "My licence".
* Row 12: no change. The row itself says keep "Prospects".
* Row 18, `App.tsx`: staff not-found "Back to Home" → "Go to Home".
* Row 19, `App.tsx`: Content menu "Staff home" → "Home".
* Row 25, `not-found-page.tsx`: crumb "No such page" → "Page not found".
* Row 26, `route-boundary.tsx`: "Something went wrong on this page only. The menus still work: try again, or go to another page." → "This page did not load. Try again, or choose another page from the menu."
* Row 27, `error-page.tsx`: "Something went wrong on this page only; your other open items are as you left them." → "This page did not load. Reload it. Your other open items are as you left them."
* Row 28, `trial-banner.tsx`: "can sort it out in Plan and billing." → "can fix this in Plan and billing."
* Rows 29 to 32, `find-words.ts`: "Find a person, company or case"; "Find a person or case"; "No matches. Try an email, phone or case number."; match label "Case number".
* Row 10 (Trust → Data protection) is **not in C-1**. The tech lead answered on 17 Dec, 20:40 IST: C-3 does the whole rename in one PR, `account-sections.ts` included (answer 1).

**Plan.** Eight web files. One new pure-Node test, `tests/check_copy_c1_shell_words.ts`, with 17 lines, one or more for each changed string plus two fail-side lines. Eight existing tests that named the old words are updated to the new ones:
* `check_demo_link.ts`
* `check_ir12_front_door_browser.ts`
* `check_pf18s_help_browser.ts`
* `check_pf19ms_browser.ts`
* `check_pf30s_find_box_browser.ts`
* `journeys/j_93.ts`
* `journeys/j_102.ts`
* `qa/check_qa_r152_walk.ts`

Review round 1 added six more tests: `check_screen01_browser.cjs`, `check_w1_start_setup_browser.cjs`, `qa/check_qa_am_1027.cjs`, `journeys/j_97.ts`, `journeys/j_98.ts` (comment only) and `check_pl11_a11y.ts`.

**Checks and results** (this cloud copy, 17 Dec; live AI off; :4400 never used):
* `npx tsx tests/check_copy_c1_shell_words.ts`: 17/17, exit 0. The same test against main's web files (`git stash` of the diff): 17 FAIL of 17, exit 1.
* `npx tsx tests/check_demo_link.ts`: 10/10, exit 0. Its "Staff home" line fails on main's App.tsx after the test change.
* `npx eslint <the 17 changed files>`: exit 0.
* `npm run typecheck`, web: 568 files, 0 errors. The api project reports errors because this copy's Prisma client was not generated (`npm ci --ignore-scripts`). None of them is in a file this PR touches.
* Browser suites (`check_ir12_front_door_browser`, `check_pf18s_help_browser`, `check_pf19ms_browser`, `check_pf30s_find_box_browser`, the journeys, `qa/check_qa_r152_walk`) were **not run here**: they need an isolated copy with PostgreSQL. `pr-suites` runs them.

Mutation: none: words only, no rule changed; `check_copy_c1_shell_words.ts` fails on each old string (17/17 red on main's files)

**Before and after:** words only. The shell's look is unchanged; the help panel no longer shows the raw page address.

**On the demo:** after merge, on staging: My account → "Help and support", "My licence"; Clients and cases → "Unmatched emails"; press `/`, and the find box reads "Find a person, company or case"; open `/no-such-page`.

**Cost:** US$0; live AI off.

**Risk:** low. A test outside this list that names an old word by text would fail in `pr-suites`. The grep over `tests/` found the eight updated first. The reviewer found six more: three that count "Page not found" and three that look for "Something went wrong". All six are updated in round 1.

**How to revert:** revert this PR.

**Review round 1** (fresh reviewer, head `e33cba20`, `screens/UI-SHELL-POLISH/review-c1.md`): **Block**, with 2 Important, 3 Nit and 0 Pre-existing. All 15 built rows match the audit's words. The two Importants were tests this PR had not updated:
* **I1, fixed.** The not-found page now names "Page not found" in its where-line too. Three suites counted that text once on the whole page: `check_screen01_browser.cjs:362`, `check_w1_start_setup_browser.cjs:191` and `qa/check_qa_am_1027.cjs:205`. Each now counts the heading (`getByRole("heading", { name: "Page not found" })`), as `check_ir12` does.
* **I2, fixed.** Three "no error on the page" checks looked for the words "Something went wrong", which rows 26 and 27 remove, so they would always pass: `journeys/j_97.ts:127`, `check_pl11_a11y.ts:140` and `qa/check_qa_r152_walk.ts:109`. Each now checks that the error markers `[data-route-error], [data-error-page]` are absent.
* **N1:** listed under C-1b below.
* **N2, fixed.** `check_pf18s_help_browser.ts:91` also reads the `data-raise-page` attribute, so the "query and fragment never reach" line can still fail.
* **N3, fixed.** Stale comments and labels updated in `j_102.ts:19`, `j_98.ts:89` and `j_93.ts:200, 223`.

**Merge-queue batch failure (fast, shard (2); run https://github.com/expat-ready/xpatready/actions/runs/50145822204, 17 Dec), fixed.**
* **Root cause, this PR's change:** `tests/check_basics_roles_words.ts` failed in both jobs, twice in shard (2). The test came with #7595 (BASICS-SWEEP-ROLES R-4 to R-6), which merged after this branch was cut. Its line "the check accepts a lead-in that names the real place" looks up the menu label "Help & support" in `ACCOUNT_SECTIONS`. Row 1 renames that label to "Help and support", so the lookup found nothing, and "In My account: Help & support." counted as a wrong lead-in. The log line: `FAIL  check_basics_roles_words.ts (exit 1, 0.2 s): passes on main (base 5bf4266f84cc), fails with this change`.
* **Fix:** the branch is rebased onto main 93bdc5cb, with no conflicts. The test's two fixture lines now name the menu's label: "In Settings: Help and support." is still caught, and "In My account: Help and support." is accepted. The historic-words line, which says what main said on 17 Dec, is unchanged.
* **Re-run here:** `check_basics_roles_words.ts` 6/6; `check_copy_c1_shell_words.ts` 17/17. Of the `fast` job's 25 static sweeps, 21 pass in this copy. Four cannot start here: `check_ai_drafting`, `check_aud_values`, `check_pf19r_every_sender` and `check_pf23m_log_calls`. They need the `p2` packages and the generated Prisma client, both missing from this copy. All four passed in the batch run, and none reads a file this PR changes.

**Questions and the tech lead's answers** (Lead 9, 17 Dec 20:40 IST, on this PR):
1. **Row 10, Trust → Data protection:** yes, renamed in one PR everywhere it shows. C-3 owns `trust/*`, so C-3 does the whole rename, `account-sections.ts` included. Row 10 is out of C-1.
2. **Done when:** C-1's Done when is now "0 in C-1's own files", and the rest goes to the follow-up **C-1b**, once #7604, #7590, #7572 and #7595 merge. C-1b also takes the unlisted files and settles one word for a non-staff home. "Go to your home" stays where the target can be a client's portal.
3. **Row 32:** "Case number" stays for cases. PF-30's prospect match gets "Prospect number" in **C-5**.
4. **Row 7** ("(Sample limit)"): not answered separately. It is left for C-1b, as recommended.

**Left for C-1b** (from answer 2):
* Held files: `support-page.tsx:50, 139, 143` (rows 2-4); `platform/frame.tsx:225` (rows 13-16); `components/frame.tsx:156` (rows 17, 20-22); `workspace.tsx`, `title={t.path}` (rows 23-24).
* Files C-1 does not list: `where.ts` (8 "No such page" crumbs), `runtime/case-address.tsx:47, 50`, `runtime/form-view.tsx:108`, `runtime/employer-page.tsx:59, 85` ("Back to Home"), `ui/no-access.tsx:39`, `ui/feature-off.tsx:28`, `sign-in-gate.tsx:56`, `portal/frame.tsx:44` ("Go to your home"), and the comments `front-door/target.ts:2` and `questionnaires.tsx:424`.
* Row 7, plus the one word for a non-staff home.
* Page names that now differ from their menu entries (review round 1, N1; rule C7): the Unmatched page says "Unmatched" (`mailbox/contract.ts:66`), and the licence crumb and heading say "Licence" (`account/licence-page.tsx:50-51`).
* The reviewer's question: row 25 reverses the "the where-line does not repeat Page not found" rule (BK-3) on the outside not-found page only. `where.ts` and `check_bk3_frame_browser.cjs:97` still use "No such page". Should C-1b align them?

**Done when:**
* Every built row reads its proposed words, and the old words are gone from its file: `tests/check_copy_c1_shell_words.ts` passes (17/17) and fails on main (17/17 red).
* Each updated test names the new words; `pr-suites` green.
* **0 in C-1's own files** (answer 2): `grep -nE '"Help & support"|Help & support|No such page|Go to your home|Back to Home|file number|Find a person or file|In Settings: Help|Staff home|Something went wrong' <the 8 web files this PR changes>` finds only the three "Go to your home" lines answer 2 keeps: `not-found-page.tsx:24` (its target is `useRootTarget()`, which can be a client's portal or Content), `error-page.tsx:19` (the `home` its frame passes), and `not-found-page.tsx:2`, the comment naming that link. Everything else in the batch grep is listed above for C-1b.
* Stop after 3 tries on any one step.

Duplicate check: open PRs searched by file (43 open, 17 Dec); none changes these strings. BACKLOG and open PRs have no other C-1 lane.

Title: screens: R1.80 UI-SHELL-POLISH copy batch C-1 — shell and menu words (part: files free of open PRs)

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
* Row 10 (Trust → Data protection) is **held**: see question 1.

**Plan.** Eight web files. One new pure-Node test, `tests/check_copy_c1_shell_words.ts`, with 17 lines, one or more for each changed string plus two fail-side lines. Eight existing tests that named the old words are updated to the new ones:
* `check_demo_link.ts`
* `check_ir12_front_door_browser.ts`
* `check_pf18s_help_browser.ts`
* `check_pf19ms_browser.ts`
* `check_pf30s_find_box_browser.ts`
* `journeys/j_93.ts`
* `journeys/j_102.ts`
* `qa/check_qa_r152_walk.ts`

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

**Risk:** low. A test outside this list that names an old word by text would fail in `pr-suites`. The grep over `tests/` found only the eight updated here.

**How to revert:** revert this PR.

**Questions** (each with a recommendation; also posted on the PR as "Question for the tech lead"):
1. **Row 10, Trust → Data protection.** The audit itself left this open (its question 2). Renaming only the menu entry in `account-sections.ts` would make the menu say "Data protection" while the page's crumb (`trust/trust-page.tsx`), its help entry (`help/help-entries.ts`), Your data's link (`saas/export/export-page.tsx`) and the public `/trust` page still say "Trust". That breaks C7, one name per thing. *Recommendation:* yes to the rename, done in one PR with those files (C-3 already owns `trust/*`). Held here until you answer.
2. **Done when cannot reach 0 in this PR.** The batch's grep still finds 28 lines. 6 of them are in the held files above (`support-page.tsx:50, 139, 143`, `platform/frame.tsx:225`, `components/frame.tsx:156`, and `title={t.path}` in `workspace.tsx`). The rest are in files C-1 does not list: `where.ts` (8 "No such page" crumbs), `runtime/case-address.tsx`, `runtime/form-view.tsx`, `runtime/employer-page.tsx` ("Back to Home" ×2), `ui/no-access.tsx`, `ui/feature-off.tsx`, `sign-in-gate.tsx`, `portal/frame.tsx` ("Go to your home"), and comments (`front-door/target.ts:2`, `questionnaires.tsx:424`, `not-found-page.tsx:2`). The "Go to your home" links in `not-found-page.tsx:24` and `error-page.tsx:19` are also left as they are: their target can be a client's portal or Content, not the staff Home, so "Go to Home" would not be true there. *Recommendation:* a follow-up C-1b, once #7604, #7590, #7572 and #7595 merge, that also takes the unlisted files and decides one word for a non-staff home.
3. **Row 32, "Case number" for a prospect.** The find box also matches a prospect's P-number (`check_pf30s` F2), which now reads "Matched: Case number", though a prospect has no case. *Recommendation:* keep "Case number" for cases and give PF-30's NUMBER a per-kind word ("Prospect number") in C-5. That is logic, so it is not done here.
4. **Row 7** ("(Sample limit)" in `help-button.tsx`) is not in C-1's row list, but C-4's row says it "ships in C-1". It is not built here, because the brief says rows as written. *Recommendation:* take it in the C-1b follow-up.

**Done when:**
* Every built row reads its proposed words, and the old words are gone from its file: `tests/check_copy_c1_shell_words.ts` passes (17/17) and fails on main (17/17 red).
* Each updated test names the new words; `pr-suites` green.
* The audit's batch grep is **not** at 0 here (question 2), and `title={t.path}` stays until row 23 is built (file held by #7604 and #7572).
* Stop after 3 tries on any one step.

Duplicate check: open PRs searched by file (43 open, 17 Dec); none changes these strings. BACKLOG and open PRs have no other C-1 lane.

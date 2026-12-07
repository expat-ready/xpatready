screens: IR-13 — public Terms, Privacy and Data Processing pages, and a site footer linking them

**IR-13 (Lead 45; second track, investor-ready rows; brief `product/design/second-track-IR-rows-2026-12-07.md`), screens lane.** No migration, no schema change, no API change, no shared contract changed. Live AI off, US$0, no Stripe call, no priced button pressed. Nothing on the 13's touch lists is touched (`api/src/person-link*.ts`, `case-firm-door.ts`, `prisma/**`, `deploy/**`, `tests/check_pf120_*`, `api/src/platform/identity/**`, billing and Stripe files). `web/src/App.tsx` and `components/frame.tsx` are not touched. Also fixes qa/BUGS.md QA-867 (Major): sign-up's three terms links opened "Page not found".

## Explainer
What changed: sign-up asks a person to accept the Terms of Service, the Privacy Notice and the Data Processing Terms, and links each one; until now those links opened "Page not found". Each link now opens a public page with the document's Sample text, the version sign-up records ("Version sample-2026-11-15: the version you accept when you sign up"), a "Sample wording" notice and "Unconfirmed: no counsel" under every section. `/terms` and `/privacy` are short addresses for the first two. Pricing, Sign up and the three pages end with a site footer: ExpatReady · Pricing · Terms of Service · Privacy Notice · Data Processing Terms, and "Legal wording is Sample. Unconfirmed: no counsel."
Why: the investor-ready rows (IR-13) and QA-867: a person must be able to read what they accept.
What could break: nothing reads the new pages; Pricing and Sign up gain one footer at the bottom of their content.

## Plan and choices
1. **Addresses.** The current versions record their urls as `/legal/terms`, `/legal/privacy` and `/legal/data-processing` (migration `20261115180000_pf5_signup_terms`; the table is insert-only and IR rows may not migrate). So the pages live at those three addresses, the ones sign-up links to, and `/terms` and `/privacy` redirect to them (the row's two addresses). Routes are in the platform module's `routes.tsx`, not `App.tsx` (P-559).
2. **Version.** Read from `GET /api/public/plans`'s `terms` (PF-5's `currentTerms`, the same list sign-up shows and records); never typed on the page. Plans unreadable → the text still shows, with "The current version could not be read just now."
3. **Words.** `web/src/modules/platform/legal/legal-text.ts`: Sample, written by the product team; no claim about hosting place, security, export or deletion (none is Works in `qa/CAPABILITIES.md`); the privacy contact is "not known yet" (A73). Every section carries `Unconfirmed: no counsel`.
4. **Footer.** `web/src/components/public-footer.tsx`, placed by each public page (Pricing, Sign up's form, the legal pages) instead of in `Frame`: IR-3 (#5593) edits `components/frame.tsx` and IR-1 owns `App.tsx`'s footer lines, so wiring it into the frame would collide (shell order IR-3, IR-1, IR-2a, then IR-13). The two one-line edits in `pricing-page.tsx` and `signup-page.tsx` sit away from IR-9's (#5590) hunks in those files. Moving the footer into the frame once the shell rows merge is question 1.

## Done when; stop after 3 tries on any step
* Sign-up's links land on these pages and the version shown matches the recorded one → `tests/check_ir13_legal_browser.ts` L1 pass lines (each of the three links, clicked on Sign up, opens a new tab at the url the current version records, and the page names that version as read from `platform_terms_version`) and L1 fail lines (a version published while running → Sign up and the page both name the new one, not the old).
* Every legal sentence marked and Sample → L2 (every section of each page carries "Unconfirmed: no counsel"; the Sample notice says so).
* `/terms` and `/privacy` → L3 (land on `/legal/terms`, `/legal/privacy`; not App.tsx routes; an unknown `/legal/x` shows no legal page).
* A real footer linking them → L4 (on Pricing, Sign up and a legal page, its four links in order, each lands; a signed-in staff page has none).
* L5: axe-core WCAG 2.2 A/AA no serious or critical on the three pages; no sideways scroll at 1440 and 375 px; no page error.
Mutation: the `/legal/terms` route removed from `modules/platform/routes.tsx` -> `tests/check_ir13_legal_browser.ts` fails (run here on a rebuilt copy: exit 1, "the run stopped: locator.waitFor: Timeout" at the `/terms` landing; restored: 39/39).

## Checks and results
* `tsx studio/tests/check_ir13_legal_browser.ts 4613 xr_studio_screens_ir13` on an isolated copy (`isolated.sh screens_ir13 4613 start`): 39/39, exit 0.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (new files that `select-suites.mjs` cannot route: it reads `App.tsx`'s routes, not modules'); per `/next` §4 I ran the suites of the files I touched, each on its own isolated copy: `check_pf1_module_routes.ts` 28/28 (the module routes seam), `check_pf5s1_signup_browser.ts` 54/54 (Pricing and Sign up, `PLATFORM_IDENTITY=local`), each exit 0. The PR's GitHub check runs the rest.
* `npx tsc -p web --noEmit`: exit 0. `npx eslint` on the changed files: exit 0. `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413, exit 0. `module-cards.py pr`: exit 0.
* Module cards: row in `web/src/components/MODULE.rows/IR-13.md` (the footer and the test). Card unchanged: web-shell (`web/src/MODULE.md`): the pages are added through the module seam its invariants describe.
* Walk at 1440 px (P-352): Pricing → Start free trial → Sign up → each terms link (new tab) → the document → its footer → Pricing; the test walks the same path.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("legal/terms", "terms page", "privacy page", "site footer", "public footer"), open PRs (none on `/legal`; QA-867 has no PR), main's code (no `/legal/*`, `/terms` or `/privacy` route; `/platform/terms` is the firm's acceptances list, a different page) and qa/BUGS.md (QA-867, the bug this fixes); none.
Docs read: none (no new library API; react-router `Navigate` and react-query used as elsewhere in the app)

On the demo: http://localhost:4400/sign-up → any terms link; or http://localhost:4400/terms, /privacy, /legal/data-processing.
Cost: US$0 (no model call, no Stripe call).

## Reviews
Reviewer: pending (screen-reviewer on Opus and screen-breaker at the pushed head).

## Questions (also as 'Question for the tech lead' PR comments)
1. **Question for the tech lead: once IR-3 and IR-1 merge, should the footer move into `Frame` (every public page, including Sign in and the invitation pages) instead of each page placing it?** Recommendation: yes, as a small follow-up after the shell order (IR-3, IR-1, IR-2a), so this PR touches neither `frame.tsx` nor `App.tsx` now.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow8r6FzE73uWKoHf3B

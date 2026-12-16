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
* Sign-up's links land on these pages and the version shown matches the recorded one → `tests/check_ir13_legal_browser.ts` L1 pass lines (each of the three links, clicked on Sign up, opens a new tab at the url the current version records, and the page names that version as read from `platform_terms_version`) and L1 fail lines (a version published while running at the same url → Sign up names it; the page names it, says its text is not on this page yet and shows version sample-2026-11-15's text under that name, never under the new one).
* Every legal sentence marked and Sample → L2 (every section of each page carries "Unconfirmed: no counsel"; the Sample notice says so).
* `/terms` and `/privacy` → L3 (land on `/legal/terms`, `/legal/privacy`; not App.tsx routes; an unknown `/legal/x` shows no legal page).
* A real footer linking them → L4 (on Pricing, Sign up and a legal page, its four links in order, each clicked on Sign up lands on its page; `/home`, a page outside the public ones, opened with no session, has none).
* A version recorded at another url, or a newer version whose text is not on the page → the page says so and names no version of its own (break F1) → the two `L1 fail (break F1)` lines.
* L5: axe-core WCAG 2.2 A/AA no serious or critical on the three pages; no sideways scroll at 1440 and 375 px; no page error.
Mutation: the `/legal/terms` route removed from `modules/platform/routes.tsx` -> `tests/check_ir13_legal_browser.ts` fails (run here on a rebuilt copy: exit 1, "the run stopped: locator.waitFor: Timeout" at the `/terms` landing; restored: 39/39, 40/40 after round 1).

## Checks and results
* `tsx studio/tests/check_ir13_legal_browser.ts 4616 xr_studio_ir13_fresh` on a fresh isolated copy (`isolated.sh ir13_fresh 4616 start PLATFORM_IDENTITY=local`) at 00097684: 43/43, exit 0 (40/40 at 91ec01da before L4 clicked all four footer links).
* `run-suites.sh --changed origin/main..HEAD` selects ALL (new files that `select-suites.mjs` cannot route: it reads `App.tsx`'s routes, not modules'); per `/next` §4 I ran the suites of the files I touched, each on its own isolated copy: `check_pf1_module_routes.ts` 28/28 (the module routes seam), `check_pf5s1_signup_browser.ts` 54/54 (Pricing and Sign up, `PLATFORM_IDENTITY=local`; re-run at 91ec01da: 54/54), each exit 0. The PR's GitHub check runs the rest.
* `npx tsc -p web --noEmit`: exit 0. `npx eslint` on the changed files: exit 0. `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413, exit 0. `module-cards.py pr`: exit 0.
* Module cards: row in `web/src/components/MODULE.rows/IR-13.md` (the footer and the test). Card unchanged: web-shell (`web/src/MODULE.md`): the pages are added through the module seam its invariants describe.
* Walk at 1440 px (P-352): Pricing → Start free trial → Sign up → each terms link (new tab) → the document → its footer → Pricing; the test walks the same path.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("legal/terms", "terms page", "privacy page", "site footer", "public footer"), open PRs (none on `/legal`; QA-867 has no PR), main's code (no `/legal/*`, `/terms` or `/privacy` route; `/platform/terms` is the firm's acceptances list, a different page) and qa/BUGS.md (QA-867, the bug this fixes); none.
Docs read: none (no new library API; react-router `Navigate` and react-query used as elsewhere in the app)

On the demo: http://localhost:4400/sign-up → any terms link; or http://localhost:4400/terms, /privacy, /legal/data-processing.
Cost: US$0 (no model call, no Stripe call).

## Reviews
Round 1 at 08280c263cbe7a55f8d9822df69d1562950cfa1f (`product/screens/IR-13/review.md`, `break-report.md`): reviewer Changes, breaker Changes.
* I1 (a sentence said invited staff accept the terms; only the Owner does, PF-5t): fixed in ca3e2e91.
* I2 (staff confidentiality and "written terms" claims nothing backs): fixed in ca3e2e91 (now "not settled yet").
* N1 (the sign-up email's words), N2 (a footer check named for more than it proves): fixed in ca3e2e91.
* F1 Major (a page named the current version without checking its recorded url, and put the old words under a new version's name): fixed in 91ec01da with the two `L1 fail (break F1)` test lines.
* F3 (version line not announced), F4 (a long version name scrolled sideways), F8 (no footer on Check your email): fixed in 91ec01da.
* F2 (the footer sits inside `<main>`, no footer landmark): reason, the footer may not enter `components/frame.tsx` now (IR-3 #5593); question 1.
* F5 (tab says "ExpatReady" here, "Expat Ready" on Pricing): reason, `APP_NAME` is "ExpatReady"; Pricing's tab is IR-9 #5590's plain-words fix.
* F6 (the row says the marks go "in Details"): reason, each section carries its own mark, which covers every sentence; question 2.
* F7 (`/legal/x` shows the app's staff "No such page"): Pre-existing, the app's catch-all.
Round 2 (diff-only from 08280c26) at 91ec01dab323d87209603771f448e3e3f38ed2d4: reviewer **Approve** (0 Important; journey score 9/10), breaker **Approve** (no Blocker or Major; F1 held under 22 url and version variants).
* N3 (the test cannot be re-run on the same database: its own inserts make later versions current): reason, the table is insert-only; the usage line starts a fresh copy each run, as `check_pf5s1_signup_browser.ts` does; CI's run is fresh.
* R2-1 (the url is compared as text: `/legal/%74erms` or the site's own absolute url reads as "another address"): reason, it never names a wrong version; recorded urls are written by our own migrations; a follow-up if the Lead wants it.
* R2-2 (nothing ties `writtenFor` to the words): reason, nothing shipped yet; question 3 (store the text with each version) is the real fix.
* R2-3 (a row recording another kind's url): a data error the page cannot detect; listed only.
Commits after 91ec01da are records only (this body file and `product/screens/IR-13/review.md`, `break-report.md`).

Round 3 (diff-only from 91ec01da, asked by Lead 45 on #5628) at 6332c05fb6aa6b031e480c39bd91d7c28dccbcd4: reviewer **Approve** (0 Important; no app or test file changed since 91ec01da; every round-1 and round-2 finding answered). N4 (two Done-when lines in this body claimed more than the tests' current names): fixed in this body file. REVIEW.md §6 counts this as round 3: it needs the Lead's `Lead allows round 3:` line on #5628 (none found when the reviewer read the PR).

(Superseded: a round-3 Approve needs a `Lead allows round 3:` line, none was posted, so a fresh reviewer took over, REVIEW.md §6.) Round 3 reviewer verdict was Approve 6332c05f.

**Fresh reviewer (REVIEW.md §6; a reviewer context with no earlier round on this PR, Opus) on the whole head 94b97670ec689bbae90dd9fa3b7f0bc03cf9ce6c** (`product/screens/IR-13/review-fresh.md`): Changes, 2 Important, 3 Nit, 2 Pre-existing; journey score 9/10.
* Important 1 ("The firm's Owner can cancel the plan from Plan and billing": R1.91 and R1.22 are Partial in CAPABILITIES): fixed in 00097684 ("How a firm ends its plan is not settled yet.").
* Important 2 ("The firm's Owner decides who has an account": Admins hold `agent/staff:manage` too): fixed in 00097684 ("its Owners and Admins invite people").
* Nits (an unclear payment sentence; the tab title typed "ExpatReady" instead of `APP_NAME`; the test clicked one footer link of four): fixed in 00097684.
* Pre-existing: `graph.mjs`/`GRAPH.md` do not see routes added through modules; the outside frame has no skip link. Left as they are.
Fresh reviewer round 2 (diff-only from 94b97670) at 000976848ea038d1f8407b1f9d4e107696b4aff5: **Approve**, 0 Important, 0 Nit; both Importants and all three Nits fixed at the root.

Fresh reviewer: Approve 000976848ea038d1f8407b1f9d4e107696b4aff5
Reviewer: Approve 000976848ea038d1f8407b1f9d4e107696b4aff5
(Both staged for the Lead to check and post, P-911: the fresh reviewer's line for review-rounds, REVIEW.md §6, and the label guard's line. The commits after 00097684 change only records: this body file and `product/screens/IR-13/review-fresh.md`. The Lead posts the lines on the head the Lead reads.)

## Merge batch #5696 (run 47771619575; batch #5534 + #5628), Lead 49 via Founder desk 3

Batch failures covered: neither red part is IR-13's. IR-13 changes no API, no table and no case page (public /legal pages, the footer on pricing and signup, records); both reds test case tables, which #5534 walls (CS-W4 part 2).
- `shard (20)`, `check_csc1s_decision_browser.cjs` (TimeoutError twice): on IR-13's head cad2790ba1 merged with main 681e491cc0, isolated copy, 52 passed, 0 failed.
- `regression`, C7.8 (C7.8-12 "a configuration person 403" read [403,404,404] twice): on IR-13 + main, 20/20 passed, C7.8-12 [403,403,404]. On #5534's head 230302d955 alone, the same line fails the same way, [403,404,404].
- The passed-on-retry lines of the batch comment (fo4p2b PA1, g1 source register C5.4 BR-11, pf18ns bell) touch no IR-13 file; qa rates them (B122 F5).
- Lead 49 on #5628 (#5590's read, run 47771805440): L1's sign-up line now accepts the version as stored or in IR-9's words ("15 Nov 2026"), with #5590's `versionWords` rule copied into the test, not imported: the import would break IR-13 if it merged before #5590 (not on main). In 4ac19ca357: 43/43 on IR-13 alone, 43/43 on IR-13 merged with #5590's head (sign-up reads "version 15 Nov 2026"). Diff-only re-review (`screens/IR-13/review-fresh.md`): Approve 4ac19ca357, one Nit not taken (the copy lacks #5590's impossible-month guard; no stored version is one).
- A green full run on the pushed head (`/run full`, P-731) follows the push and is linked here.

Batch failures covered: run 47803761251 (#5628 alone on main, draft #5765; it left the queue at 11:27 UTC) and run 47796647082 (batch #5750, #5628 + #5686): `shard (16)` failed only `check_ir13_legal_browser.ts`, twice, on the three "IR-13 L1: sign-up names … recorded version" lines: after #5590 (merged 09:31 UTC) sign-up shows "version 15 Nov 2026" and cad2790ba1's L1 looked for "sample-2026-11-15". Fixed in 4ac19ca357 (L1 accepts the stored version or IR-9's words): 43/43 on IR-13 alone and 43/43 with #5590. Run 47771619575 (batch #5696): `shard (20)` csc1s and `regression` C7.8-12 are #5534's (above: green on IR-13 + main, C7.8-12 red on #5534 alone; Mergify's bisect: "your PR is not the cause of the failure").

Records-only re-Approve on the pushed head 90d53692e7 (`screens/IR-13/review-fresh.md`; code unchanged since the diff-only Approve on 4ac19ca357); the tail after it is records only (this file, the review and the comments file).

Reviewer: Approve 90d53692e7596f5829f824933f89a4639032d45d

## Questions (also as 'Question for the tech lead' PR comments)
1. **Question for the tech lead: once IR-3 and IR-1 merge, should the footer move into `Frame` (every public page, including Sign in and the invitation pages) instead of each page placing it?** Recommendation: yes, as a small follow-up after the shell order (IR-3, IR-1, IR-2a), so this PR touches neither `frame.tsx` nor `App.tsx` now. It would also add the footer to Sign in, `/sign-up/verify`, `/sign-up/invited` and `/invitation` (reviewer's question 1) and give it the footer landmark (breaker F2).
   **Answered, Lead 46 on #5628 (05:44 UTC):** yes; once IR-3 and IR-1 have merged, the footer moves into `Frame` as a small follow-up; this PR touches neither `frame.tsx` nor `App.tsx`.
2. **Question for the tech lead: the row says every legal sentence is marked "in Details"; the build marks each section (and the intro) with "Unconfirmed: no counsel" in the text and puts a "Sample wording" notice at the top. Is that what was meant?** Recommendation: keep it; each mark sits beside the sentences it covers.
   **Decided, Lead 46 (relayed to this lane, 7 Dec):** keep it as built: "Unconfirmed: no counsel" under each section (and the intro), with the "Sample wording" notice at the top; no separate Details block.
3. **Question for the tech lead: only a version's name and url are stored, not its text; the page's words are tied to version `sample-2026-11-15` in code (`writtenFor`), and a newer version says its text is not here yet. Should a later row store the text with each version?** Recommendation: yes, before any real (counsel-reviewed) terms are published; it needs a migration, so not in an IR row.
   **Decided, Lead 46 (relayed to this lane, 7 Dec):** yes: a later row stores each terms version's exact text with the version, so what a person accepted stays provable. It needs a migration, so it is not part of this IR row; until then the page's words stay tied to `writtenFor` (`sample-2026-11-15`) and a newer version says its text is not on the page yet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow8r6FzE73uWKoHf3B

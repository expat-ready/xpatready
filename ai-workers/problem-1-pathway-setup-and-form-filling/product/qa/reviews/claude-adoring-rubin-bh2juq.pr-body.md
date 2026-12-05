Title: screens: BK-384 — ExpatReady with the area's name in the header and tab; the "Release 1 screens" box moves into the staff menu

**What and why.** BK-384 (UX-N1, a UX row, not an R1 item). The founder decided P-926 on 5 Dec: "ExpatReady everywhere (Recommended)". People see ExpatReady with the area's name beside it (ExpatReady · Content, ExpatReady · Cases, ExpatReady · Console). "Product Studio" and "Pathway Configurator" become internal names only. EXPERIENCE §1 and PRODUCT §4 already say this (records PR #5154, which also adds the BK-384 row). Started by the desk for Lead 27.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md on main (BK-384 is only in records PR #5154), open PRs (none touch the header, the tab title or the Home box; #5142 is the audit that found it, records only), remote branches (none for BK-384), main's code (the row's grep, below) and qa/BUGS.md; none. QA-390 (the tab title said "Product Studio" on case pages) is fixed by this too.

**Done when** (each line names the test that proves it):
1. The row's grep finds no on-screen "Product Studio", "Pathway Configurator" or "Release 1 screens" (names in comments and code identifiers may stay). Test: `tests/check_demo_link.ts`, "BK-384 pass: the web app's code (comments aside) has no …", which walks `web/src` and `web/index.html` with the comments stripped, plus its own fail line (the search finds the words when they are on screen). The browser check also reads every page it walks (text, tips, labels, alt) for the three phrases.
2. The tab title and header read "ExpatReady · <area>" on Content, Cases and Console. Test: `tests/check_bk384_names_browser.ts` N1, on all three areas.
3. The staff Home still reaches every Release 1 screen through the left menu. Test: `check_bk384_names_browser.ts` N3 clicks each Work link from Home and checks it lands on its own address, not "page not found"; `check_demo_link.ts` checks each address against the app's routes.

Stop after 3 tries (none failed past try 1 on the same test; two test fixes, below).

**Plan, as built:**
- **Header** (`components/frame.tsx`): the ExpatReady logo (its alt now "ExpatReady", one word, was "Expat Ready"), then the area's name beside it ("Content", "Cases", "Console"). The header element carries `data-app-name="ExpatReady · <area>"`. New helpers `APP_NAME`, `appName(area)`, `tabName(page, area)`. The Studio's subtitle "Pathway Configurator" and the sign-in page's are gone.
- **Tab title:** "<page> · ExpatReady · <area>", keeping QA-80's page name first: "Fields · ExpatReady · Content", "Firms · ExpatReady · Console". On the area's own first page the page name is the area's, so the tab reads "ExpatReady · Cases", not "Cases · ExpatReady · Cases". Content is set in `App.tsx`, the case area now in `Frame` (it set none, so case pages showed "Product Studio" from `index.html`), and the console in `modules/system/frame.tsx`. `index.html` says "ExpatReady".
- **Other on-screen words:** the case area's way back reads "Content" / "Content (as Configuration author)"; the release pill's name and tip say "open its set-up in Content"; the not-a-case-person notice says "works in Content".
- **The box:** the staff Home's "Release 1 screens" box is removed (`home-page.tsx`; `PlatformFrame`'s `intro` prop goes with it). Its links that My account did not already list become the staff left menu's **Work** group, first in the menu (`release-one-menu.tsx` now holds only the lists): Leads, Prospects, Bookings, Clients, Cases, Reports, Complaints, Web form. The two public pages (Public booking page, Pricing) sit last in a dashed **Demo · public pages** group (EXPERIENCE §1 [M] "Demo chrome visually separate"). The box's "Product Studio" link is dropped: firm staff are refused there. Team, Licences, Security, Terms, Profile and Availability were already My account entries. Below 768 px the groups show as named rows above the page. Leaving Content or Cases gives the tab back "ExpatReady".
- **Studio menu:** "Release 1 › Release 1 screens" becomes "Elsewhere › Staff home" (still → /home). The console's place line and sign-in heading say "Console" / "Sign in to ExpatReady · Console".
- **Suites updated for the new words:** `check_bk3_frame_browser.cjs`, `check_bk3_links_browser.cjs`, `check_bk4a_browser.cjs`, `check_bk5_start_browser.cjs`, `check_screens_qa_1029_browser.cjs`, `check_pf17_console_browser.ts`, `check_pf21rs_browser.ts`, `check_demo_link.ts`; `tools/demo-smoke.mjs` walks "Staff home (/home)" instead of the box.
- Module cards: `web/src/MODULE.rows/BK-384.md` added, `DEMO-LINK.md` brought up to date.

Docs read: none (no new library API).

**Builder's choices to check (never silent):**
- The header shows the **logo** as "ExpatReady" and the area's name beside it as text; it does not repeat the word "ExpatReady" in text next to the logo. The literal "ExpatReady · <area>" is the header's `data-app-name` and the tab title. If the tech lead wants the word in text too, it is a one-line change.
- The Work and Demo groups are shown to **every signed-in staff member**, as the box was. Each page still checks its own keys, so a role without a key sees that page's refusal. Filtering the entries by key would need each page's key, which the row does not give (I did not guess them). Question 1 below.
- The firm staff frame's title (the firm key, "sample-firm") is unchanged: it is not one of the three areas the row names, and the audit's "firm's name" fix is a separate finding.
- Outside the row's touch list, but needed for its Done when: `modules/system/frame.tsx` (the Console's header and tab), `modules/platform/frame.tsx` (the Work menu), `pages/sign-in.tsx` (its "Pathway Configurator" subtitle), `tools/demo-smoke.mjs` (it looked for the box).
- Server start-up log lines ("Product Studio on http…") and comments keep the internal name: they are not on screen.

**Checks and results** (cloud copy, 5 Dec; isolated copy `bk384` on :4466, never :4400; live AI off):
- After review round 1 (head aaf5c96): `check_bk384_names_browser.ts` exit 0, **33/33** (adds the Demo group, no Content link, a refusal on any link fails, and N4: leaving Cases or Content gives the tab back "ExpatReady"); `check_demo_link.ts` exit 0, 10/10. Try 2 of the browser check failed on its own locator (the 375 px rows repeat each link), fixed by clicking in the side menu.
- Round 0: `tsx studio/tests/check_bk384_names_browser.ts 4466 xr_studio_bk384`: exit 0, 30/30 (N1 header and tab on Content, Cases, Console, each with a fail line; N2 no old names on any page walked, sign-in included; N3 no box, the Work menu lists all 11, each click lands, signed out no menu; no page error). Try 1 failed on the test's own locator (two `header` elements on the console page: its page header), fixed to `header[data-app-name]`.
- Round 0: `tsx studio/tests/check_demo_link.ts`: exit 0, 9/9.
- `npx tsc --noEmit` (web): exit 0. `module-cards.py`: exit 0.
- `run-suites.sh --changed origin/main..HEAD` selects every suite (309: `index.html` is shared by every page), so, as the skill says, I ran only the suites of the files I touched, each on its own isolated copy, with run-suites' own `tsx --tsconfig api/tsconfig.json`: `check_bk3_frame_browser.cjs` exit 0, 431/431; `check_bk3_links_browser.cjs` exit 0, 56/56; `check_bk4a_browser.cjs` exit 0, 48/48; `check_bk5_start_browser.cjs` exit 0, 46/46; `check_screens_qa_1029_browser.cjs` exit 0, 64/64; `check_pf17_console_browser.ts` exit 0, 32/32; `check_pf21rs_browser.ts` exit 0, 67/67; `check_pf18h_home_browser.ts` exit 0, 25/25; `check_b148_words.ts` exit 0. (pf21rs and pf18h first failed in my runner without `--tsconfig`, a TransformError on decorators, no code cause, and passed when re-run as run-suites runs them.) The PR's own check runs the rest when it is ready.
- `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: exit 0, 413 → 413.

**Review round 1** (Opus screen-reviewer on 4cb626f, `product/screens/BK-384/review.md`): Changes, 2 Important, 3 Nit, 2 Pre-existing. Answers:
- I1 (the tab kept "ExpatReady · Cases" after leaving): fixed in 7c00b15, both effects reset to "ExpatReady" on cleanup; test N4.
- I2 (a Content link refused to firm staff; demo links unmarked): fixed in 7c00b15, Content dropped, the public pages in a marked Demo group, N3 fails on a refusal.
- n3 (Work below 20 entries; no heading at 375 px): fixed in 7c00b15, Work first, each row named.
- n4 (the console's "ExpatReady console" place line): fixed in 7c00b15.
- n5 ("Your firm" shown to content staff): fixed in 7c00b15, now "Elsewhere".
- Pre-existing 6 (the firm key in the staff header) and 7 ("Expat Ready" as two words elsewhere): not this row; see Question 2.

**Review round 2** (the same Opus reviewer on 7b38d94, the diff since 4cb626f; `review.md` "Round 2"): **Approve**, 0 Important, 1 Nit; journey score 9/10 (round 1: 7/10). Its own copy: `check_bk384_names_browser.ts` 33/33, `check_demo_link.ts` 10/10, axe 0 violations at 1440, 1024 and 375 px, workspace-tab switching keeps each tab's own title. Commits after 7b38d94 are records only (`qa/reviews/…pr-comments.md`, `screens/BK-384/review.md`); no app or test file changed.
- Nit 8 (with Work first, Home is no longer the staff menu's first entry; `check_pf18h_home_browser.ts:274` reads the first entry of My account, so it still passes): left as is, for the tech lead. Question 3.

**CodeQL (alert 165, "Incomplete multi-character sanitization", high, on `tests/check_demo_link.ts`):** the tech lead (Lead 29) chose to fix the code, not dismiss the alert. In ac142c6 the test's `strip()` no longer removes HTML comments (`web/index.html` has none, so a word inside one now counts as on screen: the check fails closed). On ac142c6: `check_demo_link.ts` exit 0, 10/10; `check_bk384_names_browser.ts` exit 0, 33/33 (isolated copy, live AI off). **CodeQL is green on ac142c6** (CodeQL and the three Analyze jobs: success). Diff-only re-review (round 2b, P-916, `review.md`): **Approve ac142c6**, 0 findings. Commits after ac142c6 are records only (this body, `pr-comments.md`, `review.md`).

**Before and after** (screenshots stay on this copy, git-ignored: `product/screens/BK-384/screenshots/bk384-content@1440.png`, `bk384-cases@1440.png`, `bk384-console@1440.png`, `bk384-staff-home@1440.png`): before, the header read "Product Studio / Pathway Configurator" and the tab "Fields · Product Studio"; case pages' tab "Product Studio"; the console "ExpatReady console"; the staff Home opened with a 22-link "Release 1 screens" box. After, "ExpatReady | Content", tab "Fields · ExpatReady · Content"; "ExpatReady | Cases", tab "ExpatReady · Cases"; "ExpatReady | Console", tab "Firms · ExpatReady · Console"; the Home starts with its own "Home" and the left menu has a Work group.

**On the demo:** http://localhost:4400/ — the header reads ExpatReady with "Content" beside it and the tab "Immigration programs · ExpatReady · Content". Open Cases: "ExpatReady · Cases". Studio menu › Elsewhere › Staff home, sign in as a Sample staff member: no box; the left menu's Work group (first) opens Leads, Prospects, Bookings, Clients, Cases, Reports and the rest; the dashed Demo group holds the public booking page and Pricing.

**Cost:** US$0 (no model call). Context share: about 30% of this session.

**Questions** (each with my recommendation):
1. **Question for the tech lead: filter the Work menu by keys?** Today every signed-in staff member sees all 8 Work entries and the 2 Demo entries, as they saw the box. Recommendation: a small follow-up row that gives each entry the key its page checks (as `ACCOUNT_SECTIONS` does), once those keys are listed; not in this row, to avoid guessing them.
2. **Question for the tech lead: the logo's alt changes from "Expat Ready" to "ExpatReady".** The audit counted "Expat Ready" on 121 screens (tab titles of the sign-up pages, cards). This PR changes only the header's logo alt; the rest is a separate wording sweep. Recommendation: one row for the sweep.

3. **Question for the tech lead: Home first or Work first in the staff menu?** The reviewer's Nit 8: Work now comes before My account, so "Home" is no longer the menu's very first entry (UXL-08 said "Home first, Tasks second" for My account). Recommendation: keep Work first (the founder's ask was to reach the Release 1 screens from the menu without scrolling), and the pf18h check's words become "first entry of My account" in the next screens PR; or I move Home above Work here if you prefer.
Reviewer: Opus screen-reviewer (P-303), at most two rounds (P-916). Lines for the gate are staged in `product/qa/reviews/claude-adoring-rubin-bh2juq.pr-comments.md`.

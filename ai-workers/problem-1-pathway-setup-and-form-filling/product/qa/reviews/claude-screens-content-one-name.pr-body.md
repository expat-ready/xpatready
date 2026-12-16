Title: screens: C11.10, BK-3 — QA-1303: one on-screen name, "Content" (home, menu, tab titles, place line, Back links), and no "Content →" from the firm's case pages (shared: contracts/runtime.ts, one sentence changed)
Base: main · Head: claude/screens-content-one-name · Draft

**What and why.** FILM-CONFIGURATOR, second part (the tech lead's row, Lead 3, 15 Dec; Lead 4's answer on #7276, comment 7743882722, option (a)): **QA-1303 is resolved by P-926: the on-screen name is Content.** PRODUCT §4 (P-926, kept by P-984) says the module shows as "ExpatReady · Content" and "Pathway Configurator" is an internal name only. The bug's "one name" is met by making every on-screen name of the module "Content". The case pages' "Content →" link was left for later in #7276 and waited for #7272 (merged 16 Dec, 05:07 UTC); it is in this PR.
1. **One name.** The module's home, menu item, place line, Back links and every sentence that pointed to it said "Immigration programs"; they now say "Content", the name the header already shows. The browser tab of the home and of every combination page reads "ExpatReady · Content". It read "Immigration programs · ExpatReady · Content", with two names for one place.
2. **No link from the firm's pages.** A case page's place line showed firm staff "Content (as Configuration author) →", a way into our own staff's area. It now shows only to a Studio person (the Configuration author, Content reviewer or Approver), and reads "Content".

**Plan (done).**
1. `web/src/App.tsx`: the menu item and the not-found page's Back ("Back to Content"). `web/src/components/where.ts`: the home's crumb and the combination pages' first crumb (the address-only line). `web/src/pages/combination.tsx`: the place line's first crumb and Back. `web/src/pages/programs.tsx`: the home's h1.
2. Sentences that name the page, now "Content": `structure.tsx` (Back, intro, tips, the "Added …" note), `to-review.tsx` (the empty state and its button), `release.tsx` (Back links), `start.tsx` ("Continue to Content"), `ai.tsx` (empty state) and `add-to-structure.tsx` (the preview line). The same words were changed in code comments (levels.tsx, start-setup.tsx, programs.tsx, to-review.tsx).
3. `web/src/components/frame.tsx` WhereLine: the case area's other-area link only for `isStudioPerson(me)`, always "Content". The Studio's "Cases (as Case officer) →" is unchanged.
4. `contracts/runtime.ts` `notReadyForCases` (**the runtime area's file**, named in the title; one sentence, no logic): firm staff read it in the New case list and in a refused case's 409, and it said "to fix in Immigration programs". It now says "to fix in Content". Review round 1 found it (R1-I1).
5. `tools/demo-smoke.mjs`: its first screen waits for the h1 "Content".
6. Tests: new `tests/check_qa1303_content_one_name_browser.cjs`. 45 test and acceptance files named the old words (most in step labels); all now say "Content". Three suites pinned the old link and now pin the new rule:
   - `check_bk3_frame_browser.cjs`: no other-area link for the case officer; at 375 px the Approver's "Content →" opens the Studio as the Approver.
   - `check_bk4a_browser.cjs`: the case officer has no link; the case's release pill takes the frame link's old place as the way to the Studio "(as Configuration author)", said once, Back changes nobody.
   - `check_bk384_names_browser.ts`: the link reads "Content" for a Studio person and is absent for the case officer.

**Left for later (not in this PR).**
- **The case's release pill** (`runtime/cases.tsx`, "Release N (as Configuration author) →", in the case's Details). It is a second link from a firm's case page into Content. QA-1303 names only the "Content →" link, and the tech lead's ask names only that link, so it stays (Questions).
- The tab of a combination page now reads "ExpatReady · Content" (the area's), as every other page reached from the menu item does. Naming the combination in its own tab ("Visitor visa · ExpatReady · Content") would be a new behaviour; not asked.
- History records (qa/reports, `tests/qa/README.md` rows, DECISIONS) keep their words (records keep their facts, P-188).

**Checks and results** (each command and its exit code; each on a fresh isolated copy, `isolated.sh screens_c1303 4462` or `screens_q1303 4463`):
- `node studio/tests/check_qa1303_content_one_name_browser.cjs 4463 xr_studio_screens_q1303`: 26/26, exit 0. At 1440 and 390 px it checks:
  - the home's h1, tab, place line and menu item;
  - a combination page's tab, its place line "Content › Retail › …" and Back;
  - no "Immigration programs" in the text, tab or hover tips of 10 Content pages;
  - no "Content →" for the case officer;
  - "Content" for the Approver, which lands on /content as the Approver;
  - axe WCAG 2.2 AA on the home (0 violations), no sideways scroll, no console errors.
  Try 1 crashed on the configured sample's load (over the request's 30 s default; now 240 s). Try 2 read the combination's place line before its data was in (the address-only "Content › Combination"); it now waits for the Pathway type crumb. **Fail test:** the same check on main's code (my source changes stashed, web rebuilt, fresh copy): 9 passed, 17 failed, exit 1. Every QA-1303 point fails at both widths: the h1, tab, place line, menu and Back say "Immigration programs", and the case officer has the link. The Approver's steps pass on main too, as they should (that link existed for them).
- The suites this change touches (each on a fresh copy, exit 0):
  - `check_bk3_frame_browser.cjs` 431/431, `check_bk4a_browser.cjs` 48/48, `check_bk384_names_browser.ts` 35/35, `check_ir12_front_door_browser.ts` 55/55;
  - `check_screen01_browser.cjs` 116/116, `check_w1_programs_s2.cjs` 90/90, `check_c1116_one_way_in_browser.cjs` 31/31, `check_w1_structure_browser.cjs` 154/154;
  - `check_screen02_slice1.cjs` all passed, `check_k13_names_browser.cjs` 125/125, `check_qa1313_configurator_first_look_browser.cjs` 22/22;
  - `check_bk5_start_browser.cjs` 46/46, `check_w1_s1s2_fix.cjs` 30/30, `check_focus_ring_browser.cjs` 31/31, `check_uxa2_to_review_browser.cjs` 56/56, `check_w1_qa51_52_54.cjs` 21/21, `check_screen01_smallfix.cjs` all passed, `check_bk4b_handoffs_browser.cjs` 45/45;
  - `check_m4_demo_smoke.ts` 13/13 (the demo walk's first screen is now "Content").
  A first run shared one copy between suites, and five failed on its leftovers: the sample was already loaded (409), and a "2" To review badge broke a menu regex. The ir12 and bk384 suites need `PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`. All five pass on fresh copies with those settings.
- `npm run typecheck`: PASS, no new type errors (15 known, 0 fixed). `npx eslint` on every changed script and source file: exit 0.
- **Review round 1 on 17ea8930dd** (fresh reviewer, whole head): Changes (1 Important, 2 Nit, 1 Pre-existing; journey 8/10). Answers, all fixed in the next commit:
  - R1-I1, `check_s4_startable.ts:51` was renamed to expect "to fix in Content", but its source sentence (`contracts/runtime.ts:427`) still said "Immigration programs". That sentence is also on screen for firm staff. Fixed in the contract (and its doc comment). After the fix, each on a fresh copy: `check_s4_startable.ts` 10/10, `check_v3b1_openable.ts` 25/25 (it reads the same `why`), `npm run typecheck` PASS (15 known). My first sweep searched `api/`, `tools/` and `engine/` but not `contracts/`; a repo-wide grep now finds the old words only in code comments.
  - R1-N1, `check_ir12_front_door_browser.ts` BR-4's `getByRole("link", { name: "Content" }).first()` could match the header's "Content home" link. It is now scoped to the menu, with `exact: true`: 55/55.
  - R1-N2, two stale comments in `frame.tsx` (the leave-as-Studio note and the recording note) reworded.
  - Pre-existing: the release pill, as in Questions.
- A fresh reviewer's whole-head review of the final head is posted as `Reviewer: <verdict> <full head SHA>` (REVIEW.md §6). No commit follows it (lane rule).

**Before and after:** before, the header said "ExpatReady · Content", the menu and the home's h1 said "Immigration programs", and the tab said "Immigration programs · ExpatReady · Content". The case officer's case page offered "Content (as Configuration author) →". After, all of them say "Content"; the tab reads "ExpatReady · Content"; the case officer's line has no link to Content. Screenshots are in `product/screens/QA-1303/screenshots/` on the lane's copy (git-ignored).

**On the demo:** at :4400, open the set-up screens: the menu, the heading and the tab all say Content. Open a case as the Case officer: its line has no "Content →". Switch to the Approver: "Content →" is there.

**Cost:** US$0 (no AI call).

**Context share:** about 30% of this session.

**Risk:** low. The changes are words, plus one condition on a link. A test or script that looks for "Immigration programs" or for the case officer's "Content (as Configuration author)" link now fails: every suite in this repository that did is updated here. The one shared file (`contracts/runtime.ts`) changes one sentence.

**How to revert:** revert this PR.

**Explainer**
What changed: the set-up module now has one name on screen, "Content", in its header, menu, home heading, browser tab, place line and Back links. The firm's case pages no longer link firm staff into it.
Why: QA-1303 (film path: one module, three names), resolved by P-926 (the on-screen name is Content), as the tech lead decided on #7276.
What could break: anything that reads "Immigration programs" on screen (demo scripts, film notes) or expects the case officer to have a "Content →" link.

**Questions** (each with my recommendation):
- Question for the tech lead: the case's **release pill** (`runtime/cases.tsx`) still takes the case officer into Content "(as Configuration author)". QA-1303's "no link from the firm's pages" could cover it too. I recommend a small runtime-lane row: show the release as plain text to firm staff, and keep the link for Studio persons. Note: `check_bk4a_browser.cjs` now uses the pill to reach the Studio, and would change with it.
- Note for the tech lead: QA-1303's row in `qa/BUGS.md` can be marked "resolved by P-926: the on-screen name is Content" once this PR merges (builders don't edit the bug list's status here).

**Duplicate check:** searched open PRs (REST, every open PR's title and body for "QA-1303" and "Immigration programs"): none. #7267 (F-10) owns `sign-in.tsx` only, which this PR does not touch.

Docs read: none (no new library API)

**Done when:** `tests/check_qa1303_content_one_name_browser.cjs` exits 0 on a fresh isolated copy and exits 1 on main's code. At 1440 and 390 px:
- the home's heading, menu item, tab and place line say "Content";
- a combination page's tab is "ExpatReady · Content" and its line starts "Content › Retail";
- no Content page says "Immigration programs";
- the case officer's case page has no link to Content, and a Studio person's has "Content".

Stop after 3 tries on the same test (lane rule). Tries used: 2 on the new check (above).

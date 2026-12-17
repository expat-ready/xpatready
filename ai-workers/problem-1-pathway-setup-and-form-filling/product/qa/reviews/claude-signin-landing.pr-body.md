Title: screens: R1.80 SIGNIN-LANDING — firm staff sign-in lands on Home; Sign out keeps no page; Home's first section fits the role
Changes shared files: `web/src/components/workspace.tsx`, `modules/platform/frame.tsx`, `modules/platform/session.ts`, `front-office/sales/sales-frame.tsx`, `modules/platform/home/home-page.tsx` (one new file `home/role-section.tsx`); plus, after review round 1, one optional filter on the cases list: `GET /api/runtime/cases?mine=1` (`api/src/runtime.ts`, `api/src/case-access.ts`, and the shared contract `contracts/runtime.ts`'s `CaseListQuery`, which is additive). No schema, no migration. Live AI off; US$0.

## Explainer
What changed: after **Sign out**, every open window of the browser goes to the front door `/` and keeps no page or tab. After **sign-in**, everyone lands on **/home**. A page asked for while nobody was signed in (a deep link: typed, or followed from a link) is kept only when the role may open it, and only for that sign-in. A different person never inherits the last person's page. Home now starts with a section for the person's role: the Owner gets "Your firm at a glance", Sales (the front office) gets "Your leads", and a case officer or case manager gets "My cases" (their own open cases).
Why: R1.80 SIGNIN-LANDING (FILM-1-READY; the founder, 17 Dec: "fix today"). The founder signed out as Sales on Leads, signed in as the Owner, and stayed on Sales's Leads.
What could break: (1) every flow that signed out and then signed in again on the same page now goes through `/` and lands on /home. Thirteen existing suites followed that old path and are updated (list below). (2) A sign-in at a page the role may not open now goes to /home with a note, where it used to show that page's own refusal. (3) Home gets one more section at the top.

## What and why
Row R1.80 / SIGNIN-LANDING-FIX (the tech lead's Lead 9 brief):
1. After Sign out, go to `/` and keep no page.
2. After sign-in, everyone lands on /home. Go back to the asked page only for an explicit deep link this role may open, else /home. The goal is dropped at sign-out and never taken from another tab's session.
3. Home's first section fits the role.

How:
* `platform/session.ts` records how a sign-in arrived: `same` (the same person again, e.g. after a session expired), `deep-link` (nobody was signed in on this page before), or `other-person`. Sign out clears it, and so does a sign-out in another window. `pendingArrival()` and `settleArrival()` read and clear it.
* `platform/frame.tsx`: `useSignInLanding(who)` decides once the person is known, only in the shown workspace tab, before the page is drawn:
  * the same person keeps the page;
  * a deep link the role may open (`mayOpen`) keeps the page;
  * anyone else, and a deep link the role may not open, gets `navigate("/home", { replace: true })`;
  * the refused link carries `{ notOpened }` for Home's note.
  * `mayOpen` asks for the record key on a case or client record page (`agent/case:show` / `agent/client:show`), and otherwise for the longest-prefix section of the account menu, read through `visibleSections`.
  * The Sales frame (`sales-frame.tsx`) calls the same hook.
* `components/workspace.tsx`: Sign out, in this window and through the `signout` broadcast in every other window, starts one fresh tab at `homePageHref()` (`/`), so no tab keeps a page.
* `home/role-section.tsx` (new) and `home-page.tsx`:
  * The role's section comes first, above "Get your firm ready": Owner "Your firm at a glance" (Cases, Open leads, Leads nobody owns); Sales "Your leads" (My open leads, Leads nobody owns); case officer or manager "My cases": their own open cases only (up to 5, then "See all your cases"). The list reads `GET /api/runtime/cases?mine=1`: the new `staffOwnCaseWhere` keeps the open cases where the person is the client's file owner or holds an open team row, by `caseScope`'s own rule, whatever else their keys let them see.
  * Each figure is a link, and counts stop at "100+".
  * On a payment hold, the section steps aside like the rest of Home.
  * The refused deep link shows "You are on your Home: <page> is not one of your role's pages, so you signed in to your Home."
  * `SALES_INTAKE` (#7540) already maps to the Sales section.
* STRAY-SIGNIN-GATE's in-place card for a deep link stays. Its suite passes (99/99), with G6 now expecting the front door after Sign out.

Touch list: as briefed (frame.tsx, session.ts, sales-frame.tsx, workspace.tsx, the home page, and new tests). `front-door/root.ts` is only imported (`homePageHref`), not changed. Beyond the touch list (review round 1, I1): `api/src/runtime.ts`, `api/src/case-access.ts` and `contracts/runtime.ts` (the `mine` filter); card rows `api/src/MODULE.cases.rows/SIGNIN-LANDING.md`. Not touched: cdk, sign-in server files, SOCIAL-SIGN-IN (#7580), `.github/`, and gate files.
Tests beyond the touch list, each changed only to follow "Sign out → front door, then sign-in → /home" instead of "stay on the page":
* `check_stray_signin_gate_browser.ts` (G6)
* `check_fo4_sales_browser.ts`
* `check_aud4s_activity_log_browser.ts` (R2-M1, DW1b)
* `check_pf31_multitab_browser.ts`
* `check_pf4br_web_refresh.ts` (W5, W9, W10)
* `check_pf4bp_passkey_list_browser.ts`, `check_pf4bp_passkey_page_browser.ts`, `check_pf4bp_su_step_up_browser.ts`
* `check_pf6a_frame_browser.ts`, `check_pf6f_callback_browser.ts`
* `check_qa1302_firm_frame_browser.ts` (FF8, FF9)
* `check_ir4_firm_ready_browser.ts` (FR1 reads the checklist after the role's section)
* `check_r15_staging_walk.ts` (staging-only; edited, not run here)

Duplicate check: searched `BACKLOG*.md` for "landing", "sign-in lands", "SIGNIN", "role-first" and "Home's first section"; searched open PR titles and branches for signin, landing, home and nav (#7525 NAV-HOME-FIX, #7572, #7540 and #7492 touch the same files, but none changes where a sign-in lands or Home's first section); and searched `main`'s code for `notOpened`, `pendingArrival`, `RoleSection` and "firm at a glance". No duplicate found.

Docs read: none (no new library API).

## Checks and results
Isolated copies (`tools/isolated.sh`, PLATFORM_IDENTITY=local, AI_LIVE=off, their own databases), with the Sample firm's finished story loaded by the Demo menu's own action (`tools/demo-golden.sh`).

**The row's test, `tests/check_signin_landing_browser.ts`.** Before = origin/main b2b78f4d (worktree, `SHOT_TAG=main`); after = this branch. Main fails 12 of 21 checks (9/21 pass, exit 1; run before step G existed). The head passes 22/22 (exit 0, run-suites, after the round-1 fix).

| Step | What | main b2b78f4d | head |
|---|---|---|---|
| J ×6 | Owner, Sales and case officer each sign in from `/` at 1440 and 390 px → /home with the role's first section | FAIL (first section "Get your firm ready" for all) | PASS |
| A | Sales on /front-office/leads → Sign out → `/` with no page or tab kept → Owner signs in → /home, "Your firm at a glance" | FAIL (card in place on Leads; Owner stays on Leads) | PASS |
| B | (b) allowed deep link: case officer at /cases/<id> (staging) → that case | PASS | PASS |
| C | refused deep link: case officer at /platform/team → /home + note "Team is not one of your role's pages…" | FAIL (stays on Team) | PASS |
| F | (c) refused deep link: Sales without `agent/case:show` at /cases/<id> (staging) → /home + note, no error page | FAIL (opens the case) | PASS |
| D ×2 | (d) Sign out in tab 1 → tab 2 keeps no staff page → Owner signs in in tab 2 → /home | FAIL (tab 2 stays on Pipeline) | PASS |
| G | "My cases" for the case officer, taken off one case's team: that case is gone, and the list is exactly their own open cases | not run on main (main has no "My cases" section, so it fails there by construction) | PASS |
| E | the same person signs in again after their session expired on Leads → Leads stays | PASS | PASS |

**Other suites on head**, run with `product/tools/run-suites.sh --only …`; every listed suite passed and each batch's final run exited 0:
* bk3_frame 156/156, demo_menu 9/9, stray_signin_gate 99/99, fo4_sales 47/47, pf4br_web_refresh 40/40, pf6f_callback 11/11, qa1302_firm_frame 32/32
* aud4s_activity_log 63/63, pf31_multitab 76/76, pf4bp_passkey_list 22/22, pf4bp_passkey_page 42/42, pf4bp_su_step_up 14/14, pf6a_frame 52/52
* ir4_firm_ready 26/26, pl18_home_today 23/23, pf5sp3_hold_banner 13/13, pf16_banner 29/29, bk384_names 35/35
* After the round-1 fix (the `mine` filter), the case-list suites: csv1_inputs 100/100, csw3_firm_scope 166/166, a24_case_number_api 23/23, corp_filters 46/46, a24_2_case_list 39/39, ij1_session_actor 45/45 (EXIT 0); signin_landing 22/22 (EXIT 0).
* After the last web change (the record keys in `mayOpen`): stray_signin_gate 99/99, qa1302_firm_frame 32/32, bk3_frame 156/156, demo_menu 9/9, pf6a_frame 52/52 (EXIT 0); signin_landing 21/21 (EXIT 0)
* `check_nav_home_fix_browser.ts` is not on main yet (#7525 is open), so it was not run.

Other checks:
* `npx tsc -p web --noEmit`: clean. eslint on the changed web files: no error (it prints a note about unused suppressions elsewhere).
* `run-suites.sh --changed origin/main..HEAD` selects every suite because shared files changed; the PR's own `pr-suites` runs them.

Done when (Lead 9): the four journeys and (a)–(d) pass on head and fail on main (table above); the STRAY-SIGNIN-GATE suites pass (99/99); a fresh `Reviewer: Approve <head>` is posted (pending: question below); and the PR is open.

## Before / after (main b2b78f4d | head)
Not every test step has a picture: B's case page is over the 300 KB image limit and is not committed.

**A: Sales on Leads → Sign out → the Owner signs in**
| main | head |
|---|---|
| ![main a2-after-sign-out](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-a2-after-sign-out.png) | ![head a2-after-sign-out](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-a2-after-sign-out.png) |
| ![main a3-owner-home](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-a3-owner-home.png) | ![head a3-owner-home](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-a3-owner-home.png) |

**C and F: refused deep links (case officer → Team; Sales without case keys → a case)**
| main | head |
|---|---|
| ![main c-officer-refused-deep-link](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-c-officer-refused-deep-link.png) | ![head c-officer-refused-deep-link](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-c-officer-refused-deep-link.png) |
| ![main f-sales-refused-case-deep-link](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-f-sales-refused-case-deep-link.png) | ![head f-sales-refused-case-deep-link](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-f-sales-refused-case-deep-link.png) |

**D: the second tab, after Sign out in the first, then the Owner signs in there**
| main | head |
|---|---|
| ![main d-second-tab-owner-home](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-d-second-tab-owner-home.png) | ![head d-second-tab-owner-home](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-d-second-tab-owner-home.png) |

**G: the case officer's My cases after leaving case C-2026-00004's team (head only)**

![head g](https://raw.githubusercontent.com/expat-ready/xpatready/87ba40f9153343d10dc5fbe14767a022aaf873f5/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-g-officer-my-cases-own-only.png)

**Home's first section by role, at 1440 and 390 px (row item 3)**
| main | head |
|---|---|
| ![main j-owner-home-1440](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-j-owner-home-1440.png) | ![head j-owner-home-1440](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-j-owner-home-1440.png) |
| ![main j-owner-home-390](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-j-owner-home-390.png) | ![head j-owner-home-390](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-j-owner-home-390.png) |
| ![main j-sales-home-1440](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-j-sales-home-1440.png) | ![head j-sales-home-1440](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-j-sales-home-1440.png) |
| ![main j-sales-home-390](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-j-sales-home-390.png) | ![head j-sales-home-390](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-j-sales-home-390.png) |
| ![main j-officer-home-1440](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-j-officer-home-1440.png) | ![head j-officer-home-1440](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-j-officer-home-1440.png) |
| ![main j-officer-home-390](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/main-j-officer-home-390.png) | ![head j-officer-home-390](https://raw.githubusercontent.com/expat-ready/xpatready/06157c7522f81aa36535a74644c35fdb42a94872/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SIGNIN-LANDING/screenshots/head-j-officer-home-390.png) |

Findings list (every page walked in each role, with severity and outcome): `product/qa/basics-sweep/signin-landing.md` (10 rows; the 4 Majors are fixed here). Built note: `product/qa/built/SIGNIN-LANDING.md`; card rows: `web/src/MODULE.rows/SIGNIN-LANDING.md`.

On the demo (:4400, after merge):
1. Sign in as Sales from the Demo menu and open Leads.
2. Sign out: you are at the front door.
3. Sign in as the Owner: you land on Home with "Your firm at a glance" first.
4. Open `/platform/team` while signed out and sign in as a case officer: Home, with the note.

Cost: US$0, live AI off. Context share: about 70%.

## Review round 1 (a fresh screen-reviewer on fe1ebfbd28; Block: 1 Important, 2 Nit), answered in 87ba40f915
Review: `product/screens/SIGNIN-LANDING/review.md`. Journey score: 7/10.
* **I1 (Important):** "My cases" read every case of the firm, closed ones included, because every seeded role holds `agent/case:view.all`. **Fixed (root cause):** the list now asks `GET /api/runtime/cases?mine=1`, which keeps the person's own open cases by `caseScope`'s own rule. New test step G takes the officer off one case's team and checks that the case is gone and the list is exactly their own open cases.
* **N1 (Nit):** the note shows again after a reload or Back to /home. Not changed: it lives in that history entry's state, as asked (one plain note for that landing), and clearing it at first show needs local state. Recommendation: leave it.
* **N2 (Nit):** exactly 100 cases shows "100+". Not changed: the list API reads at most 100 rows a page, so 100 is read as "at least 100".

## Review round 2 (the same reviewer, diff only fe1ebfbd28..629dbf141c): Approve
I1 is fixed. `check_signin_landing_browser.ts` passed 22/22 on the reviewer's own copy. The record is in `review.md` (Round 2). The only commit after 629dbf141c adds that record and this section (records only).

## CI after round 2 (Lead 9, 20:3x IST; ci run 50065913757 on 552f7ab7f7)
* **parts (7), `check_film_staging_signin.ts` F1** ("film: signing out: timed out (the page shows the sign-in card)"): mine. This PR had made the staging walk's film wait for the front door only. Its stub, like a browser that still holds a sign-in mark (IR-12 BR-1), shows the sign-in card in place.
  * **Fixed** in `check_r15_staging_walk.ts`: after Sign out, the front door or the sign-in card passes (film mode and the walk's own step 3).
  * **New check F13** in the stub: a Sign out that opens the front door at `/` (this PR's app). The film passes there and ends on the door.
  * **Failing first**, on this container: head 552f7ab7f7's two files give F1 and F2 FAIL with the same line as CI (exit 1); the fixed files give every check PASS, F1 and F13 included (exit 0).
  * **How it ran here:** the system ffmpeg stood in for Playwright's ffmpeg-1013 through a scratch PLAYWRIGHT_BROWSERS_PATH. Nothing was installed, and CI installs its own.
* **parts (9), `check_aud1a_insert_only.ts` DW3** ("the reset adds only its own platform.bypass lines …"): not reproduced; it passes 42/42 (exit 0, run-suites) in three places.
  * on main alone (3da16001);
  * on this head (552f7ab7f7);
  * on this head merged into today's main, as CI merges it.
  * This PR changes no reset, audit or seed code. CI failed it on both tries, so it may depend on what else runs in that shard. Recommendation: treat it as not this PR's, and re-run parts (9).

## Questions (for the tech lead, with my recommendation)
1. **(c) Sales → a case cannot happen on main as seeded.** Every seeded role holds `agent/case:view.all` and `agent/case:show`, so Sales may open any case.
   * Step F proves the refusal on the test's own copy by taking `agent/case:show` from Sales's two roles (Admin, Billing / Finance). Step C proves the same path with a case officer on Team.
   * #7540's Sales / Intake role (lists only) makes this real, and `SALES_INTAKE` is already mapped to the Sales Home section.
   * Recommendation: accept F as the (c) evidence now. Once #7540 merges, a follow-up can switch F to a seeded Sales / Intake person.
2. **Same files as #7525, #7572, #7540 and #7492.** I built from main and did not merge them, as briefed. Recommendation: whichever merges second merges origin/main on GitHub's conflict, then runs `check_signin_landing_browser.ts` and, once #7525 is on main, `check_nav_home_fix_browser.ts`.
3. **Not run here:** `check_r15_staging_walk.ts` is staging-only and its Sign-out step was edited to expect the front door. Recommendation: run it on the next staging walk.
4. **Beyond the touch list:** the `mine` filter changes `contracts/runtime.ts` (shared, additive), `api/src/runtime.ts` and `api/src/case-access.ts`. Recommendation: keep it here, because Home's "My cases" needs it and no existing endpoint gives a person's own cases. The other choice is to label the section "Open cases" and move the filter to a runtime row.
5. A fresh screen-reviewer, please, to judge the whole head and post `Reviewer: Approve <40-hex head>`.

Hand-over: state: the branch `claude/signin-landing` is pushed, and this body file asks the qa PR opener App for a draft PR. Nothing is marked ready and there is no label. What ran: the row's test on main (9/21, exit 1) and on head (21/21, exit 0), and the 25 suites listed above (all pass on head). Next step: round 2's Approve is posted for the head; the tech lead answers the Questions (above all 4, the `mine` filter beyond the touch list); on a conflict with #7525, #7572, #7540 or #7492, merge origin/main and re-run the touched suites.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrUPkEiknx9CyXsDXe

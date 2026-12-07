Title: IR-2a: one "Sample data" ribbon per page instead of the "(Sample)" suffix the screens add

**IR-2a (Lead 44 on #5580, the split of IR-2; second track, investor-ready audit #5503 §2 finding 3, screens 3-10), screens lane.** Values stay Sample (AGENTS rule 4, P-170). Live AI off, US$0, no priced button pressed, no migration, no schema, no API change. It stays unlabelled until its own qa walk passes and the Lead labels it.

## Explainer
What changed: a thin amber band at the very top of every page reads "**Sample data** · The people, firms, cases and prices here are made up, and nothing is a real application. Official values show their source." (prices added at Lead 46's ask on #5613: Plan and billing's price line lost its own "(Sample)", and plan prices are Sample, not founder-set) It is mounted once, at the app's root (`web/src/main.tsx`), so firm pages, client pages (the signing link) and the Content side each show it exactly once. Four screens no longer add their own "(Sample)" suffix: Plan and billing ("plus applicable taxes."), the case's decision history ("Refused · decided …"), a finding's rule tooltip ("Rule: …") and the Case team dialog ("IMM 5476 fills: … category RCIC."). The side panels pinned under the header below 1280 px (lifecycle, structure, library item) now start at the header's real bottom: the ribbon keeps a CSS variable, `--sample-ribbon-h`, at its visible height (on resize and scroll).
Why: the audit found "(Sample)" on every name made every demo frame look fake; the Lead's split puts one ribbon first, so the names can lose their suffix in IR-2b without leaving any screen unlabelled.
What could break: every page is 25 px taller at the top (in the page flow, not fixed; the sticky header sits at the top once the page scrolls). Known and left: the Studio's left menu (`App.tsx:105`, `h-[calc(100vh-3.5rem)]`) reaches 25 px below the window until the page scrolls (App.tsx is IR-1's and #5572's; a one-line follow-up there), and the client portal frame (`min-h-screen`) scrolls by 25 px (review Nit 4). Names stored in the sample files ("Client A (Sample)", "Representative (Sample)", "Team (Sample)") still carry their suffix: that is IR-2b.

## Plan
1. `web/src/components/sample-ribbon.tsx`: the ribbon (role="note", `data-sample-ribbon`, print hidden); its words and CSS variable in `sample-ribbon-words.ts` (plain .ts, so the api-side check can import them: types failed with TS6142 on 215053d392).
2. `web/src/main.tsx`: `<SampleRibbon />` once, inside `MaintenanceGate`, above `<App />` (not `App.tsx`: IR-1 owns its pill and footer lines and #5572 edits it).
3. Remove the suffix in `billing-page.tsx`, `case-decision.tsx`, `findings.tsx`, `team.tsx`.
4. (review I2) `components/lifecycle/index.tsx`, `pages/structure.tsx`, `pages/library-item-actions.tsx`: `top-14` → `top-[calc(3.5rem+var(--sample-ribbon-h,0px))]`.
5. The browser check below.

Not changed, for a follow-up (another open PR touches the file): `web/src/runtime/questionnaire.tsx` (#5592; a tooltip, "firm record (Sample)") and `web/src/runtime/documents-drawer.tsx` (#5518; "confidence n% (Sample)"). Kept on purpose: `eligibility-scores.tsx`'s "(Sample)" on a score line whose source is Sample rather than an official citation (it tells one line from another, which a page-wide ribbon cannot), and the Studio's "(Sample)" hints for authors writing made-up names.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("ribbon", "Sample data", "IR-2"), open PRs (titles and the file lists of all open PRs, 7 Dec 07:4x IST), main's `web/src` ("Sample data", `data-sample-ribbon`) and qa/BUGS.md; none. IR-2a is BACKLOG's row (second track); IR-2b, IR-2c and IR-2d are other lanes and not started here.

## Done when
* `tests/check_ir2a_sample_ribbon_browser.ts`: a browser check at 1440 px on the audit's screens 3-10 (3 Home and Plan and billing, 4 Pipeline and Leads, 5 a prospect, 6 its sent retainer, 7 the client's signing link with no staff session, 8 and 10 the family case SAMPLE-VV-FAMILY-1 with its forms and submission, 9 its questionnaire) finds exactly one visible ribbon with its words on each page, none of the removed "(Sample)" suffixes on any page, no axe-core (WCAG 2.2 AA) violation on the ribbon, each page reaching its own words (not only the ribbon), and no page error; on Plan and billing the ribbon says the prices are made up (Lead 46); and at 1024 px a pinned panel starts at the header's bottom with the ribbon on screen and scrolled away. 39/39 on e6c55ab125 (the finished story loaded by the check itself on a fresh copy).
Mutation: the `<SampleRibbon />` mount removed from main.tsx -> tests/check_ir2a_sample_ribbon_browser.ts fails (run: 10 FAIL lines, count 0 on every screen, exit 1)
Mutation: the ribbon variable removed from lifecycle/index.tsx's panel (back to top-14) -> tests/check_ir2a_sample_ribbon_browser.ts fails (run: panel top 56 under a header ending at 81, 35/37, exit 1)
Mutation: "prices" removed from SAMPLE_RIBBON -> tests/check_ir2a_sample_ribbon_browser.ts fails (run: the Lead 46 step FAIL, 37/38, exit 1)
Stop after 3 tries on any failing step and report the exact error on the PR.

## Checks
* `zsh studio/tools/isolated.sh screens_ir2a 4581 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ir2a_sample_ribbon_browser.ts 4581 xr_studio_screens_ir2a`: exit 0, 26/26 (finished story loaded on the copy, 174 s).
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, unchanged.
* `run-suites.sh --changed` selects 310 suites (main.tsx is shared by every page); per `/next` §4 the suites of the files touched ran here, the PR's check runs the rest. Each on its own isolated copy, tsx with `--tsconfig api/tsconfig.json` as run-suites.sh: check_pf16_banner_browser.ts (billing page) 29/29 exit 0; check_csc1s_decision_browser.cjs (case decision) 52/52 exit 0; check_c75_findings_browser.cjs (findings) 28/28 exit 0; check_fo6cs_signing_page_browser.ts (the client's signing page, axe at 375/1024/1440) 86/86 exit 0; check_bk3_frame_browser.cjs (the frame) 431/431 exit 0. After round 1, on 2dc6c6a38b: check_screen01_browser.cjs (structure panel) 116/116, check_c119_library_items_browser.cjs (library item panels) 30/30, check_bk3_frame_browser.cjs 431/431, tests/runtime/check_c611_team_browser.cjs (after setup_visitor_visa.ts) 22/22, exit 0 each. Web-wide scans: check_b148_words, check_bk4a, check_bk3_frame, check_bk2_fold_outs, check_b170c_xfa_adapter, check_demo_link: exit 0 each.
* Walk at 1440 px (screenshots on this copy for the reviewer): the ribbon sits above the header on Home, the case page and the Content side; nothing overlaps it.

Docs read: none (no new library API)
Card unchanged: web-runtime and web-shell (a "(Sample)" suffix removed from three strings; one mount line in main.tsx); web-components gets its row fragment `components/MODULE.rows/IR-2a.md` (the test and the entry point). `api/src/MODULE.cases.md` is 41 lines on main already, not touched here.

On the demo: after merge every page shows the Sample data ribbon at the top; billing, decisions and findings drop their own "(Sample)".
Cost: US$0.

## Review (Opus, P-303)
* Round 1 on f97d86e60529e41d6f9d859fca4971cbd01ed3b7: Changes, 2 Important, 2 Nit (`screens/IR-2a/review.md`). I1 (the ribbon called cited official values made up): fixed in 2dc6c6a38b. I2 (panels pinned at top-14 cover the header at 1024 px): fixed in 2dc6c6a38b with a 1024 px browser step that fails on the old class. Nit 3 (a page that never loads passed): fixed in 2dc6c6a38b. Nit 4 (portal frame scrolls 25 px): left, a 25 px scroll on the signing page, no content hidden. Question team.tsx: suffix removed in 2dc6c6a38b; filing-changes.tsx and the milestones "Sample" pill kept (reasoned labels, as the reviewer advised).
* Round 2 on the diff f97d86e605..9e6bc85493: Approve, 0 Important, 0 Nit. The reviewer opened a real Structure details panel at 1024 px: panel top and header bottom match at the top and at two scroll positions; 37/37 rerun. "Known and left" accepted; for the Lead: the Studio menu's one-line fix (`App.tsx:105`, `h-[calc(100vh-3.5rem-var(--sample-ribbon-h,0px))]`) belongs in IR-1's brief or on #5572. Outside the diff, not a finding: at 1280 px and wider `library-item-actions.tsx:77` (`xl:top-20`) touches the header's 1 px bottom border until the page scrolls.
* Every commit after 9e6bc85493 up to ce4be84571 is records only (this body file and `screens/IR-2a/` review files).
* Red on 215053d392 (Founder desk 3 for Lead 51): `types` failed with one new error, `tests/check_ir2a_sample_ribbon_browser.ts(22): TS6142` (a .tsx imported into the api type check, no --jsx); `ci` failed only on that. Every suite part passed. Fixed in 736cbb479b after merging origin/main (af0ce1dc69, clean): `typecheck.mjs` PASS, no new type errors (15 known); on fresh copies check_ir2a 39/39, pf16 29/29, bk3_frame 431/431, screen01 116/116, fo6cs 86/86, c119 30/30, exit 0 each.
* Round 4, diff-only on the types fix (736cbb479b; af0ce1dc69 a clean merge of main that changes none of the row's files): Approve, 0 Important, 0 Nit; the reviewer re-ran typecheck.mjs (no new errors). Every commit after 4e0c36038a is records only (this body file, `screens/IR-2a/review.md`, and main's `evidence/screen01/browser-checks.json` restored after a local suite run rewrote it).
* Round 3, diff-only on ce4be84571..e6c55ab125, asked by Lead 46 on #5613 (prices named in the ribbon, asserted on Plan and billing): Approve, 0 Important, 0 Nit. The screens call IRCC amounts "fees", never "prices", so "Official values show their source" still covers them; /pricing carries the same root ribbon. Every commit after e6c55ab125 is records only.

Staged for the Lead to post (P-911):
Reviewer: Changes f97d86e60529e41d6f9d859fca4971cbd01ed3b7
Reviewer: Approve 9e6bc85493bc18941e0214268e1e46291b0ffc2b
Reviewer: Approve e6c55ab125c9c89cf4ba79ddd786401c814eb54f
Reviewer: Approve 4e0c36038a0d25b80f4ece907309de45898fb05e

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotU2SAdX1iNhghxRbM

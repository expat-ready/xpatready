Title: IR-2a: one "Sample data" ribbon per page instead of the "(Sample)" suffix the screens add

**IR-2a (Lead 44 on #5580, the split of IR-2; second track, investor-ready audit #5503 §2 finding 3, screens 3-10), screens lane.** Values stay Sample (AGENTS rule 4, P-170). Live AI off, US$0, no priced button pressed, no migration, no schema, no API change. It stays unlabelled until its own qa walk passes and the Lead labels it.

## Explainer
What changed: a thin amber band at the very top of every page reads "**Sample data** · Every person, firm, amount and date here is made up. Nothing is a real application." It is mounted once, at the app's root (`web/src/main.tsx`), so firm pages, client pages (the signing link) and the Content side each show it exactly once. Three screens no longer add their own "(Sample)" suffix: Plan and billing ("plus applicable taxes."), the case's decision history ("Refused · decided …") and a finding's rule tooltip ("Rule: …").
Why: the audit found "(Sample)" on every name made every demo frame look fake; the Lead's split puts one ribbon first, so the names can lose their suffix in IR-2b without leaving any screen unlabelled.
What could break: every page is 25 px taller at the top (in the page flow, not fixed; the sticky header and menus still sit at the top once the page scrolls). Names stored in the sample files ("Client A (Sample)", "Representative (Sample)", "Team (Sample)") still carry their suffix: that is IR-2b.

## Plan
1. `web/src/components/sample-ribbon.tsx`: the ribbon (role="note", `data-sample-ribbon`, print hidden), its words exported for the test.
2. `web/src/main.tsx`: `<SampleRibbon />` once, inside `MaintenanceGate`, above `<App />` (not `App.tsx`: IR-1 owns its pill and footer lines and #5572 edits it).
3. Remove the suffix in `billing-page.tsx`, `case-decision.tsx`, `findings.tsx`.
4. The browser check below.

Not changed, for a follow-up (another open PR touches the file): `web/src/runtime/questionnaire.tsx` (#5592; a tooltip, "firm record (Sample)") and `web/src/runtime/documents-drawer.tsx` (#5518; "confidence n% (Sample)"). Kept on purpose: `eligibility-scores.tsx`'s "(Sample)" on a score line whose source is Sample rather than an official citation (it tells one line from another, which a page-wide ribbon cannot), and the Studio's "(Sample)" hints for authors writing made-up names.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("ribbon", "Sample data", "IR-2"), open PRs (titles and the file lists of all open PRs, 7 Dec 07:4x IST), main's `web/src` ("Sample data", `data-sample-ribbon`) and qa/BUGS.md; none. IR-2a is BACKLOG's row (second track); IR-2b, IR-2c and IR-2d are other lanes and not started here.

## Done when
* `tests/check_ir2a_sample_ribbon_browser.ts`: a browser check at 1440 px on the audit's screens 3-10 (3 Home and Plan and billing, 4 Pipeline and Leads, 5 a prospect, 6 its sent retainer, 7 the client's signing link with no staff session, 8 and 10 the family case SAMPLE-VV-FAMILY-1 with its forms and submission, 9 its questionnaire) finds exactly one visible ribbon with its words on each page, none of the removed "(Sample)" suffixes on any page, no axe-core (WCAG 2.2 AA) violation on the ribbon and no page error. 26/26 on fbaaa22830.
Mutation: the `<SampleRibbon />` mount removed from main.tsx -> tests/check_ir2a_sample_ribbon_browser.ts fails (run: 10 FAIL lines, count 0 on every screen, exit 1)
Stop after 3 tries on any failing step and report the exact error on the PR.

## Checks
* `zsh studio/tools/isolated.sh screens_ir2a 4581 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ir2a_sample_ribbon_browser.ts 4581 xr_studio_screens_ir2a`: exit 0, 26/26 (finished story loaded on the copy, 174 s).
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, unchanged.
* `run-suites.sh --changed` selects 310 suites (main.tsx is shared by every page); per `/next` §4 the suites of the files touched ran here, the PR's check runs the rest. Each on its own isolated copy, tsx with `--tsconfig api/tsconfig.json` as run-suites.sh: check_pf16_banner_browser.ts (billing page) 29/29 exit 0; check_csc1s_decision_browser.cjs (case decision) 52/52 exit 0; check_c75_findings_browser.cjs (findings) 28/28 exit 0; check_fo6cs_signing_page_browser.ts (the client's signing page, axe at 375/1024/1440) 86/86 exit 0; check_bk3_frame_browser.cjs (the frame) 431/431 exit 0. Web-wide scans: check_b148_words, check_bk4a, check_bk3_frame, check_bk2_fold_outs, check_b170c_xfa_adapter, check_demo_link: exit 0 each.
* Walk at 1440 px (screenshots on this copy for the reviewer): the ribbon sits above the header on Home, the case page and the Content side; nothing overlaps it.

Docs read: none (no new library API)
Card unchanged: web-runtime and web-shell (a "(Sample)" suffix removed from three strings; one mount line in main.tsx); web-components gets its row fragment `components/MODULE.rows/IR-2a.md` (the test and the entry point). `api/src/MODULE.cases.md` is 41 lines on main already, not touched here.

On the demo: after merge every page shows the Sample data ribbon at the top; billing, decisions and findings drop their own "(Sample)".
Cost: US$0.

## Review (Opus, P-303)
REVIEW_PENDING

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotU2SAdX1iNhghxRbM

# IR-2a review, round 1: one "Sample data" ribbon per page

Reviewer: fresh context (did not build it). Commit `f97d86e60529e41d6f9d859fca4971cbd01ed3b7`, branch `claude/screens-ir2a-sample-ribbon`, diff `origin/main...f97d86e605`. Copy on :4581 (`xr_studio_screens_ir2a`), live AI off, US$0, no priced button pressed. Not risky under REVIEW.md §5 (no money, permission, schema, CI or merge-rule change).

**2 Important, 2 Nit, 0 Pre-existing**

Verdict (screen skill): **Ship after fixes**. Journey score (reviewer, `journey-test-reviewer-2026-12-07.md`): **8 / 10**, pass with no criterion at 0.

## What holds
* The ribbon is mounted once at the root (`web/src/main.tsx:13`, inside `MaintenanceGate`, above `<App />`), in the page flow, `role="note"`, accessible name "Sample data", hidden when printed. I re-ran `tests/check_ir2a_sample_ribbon_browser.ts 4581 xr_studio_screens_ir2a` and got **26/26, exit 0**: exactly one visible ribbon on screens 3-10 (Home, Plan and billing, Pipeline, Leads, prospect, sent retainer, the client's signing link, the case, the questionnaire), no axe-core (accessibility check, WCAG 2.2 AA) violation on the ribbon, no page error.
* The check proves the BACKLOG Done when ("screens 3-10 each show exactly one ribbon"). Removing the mount gives a count of 0 on every screen, and a second ribbon is counted as 2 (`:131`), so both mutations fail it. A source scan guards the three removed suffixes (`:41-43`), including the two that show only on hover or on a decided case.
* The three suffix removals are right: billing-page.tsx:207, case-decision.tsx:193 (the current decision keeps its own Sample pill, `case-decision.tsx:47`), findings.tsx:100 (the tooltip's second line still says the rule is Sample).
* My own walk at 1024 and 1440 px: Home, billing, Pipeline, Cases and the Content side each show one ribbon at the top with nothing overlapping it. At 400 px it wraps to 41 px with no sideways scroll. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.
* None of the forbidden files is touched: App.tsx's pill and footer, `person-link*`, prisma, deploy, identity, billing server files.

## Findings
1. **Important: the ribbon says cited official values are made up** (bug class: misleading label, AGENTS.md rule 4 / P-170, official values cited). `web/src/components/sample-ribbon.tsx:6` reads "Every person, firm, amount and date here is made up." On screen 10 the same page shows "Fees from the IRCC fee list (fee table as of 2026-09-21, read 2026-11-02)". Those amounts come from `samples/fee-table.json`, where each line cites IRCC's page, quote and date. The page also shows real dates, such as "recorded … 7 Dec 2026", and the Content side lists real IRCC forms. The ribbon calls all of these made up, so it erases the rule-4 line between a cited value and a Sample one, and it contradicts the source lines on the same page (BIC-05 "values show their source", D18 "where information came from"). **Fix:** make the ribbon claim only what is true. For example: "Sample data · The people, firms and cases here are made up; nothing is a real application. Official values show their source." Then update `SAMPLE_RIBBON`; the test reads it, so nothing else changes.
2. **Important: side panels with a fixed top offset now cover the header at 1024 px** (bug class: hard-coded top offset). Below 1280 px these panels are `fixed … top-14`, which assumes the 56 px header starts at y=0:
   * `pages/structure.tsx:518`
   * `components/lifecycle/index.tsx:95`
   * `pages/library-item-actions.tsx:79` and `:88`
   With the ribbon in the page flow, the header now sits at y=25-81 until the page scrolls. Measured on :4581 at 1024 px with those classes: the panel starts at y=56, and the bottom of the header's "Acting as" switcher (y 40-64) is hit-tested as `ASIDE`, so the panel covers the Demo menu, the switcher and the theme button (screenshot `rv_panel_overlap_1024.png`, scratchpad). 1024 px is a width the bar requires (EXPERIENCE §6, BIC-19/20, D13). `App.tsx:105` has the same cause: the Studio menu's `h-[calc(100vh-3.5rem)]` now runs 25 px below the viewport at scroll 0. App.tsx is off-limits here (IR-1), so name that one for IR-1 or a follow-up. **Fix:** start these panels at the header's real bottom. For example, the ribbon writes its visible height to a CSS variable (an IntersectionObserver or scroll listener; 0 once scrolled past) and the panels use `top-[calc(3.5rem+var(--ribbon-shown,0px))]`. Or, if the Lead prefers, place the ribbon where it shifts no offset. Add one browser step at 1024 px: open a Content-side panel at scroll 0 and assert that its top is at or below the header's bottom. That step fails on this commit.
3. **Nit: a screen that never loads still passes the suffix check** (bug class: test can pass vacuously). `tests/check_ir2a_sample_ribbon_browser.ts:123` swallows the `ready` timeout with `.catch(() => undefined)`. Because the ribbon is mounted at the root, a blank or failed page still passes "one ribbon" and "no suffix". **Fix:** record a FAIL when `ready` is not seen; billing's `/applicable taxes/` is the one that matters.
4. **Nit: the client's signing page now always scrolls by 25 px** (bug class: 100vh plus extra height). `modules/portal/frame.tsx:50` uses `min-h-screen`, so ribbon plus frame is always 25 px taller than the viewport, even on a short page. **Fix:** `min-h-[calc(100vh-var(--ribbon-h))]`, or fold this into the fix for finding 2.

## Questions (left-out work named for the Lead, REVIEW.md §1)
* Screen 8's Case team dialog still adds a suffix in screen code: `runtime/team.tsx:103` "…category RCIC (Sample)." No open PR edits team.tsx, and the PR body does not list it with the questionnaire.tsx (#5592) and documents-drawer.tsx (#5518) skips. Remove it here, or name it for the follow-up.
* Also left in screen code on 3-10, and not named: `runtime/filing-changes.tsx:171` "(amounts from the cited fee table, Sample)" (#5585 edits that file), and `runtime/milestones.tsx:120`'s "Sample" pill. Both are reasoned labels, not name suffixes; I would keep them.
* Names held in the sample files ("Representative (Sample)", "Team (Sample) plan", "Client A (Sample)") are IR-2b's job and are not findings here.

## D1-D20 (this change only)
D1 fit: met for the BACKLOG Done when · D2 data: N/A (no data path) · D3 reuse: one component, one mount · D4 rules: N/A · D5 recovery: survives reload; hidden under maintenance, as intended · D6 governance: N/A · D7 AI: N/A · D8 orientation: unchanged · D9 flow: unchanged · D10 language: partly (finding 1) · D11 feedback: N/A · D12 visual: amber band in team tokens, thin, reads cleanly · D13 accessibility and screen sizes: partly (finding 2; axe clean; wraps at 400 px) · D14 team look: tokens only · D15 speed: no cost seen · D16 testability: met, mutation-tested (Nit 3) · D17 simulated only · D18 provenance: partly (finding 1) · D19 closure: N/A · D20 simulated only.

## BIC scorecard (EXPERIENCE §6)
BIC-05 value sources: Partly (finding 1: the ribbon contradicts the cited fee line) · BIC-14 help in place: Met (the findings tooltip keeps "Sample until the immigration expert confirms") · BIC-19 cognitive load at 1440 and 1024 px: Partly (finding 2) · BIC-20 accessible: Met for the ribbon (role, name, axe clean; dark mode not checked) · BIC-01-04, 06-13, 15-18: N/A (this change adds no question, document, case structure, action or state).

## What I could not check
A real screen reader. Dark-mode contrast: the theme toggle did not switch in my script; axe ran in light mode only. Opening a real Structure or impact panel by clicks: the overlap was measured with the panels' own classes on the live header. An intended user's unaided walk (D17/D20 stay with the founder).

Reviewer: Changes f97d86e60529e41d6f9d859fca4971cbd01ed3b7

## Round 2 (diff only, P-277)
Diff `f97d86e60529e41d6f9d859fca4971cbd01ed3b7..9e6bc85493bc18941e0214268e1e46291b0ffc2b`. The app change is in `2dc6c6a38b`; `9e6bc85493` changes only the PR body file. Same copy on :4581, live AI off, US$0, no priced button pressed.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

Journey score (reviewer, round 2 section of `journey-test-reviewer-2026-12-07.md`): **9.5 / 10**, pass, no criterion at 0.

### Earlier findings
* **I1 (misleading label): fixed, root cause.** `web/src/components/sample-ribbon.tsx:9` now reads "The people, firms and cases here are made up, and nothing is a real application. Official values show their source." It claims only what is Sample and no longer contradicts the cited IRCC fee line on screen 10 (AGENTS rule 4, P-170 official values cited). The test reads the same constant, and all 10 pages showed these words.
* **I2 (hard-coded top offset): fixed, root cause.** `sample-ribbon.tsx:17-24` writes `--sample-ribbon-h` = max(0, ribbon height − scrollY) to `<html>`. It updates on resize (ResizeObserver) and on scroll (a passive listener), and both are removed on unmount along with the property, so the value falls to 0 under `MaintenanceGate`. The four panels use `top-[calc(3.5rem+var(--sample-ribbon-h,0px))]`: `lifecycle/index.tsx:95`, `structure.tsx:518`, `library-item-actions.tsx:79` and `:88`. Checked live at 1024 px with a real Structure details panel: panel top and header bottom are 81/81 at scroll 0, 69/69 at scroll 12 (the ribbon part-way off) and 56/56 at scroll 300. The header's right edge is hit-tested as `HEADER`, so the Demo menu, switcher and theme button are clear. At 400 px the wrapped ribbon (57 px) moves the variable with it. The new browser step (`tests/check_ir2a_sample_ribbon_browser.ts:139-155`) probes the lifecycle panel's own classes at scroll 0 and after scrolling. A source scan backs the other three. The builder reports that the step fails on the old `top-14` (56 under 81, 35/37), and that matches my round-1 measurement.
* **Nit 3 (vacuous pass): fixed.** `:123-126` records a FAIL when a page does not reach its ready text with the ribbon removed and more than 40 characters besides. This also covers screen 7, whose ready pattern is `/./`.
* **Nit 4 (portal frame scrolls 25 px): left, with a reason** ("25 px, no content hidden"). Accepted.
* **Question team.tsx:103:** the suffix is removed and the source scan guards it (`GONE[3]`). Keeping `filing-changes.tsx` and the milestones pill matches my advice.

### Re-run
`tests/check_ir2a_sample_ribbon_browser.ts 4581 xr_studio_screens_ir2a`: **37/37, exit 0** (10 page-loaded steps, 10 one-ribbon steps, 10 no-suffix steps, axe, both I2 steps, the double-ribbon count, no page error).

### "Known and left" in the PR body
`App.tsx:105` (the Studio menu, `sticky top-14 h-[calc(100vh-3.5rem)]`) runs 25 px below the window until the page scrolls 25 px. Seen live: only the bottom of the menu's info box is cut, and every link shows. **Acceptable here.** App.tsx belongs to IR-1 and is edited by the open #5572, so changing it in this PR would cross lanes. The fix is one line (`h-[calc(100vh-3.5rem-var(--sample-ribbon-h,0px))]`). For the Lead: the PR body is the only record of it, so it should go into IR-1's brief or onto #5572 so it is not lost.

Outside this diff (no finding, P-277): at 1280 px and wider, the library item wrapper (`library-item-actions.tsx:77`, `xl:fixed xl:top-20`) sits at y=80, while the header ends at y=81 at scroll 0. That is a 1 px overlap of the header's bottom border, shown only for the moment before the page scrolls.

Verdict: Approve 9e6bc85493bc18941e0214268e1e46291b0ffc2b

## Round 3 (diff-only, Lead 46)
Diff `ce4be84571a1463049d6df2de4e1dbe92353b42c..e6c55ab125c9c89cf4ba79ddd786401c814eb54f`: two files, +7/-2. The previous Approve was on `9e6bc85493`, and the commits up to `ce4be84571` were records only. This round is a push after Approve, so it counts as a round (P-293). The Lead's comment on #5613 allows it. I read the diff only and did not start a copy. Live AI off, US$0, no priced button pressed.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

Journey score: not re-run. The diff changes one sentence of ribbon text and adds one test step. The round-2 score (9.5 / 10) stands.

### Lead 46's point (plan prices read as real): fixed, root cause
* `web/src/components/sample-ribbon.tsx:11` now reads "The people, firms, cases and prices here are made up, and nothing is a real application. Official values show their source." The words are true: plan names and prices are Sample (`billing-contract.ts:3` and `plan-change-contract.ts:3` say so). They are plain. They do not contradict the cited IRCC fee lines, for two reasons. First, the screens call government amounts "fees", never "prices" (a grep of `web/src` finds no IRCC amount called a price). Second, the closing sentence "Official values show their source" still makes the exception for cited values. Round 1's I1 therefore stays fixed.
* Coverage of /pricing (screen 1, outside 3-10): `main.tsx:13` mounts `<SampleRibbon />` once, above `<App />` and inside `MaintenanceGate`. The component has no route condition (`sample-ribbon.tsx:17-34`). So /pricing and signup show the same words as Plan and billing. The browser check does not assert /pricing, because its SCREENS list is 3-10. No step is needed for a component that is mounted globally and has no conditions.
* Test step `tests/check_ir2a_sample_ribbon_browser.ts:134`: it runs only on `/settings/billing`. That path matches the SCREENS entry at `:110` exactly, so the step cannot be skipped by accident. It checks the ribbon's rendered words with `/\bprices\b[^.]*\bmade up\b/` and checks the page's own "plus applicable taxes" line. The exact-words step at `:131` compares against the imported constant, so it would still pass if "prices" were dropped from the constant. The new regex is independent of that constant, so it is the step that fails, and the builder's reports agree: 37/38 with that step FAIL without "prices", and 39/39 on a fresh copy with it. The regex needs "prices" and "made up" in the same sentence, which the new words meet.

Outside this diff (no finding, P-277): the ribbon sits inside `MaintenanceGate`, so the maintenance page shows no ribbon. That page shows no Sample values.

Verdict: Approve e6c55ab125c9c89cf4ba79ddd786401c814eb54f

## Round 4 (diff-only, types fix)
Diff `215053d392..4e0c36038a0d25b80f4ece907309de45898fb05e`. The previous Approve was on `e6c55ab125`, and the commits up to `215053d392` were records only. `af0ce1dc69` is a clean merge of origin/main. `git diff 215053d392 af0ce1dc69` on `sample-ribbon.tsx`, the IR-2a check, `main.tsx` and `MODULE.rows/` is empty, so the merge changed none of the row's files, and I did not review main's content. `4e0c36038a` touches the PR body file only. This round is a push after Approve, so it counts as a round (P-293). I read the diff only and did not start a copy. Live AI off, US$0.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

Journey score: not re-run. The fix moves two constants and does not change behaviour. The round-2 score (9.5 / 10) stands.

### CI `types` failure (TS6142, the api check compiling a `.tsx` import without `--jsx`): fixed, root cause
* `web/src/components/sample-ribbon-words.ts:7` and `:11` hold `SAMPLE_RIBBON` and `RIBBON_VAR`. Their values and doc comments match the lines removed from `sample-ribbon.tsx` character for character (diff of `736cbb479b`). Only a two-line file header is new.
* `sample-ribbon.tsx:6` imports both from `./sample-ribbon-words`. The component body did not change, so its behaviour is the same.
* `tests/check_ir2a_sample_ribbon_browser.ts:22` now imports `../web/src/components/sample-ribbon-words.ts`, a plain `.ts` file. That clears the cause of TS6142 instead of hiding it.
* Other users: `lifecycle/index.tsx`, `structure.tsx` and `library-item-actions.tsx` use the CSS variable name only in class strings and import nothing from the moved file. A grep finds no other importer of the constants.
* `MODULE.rows/IR-2a.md` names the new file.
* Re-run: `typecheck.mjs` gives **PASS, no new type errors (15 known, 0 fixed)**. tsc api: 2125 files, 15 errors, all known. tsc web: 470 files, 0 errors. So the import resolves under both configurations. The builder reports `check_ir2a` 39/39 after the merge. The check runs under tsx, so that run shows the `.ts` import also resolves at runtime.
* `evidence/screen01/browser-checks.json` changed in `736cbb479b`. It is a regenerated run file (timestamps, a fresh id, "machine busy" notes on the two timing steps, still 116/116). It is not code, so there is no finding.

Verdict: Approve 4e0c36038a0d25b80f4ece907309de45898fb05e

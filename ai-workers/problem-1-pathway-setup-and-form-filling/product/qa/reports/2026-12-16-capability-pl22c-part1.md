# qa capability PL-22c (part 1), 16 Dec 2026, on origin/main 397f344b24

**Brief (tech lead, through the Founder desk):** walk PL-22c part 1 ([expat-ready/xpatready#7245](https://github.com/expat-ready/xpatready/pull/7245), merged: App, shared components and the first pages on design tokens) on today's origin/main against the PL-22c row's Done when (BACKLOG row 2101), for the part that merged. Part 2 (#7326) is in review and parts 3-4 are not built: report what part 1 covers, never rebuild.

**Where:** a cloud qa copy, `cloud-setup.sh`, branch from origin/main **397f344b24cb16efe89b21809887d7bdc8fc7fe7**. Isolated copies only (qa_pl22c1 :4471 for the walk; gj4 :4904, gj6 :4906, gj11 :4911, gj15 :4915 for the journeys), each started and stopped in one command, the finished story loaded by `demo-golden.sh` (its check PASS each time). Live AI off, US$0. No shared demo runs in a cloud copy, so :4400 was not walked. No app code changed. The session ran on the model it was started with; the brief named another, which a lane cannot change.

## Verdict

**PASS for part 1's share.** Every check the brief names passes on main 397f344b24, the walk three times (twice light, once dark) with the same numbers. **PL-22c as a row: parts missing (2, 3, 4), no verdict**, so UI proven stays **26/28** (P-606, P-1009): the guard is not yet zero-baseline for all of `web/src`, `hex-baseline.json` is 51 not 0, and the after shots are the last part's. Bugs: **0 Blocker · 0 Critical · 0 Major · 2 Minor new** (QA-1350, QA-1351), neither caused by #7245 and neither inside the row's Done when.

## Each check

| # | Check (the row's Done when, part 1's share) | Result | Evidence |
|---|---|---|---|
| 1 | The guard passes with 0 raw hex and 0 off-token radius in the swept parts (App.tsx, components/, pages/) | **PASS** | `npx tsx tests/check_pl22_tokens_guard.ts`: 15 passed, 0 failed, exit 0. Its line "no raw hex colour and no off-token corner radius in a swept part of web/src" names `[]`. |
| 2 | A planted `#123456` and a planted `rounded-md` in a page each fail it | **PASS** | The guard's own mutation lines pass (a page, App.tsx or a shared component, and one more in an area still to sweep: "runtime/ hex 5/5, radius 19/18"). |
| 3 | Whole of `web/src` at 0 and `hex-baseline.json` at 0 | **Not part 1's** | Left to sweep, as the guard prints: runtime/ 5 hex, 18 radius; styles/ 21, 1; modules/front-door/ 0, 1; modules/platform/ 9, 14; modules/front-office/ 16, 26. Parts 2-4. |
| 4 | `count-hex.mjs` | **PASS** | "raw hex colours in web/src: 51 (at most 51)", exit 0; baseline 72 → 51 in #7245, lowered, never raised. |
| 5 | `type-scale.mjs` still exits 0 | **PASS** | "every type size in web/src is on the team scale (12, 14, 16, 18, 24 px)", exit 0. |
| 6 | PL-21's five screens at 375, 1024 and 1440: no sideways scroll at 375 | **PASS** | S-A to S-E at 375: `scrollWidth` = `clientWidth` on all five, three runs. Also none at 1024 and 1440. |
| 7 | axe 0 serious/critical and contrast 0 at all three widths on those screens | **PASS** | 15 of 15 page loads: serious 0, critical 0, colour-contrast 0, no axe rule of any impact; three runs, light and dark. |
| 8 | The swept Studio pages at 375, 1024 and 1440 (the brief) | **PASS on axe and contrast; 2 of 30 fail on sideways scroll** | 10 more pages (below): serious 0, critical 0, contrast 0 on 30 of 30. Every computed corner radius on the 12 Studio pages is a token (0 off-token, 36 of 36 loads). The configuration preview scrolls sideways at 375 (QA-1350): not caused by #7245 and outside the row's Done when. |
| 9 | Before/after shots at three widths in the PR | **Part 1's share present; after shots are part 4's** | #7245 committed the 15 before shots and 15 part-1 shots with `axe-before.json` and `axe-part1.json`. qa's own 15 shots on main are beside them (`qa-2026-12-16/`). |
| 10 | The golden journeys still pass | **PASS** | `run-gj.mjs`, each pack on its own copy after `demo-golden.sh`: **GJ4 10/10 steps, 221 PASS 0 FAIL, exit 0; GJ6 6/6, 268/0, exit 0; GJ11 5/5, 83/0, exit 0; GJ15 2/2, 24/0, exit 0.** GJ15's `J-22 W6`, which failed in the builder's run on #7245, passes here. |
| 11 | The token checks beside it | **PASS** | `check_pl22b_components.ts` 20/0, `check_pl10_tokens.ts` 76/0, `check_w1_level_tokens.ts` 31/0, `tokens.mjs --check` PASS; all exit 0. |

Commits: checks 1-9 and 11, and GJ4, GJ6 and GJ11, ran on 397f344b24. GJ15 ran on this branch's cfff09acc2, which adds only qa records and one qa test file to 397f344b24 (no app code).

## The walk (`tests/qa/walk_pl22c_part1.cjs`, new)

15 pages at 375, 1024 and 1440 = 45 page loads a run; run 1 and run 2 in light give the same row for every page (0 rows differ), the dark run the same counts (the page reported dark on 45 of 45).

| Page | As | Swept in part 1 | 375 | 1024 | 1440 |
|---|---|---|---|---|---|
| S-A Immigration programs (/) | Configuration author | yes | clean | clean | clean |
| S-B Program structure (/structure) | Configuration author | yes | clean | clean | clean |
| S-C Cases (/cases) | Case officer | no (runtime/, part 2) | clean; console 403 | same | same |
| S-D the family case | Case officer | no | clean; console 403 | same | same |
| S-E Client questionnaire | Case officer | no | clean; console 403 | same | same |
| /content | Configuration author | yes | clean | clean | clean |
| AI work (/ai) | Configuration author | yes | clean | clean | clean |
| Combination › Overview, Forms, Smart questionnaire, Documents, Review and release (Visitor visa) | Configuration author | yes | clean | clean | clean |
| Combination › Preview by person | Configuration author | yes | **sideways: 421 px wide** | clean | clean |
| Combination › Preview, every form field (`?view=studio`) | Configuration author | yes | **sideways: 393 px wide** | clean | clean |
| AI job (IMM 5257 SCH1 field map) | Configuration author | yes | clean | clean | clean |

"clean" = axe serious 0, critical 0, contrast 0, no sideways scroll, and on a swept page 0 computed corner radii off the tokens (4, 8, 12 px or a full round).

* **What a person sees (shots read at 375 and 1440):** buttons, tabs, chips, cards and the header's Demo menu and Simulated badge draw with 8 px corners; the violet AI marks and the cost colours look in place; nothing looks out of step between the Studio pages.
* **The unswept case screens still carry 6 px corners**, as expected until part 2: S-C and S-E 8 corner readings each, S-D 72 at 375 and 84 at 1024 and 1440 (`a.rounded-md`, `span.rounded-md`). This is the visible remainder part 2 (#7326) takes away; not a defect of part 1.
* **Shots:** `product/screens/PL-22c/design/shots/qa-2026-12-16/` (the five screens at all three widths, the ten Studio pages at 375, `axe-light.json`, `axe-light-run1.json`, `axe-dark.json`). Images under `qa/` are git-ignored, so they sit in the screen's design folder beside the builder's.

## Bugs (in `qa/BUGS.md`)

* **QA-1350 (UX, Minor):** the configuration preview scrolls sideways at 375 px (421 px; 393 px in the every-form-field view). The Documents and Forms sections are 405 px wide and do not shrink. The builder's breaker measured the same on #7245 and asked the tech lead; this is that row.
* **QA-1351 (Bug, Minor):** each case screen logs one 403 in the console for the Case officer (9 of 9 loads). The reviewer on #7245 traced it to `App.tsx:111` (`/api/demo/status` asked as the current person) and asked the tech lead; this is that row.

Both fail today in `walk_pl22c_part1.cjs` (exit 1: lines `P-preview@375`, `P-preview-studio@375`, and with the console rule `S-C`, `S-D`, `S-E`) and pass when fixed. The console rule was added to the script after the three runs; the counts above are read from those runs' saved results, and the script was not run again with it.

## What part 1 covers, and what it does not

* **Covers:** `App.tsx`, `web/src/components/` outside `ui/`, `web/src/pages/` (24 files: 21 hex, 25 radii), the guard `check_pl22_tokens_guard.ts` with its mutation lines, the shared scan, `hex-baseline.json` 72 → 51, the before shots.
* **Does not cover (so no row verdict):** `runtime/` (part 2, #7326, in review), `modules/front-office/` and `modules/front-door/` (part 3), `modules/platform/` and `styles/` (part 4), the guard at zero for all of `web/src`, `hex-baseline.json` at 0, and the after shots.

## Could not test

* The shared demo on :4400 (QA-13): none runs in a cloud copy.
* A headed walk: a cloud copy has no display; the pages were walked headless and the shots read by eye.
* The before state on the commit ahead of #7245: not rebuilt, so "not caused by #7245" for QA-1350 rests on the diff (corner classes only) and the PR's own breaker measurement.
* `run-suites.sh` in full and c8 coverage: not run; this brief is a token sweep with no API or engine change. `graph.mjs --write` in this copy reads 1 page where main's `GRAPH.md` has 30, so its output was not committed.
* S-E as the client (user-P): walked as the Case officer only, as the builder's shots were.

## Questions for the Lead

* The two rows were first pushed as QA-1330 and QA-1331; main 50420f7555 holds those numbers from #7346, so on the merge they became **QA-1350 and QA-1351** (in no open PR and no file on main). The PR's earlier comments name the old numbers.
* QA-1350: fix in PL-11b (as the builder suggested) or with part 4 of PL-22c?

## Suggestions

* *Later · Scaffolding:* once part 4 lands, run `walk_pl22c_part1.cjs` again for the row's verdict: its radius reading then expects 0 on the case screens too (set `swept: true` on S-C, S-D, S-E).

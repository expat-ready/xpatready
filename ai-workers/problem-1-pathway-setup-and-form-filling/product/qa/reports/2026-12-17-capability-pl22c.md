# qa capability PL-22c — 17 Dec 2026 (W1-4 QA-UI-PL22C)

**Run:** `/qa capability PL-22c`, Lead 10's FULL POWER night (P-1082), cloud qa copy, branch `claude/qa-pl22c-20261217` from origin/main **1df4b53f6c** (adds no app code). Isolated copies only (`qa_pl22c2` :4473, `screens_pl3` :4476, `run-gj.mjs`'s own copies), never :4400, `PLATFORM_IDENTITY=local`, live AI off, US$0. Method: `qa/ui-proven-2026-12-15-pl22b.md` (Done-when clause by clause, each run twice unless static, plus a person's look).

## Verdict
**PL-22c: proven, Done-when 7 of 7, no Must failed.** All four parts are on main (#7245, #7326, #7369, #7443). **UI proven 27/28** (`qa/ui-proven-2026-12-17-pl22c.md`); left PL-11b, which waited on PL-22c.

## Token guard
`check_pl22_tokens_guard.ts` **28/0, exit 0, twice**; `count-hex.mjs` 14 (at most 14) = the agreed embed only (`form-embed.js`, #7369 answer (a)). qa's own plants in a page (`#123456`, `rounded-md`, `rounded-[1.75rem]` in `runtime/case-overview.tsx`) each fail it (exit 1); restored, 28/0. Re-run on main **ecf84702e2** after merging it into this branch: 28/0, count-hex 14, type-scale exit 0.

## What works
| Check | Result |
|---|---|
| Guard, `check_pl22b_components.ts`, `check_pl10_tokens.ts`, `check_w1_level_tokens.ts`, `tokens.mjs --check`, `type-scale.mjs`, `count-hex.mjs` | all PASS twice: 28/0, 20/0, 81/0, 31/0, PASS, exit 0, 14 |
| Walk `tests/qa/walk_pl22c.cjs` (new): 28 pages (PL-21's 5, 12 Studio, Inbox, 4 front office, Coverage, Sign in, Pricing, 6 platform) x 375/1024/1440 | axe serious 0, critical 0, contrast 0, sideways 0, computed off-token corners 0 on **252 of 252 loads** (light, light, dark; dark applied on 84/84) |
| Run 1 vs run 2 | identical PASS/FAIL lines (no flake) |
| PL-21's five screens' before/after shots (#7443) | 30 of 30 present |
| Golden journeys (`run-gj.mjs`) | GJ4 10/10 (221/0), GJ6 6/6 (268/0), GJ11 5/5 (83/0), GJ15 2/2 (24/0); each once, on its own copy at this branch (no app code over 1df4b53f6c) |
| Browser suites | `check_w1_visual_system.cjs` 24/24, `check_w1_structure_browser.cjs` 154/154, `check_pf13_branding_browser.ts` 41/41, `check_pl22_k5_case_home_browser.ts` 26/26, `check_pl3_pricing_browser.ts` 13/13 |
| A person's look (shots `screens/PL-22c/design/shots/qa-2026-12-17/`) | level colours and Pathway stripes on Program structure as before; Branding's previews stay white at 375; 8 px corners throughout |

## Bugs
0 Blocker · 0 Critical · 0 Major · 0 new Minor.
* **QA-1351 widened** (Bug · Minor, open, pre-existing, not PL-22c's): the one console 403 is `GET /api/demo/status` (traced with a response listener; `App.tsx` asks it as the current person). It shows on the three case screens for the Case officer **and** on six platform pages for the firm Owner (Activity log, Branding, Notifications, Plan and billing, Tasks, Firm export), all widths, both themes; 0 on front office and Studio pages. These are the walk's only FAIL lines (27 of 84 per run).
* **QA-1350 closed** on retest: the configuration preview at 375 (both views) has no sideways scroll (scrollWidth 375), three runs; fixed by a16d7689cd (#7485). Row moved to `qa/BUGS-CLOSED.md`.

## Coverage
Not rerun: PL-22c changed no API or engine code (styles, tokens and page class names only), so c8 for `api/src` and `engine/` is unchanged by it.

## Journey scores
None: a token row is scored on its Done-when (as PL-22b and PL-4 were); no screen journey was re-scored.

## What I could not test
* The shared demo on :4400 read-only and a headed walk: cloud copy, no display.
* The recorded walks on GitHub (walks.yml): this session's GitHub CLI token is not valid, so no dispatch.
* `run-suites.sh --only` gives `check_pl3_pricing_browser.ts` no copy (it then reads a database that does not exist); run by its usage line instead (13/13). Part 4 recorded the same.

## Questions for the Lead
1. QA-1351 now covers the Owner on platform pages too. Keep it one row (one cause, `App.tsx`'s `/api/demo/status` call), or split the platform pages out? Recommendation: keep one row.
2. STATE's proven counts line still reads "UI proven 26/28 (… left PL-22c, PL-11b)": the Lead's record to move to 27/28 with this file.

## Suggestions
* `run-suites.sh --only` to pass a copy name to suites whose usage line asks for one (`check_pl3_pricing_browser.ts`). *Later · Scaffolding.*
* PL-11b can start: its wait (PL-22c merged and proven) is met. *Needed for the proof · Capability.*

## Files
`qa/ui-proven-2026-12-17-pl22c.md` · this report · `qa/BUGS.md` (QA-1351 note) · `qa/BUGS-CLOSED.md` (QA-1350) · `prototype/studio/tests/qa/walk_pl22c.cjs` (fails today only on QA-1351) · `screens/PL-22c/design/shots/qa-2026-12-17/` (27 shots, `axe-light-run1.json`, `axe-light-run2.json`, `axe-dark.json`, three walk logs).

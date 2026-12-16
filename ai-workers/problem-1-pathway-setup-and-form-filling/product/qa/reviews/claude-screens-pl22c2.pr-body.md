Title: screens: R1.80 PL-22c part 2 of 4 — the case workspace (runtime/) takes colours and corners from the tokens

No migration, no schema, no money or permission change. No shared contract changed. No token added.

## Explainer
What changed: the case workspace screens (`web/src/runtime/`, 17 files) now take every colour and rounded corner from the team's token file. Corners of 6 px (Tailwind's `rounded-md`, not one of the team's 4/8/12 px) become the 8 px token. Three colour codes sat only as fallbacks inside colour variables that are always defined, so they were never drawn; they are gone. The read-only form viewer's grey backdrop was a raw colour code; it is now the muted-text colour role. The token guard from part 1 (#7245) now treats `runtime/` as swept: a raw colour or an off-token corner there fails it.
Why: PL-22 part 3 of 3 (P-993 (3), P-994; EXPERIENCE §1): the look is set in one place. The row is split by area, one PR each (part 1's body, #7245): part 1 App, components, pages and the guard (merged); **this PR** `runtime/`; part 3 `modules/front-office/` and `modules/front-door/`; part 4 `modules/platform/` and `styles/`, the guard at zero for all of `web/src`, and the after shots at three widths.
What could break: chips, links and boxes on the case screens have corners 2 px rounder (6 → 8 px). The form viewer's backdrop was `#7a7a7a` in both themes; it is now the muted-text role: `#595959` in light (`styles/index.css` sets muted text to neutral-700 in light, measured in the browser by the reviewer), a little darker, and `#a9b7c4` in dark, a lighter slate grey. Both are visible changes; the white page stays clear of it (about 7:1 in light, up from 4.2:1; about 2:1 in dark, with a plain edge and the region's border). The readiness ring and the current-stage bar look exactly as before (only never-used fallbacks were removed).

## What and why
* `web/src/runtime/` (15 files, 18 uses): `rounded-md` → `rounded-lg` (8 px, the Lead's rule for PL-22b, 14 Dec).
* `runtime/case-overview.tsx`: the readiness ring's stroke `var(--color-text-ok, #1a7f37)`, `var(--color-primary, #0862c5)`, `var(--color-warn, #b45309)` → the same vars without fallback; `runtime/stages.tsx`: `shadow-[inset_3px_0_0_var(--color-primary,#0862c5)]` → `…var(--color-primary)]`. All three vars are defined in both theme sheets of `styles/tokens.css`, so the fallback was never drawn.
* `runtime/form-view.tsx`: the page backdrop `bg-[#7a7a7a]` → `bg-text-muted` (a semantic role; the palette layer is never consumed directly, per the token file's header). A text role used as a fill: the token file has no backdrop role; one can follow part 1's open question on non-hex colours (reviewer Nit 3).
* `tests/check_pl22_tokens_guard.ts`: `runtime/`'s `LEFT` line deleted; a planted `rounded-md` and `#123456` in `runtime/` now fail it; the rise and fall cases take the first area still to sweep that has a `rounded-md` (they named `runtime/`); part 1's message Nit fixed (the case plants a `rounded-md` in `App.tsx` and a hex in a shared component).
* `tests/lib/token-scan.ts`: `.scss` `//` line comments are not code (part 1 round 2 Nit); a `//` right after `:` (a URL) is kept, so a colour after a URL on the same line is still found. A fail and a pass case in the guard.
* `tools/hex-baseline.json`: 51 → 46 (count-hex's own count).
* `screens/PL-22c/design/shots/`: the three runtime screens after this part (S-C Cases, S-D the family case, S-E the client questionnaire) at 375, 1024 and 1440 (`S-?-part2.png`), and `axe-part2.json` for all five screens.

Root cause (P-502): as part 1: the screens were written before anything checked radius, and `count-hex.mjs` counts a hex in a var() fallback the same as a drawn one.

## Done when
Row: see #7245. This part's share: `runtime/` reads 0 and is swept in the guard; the guard fails on main's `runtime/`; the runtime screens' shots and axe; every check below.
* `check_pl22_tokens_guard.ts`: **17 passed, 0 failed, exit 0**. Left to sweep: front-office 16 hex / 26 radius; front-door 0 / 1; platform 9 / 14; styles 21 / 1.
* The same guard with `web/src/runtime` as on main 1556b279de (git stash): **15 passed, 1 failed, exit 1**: the swept-area line names the 23 findings (18 radii, 5 hex) in `runtime/` (run in a separate worktree).
Stop after 3 tries: 1 try used.

## Checks
* `check_pl22_tokens_guard.ts` 17/0; `check_pl22b_components.ts` 20/0; `check_pl10_tokens.ts` 76/0.
* `type-scale.mjs` PASS; `count-hex.mjs` PASS, 46 (at most 46); `tokens.mjs --check` PASS; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413, the same as the base; `tsc -p web --noEmit` exit 0.
* Browser suites that reach the changed screens (`run-suites.sh --only`, isolated copies, live AI off): **10/10 PASS**: `check_b170d1_view_form_browser.ts` 64/0 (the form viewer), `check_ir6_case_overview_browser.ts` 46/46 (the readiness ring), `check_c617_stages_browser.ts` 42/42, `check_c95_release_update_browser.ts` 36/36, `check_a24_2_case_list_browser.ts` 39/39, `check_adopt05_nav_shell_browser.ts` 43/43, `check_x1_overview_strip_browser.cjs` 29/0, plus the guard, pl22b and pl10. `select-suites.mjs` picks every browser suite (the runtime files are in the shell); the PR's check runs them.
* No test names a removed class or colour (`grep` over `tests/` for `rounded-md`, `#7a7a7a`, `#1a7f37`, `#b45309`, `#0862c5`: only the token checks, which read the token file, and two `#0862c5` primary-fill checks unrelated to these files).
* Part-2 shots (isolated copy :4463, `demo-golden.sh`), all 15: **serious 0, critical 0, contrast 0, no sideways scroll** (`axe-part2.json`). Against part 1's: S-A and S-B unchanged (one 12 px time stamp on S-B at 1440); S-D and S-E differ at the changed corners (help marks, chips, links); S-C also shows 4 cases instead of 2 and the day after, because main's demo story changed after part 1's shots (not this PR).
* Golden journeys (GJ4, GJ6, GJ11, GJ15, isolated copies, live AI off): running; results in the next push.

Duplicate check: as part 1 (#7245); this part only carries its split.

Task spec: as part 1 (unmapped; built from the BACKLOG row and `design/shaped-ui-security-2026-12-11.md` §PL-22).

Docs read: none (no new library API).

Card: `web/src/runtime/MODULE.rows/PL-22c.md` (part 1) already names the guard.

## Review findings, each answered once
Reviewer and breaker round 1 on this head: running; findings and answers in the next push. Not ready for review until they are in.

## On the demo
Open a case as the Case officer: the chips and links on the case page have slightly rounder corners (8 px). Open a form's read-only view (Forms → View): in light the grey around the page is darker (#595959); in dark it is a lighter slate grey (#a9b7c4).

## Questions
None new. Part 1's open questions stand (#7245).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJbto1fgRGarDq5X8V

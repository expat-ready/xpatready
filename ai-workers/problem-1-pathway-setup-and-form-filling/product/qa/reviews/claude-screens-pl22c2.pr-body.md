Title: screens: R1.80 PL-22c part 2 of 4 — the case workspace (runtime/) takes colours and corners from the tokens

No migration, no schema, no money or permission change. No shared contract changed. No token added.

## Explainer
What changed: the case workspace screens (`web/src/runtime/`, 17 files) now take every colour and rounded corner from the team's token file. Corners of 6 px (Tailwind's `rounded-md`, not one of the team's 4/8/12 px) become the 8 px token. Three colour codes sat only as fallbacks inside colour variables that are always defined, so they were never drawn; they are gone. The read-only form viewer's grey backdrop was a raw colour code; it is now the muted-text colour role. The token guard from part 1 (#7245) now treats `runtime/` as swept: a raw colour or an off-token corner there fails it.
Why: PL-22 part 3 of 3 (P-993 (3), P-994; EXPERIENCE §1): the look is set in one place. The row is split by area, one PR each (part 1's body, #7245): part 1 App, components, pages and the guard (merged); **this PR** `runtime/`; part 3 `modules/front-office/` and `modules/front-door/`; part 4 `modules/platform/` and `styles/`, the guard at zero for all of `web/src`, and the after shots at three widths.
What could break: chips, links and boxes on the case screens have corners 2 px rounder (6 → 8 px). The form viewer's backdrop was `#7a7a7a` in both themes; it is now `bg-text-muted dark:bg-border-strong`: `#595959` in light (`styles/index.css` sets muted text to neutral-700 in light, measured in the browser by the reviewer), a little darker, and `#46586c` in dark, a slate grey. The white page stands out more in both: 7.0:1 in light and 7.3:1 in dark, up from 4.29:1 (the text role alone in dark, `#a9b7c4`, would have been 2.05:1, under the 3:1 non-text bar: breaker m3). The readiness ring and the current-stage bar look exactly as before (only never-used fallbacks were removed).

## What and why
* `web/src/runtime/` (15 files, 18 uses): `rounded-md` → `rounded-lg` (8 px, the Lead's rule for PL-22b, 14 Dec).
* `runtime/case-overview.tsx`: the readiness ring's stroke `var(--color-text-ok, #1a7f37)`, `var(--color-primary, #0862c5)`, `var(--color-warn, #b45309)` → the same vars without fallback; `runtime/stages.tsx`: `shadow-[inset_3px_0_0_var(--color-primary,#0862c5)]` → `…var(--color-primary)]`. All three vars are defined in both theme sheets of `styles/tokens.css`, so the fallback was never drawn.
* `runtime/form-view.tsx`: the page backdrop `bg-[#7a7a7a]` → `bg-text-muted dark:bg-border-strong` (semantic roles; the palette layer is never consumed directly, per the token file's header). Roles borrowed as a fill: the token file has no backdrop role; one can follow part 1's open question on non-hex colours (reviewer Nit 3).
* `tests/check_pl22_tokens_guard.ts`: `runtime/`'s `LEFT` line deleted; a planted `rounded-md` and `#123456` in `runtime/` now fail it; part 1's message Nit fixed (the case plants a `rounded-md` in `App.tsx` and a hex in a shared component).
* `tests/lib/token-scan.ts`: a style sheet's comments are now blanked in one left-to-right pass (`cssCode`) that treats quoted strings and unquoted `url(…)` as code; `.scss` `//` line comments are not code (part 1 round 2 Nit). Eight cases in the guard (a colour after `url(https:…)`, `url(//…)`, `url( //…)`, `url('//…')`, a string holding `//`, and a `//` comment holding `/*`; none inside a `//` comment, even right after `:`).
* `tests/check_pl22_tokens_guard.ts`: the rise and fall cases take the first area still to sweep with a finding of any kind, plant a radius and a hex, and take out a whole file for the fall; with `LEFT` empty the guard says there is nothing left to test instead of skipping silently. The generated `tokens.css` is never picked for them (round 2 Nit 5).
* `tools/hex-baseline.json`: 51 → 46 (count-hex's own count).
* `screens/PL-22c/design/shots/`: the three runtime screens after this part (S-C Cases, S-D the family case, S-E the client questionnaire) at 375, 1024 and 1440 (`S-?-part2.png`), and `axe-part2.json` for all five screens.

Root cause (P-502): as part 1: the screens were written before anything checked radius, and `count-hex.mjs` counts a hex in a var() fallback the same as a drawn one.

## Done when
Row: see #7245. This part's share: `runtime/` reads 0 and is swept in the guard; the guard fails on main's `runtime/`; the runtime screens' shots and axe; every check below.
* `check_pl22_tokens_guard.ts`: **18 passed, 0 failed, exit 0**. Left to sweep: front-office 16 hex / 26 radius; front-door 0 / 1; platform 9 / 14; styles 21 / 1.
* The same guard with `web/src/runtime` as on main 1556b279de (git stash): **15 passed, 1 failed, exit 1**: the swept-area line names the 23 findings (18 radii, 5 hex) in `runtime/` (run in a separate worktree).
Stop after 3 tries: 1 try used.

## Checks
* `check_pl22_tokens_guard.ts` 18/0; `check_pl22b_components.ts` 20/0; `check_pl10_tokens.ts` 76/0.
* `type-scale.mjs` PASS; `count-hex.mjs` PASS, 46 (at most 46); `tokens.mjs --check` PASS; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413, the same as the base; `tsc -p web --noEmit` exit 0.
* After the breaker's fixes: `check_b170d1_view_form_browser.ts` 64/0 again, guard 18/0, pl22b 20/0, `tsc -p web --noEmit` exit 0.
* Browser suites that reach the changed screens (`run-suites.sh --only`, isolated copies, live AI off, on 48e661f28): **10/10 PASS**: `check_b170d1_view_form_browser.ts` 64/0 (the form viewer), `check_ir6_case_overview_browser.ts` 46/46 (the readiness ring), `check_c617_stages_browser.ts` 42/42, `check_c95_release_update_browser.ts` 36/36, `check_a24_2_case_list_browser.ts` 39/39, `check_adopt05_nav_shell_browser.ts` 43/43, `check_x1_overview_strip_browser.cjs` 29/0, plus the guard, pl22b and pl10. `select-suites.mjs` picks every browser suite (the runtime files are in the shell); the PR's check runs them.
* No test names a removed class or colour (`grep` over `tests/` for `rounded-md`, `#7a7a7a`, `#1a7f37`, `#b45309`, `#0862c5`: only the token checks, which read the token file, and two `#0862c5` primary-fill checks unrelated to these files).
* Part-2 shots (isolated copy :4463, `demo-golden.sh`), all 15: **serious 0, critical 0, contrast 0, no sideways scroll** (`axe-part2.json`). Against part 1's: S-A and S-B unchanged (one 12 px time stamp on S-B at 1440); S-D and S-E differ at the changed corners (help marks, chips, links); S-C also shows 4 cases instead of 2 and the day after, because main's demo story changed after part 1's shots (not this PR).
* Golden journeys (`run-gj.mjs`, each on its own isolated copy, live AI off): **GJ4 10/10 steps, 221 PASS 0 FAIL, exit 0** (at f7ae17ffa); **GJ6 6/6, 268/0, exit 0** (at 04d5e32f3); **GJ11 5/5, 83/0, exit 0** (at 6bb599fe6, whose app code is the final head's: later commits touch only the guard and records); **GJ15 2/2, 24/0, exit 0** (at ad9ac44ad). GJ15's J-22, which failed on main in PL-22b's and part 1's runs, passes now. GJ4 and GJ6 ran before the dark-only backdrop class (`dark:bg-border-strong`); the golden journeys run in light, so it does not reach them.

Duplicate check: as part 1 (#7245); this part only carries its split.

Task spec: as part 1 (unmapped; built from the BACKLOG row and `design/shaped-ui-security-2026-12-11.md` §PL-22).

Docs read: none (no new library API).

Card: `web/src/runtime/MODULE.rows/PL-22c.md` (part 1) already names the guard.

## Review findings, each answered once
* Reviewer round 1 on 1e9cf37adc16ebb0e235380888c0d25e44c26828: **Approve**, 0 Important, 3 Nit, 0 Pre-existing, journey score 9.5/10 (`screens/PL-22c/review.md`, `journey-test-reviewer-2026-12-16.md`). It checked its copy served the branch (built CSS has `bg-text-muted`, no `#7a7a7a`), re-ran the guard, b170d1 64/0, ir6 46/46, c617 42/42, and took light and dark shots of the form viewer.
  * Nit 1 (a `url(//cdn…)` or a `"a//b"` string hid a colour after it in `.scss`): fixed in 04d5e32f3, then rewritten for the breaker's m1 (below).
  * Nit 2 (the body named `#737373` for light; the browser draws `#595959`, since `index.css` sets muted text to neutral-700 in light): fixed in 04d5e32f3.
  * Nit 3 (a text colour used as a fill): named in the body; the dark half is changed for the breaker's m3 (below). A backdrop role in the token file can follow part 1's open question on non-hex colours.
* Breaker round 1 on f7ae17ffa4 to 04d5e32f3d: **Approve**, no Blocker or Major, 3 Minor (`screens/PL-22c/break-report.md`). axe 0 violations on the family, ready and thin cases in light and dark at 375/1024/1440 and on the form viewer in both themes; the viewer is reached by Tab with a visible ring and scrolls by Page Down; the readiness ring's live colours match the tokens; the `[data-help]` chip's ring follows its 8 px corners.
  * m1 (the `.scss` regexes still missed a colour after `// see /*`, after a string holding ` //`, and after `url( //…)`, and counted one inside `color:// …`): fixed in this push with a one-pass reader (`cssCode`) and eight cases. web/src has no `.scss` file today.
  * m2 (the rise and fall cases needed a literal `rounded-md`, so with `styles/` last they would vanish silently, and no hex rise was ever tested): fixed in this push (above).
  * m3 (the dark backdrop `#a9b7c4` is 2.05:1 against the white page, under 3:1): fixed in this push: `dark:bg-border-strong`, `#46586c`, 7.3:1.
  * Pre-existing on main, not this part (no colour changed here): the ring's warn arc `#ff8500` is 2.34:1 in light; in dark the ring's attention arc and the current stage's inset bar use the tint `#0694ff38` (about 1.38:1). Colour is never the only cue (the % text, the pill words, `aria-label`, `aria-current`). Carried to PL-11b (the a11y re-run, next in this lane).
  * Not covered by the breaker: the stage strip with 2 or more stages and the state, at-risk and Sample chips (not on the golden cases); `check_c617_stages_browser.ts` 42/42 and `check_c95_release_update_browser.ts` 36/36 cover them.
* Reviewer round 2 on 6bb599fe6a9071eb6f31ffc261f205948d2043d2 (the fixes since round 1): **Approve**, 0 Important, 2 Nit, journey score 9.5/10 (`review.md` "Round 2"). It ran the old and new scans side by side on 19 hostile inputs as `.css` and `.scss` (the new reader hides no colour in any; the real style sheets give the same counts), ran copies of the guard with `LEFT` holding only `styles/` (radius rise, hex rise and the fall each fail) and with `LEFT` empty, and read the viewer backdrop in a browser: `#595959` 7.00:1 light, `#46586c` 7.31:1 dark; b170d1 64/0.
  * Nit 4 (two body lines stale: the "On the demo" dark colour and the old rise/fall wording): fixed in the next push.
  * Nit 5 (the rise/fall pick could take the generated `tokens.css`, which the guard never reads, and then fail by mistake on another file order): fixed in the next push (`GENERATED` skipped); guard 18/0.

## On the demo
Open a case as the Case officer: the chips and links on the case page have slightly rounder corners (8 px). Open a form's read-only view (Forms → View): in light the grey around the page is darker (#595959); in dark it is a slate grey (#46586c).

## Questions
None new. Part 1's open questions stand (#7245).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJbto1fgRGarDq5X8V

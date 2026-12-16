Title: screens: R1.80 PL-22c part 4 of 4 — platform pages and the style sheets take colours and corners from the tokens; the guard is at zero but the embed

No migration, no schema, no money or permission change. No shared contract changed. Tokens added to the one token file (below); no token's value changed.

## Explainer
What changed: the platform pages (`web/src/modules/platform/`: sign-in, the activity log, Branding, find, notifications, billing, pricing, tasks, firm export) and the style sheets (`web/src/styles/`) now take every colour and rounded corner from the team's token file. Corners of 6 px (Tailwind's `rounded-md`) become the 8 px token. The studio's level colours (the grey, slate, teal and navy of Pathway type, Pathway, Program and Category) and the four Pathway accent stripes move from their own sheet, `levels.css`, into the token file, where they keep their exact values in both themes; `levels.css` is deleted. The Branding page's previews draw what clients see (the firm's emails and pages, light in either theme) with the email layout's own colours, now named in the token file as `--color-client-*`. The token guard now holds the whole of `web/src` at zero, except the one file the tech lead agreed on #7369.
Why: PL-22 part 3 of 3 (P-993 (3), P-994; EXPERIENCE §1): the look is set in one place. The row was split by area, one PR each: part 1 App, components, pages and the guard (#7245, merged); part 2 `runtime/` (#7326, merged); part 3 `modules/front-office/` and `modules/front-door/` (#7369, merged); **this PR** `modules/platform/` and `styles/`, the guard at zero, and the after shots at three widths.
What could break: buttons, menus and boxes on the platform pages have corners 2 px rounder (6 → 8 px). The level colours and the Pathway stripes are the same values from a new place: if a stripe or a level colour went missing it would show at once on Program structure and Immigration programs (the browser checks below measure both). The Branding previews keep the same colours.

## What and why
* `web/src/modules/platform/` (9 files): `rounded-md` → `rounded-lg` (14 uses), the Lead's rule for PL-22b, 14 Dec.
* `web/src/styles/tokens.tokens.json` (and the generated `tokens.css`): new colour roles, all with the values the screens already drew:
  * `lv0`–`lv3`, `lv1-t`–`lv3-t`, `lv1-b`–`lv3-b`: the studio level colours from `levels.css`, light and dark, each light value an alias where the team's palette already has it (`neutral.700`, `palette.slate`, `primary.800`), raw otherwise. Their reasons (VS-1…VS-9) move with them as the tokens' descriptions.
  * `pw-accent-1`–`pw-accent-4`: the four Sample Pathway accents (aliases of the palette's sky, electric blue, iron and slate; iron's dark value `#8a99a8` as before).
  * `client-text`, `client-muted`, `client-page`, `client-card`, `client-rule`: aliases of the email layout's colours (`email.color.*`), with no dark value, for the Branding previews and its image boxes. `client-mark` (`#cbd2d9`) is the empty favicon square in the page preview.
  * The radius group's description no longer names `index.css`'s `--radius`.
  The same move was made for the AI violet in PL-22b (from `levels.css` into the token file). It supersedes the December design note's line that "new tokens go in a studio sheet loaded after it, as `levels.css` does" (`design/production-look-patterns-2026-12.md`, B3): since PL-10 the token file is the one colour source, and the team's generated `tokens.css` is still never edited by hand.
* `web/src/styles/levels.css`: deleted (its `@import` goes from `index.css`). `index.css`: the unused `--radius: 0.5rem` goes (nothing reads it; the guard counted it as an off-scale radius).
* `web/src/components/levels.tsx`: `pathwayAccent` returns one of the four accents, each named in full. Tailwind 4 emits a theme colour only when a source names it, so a name built at run time (`--color-pw-accent-${n}`) was dropped and the stripe did not draw; the first suite run caught it (below).
* `web/src/modules/platform/branding/preview.tsx`, `branding-page.tsx`: the previews' and image boxes' 8 raw colours → `client-*` roles. `contract.ts`: the colour-format refusal ("a colour as #rrggbb, for example #1f4e79.") took its example as a written colour; it now takes the neutral colour the server reads out (`GET /api/platform/branding` `neutral.colour`, the server's `NEUTRAL_COLOUR`), so the words are unchanged and the page writes no colour.
* `web/src/styles/index.css`: `@source inline("bg-lv2-t bg-lv3-t border-lv2-b border-lv3-b")`, so Tailwind emits the light values of the two level tints and borders no page uses yet (reviewer Nit 1; before, only their dark values reached the built CSS).
* `tests/check_pl22_tokens_guard.ts`: the `modules/platform/` and `styles/` lines go; `LEFT` holds only `modules/front-office/embed/form-embed.js` { hex 14, radius 4 }, recorded as the tech lead's answer (a) on #7369 (it keeps its own neutral look on a firm's site; the ceiling may never rise). Fail cases: a planted `rounded-md` in `platform/`, a planted `#123456` in `platform/branding/`, a level colour written back in a sheet of its own (`styles/levels.css`) and an off-scale `--radius` in `index.css` each fail; `LEFT` holding anything but the embed fails. After the breaker (m1-m3): the guard reads every file under `web/src` but notes, type declarations and binary files (JSON, SVG, HTML and `.pcss`/`.postcss`/`.sass`/`.less` too; the token file itself is skipped like `tokens.css`); a colour URL-encoded in a data URI (`%23123456`) counts; the embed's line records every value it holds and how many times (`#fff` ×3, `#b42318` ×3, `#1d4ed8` ×2, `#d5dae1` ×2, `#4a5563` ×2, `#1c2430` ×1, `#8a94a3` ×1; corners 12 px ×1, 8 px ×3), compared exactly, so no value can change behind the same count, not even to another value on its list (round 2 Important 1). Each has a planted case. The shared scan, `tests/lib/token-scan.ts`, gains the file forms and `%23`.
* `tests/check_w1_level_tokens.ts`: reads the level colours from the token file (same 31 checks). `tests/check_qa1313_configurator_first_look_browser.cjs`: probes `--color-lv0`. `tests/check_pf13_branding_browser.ts`: passes the server's `NEUTRAL_COLOUR` and checks the format refusal's words.
* `tools/hex-baseline.json`: 44 → 14 (count-hex's own count: what is left is the embed's 14).

Root cause (P-502): as parts 1 and 2.

## Done when
Row: see #7245. The guard exits 0 with 0 raw hex and 0 off-token radius in `web/src` outside the token files, but for the one file the tech lead agreed (`form-embed.js`, #7369); the mutation lines fail as designed; after shots of the 5 PL-21 screens at 375, 1024 and 1440 with no sideways scroll and axe 0 serious, critical and contrast; `type-scale.mjs` exits 0; the screens' browser checks pass.
* `check_pl22_tokens_guard.ts`: **28 passed, 0 failed, exit 0**. Left off the tokens: `form-embed.js` 14 hex, 4 radius (agreed).
* After shots: `screens/PL-22c/design/shots/{375,1024,1440}/S-{A,B,C,D,E}-after.png`, beside part 1's `-before`; `axe-after.json`: **all 15 serious 0, critical 0, contrast 0, no sideways scroll**.
Stop after 3 tries: 2 tries used (the first run found the stripe; fixed, then green).

## Checks
* `check_pl22_tokens_guard.ts` 28/0; `check_pl22b_components.ts` 20/0; `check_pl10_tokens.ts` 76/0; `check_w1_level_tokens.ts` 31/0; `tokens.mjs --check` PASS.
* `type-scale.mjs` PASS; `count-hex.mjs` PASS, 14 (at most 14); `tsc -p web --noEmit` exit 0.
* Browser suites for the changed screens (`run-suites.sh --only`, isolated copies, live AI off), at 8d15a5cb7 or with its app code:
  * Branding and the firm: `check_pf13_branding_browser.ts` 41/41, `check_pf13c_booking_brand_browser.ts` 28/28, `check_ir4_firm_ready_browser.ts` 26/26, `check_adopt13_settings_hub_browser.ts` 45/45.
  * Platform pages: `check_aud4s_activity_log_browser.ts` 63/63, `check_cp1_password_browser.ts` 27/27, `check_pf4bs_sign_in.ts` 104/104, `check_pf5s1_signup_browser.ts` 54/54, `check_pf5s2_billing_browser.ts` 55/55, `check_pl3_pricing_browser.ts` 13/13 (on its own copy by its usage line: the runner gave it no copy name), `check_pf11s_export_browser.ts` 32/32, `check_pf26s_export_browser.ts` 66/66, `check_pf18s_notifications_browser.ts` 40/40, `check_tk6_tasks_browser.ts` 19/19.
  * Level colours and stripes: `check_w1_visual_system.cjs` 24/24, `check_w1_structure_browser.cjs` 154/154, `check_w1_programs_s2.cjs` 90/90, `check_bk2_fold_outs_browser.cjs` 51/51, `check_qa1313_configurator_first_look_browser.cjs` 22/22 (the reviewer's own run: 21/21).
  * First run (17bf4a30d): `check_w1_visual_system.cjs` 22/24 (VS-9 band stripe 0 px; VS-3 A sticky band no stripe) and `check_w1_structure_browser.cjs` 153/154 (C11.3 stripe): the dropped accents above; green after 8d15a5cb7.
  * `check_pf30s_find_box_browser.ts` 95/98: **the same 3 fails with `web/src` at main** in this container (F12 r5-2, "the placeholder is not cut off" at 768, 850 and 1024 px, by 30, 30 and 6 px: a canvas measure of the input's font). This PR touches only a result row's corners in `find-box.tsx`, not the input. Not this PR; for qa to rate.
* `select-suites.mjs` picks every browser suite for this change (the platform pages have no route in its map); CI's `pr-suites` runs them.
* No test names a removed class or colour (`grep` over `tests/` for `rounded-md`, `levels.css`, `--lv`, `pw-accent` and the branding colours: only the token checks and the three tests changed here).
* Two tints and two borders (`lv2-t`, `lv3-t`, `lv2-b`, `lv3-b`) are used by no page, on main or here. On main `levels.css` defined them always; at 09b2bd7ff only their dark values reached the built CSS (reviewer Nit 1); now `index.css` names them, and `vite build` shows both values of all four.
* Golden journey GJ11 (`run-gj.mjs`, own isolated copy, live AI off): **5/5 steps, 83 PASS 0 FAIL, exit 0** (at 09b2bd7ff; the configurator and the combination workspace).

Duplicate check: as part 1 (#7245).

Docs read: none. That Tailwind 4 leaves out a theme colour no source names was seen in the run (the stripes did not draw) and checked in the built CSS (`vite build`) after the fix: all four `--color-pw-accent-*` in the light sheet, and with `@source inline` both values of the four unused level tints and borders.

Card: `modules/` is the shell card's path; its PL-22c row (part 1) names the guard.

## Review findings, each answered once
* Reviewer round 1 on 09b2bd7ff2fc42b5a4f220dcb2a296737f42217a: **Approve**, 0 Important, 1 Nit, 1 Pre-existing, journey score 9.5/10 (`screens/PL-22c/review.md` "Part 4, round 1", `journey-test-reviewer-2026-12-16-part4.md`). It re-ran the token checks and four browser suites on its own copy, and compared computed colours with main's `levels.css` in light and dark: 36 of 40 match; the 4 that differ are Nit 1. On the questions: moving `levels.css` into the token file is right (PL-10, PL-22b's precedent, the change named here); `client-*` stay light in dark (measured); no other theme colour is named at run time; the `colourProblem` change keeps the words.
  * Nit 1 (the four unused level tints and borders existed only in dark at run time, unlike main; a later inline use would fail silently in light): fixed in the next push (above).
  * Pre-existing (not in the diff): on Branding, `<fieldset disabled={busy}>` disables the focused field during a save, so keyboard focus drops to the page (WCAG 2.4.3). Carried to PL-11b.
  * Its note for the Lead: the PL-22a decision ledger still lists PC-09 ("new tokens go in a studio sheet") as current; see Questions.
* Breaker on 09b2bd7ff: **Approve**, no Blocker or Major, 3 Minor (`screens/PL-22c/break-report.md`). Level colours and stripes equal main's on /structure and /content (Cards, List, crumbs) in light and dark at 375/1024/1440 (30 states; accents 3 and 4 probed, dark iron `#8a99a8`); Branding refuses "blue" in the server's words and its previews stay white in dark (25 text runs at least 4.5:1); 54 platform page states clean (no 6 px corner, axe serious, critical and contrast 0, no sideways scroll, no page error).
  * m1 (a `.pcss` sheet, a JSON file and an SVG were not read, though Vite and Tailwind take them): fixed in the next push (above).
  * m2 (a colour URL-encoded as `%23123456` in a data URI passed): fixed in the next push.
  * m3 (inside `form-embed.js` a corner changed to 6 px and a colour to `#ff00ff` passed: `LEFT` counted, it did not compare): fixed in the next push (`keep`).
  * Noted, pre-existing: the server's own refusal writes `#1f4e79` (`api/src/platform/branding/branding.ts:100`) beside its `NEUTRAL_COLOUR`; the page now reads `neutral.colour`, so the two agree today and would differ only if the neutral colour changed. Left as it is (API code, outside this row).

* Reviewer round 2 on dee92a232fb51cc0a680ce787f7af3e16f2377b6 (the fixes since round 1): **Request changes**, 1 Important (`review.md` "Part 4, round 2", `journey-test-reviewer-2026-12-16-part4-r2.md`). Round 1's Nit and the breaker's m1 and m2 confirmed fixed (it built base and head with Vite: the head adds only the four light values; planted `.html`, `.svg`, `.less`, `.sass` and `%23` each caught; no existing file wrongly flagged; `Dirent.parentPath` safe on CI's Node 24.21.0 from `.nvmrc`).
  * Important 1 (`keep` was a set, so a 12 px corner changed to 8 px, or `#b42318` to `#1d4ed8`, passed at the same count: the body's "cannot change behind the same count" was not true): fixed in the next push. `keep` is a count per value, compared exactly, with a planted case for exactly those two swaps.
  * Not raised by it (forms not in `web/src`): `%2523` and `&#35;` are not counted; a URL fragment `%23abc` would count as a colour; SVG `rx` corners are not read.

## On the demo
Open Program structure or Immigration programs: the level colours and the Pathway stripes look as before. Open the Branding page: the previews look as before; buttons and boxes on the platform pages have slightly rounder corners (8 px).

## Questions
* **For the tech lead (record only, no decision asked):** the PL-22a decision ledger's PC-09 ("new tokens go in a studio sheet loaded after tokens.css, as `levels.css` does") is superseded here: the level colours now live in the token file, as PL-10 made it the one colour source and PL-22b moved the AI violet. The ledger is the Lead's record, so this PR does not edit it.
* The embed's answer (a) is recorded in the guard. Part 1's open questions stand (#7245).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJbto1fgRGarDq5X8V

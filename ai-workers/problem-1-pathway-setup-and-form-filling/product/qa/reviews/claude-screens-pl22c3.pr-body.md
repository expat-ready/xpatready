Title: screens: R1.80 PL-22c part 3 of 4 — the front office and front door take corners from the tokens; the embed script is the one file left

No migration, no schema, no money or permission change. No shared contract changed. No token added.

## Explainer
What changed: the front office screens (`web/src/modules/front-office/`: sales, booking and its calendar, duplicates, conflict check, assessment and sharing, person export, retainers, public and firm signing) and the front door's coverage page now take every rounded corner from the team's token file. Corners of 6 px (Tailwind's `rounded-md`, not one of the team's 4/8/12 px) become the 8 px token. The two signing checkboxes carried a colour code only as a fallback inside a colour variable that is always defined, so it was never drawn; it is gone. The token guard now treats both areas as swept, except for one file.
The one file: `modules/front-office/embed/form-embed.js` draws the firm's enquiry form **on the firm's own website**, in a shadow root, as plain JavaScript with no build step (STANDARDS §1), served as it is by `api/src/front-office/sales/embed.ts`. It cannot read the app's colour roles, and whether it should wear our brand at all on a firm's site is a product question, so it is left with its 14 colours and 4 corners, capped in the guard (Questions).
Why: PL-22 part 3 of 3 (P-993 (3), P-994; EXPERIENCE §1): the look is set in one place. The row is split by area, one PR each: part 1 App, components, pages and the guard (#7245, merged); part 2 `runtime/` (#7326, merged); **this PR** `modules/front-office/` and `modules/front-door/`; part 4 `modules/platform/` and `styles/`, the guard at zero, and the after shots at three widths.
What could break: chips, buttons, menus and boxes on the front office screens have corners 2 px rounder (6 → 8 px), and the file picker's button on a retainer's end panel too. Nothing else changes on screen: the signing checkboxes keep the primary colour.

## What and why
* `web/src/modules/front-office/` (17 files) and `modules/front-door/coverage-page.tsx`: `rounded-md` → `rounded-lg` (25 uses, `file:rounded-md` included), the Lead's rule for PL-22b, 14 Dec.
* `front-office/public-sign/sign-page.tsx`, `front-office/retainers/firm-sign.tsx`: `accent-[var(--color-primary,#0b5fa5)]` → `accent-[var(--color-primary)]` (the var is defined in both theme sheets of `styles/tokens.css`).
* `tests/check_pl22_tokens_guard.ts`: the `modules/front-office/` and `modules/front-door/` lines go; one file line, `modules/front-office/embed/form-embed.js` { hex 14, radius 4 }, is a ceiling until the question below is answered. Fail cases: a planted `rounded-md` or `#123456` in `front-office/` (even beside the embed, in `embed/`) or `front-door/` fails; one more hex in `form-embed.js` fails. A `LEFT` key that does not end in `/` is one file, matched exactly, so a look-alike (`form-embed.jsx`, `form-embed.js.ts`) is swept, not charged to the embed's ceiling (breaker m1, with a fail case: a hex traded out of the embed into a look-alike). An area that falls to 0 now says only "delete its LEFT line".
* `front-office/sales/source-filter.tsx`: `accent-[var(--color-primary,currentColor)]` → `accent-[var(--color-primary)]`, the same never-used fallback (reviewer Nit 1; not hex, so not counted).
* `tools/hex-baseline.json`: 46 → 44 (count-hex's own count).

Root cause (P-502): as parts 1 and 2.

## Done when
Row: see #7245. This part's share: `front-office/` (but the embed file) and `front-door/` read 0 and are swept in the guard; every check below.
* `check_pl22_tokens_guard.ts`: **21 passed, 0 failed, exit 0**. Left to sweep: `styles/` 21 hex, 1 radius; `modules/platform/` 9 / 14; `form-embed.js` 14 / 4.
Stop after 3 tries: 1 try used.

## Checks
* `check_pl22_tokens_guard.ts` 21/0; `check_pl22b_components.ts` 20/0; `check_pl10_tokens.ts` 76/0.
* `type-scale.mjs` PASS; `count-hex.mjs` PASS, 44 (at most 44); `tsc -p web --noEmit` exit 0.
* Browser suites for the changed screens (`run-suites.sh --only`, isolated copies, live AI off): **15/15 PASS**: `check_as2cs_share_browser.ts` 50/50, `check_fo13s_conflict_browser.ts` 41/41, `check_fo15s_assessment_browser.ts` 56/56, `check_fo3s5_calendar_browser.ts` 24/24, `check_fo3w_booking_browser.ts` 67/67, `check_fo4_sales_browser.ts` 47/47, `check_fo4as_assign_browser.ts` 28/28, `check_fo5s_retainer_screens_browser.ts` 66/66, `check_fo6cs_signing_page_browser.ts` 86/86, `check_fo9s_duplicates_browser.ts` 32/32, `check_ir14_coverage_browser.ts` 55/55, `check_pf11s_export_browser.ts` 32/32, plus the three token checks.
* Golden journeys through the front office (`run-gj.mjs`, each on its own isolated copy, live AI off): **GJ4 10/10 steps, 221 PASS 0 FAIL, exit 0** (at 458c5e44a; the won prospect becomes one case) and **GJ6 6/6, 268/0, exit 0** (at e56dec843; money and signing). The app code is the same at both heads and at the final one: later commits touch only the guard and records.
* No test names a removed class or colour (`grep` over `tests/` for `rounded-md` and `#0b5fa5`: only the token checks).

Duplicate check: as part 1 (#7245).

Docs read: none (no new library API).

Card: `modules/` is the shell card's path; its PL-22c row (part 1) names the guard.

## Review findings, each answered once
* Reviewer round 1 on 193eb3761fa545ec1af13f1ee2a4a78cf1fca779: **Approve**, 0 Important, 2 Nit, 1 Pre-existing, journey score 9.5/10 (`screens/PL-22c/review.md`, `journey-test-reviewer-2026-12-16-part3.md`). It re-ran the guard, count-hex, type-scale and nine of the browser suites on its own copies (all pass, axe included, no sideways scroll at 375/1024/1440), looked at the 1440 and 375 shots, and judged keeping `form-embed.js` as the one file left right: the API serves it unchanged onto the firm's own site, and filling in our tokens would change what firms' sites show today.
  * Nit 1 (`sales/source-filter.tsx` still had `accent-[var(--color-primary,currentColor)]`): fixed in the next push.
  * Nit 2 (the guard's comment on the embed line should say its corners already fit the scale, so the question is colours only): fixed in the next push, and in Questions.
  * Pre-existing (not this PR): in dark the primary is a 22 % tint (`#0694ff38`), so checked checkboxes and radios across the app show faintly on the dark page; not measured against 3:1. Carried to PL-11b with part 2's dark tints.
* Breaker round 1 on 193eb3761 to 458c5e44a: **Approve**, no Blocker or Major, 2 Minor (`screens/PL-22c/break-report.md`). axe serious, critical and contrast clean on the sales board, booking calendar and types, people to merge, conflict confirm, the public signing page (consent step), coverage, leads, both retainers and a prospect: 66 page states at 375/1024/1440 in light and dark, no sideways scroll; every visible `rounded-lg` computes to 8 px; focus rings and keyboard menus hold; the client signing checkbox takes the firm's brand primary in both themes. The guard held against `form-embed.js.bak`/`.json` (not read), a planted file under `embed/form-embed.js/…`, other letter case, moving and deleting the embed.
  * m1 (the embed's ceiling matched by prefix, so a look-alike file was charged to it and an even trade passed): fixed in the next push (above). Its other note, two messages disagreeing when the embed is deleted ("lower LEFT to {0,0}" and "delete the line"): fixed too.
  * m2 (pre-existing, not this PR): in dark the primary is a 22 % tint (`#0694ff38`), so the in-app firm signing checkbox is 1.11:1 against its card (the white tick is 13.9:1, so the state shows). Carried to PL-11b with the reviewer's same point.
  * Seen outside this part (only corner classes changed there): the Move to… menu gives axe `aria-hidden-focus` ×5; menu items show keyboard focus only as a 5 % tint; "CAD 2,300.0 / 0" wraps at 375 px on the client signing page. Carried to PL-11b.
  * Not reached by the breaker: the "Signed offline" file input, the share dialog (`check_as2cs_share_browser.ts` 50/50 covers it), and the duplicate and conflict pills (`check_fo9s_duplicates_browser.ts` 32/32 and `check_fo13s_conflict_browser.ts` 41/41).
* Reviewer round 2 on 31e267da2fd71d3cdfce34099da0753be8021716 (the fixes since round 1): **Approve**, 0 Important, 1 Nit (`review.md` "Round 2"). It tried to break the exact match (Windows separators, a folder key without "/", other case, `.bak` copies, a folder named `form-embed.js/`): each is swept, never read, or fails loudly.
  * Nit (the guard's own rise cases planted a neighbour file, which a file key no longer counts, so with the embed the only key left in part 4 they would fail by mistake): fixed in the next push; for a file key the planted line goes into that file. Checked on a copy of the guard with only the embed key left: both rise cases and the fall case pass.

## On the demo
Open the sales board, a booking calendar or the duplicates list: chips, buttons and menus have slightly rounder corners (8 px). Nothing else changes.

## Questions
* **Question for the tech lead: the embed script's look (`modules/front-office/embed/form-embed.js`).** It draws the firm's enquiry form on the firm's own site (14 colours: dark text `#1c2430`, a grey line `#d5dae1`, a blue button `#1d4ed8`, a red error `#b42318`, white). Its 4 corners (12/8/8/8 px) are already on the 4/8/12 scale, written as raw px, so only the colours are open. The firm can already set the button and focus colours on its own page (`--expatready-accent`, `--expatready-focus`, falling back to `#1d4ed8`). Options: (a) keep its own neutral look and record it as the one place outside the token file, the guard's ceiling staying; (b) the API serves the script with our token values filled in from `tokens.tokens.json` at serve time (no build step in the script; the firm's form would then wear Expat Ready's blue `#0862c5` and our 4/8/12 corners); (c) the firm chooses all its colours (it already chooses two: the rest would be a later feature). Recommendation: (a) now, because a firm's enquiry form on the firm's own site should not wear our brand by default, and (b) or (c) only on a product decision. Part 4 cannot take the whole of `web/src` to zero until this is answered: under (a) the guard keeps this one file line, named.
* Part 1's open questions stand (#7245).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJbto1fgRGarDq5X8V

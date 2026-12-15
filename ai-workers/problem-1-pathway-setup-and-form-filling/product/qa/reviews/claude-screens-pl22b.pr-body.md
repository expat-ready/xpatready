Title: screens: R1.80 PL-22b — the shared components take every colour and corner radius from the token file

No migration, no schema, no money or permission change. No shared contract changed. The token file (`web/src/styles/tokens.tokens.json`, and `tokens.css` generated from it) gains one colour role, `ai`.

## Explainer
What changed: the shared building blocks every screen uses (`web/src/components/ui/`: pills, notices, badges, tooltips, skeletons, dialog close buttons) now take their colours and rounded corners only from the team's token file. The violet "AI at work" pill and notice bar used raw colour codes. They now use a named AI colour in the token file, at exactly the same values, so nothing changes visually. Six controls used a 6 px corner that is not one of the team's three corner sizes (4, 8, 12 px). They now use the 8 px token.
Why: PL-22 part 2 of 3 (P-993 (3), P-994; EXPERIENCE §1). The look should be set in one place. For colour that is now true: a change to `--color-ai` reaches every screen at once. For corner radius it is true in value only: `rounded-lg` draws Tailwind's `--radius-lg`, which equals the 8 px token today but does not read it (fresh reviewer's Nit; see Questions). The type sizes were done by https://github.com/expat-ready/xpatready/pull/6883. The pages are PL-22c's.
What could break: pills, tooltips, badges, skeletons and the dialog close buttons now have corners 2 px rounder (6 → 8 px). A browser check that found the Support session pill by its `.rounded-md` class would have passed without testing anything (`check_aud4s_activity_log_browser.ts:392`), so it now finds the pill by its words.

## What and why
* `web/src/styles/tokens.tokens.json` → `tokens.css` (`node tools/tokens.mjs`): a new ramp, `erv2.ai` (300 `#c4b5fd`, 600 `#7c3aed`, 700 `#6d28d9`). These are the values the components already drew, moved unchanged. Two new roles: `--color-ai` (fill and accent, the same in both sheets) and `--color-text-ai` (light 700, dark 300). Being `--color-text-*`, `check_pl10_tokens.ts` §5 now checks text-ai for contrast on every surface, in light and dark: 6.63–8.94:1.
* `web/src/components/ui/controls.tsx`: the Pill's `ai` tone, `bg-[#7c3aed]/12 text-[#6d28d9] dark:text-[#c4b5fd]` → `bg-ai/12 text-text-ai`. The Notice's `ai` bar, `border-l-[#7c3aed]` → `border-l-ai`. The Pill and both dialog Close buttons, `rounded-md` → `rounded-lg`.
* `badge.tsx`, `tooltip.tsx`, `skeleton.tsx`: `rounded-md` → `rounded-lg` (the 8 px token, as the Lead decided 14 Dec; `rounded-md` is not redefined).
* `tools/hex-baseline.json`: 76 → 72 (the 4 hex removed; lowered, never raised).
* `tests/check_pl22b_components.ts` (new): the row's check. `tests/check_aud4s_activity_log_browser.ts:392`: the pill is found by its words, not by its radius class.
* `web/src/components/MODULE.rows/PL-22b.md`: the card fragment (Tests and Entry points).

Root cause (P-502): the shared components were written before the token file had an AI role and before the radius tokens were checked anywhere. Nothing stopped a raw violet or Tailwind's 6 px `rounded-md`.

How the check decides "on the tokens": it reads Tailwind 4.3.1's own radius scale from `node_modules/tailwindcss/theme.css`, not from memory: `rounded`/`rounded-sm` 4 px, `md` 6, `lg` 8, `xl` 12, `2xl` 16. A class is on the tokens when that value is one of the token file's `scale.radius` (4/8/12), or it is `none`/`full`, or it reads `--er-radius-*`. An arbitrary `rounded-[8px]` is off the tokens even at 8 px, because it would not follow a token change.

## Done when
Row: "A check (new `tests/check_pl22b_components.ts` …): 0 raw hex and 0 off-token radius in `web/src/components/ui/` (pass); the same step FAILS on main 9675287ce (5 hex, `rounded-md` present); a mutation line shows a planted `#123456` and a planted `rounded-md` each fail it; `count-hex.mjs` passes with `hex-baseline.json` lowered by the hex removed (never raised); axe colour contrast 0 violations at 1440, 1024 and 375 on /cases/<id> and /content; #6883's `type-scale.mjs` still exits 0; `check_pl10_tokens.ts`, `check_w1_level_tokens.ts` and the golden journeys still pass. Stop after 3 tries."
* `npx tsx tests/check_pl22b_components.ts`: **20 passed, 0 failed, exit 0** (17 at round 1; 3 lines added for the breaker's forms).
* The same check with `web/src/components/ui` as on main (git stash): **17 passed, 3 failed, exit 1** (14/3 at round 1). Found: controls.tsx with 4 hex; `rounded-md` in badge, controls ×3, skeleton and tooltip; the ai tone not on the role. `ui/` holds 4 raw hex in code, not the row's 5. The row's fifth was the issue number `#5775` in a comment at `confirm-dialog.tsx:29`, which `count-hex` rightly does not count (reviewer r1 Nit 3).
Stop after 3 tries: 2 tries used (round 1's breaker found forms the first check missed; fixed in round 2).

Mutation: the check plants `text-[#123456]` (hex rule: 1 found) and `rounded-md` (radius rule: 1 found), and both fail it. After round 1 it also plants the breaker's 13 forms (hex joined by `_`, one-corner radii as keys, CSS and arbitrary properties, a redefined `--radius-*`, `calc()` around a token, computed and shorthand keys, a `.css` file), each found once. It also plants 13 off-token forms (`rounded-xs`, `-2xl`, `-3xl`, `-[1.75rem]`, `-[8px]`, `-t-md`, `sm:`, `!` on either side, `-tl-2xl`, a foreign var, an arbitrary variant) and 3 inline or CSS `border-radius` forms, and each is found. 11 on-token forms and a comment are not counted.

## Checks
* `check_pl22b_components.ts`: 20/0, exit 0 (above).
* `check_pl10_tokens.ts`: 76 passed, 0 failed (includes text-ai contrast, light and dark).
* `check_w1_level_tokens.ts`: 31 passed, 0 failed.
* `type-scale.mjs`: PASS. `count-hex.mjs`: PASS, 72 (at most 72). `tokens.mjs --check`: PASS.
* Axe and walk on an isolated copy (`isolated.sh screens_pl22b 4452 start … && trap stop … && tsx var/pl22b-walk.mts`, a lane script, not committed), as the Case officer on a new prepared Visitor visa case (/cases/<id>) and as the Configuration author (/content), at 1440, 1024 and 375 px, in light and dark: **12/12 PASS, exit 0**. Each run had color-contrast 0, serious/critical 0, no page error and no sideways scroll. Elements still drawn at 6 px: 19 on the case page and 11 on Content. Those are page-level `rounded-md`, PL-22c's sweep. Screenshots stay on the lane's copy (git-ignored).
* `check_aud4s_activity_log_browser.ts` (the selector changed here): 63/63 on the reviewer's copy (:4461). The lane's own run (`isolated.sh aud4s_b 4443`): **63/63, exit 0**, both "break M1" lines PASS with the words selector.
* Golden journeys (`run-gj.mjs`, each on its own copy, live AI off; GJ4/6/11 at 1bb3cecfa, GJ15 at e82b5b830, same app code): **GJ4 10/10 steps, 221 PASS 0 FAIL, exit 0; GJ6 6/6, 268/0, exit 0; GJ11 5/5, 83/0, exit 0; GJ15 1/2, 23 PASS 1 FAIL, exit 1.** The one failure is `J-22 W6` ("the Owner finds Branding in My account's menu": no `a[href="/platform/branding"]` on /account). It is pre-existing: GJ15 run again with `components/ui`, `styles` and `hex-baseline.json` as on main 077245005 fails the same line (23/1, exit 1). Not caused here; see Questions.
* `run-suites.sh --changed origin/main..HEAD` chose 404 suites: `components/ui/badge.tsx` and the others sit in every browser page ("no route found"). So, per `/next` §4, only the touched files' suites ran here (above); the PR's check runs the rest.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PL-22b, radius, rounded-md, hex), open PRs (titles: PL-22, PL22, radius, hex, token; closed: PL-22b, radius), main's code (`check_pl22b`, `pl22b` in tests and tools) and qa/BUGS.md (QA-1110, QA-1111 name PL-22b). none. #6883 (type sizes) merged at dfaeb3af. QA-1111 (primary buttons 32–40 px at 375, "Button size in `components/ui`, PL-22b") is not in this row's Done when or touch list, so it is left alone. See Questions.

Task spec: `task-spec.py PL-22b` answers "no Source: line yet (unmapped)". I built from the BACKLOG row as reshaped after #6883 (the Lead's brief named it).

Docs read: tailwindcss@4.3.1 border-radius scale (`node_modules/tailwindcss/theme.css`, the package's own theme, lines 397–404 and 508).

Card: `web/src/components/MODULE.rows/PL-22b.md`.

## Review findings, each answered once
* Breaker round 1 on 1bb3cecfa91110929ce38b1881842b3a417f3fb5: Changes. The screens held: text-text-ai draws #6d28d9 in light and #c4b5fd in dark, bg-ai/12 computes to the same colour as the old `bg-[#7c3aed]/12`, and the 8 px corners and the Close button's focus ring are as intended. The check had gaps:
  * Major B1 (hex joined by `_`, e.g. `shadow-[0_0_0_1px_#7c3aed]`, not counted): fixed in d68db439f. The check has its own hex scan, where `_` also ends a colour, and counts the higher of it and count-hex. `count-hex.mjs` keeps the same hole repo-wide (none in web/src today). Its fix belongs to PL-22c's guard, which replaces count-hex, and is named there.
  * Major B3–B5 (one-corner radii: `borderTopLeftRadius: 6`, `borderStartStartRadius: "6px"`, `[border-top-left-radius:6px]`): fixed in d68db439f. Every radius property, whole or one corner, in kebab or camel case, as a key, in CSS or as an arbitrary property.
  * Minors fixed in d68db439f: a redefined `--radius-*`; `calc()` around a token (the value must be the token alone); computed `["borderRadius"]` and shorthand `{ borderRadius }` keys; files in subfolders and `.css`/`.jsx` files (read recursively, at least 15 instead of exactly 15).
  * Minors not fixed, with reasons: class names built at run time (`` `rounded-${s}` ``) cannot be known by a code check, and the header now says so. Colours that are not hex (`bg-black/40` overlays in `controls.tsx:95,145` and `confirm-dialog.tsx:86`, `rgb()`, the Tailwind palette) are outside this row, which names raw hex. They go to PL-22c's guard (see Questions).
  * Pre-existing, not counted: the "Load the finished story…" tooltip sits off-screen at 375 (`App.tsx:296`) and the Demo menu runs past the right edge. See Questions.
* Reviewer round 1 on 1bb3cecfa91110929ce38b1881842b3a417f3fb5: Approve, 0 Important, 3 Nit, journey score 9.5/10.
  * Nit 1 (corner longhands, run-time names, `rounded-[--er-radius-*]` accepted): fixed in d68db439f. The longhands as above; `rounded-[--er-radius-*]` is now refused, since Tailwind 4 does not read it as a variable; run-time names are named in the header.
  * Nit 2 (Checks "to come"): fixed, numbers above.
  * Nit 3 (wrong cause for 5 vs 4 hex): fixed. It was the `#5775` comment.
* Round 1 verdict (the worse of the two): Changes.
* Reviewer round 2 (diff 1bb3cecfa..f3da498da): Approve, 0 Important, 3 Nit, 1 Pre-existing. Breaker round 2: Approve, both Majors closed, nothing new Blocker or Major (20/0; the round 1 fixtures each found once; Tailwind 4.3.1's `compile()` confirms `rounded-[--er-radius-md]` is not a variable).
  * Not fixed here, with one reason: each is a form no file in `components/ui` uses today (`scanFile` over all 15 files finds nothing), and fixing it would open a third round for a check that PL-22c's repo-wide guard replaces. They are handed to PL-22c's guard as its fixture list, from `screens/PL-22b/review.md` round 2 and `break-report.md` round 2: the project's own token redefined (`--er-radius-md:6px`, reviewer Nit 1, breaker N2); `-webkit-border-radius` (N1); a hex right after a letter (`solid#7c3aed`, N3); radius set by assignment or `setProperty` (reviewer Nit 3, N4); a const computed key, `clip-path … round`, `%23` hex in data URLs, `@theme --radius-*: initial`, escaped names (N5–N9). Also the false hits: `borderRadius: 0` and `9999px`, `rounded-[inherit]`, a token with a fallback, `as const` or a ternary, `#add`/`#cafe` read as hex (Pre-existing since PL-10's count-hex), JSX text naming a class.
  * Reviewer Nit 2 (stale 17/0 and 14/3): fixed in this body.
* Round 3 limit (REVIEW.md §6): the reviewer confirmed f3da498..2f8bc3be4 is records only, but a push after two rounds needs the Lead's line or a fresh reviewer. A fresh reviewer reviewed the whole head da191e5561 (`qa/reviews/claude-screens-pl22b.fresh-review.md`): **Approve, 0 Important, 1 Nit.** It re-ran the token checks (20/0, 76/0, 31/0), the 17/3 fail on base, and a browser comparison on its own copy (:4466): the AI pill and bar are unchanged in both themes. Nit (rounded-lg is 8 px in value, not by reference): the Explainer is reworded and the link goes to PL-22c (Questions). The commits after da191e5561 change only this branch's `qa/reviews/claude-screens-pl22b.*` files (the records tail).

## Questions
* Question for the tech lead (fresh reviewer, for PL-22c): define Tailwind's `--radius-sm/lg/xl` from `var(--er-radius-sm/md/lg)` in `@theme`, and have PL-22c's guard require that link, so a radius token change reaches every screen. I recommend yes.
* Question for the tech lead (pre-existing): GJ15's `J-22 W6` fails on main 077245005 as well (no Branding link in My account's menu at /account). I recommend a qa look at whether the menu moved or the walk is stale, as its own row.
* Note for the tech lead: this PR changes `studio/tools/hex-baseline.json` (the row's touch list), and `studio/tools/` is a gate path for the ready opener (rule 3). So the PR stays a draft until the founder readies and merges it by hand.
* Question for the tech lead: QA-1111 (primary buttons under 44 px at 375) lists "screens (Button size in `components/ui`, PL-22b)" as its owner, but this row's Done when and touch list do not name button sizes. I recommend a small row of its own (Button `size` in `controls.tsx`, one browser check at 375) rather than widening PL-22b.
* Question for the tech lead: PL-22c's guard should take the round 2 fixture list above (in Review findings). Non-hex colours in the shared components (`bg-black/40`, `bg-black/25` overlays) and count-hex's `_` hole. I recommend PL-22c's guard covers both (the Tailwind palette and `_`-joined hex), so one guard holds pages and components alike.
* Question for the tech lead (pre-existing, from the breaker): at 375 the "Load the finished story…" tooltip is placed off-screen (`App.tsx:296`, `side="left"`) and the Demo menu runs past the right edge. I recommend one Minor row for the demo menu at 375.
* Question for the tech lead: P-994's brand list has no violet. I recommend recording `--color-ai` (the violet the screens already used for "AI at work", levels.css) as the token's AI role in the decision ledger.

On the demo: after merge, at :4400, open a case and the Studio's Content page. Pills, tooltips and badges have slightly rounder corners (8 px). The violet AI pill reads exactly as before.
Cost: US$0, live AI off.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJbto1fgRGarDq5X8V

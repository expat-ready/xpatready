Title: screens: R1.80 PL-22b — the shared components take every colour and corner radius from the token file

No migration, no schema, no money or permission change. No shared contract changed. The token file (`web/src/styles/tokens.tokens.json`, and `tokens.css` generated from it) gains one colour role, `ai`.

## Explainer
What changed: the shared building blocks every screen uses (`web/src/components/ui/`: pills, notices, badges, tooltips, skeletons, dialog close buttons) now take their colours and rounded corners only from the team's token file. The violet "AI at work" pill and notice bar used raw colour codes. They now use a named AI colour in the token file, at exactly the same values, so nothing changes visually. Six controls used a 6 px corner that is not one of the team's three corner sizes (4, 8, 12 px). They now use the 8 px token.
Why: PL-22 part 2 of 3 (P-993 (3), P-994; EXPERIENCE §1). The look should be set in one place, so a token change reaches every screen at once. The type sizes were done by https://github.com/expat-ready/xpatready/pull/6883. The pages are PL-22c's.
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
* `npx tsx tests/check_pl22b_components.ts`: **17 passed, 0 failed, exit 0**.
* The same check with `web/src/components/ui` as on main (git stash): **14 passed, 3 failed, exit 1**. Found: controls.tsx with 4 hex; `rounded-md` in badge, controls ×3, skeleton and tooltip; the ai tone not on the role. On main 077245005, `ui/` holds 4 raw hex, not the 5 the row counted on 9675287ce, because #6883 changed `controls.tsx` in between.
Stop after 3 tries: 1 try used.

Mutation: the check plants `text-[#123456]` (hex rule: 1 found) and `rounded-md` (radius rule: 1 found), and both fail it. It also plants 13 off-token forms (`rounded-xs`, `-2xl`, `-3xl`, `-[1.75rem]`, `-[8px]`, `-t-md`, `sm:`, `!` on either side, `-tl-2xl`, a foreign var, an arbitrary variant) and 3 inline or CSS `border-radius` forms, and each is found. 11 on-token forms and a comment are not counted.

## Checks
* `check_pl22b_components.ts`: 17/0, exit 0 (above).
* `check_pl10_tokens.ts`: 76 passed, 0 failed (includes text-ai contrast, light and dark).
* `check_w1_level_tokens.ts`: 31 passed, 0 failed.
* `type-scale.mjs`: PASS. `count-hex.mjs`: PASS, 72 (at most 72). `tokens.mjs --check`: PASS.
* (to come) axe contrast on /cases/<id> and /content at 1440/1024/375, golden journeys, AUD-4s browser, run-suites, graph, count-any, walk.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PL-22b, radius, rounded-md, hex), open PRs (titles: PL-22, PL22, radius, hex, token; closed: PL-22b, radius), main's code (`check_pl22b`, `pl22b` in tests and tools) and qa/BUGS.md (QA-1110, QA-1111 name PL-22b). none. #6883 (type sizes) merged at dfaeb3af. QA-1111 (primary buttons 32–40 px at 375, "Button size in `components/ui`, PL-22b") is not in this row's Done when or touch list, so it is left alone. See Questions.

Task spec: `task-spec.py PL-22b` answers "no Source: line yet (unmapped)". I built from the BACKLOG row as reshaped after #6883 (the Lead's brief named it).

Docs read: tailwindcss@4.3.1 border-radius scale (`node_modules/tailwindcss/theme.css`, the package's own theme, lines 397–404 and 508).

Card: `web/src/components/MODULE.rows/PL-22b.md`.

## Questions
* Question for the tech lead: QA-1111 (primary buttons under 44 px at 375) lists "screens (Button size in `components/ui`, PL-22b)" as its owner, but this row's Done when and touch list do not name button sizes. I recommend a small row of its own (Button `size` in `controls.tsx`, one browser check at 375) rather than widening PL-22b.
* Question for the tech lead: P-994's brand list has no violet. I recommend recording `--color-ai` (the violet the screens already used for "AI at work", levels.css) as the token's AI role in the decision ledger.

On the demo: after merge, at :4400, open a case and the Studio's Content page. Pills, tooltips and badges have slightly rounder corners (8 px). The violet AI pill reads exactly as before.
Cost: US$0, live AI off.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJbto1fgRGarDq5X8V

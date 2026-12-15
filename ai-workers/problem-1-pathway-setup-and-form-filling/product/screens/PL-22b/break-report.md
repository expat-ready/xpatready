# PL-22b break report (shared components on the colour and radius tokens)

Commit under test: `1bb3cecfa91110929ce38b1881842b3a417f3fb5` on `claude/screens-pl22b` (base origin/main 077245005).
Breaker: a QA agent that did not build it, 15 Dec. Isolated copy `brk_pl22b` on :4463 (`tools/isolated.sh … start --ttl 60
AI_LIVE=off PLATFORM_IDENTITY=local`, stopped by trap), Chromium from `acceptance/lib/launch-options.cjs` `chromiumOptions()`.
Never :4400. US$0, no model call. Paths below are under `prototype/studio/`.

Scope (P-26): the row's "What gets built": `web/src/components/ui/` colours and radii from the token file, the `ai` colour
role, `rounded-md` → `rounded-lg`, and the new check `tests/check_pl22b_components.ts`. Pages are PL-22c's and not attacked.

## Part 1: the check (`tests/check_pl22b_components.ts`, hex rule `tools/count-hex.mjs` `countHex`)

Method: each fixture is one line passed to the exported `offTokenRadii("x.tsx", …)` or `countHex("x.tsx", …)`. Control
lines `"rounded-md"` → `["rounded-md"]` and `"text-[#7c3aed]"` → 1 behave as expected, so the harness is sound.
Fixture runner: imports the check with `process.exit` stubbed, then calls the two functions.

| # | Fixture (one line) | Expected | Actual | Severity |
|---|---|---|---|---|
| B1 | `"shadow-[0_0_0_1px_#7c3aed]"` (Tailwind 4 arbitrary value, `_` = space) | countHex 1 | **0** | Major |
| B2 | `"border-[#7c3aed_solid]"` | countHex 1 | **0** | (same cause as B1) |
| B3 | `const s = { borderTopLeftRadius: 6 };` | 1 found | **[]** | Major |
| B4 | `const s = { borderStartStartRadius: "6px" };` | 1 found | **[]** | (same as B3) |
| B5 | `"[border-top-left-radius:6px]"` (Tailwind arbitrary property, one corner) | 1 found | **[]** | (same as B3) |
| B6 | `"[--radius-lg:6px] rounded-lg"` / `{ "--radius-lg": "6px" }` | 1 found | **[]** | Minor |
| B7 | `` `rounded-${s}` `` with `s = "md"`; `"rounded-" + "md"` | 1 found | **[]** | Minor |
| B8 | `` `text-[#${v}]` `` with `v = "7c3aed"`; `"text-[#" + "7c3aed]"` | 1 | **0** | Minor |
| B9 | `"text-[rgb(109,40,217)]"`, `"bg-[oklch(0.49_0.24_293)]"`, `"text-[violet]"`, `{ color: "rgb(109 40 217)" }` | caught | **0** | Minor |
| B10 | `"bg-violet-600/12 text-violet-700"` (Tailwind's own palette, not the token file) | caught | **0** | Minor |
| B11 | `` `a{border-radius:calc(var(--er-radius-md) - 2px)}` ``; `"a{border-radius: var(--er-radius-md) 6px}"` | 1 found | **[]** | Minor |
| B12 | `{ ["borderRadius"]: 6 }` (computed key); `const borderRadius = 6; ({ borderRadius })` (shorthand) | 1 found | **[]** | Minor |

Why each slips through:
* B1/B2: `count-hex.mjs:24` `HEX = /(?<![\w&#])#…(?![\w-])/` — `_` is a `\w` character, so a hex joined by Tailwind 4's
  `_` (the normal way to write a space in an arbitrary value: shadows, borders, gradients) is never counted. The same
  hole is in the repo-wide hex ratchet (`hex-baseline.json`). Today `web/src` has no `_#hex`/`#hex_`, so nothing is
  hidden yet; it is a hole a future edit walks through. Major because the check says it refuses raw hex in `ui/`.
* B3–B5: `check_pl22b_components.ts:41` and `:44` match only `border-?radius` / `^border-?radius$`; the per-corner and
  logical longhands (`borderTopLeftRadius`, `border-start-start-radius`, …) never match. The PR body says "a radius in an
  inline style or a CSS string is found"; one corner of it is not. Major.
* B6: `rounded-lg` is `border-radius: var(--radius-lg)` in the built CSS (verified in the browser's stylesheets), so
  setting `--radius-lg` on an element changes it: an element with `style="--radius-lg:6px"` + `rounded-lg` computed
  **6px** on :4463. The check does not look at `--radius-*` assignments.
* B7/B8: string pieces are scanned one at a time (`:45` template head/middle/tail; `count-hex.mjs:34`), so a class built
  from parts is never seen whole.
* B9/B10: the hex rule is the only colour rule; the row's headline is "every colour from the token file". Today `ui/`
  holds three non-token colours that pass: `bg-black/40` (`controls.tsx:95`, `confirm-dialog.tsx:86`) and `bg-black/25`
  (`controls.tsx:145`), the dialog and panel scrims. Not new in this commit; Minor, noted against the headline only.
* B11: `:41` tests the captured value with an unanchored `/var\(--er-radius-…\)/`, so any value that merely contains a
  token passes; the style-object rule at `:44` is anchored and does catch the same value.
* B12: `:44` reads `n.name.getText()` of a `PropertyAssignment` only; a computed key's text is `["borderRadius"]` and
  a shorthand property is a different node kind.

Scope of files (Minor): `:61` reads only the top level of `components/ui` and only `.ts`/`.tsx`. A `ui/x/y.tsx`, a
`.jsx` or a `.css` file next to the components is never checked. And `:62` asserts exactly 15 files, so adding a 16th
shared component fails the check until someone edits that number.

## Part 2: the screens (on :4463, light and dark, 375 and 1440)

| Attempt | Expected | Actual | Result |
|---|---|---|---|
| Pill `bg-ai/12 text-text-ai` text colour, light | #6d28d9 | `rgb(109, 40, 217)` = #6d28d9 at 375 and 1440 | held |
| same, dark (`data-theme=dark`) | #c4b5fd | `rgb(196, 181, 253)` = #c4b5fd at 375 and 1440 | held |
| Pill tint `bg-ai/12` against old `color-mix(in oklab, #7c3aed 12%, transparent)` | same | both `oklab(0.54132 0.0964073 -0.226955 / 0.12)`, both themes | held |
| Notice bar `border-l-ai` | #7c3aed both themes | `rgb(124, 58, 237)` light and dark | held |
| Built CSS rules | role-based | `.text-text-ai{color:var(--color-text-ai)}`, `.border-l-ai{border-left-color:var(--color-ai)}`, `.bg-ai\/12` color-mix on `var(--color-ai)` | held |
| Pill radius ("Prototype · demo workspace" on /content, 1440) | 8px | 8px, 179×22 (hidden at 375 by design: 0×0) | held |
| Dialog Close ("Add combination" on /content) 375 / 1440 | 8px, 24×24 | 8px, 24×24 at x 310 (375) and 927 (1440); dialog 12px | held |
| Close focus by keyboard (Shift+Tab, Tab) | visible ring | `:focus-visible` true, `outline: solid 2px` #0862c5 light / #2aa1ff dark, offset 2px, follows the 8px corner | held |
| Tooltip (Demo menu → "Load the finished story…") radius | 8px | 8px both widths and themes | held |
| `rounded` (bare) | 4px as the check assumes | `.rounded{border-radius:.25rem}` → 4px (index.css's `--radius:.5rem` does not reach it) | held |
| Tokens: `check_pl10_tokens.ts` 76/0, `count-hex.mjs` 72 ≤ 72, `tokens.mjs --check` PASS, the new check 17/0 | pass | as expected | held |

Seen but not this commit's (pre-existing, not counted): at 375 the "Load the finished story…" tooltip is placed fully
off-screen (box x −321 to −1; `TooltipContent side="left"` at `web/src/App.tsx:296`, unchanged here); the Demo menu runs
past the right edge at 375. Both are page-level (PL-22c or their own rows).

Not attacked as out of this row's scope: duplicates, hierarchy, roles, rules, uploads, 100 programs / 400 combinations,
reload mid-action: PL-22b changes no data, endpoint or rule. The AI pill was not found on a real page in the empty
isolated copy (no AI-proposed rows); its classes were rendered in the copy's own built stylesheet instead.

Evidence (local, not committed): `/tmp/claude-0/s/928809183418/scratchpad/fx.mts` (fixtures),
`/tmp/claude-0/s/928809183418/scratchpad/shots/` (`dialog-light-375.png`, `close-zoom-dark-1440.png`,
`tooltip-light-375.png`, …).

## Summary
Screens: everything held (colours identical to the old violet in both themes, radii 8px, focus ring visible).
Check: 2 Major (B1 underscore-joined hex; B3–B5 per-corner radius longhands), 8 Minor groups. None hides anything in
`ui/` today; each lets a future edit pass the check that the row names as its guard.

Breaker: Changes 1bb3cecfa91110929ce38b1881842b3a417f3fb5

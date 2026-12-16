Title: screens: MAIN-R1C-REMOVE-CONTRAST — the red Remove's hover keeps AA contrast (main is red: R1c axe on the remove confirm)

No migration, no schema, no shared contract. One new design token (`color.danger-hover`), built by `tools/tokens.mjs` into tokens.css; email-tokens.ts unchanged. P-214 main fix, asked by the tech lead (Lead 3, 16 Dec 22:2x IST); it jumps the queue. Item: none (lead).

Touches: ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/components/ui/controls.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/styles/tokens.tokens.json ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/styles/tokens.css ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/runtime/check_runtime_r1c.cjs ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-wonderful-albattani-b127i4.pr-body.md ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/MAIN-R1C-REMOVE-CONTRAST/

`questionnaire.tsx` is not changed: QA-1141's order stays (Keep first, with the focus on it, then Remove).

## Explainer
What changed: when you point at the red "Remove" button (any destructive button), it now turns a darker red, not a paler one. White text on it stays easy to read: 8.31:1, where the old pale red gave 4.32:1, under the 4.5:1 that WCAG AA asks.

Why: since bulk B (#7433, QA-1141) the questionnaire's "Remove this entry?" confirm puts the red Remove last, right where the pointer rests after clicking the entry's own Remove. Chromium applies `:hover` on its own clock, so axe in `check_runtime_r1c.cjs` sometimes scanned the pale hover red and failed main ("color-contrast (1): .bg-danger"), sometimes not. The cause is the button's hover colour, not the order: a person who points at the button saw the same 4.3:1.

What could break: every destructive button (Remove, Delete, Withdraw …) looks darker on hover, the same way primary buttons already do (`--color-primary-hover`, "Hover goes darker, never lighter"). Nothing else changes.

## What and why
Cause, measured on origin/main 236fd5dd13 (fresh isolated copy, a scratch copy of the check printing the button's computed style and axe's data; not committed):
* Before the scan: Remove at x 287–357, y 338 (390 px), `:hover` false, background `rgb(220, 38, 38)` (#dc2626), text #ffffff: 4.83:1.
* After the scan: the same button `:hover` true, background `oklab(0.577 0.191 0.099 / 0.9)` (Tailwind's `hover:bg-danger/90`: 90% red over the white card). axe reads it as #e03c3c, ratio 4.3 against #ffffff, expected 4.5:1. The transition (`transition-all`) passes through 0.997, 0.954, 0.930 … 0.9 alpha; axe flags every step from 20 ms on.
* Hovering the button before `state()` does not reproduce it: the full-page screenshot inside `state()` drops `:hover`, which Chromium then re-applies at a random moment. That is why main failed on some runs and passed on others (my first plain run on main: 147/147).

Fix:
1. `tokens.tokens.json`: `color.danger-hover` = `{erv2.danger.700}` (#991b1b) in light and dark, with the same note as `primary-hover`. `node tools/tokens.mjs` rebuilt tokens.css (two lines); `--check` PASS.
2. `controls.tsx`, destructive variant: `hover:bg-danger/90` → `hover:bg-danger-hover`. Every step of the hover transition, #dc2626 to #991b1b, is darker than #dc2626, so no state the scan can see is under 4.83:1.
3. `check_runtime_r1c.cjs`: a new step right after the `client-group-remove-confirm` state hovers the confirm's Remove, waits until it matches `:hover` with no running animation, and runs axe (same WCAG 2.2 A/AA tags) on Entry 2. The check now always sees the hover state, so it fails every time on the old colour, not by chance. Nothing is excluded, no level lowered; the wait is for the transition's end, and it fails the step if axe then finds anything.

Duplicate check: searched open PRs (46, records PRs included, read over REST) for files `questionnaire.tsx`, `controls.tsx`, `tokens.css`, `tokens.tokens.json`, `check_runtime_r1c.cjs`; BACKLOG*.md and `qa/BUGS.md` for "Remove" contrast; none for this. Found: #7443 (draft, PL-22c part 4) also edits `tokens.css` and `tokens.tokens.json`, in other places (level and client colours added after `danger-contrast`); `git merge-tree` of this head with #7443's branch: clean (exit 0). Question for the tech lead below.

Docs read: none (no new library API; Tailwind's `bg-<token>` utility from an `@theme` colour, as `bg-primary-hover` already is).

## Done when
* `tests/runtime/check_runtime_r1c.cjs` passes on origin/main plus this fix, three runs in a row, each on a fresh isolated copy (setup_visitor_visa.ts, then the check). It reads 148/148: the 147 of main plus the new hovered-Remove step.
* That new step fails on the old hover colour (the fail test).
* The reviewer agent says Approve on the head.
* Stop after 3 tries. The fix took 1; review N1 took 2 (the first attempt was a name clash).

## Mutation
`check_runtime_r1c.cjs` (this branch) with main's `controls.tsx` put back (`hover:bg-danger/90`), fresh isolated copy scr_rm :4431: exit 1, 147/148. FAIL "axe: the hovered red Remove in the remove confirm keeps WCAG AA contrast — color-contrast: {fgColor #ffffff, bgColor #e03c3c, contrastRatio 4.3, expected 4.5:1}". With the fix restored: 148/148.

## Checks and results
* `check_runtime_r1c.cjs`, fix, fresh isolated copy each time (start, `setup_visitor_visa.ts` exit 0, check, stop): run 1 exit 0 148/148; run 2 exit 0 148/148; run 3 exit 0 148/148.
* Same check, old colour: exit 1, 147/148 (Mutation above).
* Round 1 (reviewer, 091eb3670a): Approve, 0 Important, 1 Nit. N1 (the new step ignored its wait's result, so a hover that never settled would scan the resting button and pass): fixed in the next commit. The step now fails with "the button never settled in :hover" when the wait times out (WAY-OF-WORKING: a wait a test relies on fails loudly). After N1, `check_runtime_r1c.cjs` again three fresh isolated copies in a row: exit 0 148/148, exit 0 148/148, exit 0 148/148; the new step PASS in each. My first N1 attempt reused the name `settled`, which the file already declares (a SyntaxError: three runs exit 1 before any step). Renamed to `hoverSettled`; `node --check` OK.
* Reviewer's own run (isolated :4432): 148/148. The new step's wait returned true in 5 ms with `:hover`, no animation, and background `rgb(153, 27, 27)`. Light and dark hover: white on #991b1b, 8.31:1, axe PASS. Review: `screens/MAIN-R1C-REMOVE-CONTRAST/review.md`; journey test 9/10.
* `run-suites.sh --changed origin/main..HEAD` selects every browser suite (controls.tsx is in the shell around every page); per /next §4 I ran the suites of the touched files, and the PR's check runs the rest: `check_pl10_tokens.ts` 76 PASS exit 0; `check_pl22_tokens_guard.ts` 21 PASS exit 0; `check_w1_level_tokens.ts` 31 PASS exit 0; `check_pl22b_components.ts` 20 PASS exit 0; `tools/tokens.mjs --check` PASS.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413, as at the base.
* Seen on an unrelated earlier diagnostic run on main (not this fix): once "QA-165 part 2: 390 px: the list has no sideways scroll" failed; it did not recur in the 4 runs since. For qa, as a possible flake.

On the demo: at :4400, a client link → a part with a repeating list → Add an entry, Add another → Remove on Entry 2 → point at the red Remove: it turns darker red.

Cost: US$0, live AI off.

## Questions
* For the tech lead: this adds a token (`color.danger-hover`) in the two token files #7443 (draft, PL-22c part 4) also edits, in other places; the merge is clean. My recommendation: this goes first (main is red), and #7443 merges main as usual. The colour follows the existing rule for primary (hover goes darker, the 700 step), so I did not treat it as a design call; say if you want it put to the founder.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJr46FkvWCRbGB5eGjx

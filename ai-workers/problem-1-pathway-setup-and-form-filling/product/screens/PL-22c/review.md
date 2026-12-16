# PL-22c part 1 of 4: review round 1

PR #7245, branch `claude/screens-pl22c`, head `c7bcb91ea3c8dddcafe8c1a82601d7414a313ee7`, base `origin/main` f3a322b561.
Reviewer: fresh context, did not build it. Rules: root `REVIEW.md`, `.claude/skills/screen-review/SKILL.md`, journey-test as reviewer.
Copy: `isolated.sh rv22c 4463` (+ `rvcw` 4464 for the cost-warning suite), live AI off, US$0, `demo-golden.sh 4463` PASS. Both stopped.

**0 Important, 3 Nit, 1 Pre-existing**

Verdict (screen skill): **Ship**. Journey score (reviewer, the one score for this check): **9/10**, pass, no criterion at 0
(`journey-test-reviewer-2026-12-15.md`).

## What I checked (evidence)
* **Guard on head:** `npx tsx tests/check_pl22_tokens_guard.ts` → 11 passed, 0 failed, exit 0; left to sweep runtime 5/18,
  styles 21/1, front-door 0/1, platform 9/14, front-office 16/26 (matches `LEFT` and the PR body).
* **Guard fails on main:** guard + `tests/lib/token-scan.ts` copied into a worktree of `origin/main` → 10 passed, 1 failed,
  exit 1, naming `App.tsx: #7c3aed`, `cost-warning.tsx: #b45309`, the `rounded-md` uses, and the rest of the 21 hex.
* **Mutation lines are real:** each plants into `judge()` and asserts a finding (`check_pl22_tokens_guard.ts:52-58`); the
  runtime rise case reads `runtime/ hex 5/5, radius 19/18`.
* **Scan moved unchanged:** the removed block of `check_pl22b_components.ts` and `tests/lib/token-scan.ts` match line for line
  (only `export` added); `check_pl22b_components.ts` 20/0; the baseline line `<= 72` stays a ratchet because `count-hex.mjs` still enforces the number.
* **Ratchets:** `count-hex.mjs` PASS 51 (at most 51; 72 − 21 = 51), `type-scale.mjs` PASS, `tokens.mjs --check` PASS,
  `check_pl10_tokens.ts` 76/0, `check_w1_level_tokens.ts` 31/0.
* **Colour roles keep the rendered colour** (computed style on the nav "To review" badge, live copy):
  light `text-text-ai` = rgb(109,40,217) = #6d28d9; dark (`data-theme=dark`) = rgb(196,181,253) = #c4b5fd; `bg-ai/12` the same
  oklab value in both themes (`--color-ai` is #7c3aed in both sheets, `tokens.css:149,190`). The `dark:` variant and the dark
  sheet switch on the same `[data-theme='dark']` (`styles/index.css:8`, `tokens.css:172`), and there is no `prefers-color-scheme` path, so nothing changes.
* **Cost warning:** `--warn` is defined nowhere in `web/src` (grep), so `#b45309` was always drawn. It now reads
  `border-warn/40` (#ff8500 at 40%) and the icon reads `text-text-warn` (light #663200, dark #ffb454), the same roles `lifecycle/index.tsx:38` uses.
  This is a small visible change, named under "What could break". `check_cost_warning_browser.cjs 4464 rvcw` → 33 passed, 0 failed;
  its 1024 shot shows the orange border and the dark icon, readable. The icon is `aria-hidden`, so it has no contrast duty.
* **No test depended on the removed classes:** grep of `tests/`, `acceptance/`, `qa/` for `#7c3aed|#6d28d9|#c4b5fd|#b45309|
  rounded-md|1.75rem|var(--warn` finds only the token checks' own fixtures. `div.rounded-xl` selectors
  (`check_studio_browser.cjs:103,108`, `qa/check_qa270_preview_browser.cjs:34`) run on `/c/<id>/preview?view=studio`
  ("Forms and coverage"). The phone frame that is now `rounded-xl` is in `workspace/preview.tsx:124`, inside the
  Preview-by-person set, and holds questions, not a form row with "Fill PDF", so `.first()` with `hasText` + `has: button` cannot pick it.
* **Five screens × 375/1024/1440 × light and dark (30 loads):** axe WCAG 2.2 AA serious/critical 0, no sideways scroll. Any 6 px
  radius left on S-C/S-D/S-E is `rounded-md` from `runtime/` (part 2's area), as expected. 720 px (200 % zoom): no sideways scroll.
  Keyboard: 25 tabs on S-A, each stop shows a focus ring; the Demo menu items and view switch are 8 px.

## Findings
1. **Nit (claim wording):** PR body, "On the demo": "the amber cost warning read[s] as before". In light theme the icon is now
   dark brown (#663200), not amber (#b45309), and the border is a lighter orange. Fix: say "reads in the warning role's orange
   and brown (as Withdraw does)" so the founder's walkthrough expects the change.
2. **Nit (guard not picked per PR):** the guard's card is `web/src/MODULE.rows/PL-22c.md`, which `module-suites.py` assigns to
   web-shell. A PR that touches only `pages/`, `components/` or `runtime/` does not pick
   `check_pl22_tokens_guard.ts` (checked: `pages/programs.tsx`, `components/status.tsx`, `runtime/shell.tsx` → not picked;
   `App.tsx`, `styles/`, `modules/platform/` → picked). The merge queue runs every suite, so a regression still cannot merge,
   but the builder finds out at the batch, not on the PR. Fix: name the guard on the web-pages, web-components and web-runtime cards too
   (or add it to the pure-guard set for `web/src`).
3. **Nit (ratchet does not tighten):** `LEFT` (`check_pl22_tokens_guard.ts:23-29`) only fails on a rise or when an area
   reaches 0. A partial cut (say runtime 18 → 10) leaves room to climb back to 18. Fix: also fail when an area's count is below
   its `LEFT` number ("lower the line"), the same rule `hex-baseline.json` follows.
4. **Pre-existing (console error on case-side screens):** `App.tsx:111` fetches `/api/demo/status` as the current actor. For
   user-O and user-P it answers 403, so a console error is logged on S-C, S-D and S-E. A journey run with `JOURNEY_STRICT=1`
   would fail on that line. The diff did not cause it (the line is untouched). It goes to a later row (qa/BUGS.md has no entry for it).
   The builder's `check_qa270_preview_browser.cjs` axe harness fault (`browser.newContext()`) is also pre-existing and already named in the PR.

## D1–D20 (this PR is a style sweep; dimensions it does not touch are unchanged from main)
D1 concept fit: the row's part-1 share is delivered (guard + 0 in App/components/pages + mutations + before shots) · D2 words:
unchanged · D3 team look: corners now on the 4/8/12 tokens, colours via roles · D4 a11y: axe 0 serious/critical ×30 · D5 sizes:
no sideways scroll at 375/720/1024/1440 · D6 keyboard: ring on every stop · D7–D16: untouched by the diff · D17, D20:
simulated only (no intended user walked it) · D18 tests: the guard fails on main and on each planted case · D19 cost: US$0.

## BIC-01–BIC-20 (EXPERIENCE §6)
The case-side screens (S-C, S-D, S-E) change only in corner radius on the header's Simulated badge and Back link. Each BIC
check reads the same as on main: **N/A for this diff**. Evidence: before/part1 shots in `design/shots/` and my
`light-S-C-1440` and `dark-S-D-1024` shots (scratchpad, not committed).

## Graph
`graph.mjs` was not re-run: the diff adds no element, page or API route. The PR reports `graph.mjs --check` exit 0.

## Could not check
A real screen reader. An intended user's unaided walk (D17/D20 stay with the founder). The light-theme cost warning against
its old amber, side by side in one browser (I compared token values and the suite's shot).
`check_studio_browser.cjs` (it resets :4400; CI only).

## Questions (left-out work, P-582)
Parts 2–4 (runtime, front-office/front-door, platform/styles) and the open questions in the PR body (non-hex colours, the
`--radius-*` link, `form-embed.js`, `levels.css`) are the tech lead's to answer. They are not findings here.

Reviewer: Approve c7bcb91ea3c8dddcafe8c1a82601d7414a313ee7

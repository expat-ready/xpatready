# Review round 1: MAIN-R1C-REMOVE-CONTRAST (branch claude/wonderful-albattani-b127i4)

Head reviewed: 091eb3670ac5625d54f2ff6de8efdd8a5a551e00 (base origin/main 236fd5dd13). Fix PR under P-214 (a fix that turns main green goes ahead of other work), asked by the tech lead. Reviewer is not the builder.

**0 Important, 1 Nit, 0 Pre-existing.** Verdict: **Ship** (Approve). The fix removes the root cause, not only the symptom.

## What the diff does, checked
* **Root cause holds.** The builder's diagnostic log (`scratchpad/diag3.log`) shows the confirm's Remove changing from `oklab(… )` solid to `/ 0.9` alpha over the hover transition. From 20 ms on, axe reads it as `#e03c3c` against `#ffffff`, 4.3:1, below the 4.5:1 that WCAG AA asks. `r1c-old.log` (the new check with main's colour) fails exactly that: `bgColor #e03c3c, contrastRatio 4.3`. The pale colour comes from `hover:bg-danger/90` in `controls.tsx:23`. QA-1141's order (Keep first, Remove last) only put the pointer over it. The order is kept: `questionnaire.tsx` is untouched.
* **Fix.** `controls.tsx:23` now uses `hover:bg-danger-hover`, and `--color-danger-hover` = danger-700 `#991b1b`, the same "hover goes darker" rule as `--color-primary-hover`. The transition from `#dc2626` to `#991b1b` only gets darker, so every frame the scan can see is at 4.83:1 or more.
* **My own run** (isolated copy `rvrm` on :4432, `setup_visitor_visa.ts` 15/15, then an instrumented scratch copy of the check): 148/148, exit 0. `client-group-remove-confirm` axe PASS. The new step's wait returned `true` in 5 ms with `[:hover true, 0 animations, rgb(153, 27, 27)]`. The builder's three fresh-copy runs (`r1c-fix1..3.log`): 148/148 each.
* **The new check step is a genuine strengthening** (`check_runtime_r1c.cjs:192-197`). It uses the same WCAG 2.2 A/AA tags with no rule excluded. Its wait only lets the hover transition finish, so it cannot hide a failing colour: the mutation run fails 147/148 on the old colour. See N1 for the one gap.
* **Dark theme: no regression.** In the compiled CSS, `.hover\:bg-danger-hover:hover` has specificity (0,2,0) and beats `.dark\:bg-danger\/30:where(...)` at (0,1,0). That ordering is the same as on main, so dark hover was already the hover colour. Probe (built `app.css`, Chrome, `data-theme=dark`, button hovered): resting `oklab(… / 0.3)`, hovered `rgb(153,27,27)`, white text, axe 8.31:1 PASS. Light gives the same values. On main, dark hover was 90% `#dc2626` over the dark surface, a brighter red. It is now a calmer red with higher contrast, so this is not a regression.
* **Token.** `node tools/tokens.mjs --check` PASS at the head ("tokens.css and email-tokens.ts match tokens.tokens.json byte for byte"). The diff does not touch `email-tokens.ts`. The token sits in the web colour group beside `danger`, and dark mode gives it the same value.
* **Other destructive buttons.** About 20 screens use `variant="destructive"` (account page, client access, trust requests, booking, privacy holds and others). Each one now goes darker on hover instead of paler: the same direction as primary, and a contrast gain on every one. A `disabled` destructive button has `pointer-events-none`, so it never shows the hover. `badge.tsx` destructive has no hover and does not change.
* **House rules.** The diff holds only the row's files (rule 12, every file in the diff belongs to the row). Evidence and root cause are named (rule 92, no trial and error: evidence, root cause, a named framework). No new technology, account or key. P-214 applies: a fix for main goes first.

## Issues
* **N1. Nit: the wait's result is not checked** (bug class: unchecked wait result, the test can pass on nothing). At `check_runtime_r1c.cjs:194` the code runs `await eventually(...)` and throws its `true`/`false` away. If Chromium ever stops applying `:hover` there, the step waits 10 s and then scans the resting button. It would then pass without testing the hover state. Today it does reach the state (5 ms in my run), and the mutation proves the step can tell the two colours apart, so this does not block. The PR body's "always sees the hover state" is still not enforced. Fix: `const settled = await eventually(...)`, then `step("…", settled && hovered.violations.length === 0, settled ? … : "Remove never settled in :hover")`.

## Scores (D1–D20, the quality dimensions), scoped to one shared control
D1 requirement fit: met, main green and QA-1141's order kept · D2–D7: N/A (no data, rules or AI touched) · D8–D11: unchanged · D12 visual quality: met, darker hover like primary · D13 accessibility: met, 8.31:1 hovered in light and dark · D14 looks like the team's product: met, a team token at the 700 step · D15 speed: r1c's speed steps pass · D16 testability: met, a new step that fails on the old colour, with N1's gap · D17 and D20: simulated only · D18 and D19: N/A.
The 20 case-screen checks (BIC-01 to BIC-20, `EXPERIENCE.md` §6): no case-screen behaviour changes, so N/A. The exceptions are BIC-09 (Remove is explicit and safe: Met, r1c "removing an entry asks first, then removes it") and BIC-20 (accessible and keyboard-complete: Met for contrast, Keep keeps the focus).

## Could not check
* A visible-browser walk at 1024 px and 200 % zoom (scripted only), and a real screen reader.
* Whether the full-page screenshot drops `:hover`. This explained why main failed only on some runs. I did not reproduce it, but the root cause does not depend on it.

## Questions (left-out work, P-582: left-out work is named)
* The builder saw "QA-165 part 2: 390 px: the list has no sideways scroll" fail once on main. That is a possible flake for qa, not this PR.
* #7443 (draft, PL-22c part 4) edits the same token files, and the merge is clean. Ordering is for the tech lead.

Journey test: `journey-test-reviewer-2026-12-16.md`, **9/10**.

Reviewer: Approve 091eb3670ac5625d54f2ff6de8efdd8a5a551e00

## Round 2 (diff only, `git diff 091eb3670a..023757d01d`, P-277)

0 Important, 0 Nit, 0 Pre-existing.

* N1 (a wait's result ignored): fixed at the root. `tests/runtime/check_runtime_r1c.cjs:195` keeps the result as `hoverSettled`; `eventually` (`:45`) returns `false` when `WAIT` runs out, and the step at `:197` now passes only on `hoverSettled && hovered.violations.length === 0`, with the message "the button never settled in :hover" when it times out. A hover that never settles now fails the step. `node --check` OK; the name no longer clashes with `settled`.
* Builder's logs after the fix (`r1c-n1b1..3.log`): 148/148 each, the hovered-Remove step PASS in each. The `r1c-n1fix1..3` runs died on the SyntaxError before any step, as the PR body says.
* Rest of the diff: my round-1 `review.md` and journey-test file (unchanged by the builder), and PR-body lines that record round 1 and N1 accurately; `Touches:` now lists the screen folder. Nothing new is wrong.

Reviewer: Approve 023757d01da4ff504bc0ab348551fd6ac4e9ac0a

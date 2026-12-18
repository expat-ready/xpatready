# Review, round 1: claude/ui-shell-g-ui-a2-tasks-pill at 57ecd89f5baf6b9aafe5e152534e262e2031e6e6

0 Important, 3 Nit, 0 Pre-existing

Scope: row UI-SHELL-A2 (R1.80 UI-SHELL-POLISH, the shell polish row), a style-only change. Reviewed as a fresh context from `git diff origin/main...57ecd89f5b` and `git show`. The main working tree was not touched. I did not re-run the browser check: the author's results in the PR body were checked by reading the code and by working out the token values by hand (below). Not risky under REVIEW.md §5: no money, permissions, schema, CI or merge rules.

## What was checked

- **Against the mockup** (`design/mockups/shell.html:54`, `.item .count`). The mockup sets `margin-left:auto; min-width:22px; height:20px; padding:0 6px; border-radius:9999px; background:var(--primary-50); color:var(--primary-700); 12px/600; display:grid; place-items:center`. `badge.tsx:17` maps this one for one: `ml-auto min-w-[22px] h-5 px-1.5 rounded-full bg-tint-info text-text-link text-xs font-semibold inline-grid place-items-center`. `--color-tint-info` is `--erv2-primary-50` and `--color-text-link` is `--erv2-primary-700`. `tabular-nums` and `shrink-0` add to the mockup without conflicting with it. The concept says (§2.1, line 33) "a count pill only where a read exists today (Tasks 3)", and that matches. The shots agree: before shows a filled dark-blue disc, after shows a pale-blue pill with a blue figure, and nothing else in the menu changed.
- **Tailwind with #7631's stylesheet.** On `origin/claude/ui-shell-a-ui1a-tokens`, `styles/shell.css` declares `--color-tint-info` inside a non-inline `@theme { … }` block. `styles/index.css` imports it after `@import "tailwindcss"` and `tokens.css`, so Tailwind v4 generates `bg-tint-info` as `background-color: var(--color-tint-info)`. The dark sheet overrides the token in `[data-theme='dark']`, so dark mode keeps working (this is the same non-inline pattern `tokens.css` uses). `text-text-link` already exists on main: `--color-text-link` is in `tokens.css` `@theme`, and `App.tsx:195` and `:239` use it. On main alone, nothing defines `--color-tint-info`, so Tailwind emits no `bg-tint-info` rule and the pill has no fill. The PR body says exactly this.
- **Contrast (WCAG 1.4.3, minimum text contrast), worked out from the token hex values:**
  - Light: #054e9c on #e6f4ff = 7.28:1, matching the body's figure.
  - Dark: primary-400 #2aa1ff on a 12% mix of #0694ff into #182634 (≈ rgb(22,51,76)) = 4.74:1, which passes AA. The test does not cover dark mode, but dark mode is not in this row's Done when.
- **Screen-reader words.** These are unchanged: `aria-hidden` stays on the figure, and the `sr-only` text is ": 3 unassigned tasks" (BR-12, the business rule that a count is never a bare number). T3 asserts it.
- **Is the test real?** Yes:
  - It fails on main, where the fill is primary and the text white, so `bg !== wantBg`. The author reports 5/7 there.
  - It fails on this head alone (see Nit 2 for why it fails).
  - Its in-page "T1 fail" step repaints the pill with the old classes and checks that the same judge rejects it. The expected values are read from the tokens and not from the pill, so the check is not tautological.
  - It refuses port 4400.
- **The order against #7631 is enforced.** `product/tools/select-suites.mjs:41` selects a test that is itself a changed file, so pr-suites runs this check and stays red until #7631 is on main. That stops this PR from merging by itself before #7631. The PR body states the dependency plainly ("Depends on #7631", "must merge after #7631").
- **No personal names.** Only the Sample firm and Sample staff appear (`representative@sample-firm.example.com`). US$0 and live AI off are stated.

## Findings

1. **Nit: the PR body names two different SHAs as "main"** (bug class: evidence mismatch). At `product/qa/reviews/claude-ui-shell-g-ui-a2-tasks-pill.pr-body.md:5` it says "main at f850a0fe14", which is this branch's base. At `:23` the results table's "main" row says "origin/main 05cf50c94", which is #7631's base. Fix: say which main commit the "main" row and the before shots were run on. Either commit is fine, as long as the body says which.

2. **Nit: T1/T2's fill test passes when the token is missing** (bug class: weak assertion). In `prototype/studio/tests/check_ui_a2_tasks_pill_browser.ts:47` and `:53`, when `--color-tint-info` is undefined, both `bg` and `wantBg` come out as `rgba(0, 0, 0, 0)`, so `m.bg === m.wantBg` passes. The check still fails on this head alone, but only through the contrast term. The `lum()` helper at `:45` reads the transparent fill as black, so the "2.58:1 (link blue on no fill)" in the PR body is a figure the test produced, not the ratio on screen: on the white menu the same blue gives about 8:1. Fix: add `m.wantBg !== "rgba(0, 0, 0, 0)" && m.bg !== "rgba(0, 0, 0, 0)"` to `pillOk`, and change the body's line 5 and table row to "no fill (the token is undefined)" instead of quoting 2.58:1.

3. **Nit: REVIEW.md §6 already answers the "Question for the tech lead", and the body does not name the red pr-suites** (bug class: unclear merge path). The question is at `pr-body.md:32`. REVIEW.md §6's last bullet says "A pure merge of the main branch that touches none of the PR's files keeps the approval". Merging main after #7631 lands touches none of this PR's files, so neither a new round nor a Lead line is needed. The question can stay for P-270 ("merge main only on a conflict"), but it should cite §6. Also add one line saying pr-suites will be red on this head until #7631 merges, and why. The brief's Done when asks for each red check to be named with its cause.

## Questions (left-out work, P-582)

- The test does not cover dark mode. I worked out 4.74:1 by hand, but no row asserts it. If the Lead wants a row for it, it belongs in #7631's `check_ui1a_shell_tokens.ts` matrix ("info tint + link, dark"), not in this PR.

Reviewer: Approve 57ecd89f5baf6b9aafe5e152534e262e2031e6e6

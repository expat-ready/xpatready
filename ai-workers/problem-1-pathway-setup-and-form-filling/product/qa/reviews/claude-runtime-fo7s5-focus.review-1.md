# Review round 1: claude/runtime-fo7s5-focus at 3a9f27ac9980c0a8ca25fae194ca0c865e5495e8

0 Important, 1 Nit, 0 Pre-existing

Scope: `git diff origin/main...3a9f27ac99` (merge base 9b5103fc40): `prototype/studio/tests/check_fo7s5_statements_browser.ts`
(+4 / -1, test K, lines 134-137) and the PR body `product/qa/reviews/claude-runtime-fo7s5-focus.pr-body.md`. A tests-only
fix PR. It touches no money, permissions, schema, migration, CI or merge rules, so it is not a risky PR (REVIEW.md §5).
This is a review of a test, not of a screen: the screen-review and journey-test skills do not apply, so there is no
journey score. As the brief asked, I did not run the browser suite and did not use port 4400.

## Independent checks

1. **Root cause: correct.** `node_modules/@radix-ui/react-focus-scope` is 1.1.12, and `@radix-ui/react-dialog` 1.1.19
   pins exactly that version (its `package.json` line 21; the nested 1.3.1 copy belongs to react-popover only). In
   `dist/index.mjs` lines 87-98, the effect cleanup wraps the unmount auto-focus (it dispatches `focusScope.autoFocusOnUnmount`
   and then focuses `previouslyFocusedElement ?? body`) inside `setTimeout(…, 0)`. `Panel` (`web/src/components/ui/controls.tsx:129`)
   handles `onCloseAutoFocus` by calling `returnFocus()`, then `preventDefault()` and `el.focus()`.
   `send-statement.tsx:84` unmounts the whole `StatementPanel` when the panel closes and passes `returnFocus={() => opener.current}`, which
   points at the still-mounted `[data-send-statement]` button (line 83). So the order is: the panel node leaves the DOM,
   the browser moves focus to `<body>`, and one task later the timer puts focus on the opener. The old read at detach
   (`await focused(open)` right after `waitFor({state:"detached"})`) raced that timer. The app behaves correctly
   (WCAG 2.4.3, focus order), and this PR fixes the **root cause** (the test read too early), not just the symptom.
2. **A wait on the real condition, not a sleep or a retry.** `waitForFunction` polls the page until
   `document.activeElement` carries `data-send-statement`. It returns as soon as that is true and repeats no user
   action. If focus never returns (stays on `<body>`, or `activeElement` is null, which `?? false` covers), the
   predicate stays false, the wait times out at 5 s, `.then(() => true, () => false)` gives `false`, and `ok(…)` records
   FAIL. The `&& await focused(open)` that follows also checks it is the same element the test opened with. The builder's
   mutation (`data-send-statement-x` gives K FAIL, 29/30) goes through the same failure path.
3. **Same bytes as PR #4888: confirmed.** I fetched #4888's patch for this file over REST (#4888 is open, head
   78435762b9) and compared it with `diff` to this PR's hunk, from `@@ -131,7 +131,10 @@` to the end. They are IDENTICAL.
4. **The PR body holds up.** The cause, file version and line numbers match the source (point 1). The file has exactly 30
   `ok("…")` calls and none inside a loop, so "30/30 each" and "29/30 under the mutation" are the right counts. "Tests-only,
   no app code" matches `--stat`. The written reason for merging ahead of the queue (P-214, rule 29 in
   `rules/review-judgement-rules.md`) is on line 2. The evidence comes first and there was no hit-and-trial (rule 92):
   the probe measured `<body>` at detach in 8 of 8 runs. I could not check the 10/10 runs or the "23 passes on retry" count
   from the repository, because they are the builder's own runs and `tools/retry-watch.py` output; I take them as stated.
5. **Other focus checks in this file: none has the same race.**
   * Line 131 (focus on the first field when the panel opens): Radix's focus when the panel opens runs synchronously in
     the mount effect, not in a timer, and the test has already awaited the panel and `preview(pb)` (lines 127-128). Not raced.
   * Line 195 (the result has focus after Send) already waits with `waitForFunction` (5 s).
   * `reach()` (line 104) checks focus before every Tab and throws after 80 Tabs. It reads no focus that is still on its
     way after a close.

## Findings

1. **Nit** `product/qa/reviews/claude-runtime-fo7s5-focus.pr-body.md:8`. Bug class: evidence not reproducible. The probe
   that measured `<body>` at detach and opener focus after 5.7-238 ms was "temporary, uncommitted", so nobody else can
   rerun the numbers behind "Fail first" (line 24). Fix: paste the probe's few lines (the MutationObserver and focusin
   listener) into the PR body, or commit it under `tests/` as a script that runs only by hand.

## Questions / left out (P-582)
* None for this row. Line 100 (`serious`) has a fixed `waitForTimeout(300)` before axe. It is not a focus check and this
  diff did not touch it, so it is noted here only and is not raised as a finding.

Reviewer: Approve 3a9f27ac9980c0a8ca25fae194ca0c865e5495e8

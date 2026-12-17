# Review: claude/screens-c69-retry @ f3de249f14303bf7d0c630d022bcf7675513ef29 (round 1)

Row QA1091-C69-RETRY (Major QA-1091). Diff: `git diff origin/main...f3de249f14`, one file,
`prototype/studio/tests/check_c69_page_browser.cjs` (+9 −2). Test-only; no app code changed. Branch head `be7c84eccb`
adds only the PR body (`qa/reviews/claude-screens-c69-retry.pr-body.md`), so the code reviewed is the head's code.

**0 Important, 1 Nit, 3 Pre-existing**

## Root cause: confirmed (this fixes the root cause in the test, not a symptom)
* `@tanstack/query-core` 5.101.1, `build/modern/notifyManager.js:3`: `defaultScheduler = systemSetTimeoutZero`;
  `mutationObserver.js:75-76` notifies through `notifyManager.batch`. So `run.isPending` (and with it the Button's
  `aria-busy` and spinner, `web/src/components/ui/controls.tsx:38`) renders one macrotask after `keyboard.press("Enter")`
  resolves. The old `settle()` could find "nothing busy" before the run had begun, wait 300 ms and read focus.
* While busy the Button is `disabled` (`controls.tsx:38`), so the focused "Run case check" drops focus to the body; focus
  goes to `#result` only 50 ms after the POST succeeds (`web/src/runtime/eligibility.tsx:215`, `focusBack(null)`, `:93-96`).
  The re-read that follows (`invalidate`, `web/src/lib/api.ts:111`, not awaited) refetches a query that already has data,
  so it shows no `aria-busy` either (`eligibility.tsx:152` checks `isLoading` only): the old wait also did not cover the
  result text read by the next steps (lines 85-86).
* My own probe (isolated copy :4481, POST held 1 s with `p.route`): old check FAIL at the focus step with focus on the
  page body (detail starts "Sample data · …"), plus the next four steps, 49/54, both with GET un-held and GET held 2 s.
  This is the CI symptom of runs 47941704802 and 48119366374. The builder's timeline is consistent with this; I did not
  re-time it to the millisecond.

## The new wait (lines 76-84): no false pass found
* Waits for the button named exactly "Run again". Before the run that button is "Run case check" (`first`,
  `eligibility.tsx:216-217`); the drawer's "Run again" button is not mounted; "Run again to see today's result" is a `<p>`.
  So it appears only once the re-read holds this person's run, i.e. the run's own end. A time-out (30 s) throws, the
  outer catch prints `FAIL  the check ran to its end` and exits 1: loud (WAY-OF-WORKING "Every PR", line 39).
* Then waits up to 5 s for `activeElement.id === "result"` and re-reads after `settle()`; both must hold. `#result` has
  `tabIndex={-1}`, so Tab never lands on it; only `focusBack` puts focus there. Negative probe: with `.focus()` on
  `#result` turned into a no-op (init script), the new step FAILs with focus on the body, 53/54. The step still catches
  the regression it exists for (review M1, WCAG 2.4.3 focus order).
* Under held POST 1 s, and POST 1 s + GET 2 s: new check 54/54 both times. Unheld, full check 3/3 first try
  (55/55, 54/54, 54/54; the first run includes the setup step).
* No added retry; no fixed sleep (the 300 ms inside `settle()` is unchanged existing code).

## Findings
1. **Nit** (diagnostic detail): `tests/check_c69_page_browser.cjs:83` turns the 5 s time-out into `false` with
   `.then(() => true, () => false)`. It does fail the step (not the `.catch(() => undefined)` the rule bans), but the
   detail shows only where focus is, not that the wait timed out. Fix if touched again: detail
   `focused ? await focusIs() : \`no focus on #result after 5 s (on: ${await focusIs()})\``.
2. **Pre-existing** (stale read after a mutation, same race class): `tests/check_c69_page_browser.cjs:122` (Run again
   with a reason) and `:137` (Keep the override) wait for the dialog to close, then `settle()`. The dialog closes in
   `onDone` (POST done), but the re-read is not busy-marked, so the text steps at `:124-125` and `:139` read the page
   300 ms later whatever the GET has done. A GET slower than ~300 ms makes them fail first try. Fix (follow-up row):
   wait for the text each step asserts, e.g. `p.getByText("Can't tell yet — the representative reviews this").waitFor()`
   and the override line, as this PR does for Run case check.
3. **Pre-existing** (swallowed wait, WAY-OF-WORKING "Every PR" line 39): `tests/check_c69_page_browser.cjs:151`
   `waitForFunction(... b.disabled ...).catch(() => {})`. If Mark reviewed never switches off, the wait is silent and the
   LR-110 ordering the comment at `:146-148` promises is not proved. Fix: drop the `.catch`, or turn it into a named step.
4. **Pre-existing** (lost focus on error, WCAG 2.4.3): `web/src/runtime/eligibility.tsx:215-217`. The busy Button is
   `disabled`, which drops focus to the body; on a failed run only `onError(e.message)` runs and no `focusBack`, so a
   keyboard user is left on the page body with the "Nothing was run" notice. Fix: in the `mutate` `onError`, also
   `setTimeout(() => focusBack(null), 50)` (or keep the busy button focusable with `aria-disabled`), with a check that
   holds a 4xx from the POST and asserts focus.

## Journey score
Not scored this round: the PR changes no screen behaviour (test file only), so there is no new journey to score. What
was walked: the C6.9 keyboard journey as scripted (3/3 first try) and the five probes above. A visible-browser walk and
break-it pass belong to the next screen change on C6.9.

## Questions
* Findings 2-4 are left out of this PR (P-582): recommend one follow-up row for 2 and 3 (same check, same class as
  QA-1091) and a screens row for 4.

Verdict: Approve f3de249f14303bf7d0c630d022bcf7675513ef29

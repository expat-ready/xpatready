# claude/pensive-newton-xweu2q-j89 — PR comments (NIGHTLY-RED-1211, j_89)

## Cause (P-502, evidence)
- Nightly 48964098774 (main 3ed931e1b, schedule, after #6568 merged): every suites job green; walks batch 4 red on j_89 W4, "TimeoutError: locator.waitFor ... waiting for locator('[data-signup-plan-line]')". j_89 passed in nightly 48928209184 (main 582b18c48).
- Reproduced locally on main (6/7). A focus probe showed: Tab 1 lands on the heading's "?" HelpTip button ("Help: Choosing a plan"), ArrowRight does nothing there, Tab 2 reaches the period radio, Enter stays on /pricing.
- The HelpTip came with PL-9 part 1 (637c77539e), an intended feature; the focus order (heading, its help, then the controls) follows reading order (WCAG 2.4.3). An out-of-date check, not an app bug.

## Fix
- W4 tabs to the billing period (at most 6 presses), records the stops in the check's evidence, and requires at most two stops (help, period); a missed stop fails the check with evidence instead of a bare timeout.

## Evidence
- Walk j_89 on the fix: 17/17 PASS, stops ["Help: Choosing a plan","period"].
- Mutant 1 (loop of one Tab, the old behaviour): W4 FAIL with stops ["Help: Choosing a plan"] (16/17).
- Mutant 2 (an extra link before the help): W4 FAIL with stops ["mut","Help: Choosing a plan","period"] (16/17).
- typecheck: PASS no new type errors (15 known, 0 fixed).

## Review (P-303)
- Fresh reviewer: Reviewer: Approve c8ca4934b7437efce6c99399c73be32384c57396 (Minor: the 6-stop cap would absorb a focus-order regression; Nits: label fallback, header wording). Minor taken in bd1db3ca.
- Diff-only re-review: Reviewer: Approve bd1db3ca61269837a38688a049dca58fb2a1b5b8 (Nits: the loop runs past the cap to record evidence; `<= 2` passes ["period"] if the help were removed, acceptable).

## For the Lead
- Label `review: approved` on the head that names bd1db3ca as its parent; mark Ready if the ready-opener cannot (the PR is authored by the founder's account, not the qa PR opener App).

## CI on main with #6682 (12 Dec, evening)
- `parts (2)` / `pr-suites` were red on aa909af1 only from main's `check_csv1_inputs.ts` (RQ-07 case-links parse). #6682 merged that fix; a re-run of run 48991079481 was refused for both the lane (P-911) and the Lead's session, so this records-only commit starts CI again on the PR merged with the new main (the Lead's note on #6687).
- Diff-only re-review of bd1db3ca..aa909af1 (review files only): Reviewer: Approve aa909af1725439befbb61fb8f0551e739a577528; the staged .approve now names it.

# QA929-VIEWS-FOCUS: review, round 1

0 Important, 2 Nit, 1 Pre-existing

* **Reviewed:** commit `696e9f48ee1c4781cfaa9238a22efda826ef4873` on `claude/charming-volta-hfq0ze`, `git diff origin/main..696e9f48ee`.
  It touches one file, `prototype/studio/tests/check_pf22s_views_browser.ts` (+24 −4), and that file belongs to the row (rule 12, the staged paths fit the row).
* **Kind:** a fix in the test only. No new screen, so the screen skill's D1–D20 scores, the BIC scorecard and the graph do not apply (P-26, check only what the item builds).
* **Root cause or symptom:** it fixes the root cause. The old check read `document.activeElement` in the same tick as the Escape key, and the menu
  returns focus one task later (`views-menu.tsx:62`, `setTimeout(() => button.current?.focus(), 0)`). The fault was in the check (QA-929).
* **Risky PR (REVIEW.md §5, LR-133):** no. It touches no money, permissions, schema or migration, and no CI or merge rules.

## Is the menu at fault?
No. Focus comes back to Views within one task every time. In 4 fresh runs it was back within 5–14 ms, both with and without
the CPU throttled 4x. WCAG 2.4.3 (focus order) holds. Deferring the focus move by 0 ms is a common pattern and breaks no rule, so changing it is not needed.
The row allows a menu change only "if the menu returns focus late or not at all", and neither happens. Leaving `views-menu.tsx` untouched was correct.

## The questions asked
1. **Are the waits sound, and do they fail loudly?** Yes. `until` (`:327`) and the two `waitFor` calls turn a 10 s timeout into
   `false`. No `catch` swallows a failure: every flag goes into `ok()` (`:337`, `:344`), which FAILs and prints `kb` as its detail.
   I checked this with a mutation probe on my own copy (:4446). After the menu opened, I dropped every 0-ms timer so focus never came back.
   Result: `{"opened":…true,"closed":true,"back":false,"ms":10010,"active":"BODY"}`. The new check FAILs after 10 s and names the reason.
   `back` short-circuits on `closed`, so a menu that never closes is reported as closed:false and is not hidden.
2. **Could the fail step race (the same-tick read at 4x CPU)?** In practice, no. In the fail step every 0-ms timer waits 1.5 s, and
   `p.evaluate(onViews)` at `:332` comes back within milliseconds even at 4x. That leaves a margin of more than 100 times the read.
   Observed: `sameTick:false` in the fail step on all 4 runs (2 at 1x, 2 at 4x). The pass round records `sameTick` without asserting it, which is right:
   it read `false` at 1x and `true` at 4x, so the old check really was racy in both directions.
3. **Does restoring setTimeout leave the page clean?** Yes for this suite. The restore at `:343` runs before the next step. Timers
   queued during the patch have already fired, because `until` waited for them. `clearTimeout` still works because the ids are the
   browser's own. React's scheduler uses MessageChannel, not setTimeout. After the patch, `officer` is used only for the 1440 px
   no-sideways check, which passed. See Nit 1 on the leftover global and the missing `finally`.
4. **PF22S_CPU_SLOWDOWN:** if it is unset or empty, nothing is throttled. A value that is not a number gives NaN, CDP rejects it, and the script
   stops loudly. It throttles every page made by `pageAs`, and it is documented at `:115`.

## Findings
1. **Nit, cleanup not guaranteed.** At `check_pf22s_views_browser.ts:340-343`, if `keyboardRound` throws, the patched `setTimeout` stays in
   place, and `window.__st` is always left on the page. Today this does no harm, because a throw at top level ends the script. Fix: wrap it in
   `try { … } finally { restore; delete window.__st }`.
2. **Nit, a fail step that is missing.** The fail step proves that the old read fails and the wait holds when focus comes back late. No step proves that the wait
   FAILs when focus never comes back. The first `ok()` would catch that by its structure, and my probe above shows it does. A comment at `:338` naming
   this would save the next reader from repeating the probe. Optional: add a round that drops the timer and expects `back:false`.
3. **Pre-existing, focus moved before render (same family as QA-929, QA-754, QA-420).** At `views-menu.tsx:133`, pressing ↓ on Views before
   the saved-views list has loaded opens the menu but leaves focus on Views. The 0-ms timer finds no enabled item, because "Save current filters…"
   is disabled when no filter is set and the view rows are not rendered yet. Probe: right after load,
   `menuOk:false`, focus still on `data-views-open`. After `networkidle`, `menuOk:true`, focus on the first `data-apply-view`.
   The suite passes because `openList` waits for the page words first. Fix (later row): focus the menu region (`tabIndex=-1`)
   when no item is ready, or move focus in an effect once items render. Not for this PR.

## Done when (the row) against the evidence
* A step that delays the focus move and reads focus fails one way and passes the other: met (`:338-344`, `sameTick:false`, `back:true`).
* The suite exits 0 on 10 runs in a row and with the CPU throttled 4x: **partly checked by me.** I saw 4 of 4 fresh runs at 50/50
  (2 at 1x, 2 at `PF22S_CPU_SLOWDOWN=4`). The builder's 10-run log belongs in the PR. A second run on the *same* database
  failed 3 BR-16 steps with 422. That is outside this diff: the suite's usage says to start a fresh database each time.
* axe steps unchanged: met (the diff does not touch `axe(...)`).

## Journey test (reviewer role)
Score **8.5 / 10, pass** (no criterion at 0). Report: `screens/QA929/journey-test-reviewer-2026-12-13.md`.

## Questions (left-out work, P-582)
* The Pre-existing item (3) needs an X-row or register row from the Lead if it is wanted.

## Could not check
A real screen reader. A visible-browser walk by a person (the runs were headless, on :4446). The builder's 10-run and 4x logs (not in the repository).

**Verdict: Approve.** No open Important. Nits 1–2 are optional.

Reviewer: Approve 696e9f48ee1c4781cfaa9238a22efda826ef4873

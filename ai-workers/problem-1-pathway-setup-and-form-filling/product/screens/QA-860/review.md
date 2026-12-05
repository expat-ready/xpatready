# QA-860 review, round 1

Branch `claude/hopeful-albattani-jjfiqn`, head e16746add43af19a7f20c1319c38150dbf86fd9a, against origin/main 5ec22dd86.
Reviewer: screen-reviewer (did not build this). Rules: root `REVIEW.md` (round 1, full review).

**0 Important, 2 Nit, 1 Pre-existing**

Fix PR: QA-860 (Bug · Major). R1.102 ("find a person or case"), PF-30s BR-1 (the "/" key opens the top bar's find box from anywhere).
Not a risky PR (REVIEW.md §5): no money, permissions, sign-in, schema, migration, CI or merge rules touched.

## Root cause or symptom: root cause
* The cause in the PR body is right. `components/workspace.tsx:318-325` (`TabHost`) creates one detached `div` per tab
  and only appends the shown tab's box to the slot (`if (!active || !host) return;`). The page in a hidden tab stays
  mounted, so its `FindBox` never unmounts and its effect cleanup never runs. Its `document` keydown listener was added
  first, so it handled "/" first: `slashOpens` passed, it called `preventDefault()` and focused an input outside the
  document. The live box's listener then saw `defaultPrevented` and returned (`find-words.ts:73`).
* The fix (`find-box.tsx:50-56`) adds the listener only while `useTabActive()` is true, and the effect's cleanup removes
  it when the tab is hidden. This is the pattern PF-31 (workspace tabs) already uses for hidden tabs: `bell.tsx:150`,
  `controls.tsx:81,122`, `menu-root.tsx:9`, `pages/job.tsx:52`. There is no retry, no delay, and `slashOpens` still
  honours `defaultPrevented`, as the brief requires. Effect order on a tab switch does not matter, because every
  hidden box has removed its listener and only the shown box adds one.

## Cases checked
* **Outside a workspace:** `useTabActive` defaults to true (`workspace.tsx:63`), so nothing changes there. In practice
  every route, the Sales frame's routes included, sits inside `WorkspaceRouter` (`App.tsx:47`). The Sales frame's
  `FindBox` (`sales-frame.tsx:76`) is the same component, so it gets the same fix.
* **A tab shown again:** the listener is added again (`shown` is in the effect's dependencies). I checked this by the
  menu (the builder's T3) and by the tab strip (my walk).
* **Below 768 px:** the tab strip turns into the "Open items" menu; tabs still mount the same way. At 400 px, "/" on
  Account and then on Home after the menu link both focus the box.
* **Listener count** (my walk, an init script counting `document` keydown add and remove): the count stays at 2 at
  1440 and 1024 px through Account › Home › strip to Account › strip to Home. No listener piles up per tab.

## Runs (isolated copy rev860 on :4477, built from e16746add, `PLATFORM_IDENTITY=local`; never :4400)
* `tests/check_qa860_find_slash_tabs.ts 4477 xr_studio_rev860`: exit 0. T1 to T4 PASS, no page error.
* qa's `tests/qa/check_qa860_find_slash_after_nav.ts 4477 xr_studio_rev860`: exit 0. S1, S2 and S3 PASS (qa logged S2
  as FAIL on main).
* Reviewer walk (scratch script, not committed) at 1440, 1024 and 400 px: 15/15 PASS, no page error.
* **Does the new check fail without the fix?** I did not rebuild the mutant: I may not change product code, and a
  second build of origin/main was not worth it here. Three things back the claim. T2 repeats qa's S2 steps (S2 failed
  on main, nightly 47493440539 and locally). The builder's mutation run (guard removed: exit 1, T2 FAIL
  `{"inBox":false,"active":"BODY"}`) is in the PR body. And the stale listener prevents the default wherever the
  click lands, so T2 clicking `main` instead of `body` does not hide the bug. I accept the claim.

## Findings
1. **Nit** (test misses a path): `tests/check_qa860_find_slash_tabs.ts:51`. T3 says "back to the Account tab", but it
   goes there by the menu link (`[data-account-section='/account']`), never by the tab strip button
   (`[data-ws-strip] [data-ws-tab]`), which is how a person goes back to a tab. My walk shows the strip path passes.
   Fix: add a strip click step for widths of 768 px and up.
2. **Nit** (fixed sleeps in a test): `tests/check_qa860_find_slash_tabs.ts:26,48,52`. The check uses
   `waitForTimeout(300/500)` before it reads focus. Fix: replace them with
   `expect.poll` / `waitForFunction(() => document.activeElement?.hasAttribute("data-find-input"))` with a timeout.
   Not blocking: the check passed every run.
3. **Pre-existing** (hidden-tab key listener): `web/src/pages/programs.tsx:148-151`. Ctrl/Cmd+K is listened for on
   `window` with no `useTabActive` guard, which is the same bug class as QA-860. With Programs open in a hidden tab,
   Ctrl/Cmd+K on any other page is swallowed (`preventDefault`) and focuses a search box outside the document. Fix
   (later row, not this PR): guard it with `useTabActive()`, as this PR does.
   `views-menu.tsx:66-69`, `type-timings.tsx:37`, `library-item-actions.tsx:40` and `cost-warning.tsx:68` listen
   only while their menu, edit or panel is open, so they are lower risk; qa's explore round should confirm this.

## Judgement rules (REVIEW.md §9)
* 12 (every file belongs to the row): the 5 files are the fix, its check, the module row, the BUGS.md row and the
  PR body. Holds.
* 92 (no trial and error; root cause with evidence): the cause was read in the browser with a listener probe; the fix
  is the root cause. Holds.
* 80, 99: no new account or key; the wording is plain. Holds.

## Questions (left-out work, P-582)
* Other `document`/`window` key listeners in pages that stay mounted in hidden tabs (finding 3 and the PR's own
  question 2). The Lead adds an X-row or a qa explore item.
* `Completes: R1.102`: I agree with the builder. Leave it off; qa's retest of QA-860 and its R1.102 walk decide.

## Journey score
Reviewer journey test, scoped to the fixed path: **9/10, pass** (no criterion at 0). Report:
`screens/QA-860/journey-test-reviewer-2026-12-05.md`.

**Verdict: Approve** (no open Important).

Reviewer: Approve e16746add43af19a7f20c1319c38150dbf86fd9a

## Round 2 (diff only: `git diff e16746add4..9e42e9e4ce -- ':!*.md'`, P-277 round 2 is diff only)
0 Important, 0 Nit, 0 Pre-existing.

Scope: the only code change is `prototype/studio/tests/check_qa860_find_slash_tabs.ts` (no product code), plus the
PR body's new "Round 2" line. dbce0b6dc7 is records only.

Earlier findings:
* Nit 1 (the strip path was not exercised): fixed. New step T3s (`check_qa860_find_slash_tabs.ts:58-62`) clicks
  `[data-ws-strip] [data-ws-path='/home']`. That is the real tab button in the workspace strip
  (`web/src/components/workspace.tsx:378,383`, `onClick` runs `ws.activate` + `focusTab`), shown from `md` (768 px);
  the check runs at 1440 px, and two tabs are open (Account, Home), so the button exists and is visible. It is a
  real click on the strip, not a link or a `goto`.
* Nit 2 (fixed sleeps): fixed. `slash()` (`:27-30`) now waits with `waitForFunction` for the focus to reach
  `[data-find-input]`, capped at 3 s; the `catch` only ends the wait, and the PASS/FAIL comes from the `evaluate` that
  follows, which reads `document.activeElement` again. So a timeout gives FAIL (inBox false), never a pass, and a pass
  needs the box focused at the time of the read. The `waitForTimeout(500)` after navigation became
  `waitFor({ state: "visible" })`. Only the shown tab's box is in the document (`workspace.tsx:319`), so the
  locator matches one element and is not strict-mode ambiguous.

CI cause (usage line, LR-110 "usage line that names a copy"): the new line
`isolated.sh screens_qa860 4475 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa860_find_slash_tabs.ts 4475 xr_studio_screens_qa860`
matches `run-suites.sh:407`'s pattern; I ran the same regex in bash on the `grep -m1` line: name `screens_qa860`,
port 4475, env `PLATFORM_IDENTITY=local`, args `4475 xr_studio_screens_qa860`. Root cause fixed (the `--ttl` flag and
`trap` the pattern does not accept), not a symptom.

My run (isolated copy rev860b on :4478, never :4400): T1, T2, T3, T3s, T4 and "no page error" all PASS, exit 0.
The builder's mutation (guard removed: T2 and T3s FAIL) shows T3s can fail; I did not repeat it (no code changes).

Nothing new raised outside the diff. Journey score unchanged from round 1 (9/10): no product code changed.

**Verdict: Approve 9e42e9e4ce67326f9e391721acd0728c7e0df94e** (no open Important).

Reviewer: Approve 9e42e9e4ce67326f9e391721acd0728c7e0df94e

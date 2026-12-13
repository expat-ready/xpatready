Title: screens: QA-929 — the Views menu keyboard check waits on the focus state (PF-22s, WCAG 2.4.3 focus order)

Row QA929-VIEWS-FOCUS (bug QA-929, Bug in the test · Major; run 48073018198). No migration; no shared contract changed (`api/src/studio.ts`, `contracts/` untouched). Test only: `prototype/studio/tests/check_pf22s_views_browser.ts`.

## Explainer
What changed: the PF-22s browser suite's keyboard check (↓ on Views opens the menu, Escape closes it and focus returns to Views) pressed ↓, Tab and Escape and read the focus in the same tick. The menu (`web/src/modules/platform/saved-views/views-menu.tsx:62`, `:133`) moves focus with `setTimeout(…, 0)`, into the menu on ↓ and back to Views on Escape, so the read raced the focus move (the shape of QA-754 and QA-420). The check now waits on the focus state (`waitForFunction` on `document.activeElement`): the menu shown and focus inside it before Tab, the menu gone and focus on Views after Escape. A new fail step delays the page's 0 ms timers by 1.5 s (the menu's focus moves made late, as under a slow render) and checks that a same-tick read is not yet on Views while the wait still finds focus there. `PF22S_CPU_SLOWDOWN=4` runs every page with the CPU throttled (as `PF30S_CPU_SLOWDOWN` in the PF-30s suite).
Why: QA-929 failed the merge flow on a first try with no code cause; the founder wants Major bugs at 0.
What could break: nothing in the app (no app file changed). A wait that times out returns `false` into its `ok()` check, which FAILs with the detail (`{opened, closed, back, sameTick}`); nothing is swallowed (WAY-OF-WORKING, "A wait a test relies on fails loudly").

## What and why
The menu is not at fault: it returns focus to Views every time, one tick after Escape (the reviewer measured within 14 ms, throttled or not), so WCAG 2.4.3 holds and `views-menu.tsx` is untouched, as the row allows ("fix the menu only if the menu is at fault"). Evidence of the race even without a delay: the first round's recorded same-tick read was `false` at normal speed on this copy and `true` at 4x CPU on the reviewer's, so the old check was racy in both directions.

## Plan
1. Replace the same-tick reads with waits on the focus state; keep the check's words and what it proves.
2. Add the fail step (a late focus return; same-tick read FAILs, the wait PASSes) and the CPU throttle knob.
3. Prove the old check fails under the delay on main 96c929c9b; run the fixed suite 10 times in a row, and 10 times with the CPU throttled 4x, each on a fresh isolated copy.

## Done when; stop after 3 tries
Done when (the row's own words): A step that delays the menu's close render and reads focus FAILS on main 96c929c9b one way or the other (named in the PR); after the fix the suite exits 0 on 10 runs in a row and with CPU throttled 4x; axe steps unchanged.
* **Delayed step on main 96c929c9b:** main's `check_pf22s_views_browser.ts` with the page's 0 ms timers made 1.5 s (the menu's focus moves late), on a fresh copy: exit 1, 48 passed 1 failed; the FAIL is `PF-22s keyboard: ↓ on Views opens the menu; Escape closes it and focus returns to Views` (the same-tick read finds focus not on Views). The same delay is now a permanent step: `PF-22s keyboard fail (QA-929)`.
* **10 runs in a row:** 10 of 10 exit 0, each 50 passed 0 failed (fresh isolated copy per run, `isolated.sh screens_qa929 4531 start` … `stop`).
* **CPU throttled 4x:** 10 of 10 exit 0 with `PF22S_CPU_SLOWDOWN=4` (Chromium `Emulation.setCPUThrottlingRate` 4 on every page), each 50 passed 0 failed, fresh copy per run.
* **Axe steps unchanged:** the `axe(…)` and `noSideways` steps are not edited (diff touches only the keyboard block and `pageAs`'s optional throttle); they pass in every run above.
PASS/FAIL counts: proof on main 1 FAIL (48 PASS); after the fix 20 runs, 1000 PASS, 0 FAIL (plus the first run, 50/50, and the reviewer's 4 runs, 200/200).

Mutation: tests/check_pf22s_views_browser.ts on main 96c929c9b, menu focus return made 1.5 s late -> "PF-22s keyboard: ↓ on Views opens the menu; Escape closes it and focus returns to Views" fails (exit 1)

## Review findings, each answered once
* Reviewer round 1 on 696e9f48ee, Approve (0 Important; its own runs: 4 of 4 at 50/50, two with `PF22S_CPU_SLOWDOWN=4`; journey-test score 8.5/10, pass; `product/screens/QA929/review.md`).
  * Nit 1 (the patched `setTimeout` is not restored in a `finally`; `window.__st` stays on the page): kept. A throw in that round is a Playwright error that ends the whole suite (exit 1), so the page is never used afterwards; when it does not throw, the restore runs, and the page is used afterwards only for the 1440 px check, which passes.
  * Nit 2 (no step shows the wait failing when focus never returns): kept as is. The first keyboard check fails by design in that case; the reviewer's probe (menu never returns focus) showed it FAIL after 10 s with `back:false`.
  * Pre-existing 3 (`views-menu.tsx:133`: ↓ on Views before the saved views have loaded opens the menu but leaves focus on Views, since only an item that cannot take focus is present then): outside this row (Touch names the menu only if it is at fault for QA-929). Question for the tech lead below.

## Checks
* `zsh studio/tools/isolated.sh screens_qa929 4531 start --ttl 30 PLATFORM_IDENTITY=local && tsx studio/tests/check_pf22s_views_browser.ts 4531 xr_studio_screens_qa929`, then `stop`, per run: the counts above.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base. `npx eslint tests/check_pf22s_views_browser.ts`: exit 0.
* `run-suites.sh --changed`: not run as a whole; this PR touches one suite, run 21 times above on fresh copies; the PR's check runs the rest.
* Walk at 1440 px: the suite's own keyboard round at 1440 px (the officer's page); no screen changed.

## Questions
* Question for the tech lead: the reviewer's Pre-existing 3 (↓ on Views before the views load leaves focus on Views, `views-menu.tsx:133`, the same family as QA-929). Recommendation: a Minor bug row for the screens lane: move focus into the menu once its first focusable item renders (an effect on `open` and the list's loaded state) with a fail test that delays the saved-views route.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only QA929-VIEWS-FOCUS; PL11-FOLLOW is toasts and focus rings, another component), open PRs and branches at 13 Dec (none naming QA-929, QA929 or VIEWS-FOCUS), main's code at 017dfa78b (`check_pf22s_views_browser.ts:321-324` same-tick read) and qa/BUGS.md (QA-929 only); none.
Docs read: none (no new library API; `page.waitForFunction`, `locator.waitFor({ state: "detached" })` and CDP `Emulation.setCPUThrottlingRate` are already used in this suite's folder).
Cost: US$0 (no model call; live AI off). Context share: about 30% of this session.
On the demo: nothing changes (test only). To try the behaviour: http://localhost:4400/front-office/pipeline?view=list, focus Views, press ↓, then Escape: focus is back on Views.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow3ytmvtxKhMufirrk

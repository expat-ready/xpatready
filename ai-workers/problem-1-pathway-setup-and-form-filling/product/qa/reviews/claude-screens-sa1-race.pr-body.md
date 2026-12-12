Title: screens: R1.84 — SA1-COUNTRY focus after activating no longer lost to the body (the race behind #6469 parts (10))

## Explainer
What changed: on our staff console's Country settings page, after the Platform Owner activates Canada, the keyboard focus now always lands on the page's heading. Before, it could be lost to the page's body.
Why: R1.84 (pathway set-up: the country record), row SA1-COUNTRY, break finding F6 (focus lost after activating). qa's retry finding on merge batch #6482 part 3 (B122 F5), and the same failure keeps PR #6469 (PL-9 help screens) red on parts (10) and pr-suites at 6c5a790c: `FAIL  SA1 B3 pass (break F6): … — ""`.
What could break: only where the focus goes after a successful activation on this one page. Cancel and a refused activation still return the focus to the Activate button, as before.

## What and why
The row asked for a test-only fix: wait for `#countries-title` instead of reading the focus at once. The evidence says waiting is not enough, because the page itself loses the focus (never deviate silently: said here).
* **The cause.** `onDone` focused the heading in a `requestAnimationFrame`. The dialog (Radix) also returns the focus when it unmounts, in a `setTimeout 0`, to the element `returnFocus` names: the Activate button. When the timer runs after the frame and before the refetch removes the button, the focus goes heading → button → body. CI's `""` is the body: the check printed `id ?? tagName`, and an empty id is `""`, not null.
* **Reproduced:** on main, with zero-delay timers 40 ms late, the focus ended on `BODY` in 2 of 3 runs; adding a 300 ms delay on the read after activating made it 3 of 3. Main's unchanged suite also failed natively here with `""`: run 9 of 13 in my first loop, and once in the mutation runs.
* **The fix** (`countries-page.tsx`, 4 lines): `onDone` points `last.current` (what the dialog's focus return uses) at the heading before closing, and the separate `requestAnimationFrame` focus goes. One owner of the focus, so no order to lose.
* **The suite** (`check_sa1_country_browser.ts`): the F6 check waits for the focus (`waitForFunction`, 5 s) and names the tag when the focused element has no id. A new step, "B3 again, the focus race", activates once more with zero-delay timers 40 ms late and the countries read 300 ms late (the losing order, forced) and checks that the focus ends on the heading.

## Plan
1. Measure main (done). 2. Fix the page, make the check wait, add the forced-order step (done). 3. Prove it: the new step fails on main's page and passes with the fix; 20 runs in a row on fresh isolated copies (done, below). 4. Reviewer on the exact head. 5. After the merge, re-run #6469's parts (10) and say so on #6469.

## Done when; stop after 3 tries
* `tests/check_sa1_country_browser.ts` passes 20 runs in a row, each on a fresh isolated copy built from this branch (loop exit 0, log below), with its first-try failure rate on main shown by the same loop.
* The new step `SA1 B3 fail (R1.84 race)` fails on main's page and passes with the fix.
* After the merge, #6469's parts (10) goes green on a re-run with main (said on #6469).

Mutation: countries-page.tsx onDone without the heading as the focus return (main's page; new test copied into a worktree of origin/main) -> "SA1 B3 fail (R1.84 race): … the focus still ends on the heading, not the body" fails, focusLate "BODY", 3 of 3 runs (exit 1)

## Checks and results
**The loop** (`/tmp/.../loop.sh`: per run `isolated.sh <name> <port> start --ttl 15 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_sa1_country_browser.ts <port> xr_studio_<name>`, then `stop`; the run's F6 line kept; the logs stay on the lane's copy, as logs are never committed).

Main, first-try failure rate **1 in 20 (5%)**: origin/main 145bf8b43, its own suite and page, in a worktree, each run a fresh isolated copy (sa1b :4434):
```
run 1 exit 0, focus "countries-title"
run 2 exit 0, focus "countries-title"
run 3 exit 0, focus "countries-title"
run 4 exit 0, focus "countries-title"
run 5 exit 0, focus "countries-title"
run 6 exit 0, focus "countries-title"
run 7 exit 0, focus "countries-title"
run 8 exit 1, focus ""
run 9 exit 0, focus "countries-title"
run 10 exit 0, focus "countries-title"
run 11 exit 0, focus "countries-title"
run 12 exit 0, focus "countries-title"
run 13 exit 0, focus "countries-title"
run 14 exit 0, focus "countries-title"
run 15 exit 0, focus "countries-title"
run 16 exit 0, focus "countries-title"
run 17 exit 0, focus "countries-title"
run 18 exit 0, focus "countries-title"
run 19 exit 0, focus "countries-title"
run 20 exit 0, focus "countries-title"
main-clean: 1 failed of 20 runs
```
An earlier main loop, stopped after 13 clean runs (later runs used the edited suite): 1 in 13, run 9, focus "".

This branch, **20 in a row, loop exit 0** (e2d19dd40; each run a fresh isolated copy sa1f :4438 built from the branch; every run also passes the new forced-order step):
```
run 1 exit 0, focus "countries-title"
run 2 exit 0, focus "countries-title"
run 3 exit 0, focus "countries-title"
run 4 exit 0, focus "countries-title"
run 5 exit 0, focus "countries-title"
run 6 exit 0, focus "countries-title"
run 7 exit 0, focus "countries-title"
run 8 exit 0, focus "countries-title"
run 9 exit 0, focus "countries-title"
run 10 exit 0, focus "countries-title"
run 11 exit 0, focus "countries-title"
run 12 exit 0, focus "countries-title"
run 13 exit 0, focus "countries-title"
run 14 exit 0, focus "countries-title"
run 15 exit 0, focus "countries-title"
run 16 exit 0, focus "countries-title"
run 17 exit 0, focus "countries-title"
run 18 exit 0, focus "countries-title"
run 19 exit 0, focus "countries-title"
run 20 exit 0, focus "countries-title"
fix: 0 failed of 20 runs
```
The new step on main's page (the Mutation line): 3 of 3 failed, focusLate "BODY". On this branch's page, 3 of 3 passed.

* `node product/tools/graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0 (exit 0). `count-any.mjs --against origin/main`: 413 at the base, 413 now.
* `run-suites.sh --changed origin/main..HEAD` chose 356 suites ("every browser suite: countries-page.tsx: no route found"), so per `/next` §4 only the touched file's suite ran here (the 20-run loop above); the PR's GitHub check runs the rest. `check_sa1_country.ts` (API) is untouched: no API or schema change.

## Walk
The suite is the walk: the Owner at 1440 px opens Country settings, activates Canada by keyboard only (Tab to Activate, Enter, Tab to the dialog's Activate, Enter), reads "Canada is active. Firms can now sign up there.", and the focus is on the heading "Country settings"; Support's read-only page; axe-core 0 at 1440 and 1024. Screenshot `product/screens/SA1-COUNTRY/screenshots/03-active-owner-1440.png` (git-ignored, on the lane's copy) checked by eye: Active pill, the status line, the settings unchanged. Exit 0 on all 20 runs.

Duplicate check: searched open PRs (titles and branches: "sa1", "country"), `git log origin/main` for "check_sa1_country_browser" and "SA1-COUNTRY" after #6422, `BACKLOG.md` and `qa/BUGS.md`; none.
Docs read: none (no new library API; Playwright `waitForFunction`, `route` and `addInitScript` are already used in this suite and others here).

On the demo: http://localhost:4400/system/countries as the Platform Owner, with Canada Draft and a published release: Activate, confirm; the heading has the focus (Tab next goes to the first control after it). Nothing else changes.
Cost: US$0, no model call, live AI off. Context share: about 40%.

## Questions
Question for the tech lead: the row said test-only; I also changed the page (4 lines), because waiting cannot bring back a focus already lost to the body (reproduced above). Recommendation: keep both. If you want test-only, the honest test-only form is to drop the F6 check, and that would hide a real accessibility bug.

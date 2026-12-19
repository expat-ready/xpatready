Title: tests: QA-1420's change step waits for focus to come back, as its Cancel step does (nightly suites (10) unsteady)

Test only, one check in `prototype/studio/tests/check_qa1420_change_password_browser.ts`. No product code. For Lead 21 (19 Dec, nightly run 50412764114). Live AI off, US$0.

## Why
Nightly run 50412764114 (main 31b19f3b83), job "suites (10)": `check_qa1420_change_password_browser.ts` scored 21/22. The failing line was "QA-1420 pass: the change is said in the live region, the form closes, focus goes back to Change password; one changed line".
* After a password change, `close(true)` moves focus back to Change password on the next frame (`change-password.tsx:45`, `requestAnimationFrame`).
* The check read `document.activeElement` at once, so a slow runner can read it before that frame.
* The Cancel step two lines above had the same race and got a wait in c21785ef02 ("CI parts (10) read it at once"). The change step was left reading at once.

**Verdict: unsteady test, not a product bug.** It failed 1 time in 4 runs: 1 of 1 on GitHub's runner, 0 of 3 on fresh cloud copies of main 79ca422458 (each 22/22).

## What
The change step now waits up to 5 s for focus to land on Change password (the same `waitForFunction` the Cancel step uses), then asserts it as before. Nothing is loosened: the result words, the form closed, focus on the button and exactly one `platform.staff.password_changed` line are all still required.

## Proof (isolated copies, PLATFORM_IDENTITY=local, never :4400)
| Run | Tree | Exit | Result |
|---|---|---|---|
| 1-3 | origin/main 79ca422458 | 0, 0, 0 | 22/22: the race did not show here |
| 4-5 | this branch | 0, 0 | 22/22 |
| 6 | this branch, with a mutation: focus not moved after a change (`change-password.tsx:45`, local only, reverted) | 1 | 21/22: FAIL on this line, so the check still catches lost focus |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSu3g5hfrZziKtUv5j

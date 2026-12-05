# PF-116 part 2: fresh review (our staff's auto-logout on screen)

Fresh reviewer (root `REVIEW.md` §6: no earlier round on this PR), 5 Dec. Head `2728915e105de489abb59e32e28a92cd5e41471a`, branch `claude/beautiful-wozniak-008tko`; the whole PR diff `git diff 25c548b456..HEAD` (merge-base with main; the last commit is a clean merge of main touching none of these files). Read: concept-part2.md (§8, §9 govern), challenge.md, break-report-part2.md, the code and both tests. `review-part2.md` was not read. Sign-in and sessions: a **risky** PR (§5); no server code changes in this diff (part 1 is on main), so the server still enforces both timers on every request.

**Summary: 0 Important, 2 Nit, 1 Pre-existing.** Verdict: Ship (Approve).

## What I ran (live AI off, US$0, never :4400)
* `check_pf116_staff_timeout_browser.ts` on two fresh isolated copies (`pf116f` :4485, started and stopped each time): **37/37 passed** both times, no page error.
* `check_pf116_auto_logout_contract.ts`: **27/27 passed**.
* My own walk (copy `pf116w` :4486, a scratch Playwright script, stopped after): keyboard Tab order, 1024 px, 512 × 384 (1024 at 200 % zoom), the 10-minute band, DISABLED, Sign out from the warning, Support's page.
* `graph.mjs` for this screen (its `graph.json` restored afterwards; tree clean).

## Done when, line by line
| Line | Proved by | Result |
|---|---|---|
| Warning before the 60-minute idle sign-out (fake clock) | `W pass (SR-1)`, test :114-124 (row moved to 58:30, `page.clock`) | Met |
| Sign-in card names the reason (idle, 12 h) | `W pass (SR-2, SR-5)` :140-147; `M fail` :210-213; row `ended_code` checked | Met |
| Owner changes the policy on the form; refused in words for others | `F pass` :230-236 (version listed first); `R pass/fail` :283-286 (no form, 403 in words) | Met |
| Keyboard only | sign-in, Stay (Enter), Escape, Save (Enter), "I understand" (Enter); Tab order not asserted (Nit 1); my walk: idle → absolute → mode radios → reason → Save, warning traps Tab on Sign out ↔ Stay | Met (walk) |
| axe-core clean at 1024 and 1440 | `A pass` ×6 (page, warning, 12-hour alert, Support) | Met |
| Passes twice on fresh isolated copies | my two runs above | Met |

## Code check (risky area)
* **Tokens (B1):** `session.ts:101-115` swaps the door's one-hour token for the stay token once, before it is kept; a failed stay refuses the sign-in in words, never keeps the one-hour token silently. `systemStepUp` does the same (:130). "Stay signed in" and the input ping never swap (`staySignedIn`, :119). Test `I pass`, `F pass … tokAfter 86699`.
* **Background marker:** `session.ts:79` sends `x-xr-background: 1` on GETs only, matching part 1 (`session-policy.ts:84`); the maintenance poll is now marked (`frame.tsx:69`). `BG pass/fail` read the row underneath.
* **Server decides, fail closed:** `session-watch.tsx:44-75` schedules from the server's milliseconds and `performance.now()`; a failed read before the end ages the last answer by the larger of both clocks (:60); a failed read at the end signs out with that end's own words (:71-72); a 401 ends through `systemApi`. Out-of-order answers can only re-open a warning that the next read closes (no wrong sign-out), so no finding.
* **Form:** client checks equal part 1's schema (contract test, a pass and a fail each); 422 fields mapped; stale keeps the typed values; mode hidden unless `offAllowed`, and with no session answer the stored mode is kept (`auto-logout-form.tsx:32`). Authorisation stays on the server (403 for Support, tested).
* Breaker's findings: M1, m2, m3, m4, m6, m7, R2-1 to R2-3 resolved in the code I read; m5 (part 1's words) open by intent, the tech lead's follow-up.

## Findings
1. **Nit (test comment says more than the test does).** `tests/check_pf116_staff_timeout_browser.ts:224-227`: the comment says "Tab from the idle field through the form to Save" but the steps use `locator.focus()`; Tab order is never asserted, and the step-up, stale and "Load their version" steps click. Fix: press Tab from the idle field and assert the order idle → absolute → mode → reason → Save (my walk shows it holds today), or correct the comment.
2. **Nit (concept step without a browser step).** Concept §8 M6 / §9 list the 12-hour band at 10 minutes and DISABLED (no warning); the browser check covers only the 2-minute alert and the band after it, and DISABLED only in `plan()` (contract). My walk: at 9 minutes the band shows "Your session ends at 5 Dec, 23:19 UTC … this cannot be extended." with no dialog; with the mode Off, the row 59 min idle and 13 h old, no warning and no notice, axe 0. Fix: two short steps in the browser check.
3. **Pre-existing (tool gap, route-graph false positive).** `product/tools/graph.mjs` G3 lists `PUT /system/platform-settings/:key`, `POST /system/session/stay` and `POST /system/session/local` as "no test reaches, no page uses it", yet this PR's browser check calls all three through the page. The tool does not resolve `systemApi`'s `/api/system` prefix or template paths. For a later row; not this PR's.

## D1–D20 (one line each)
D1 Requirement fit 4: SR-1 to SR-8 present (Sign out ending the row is "Not built"). · D2 Data integrity 4: stale 409, one version per save, row checked. · D3 Reuse 4: PF-115's `Versions`, `refusalOf`, `useStepUp`. · D4 Rule integrity 4: 12-hour end wins over idle (`plan`, contract). · D5 Stability 4: fail closed, offline, sleeping tab (breaker), Stay after server end. · D6 Governance 4: versions with who, when, reason. · D7 AI trust N/A. · D8 Orientation 4: Console › Security settings. · D9 Flow 4: one action in the warning. · D10 Language 4: "1 hour", "12 hours", plain refusals. · D11 Feedback 4: "Saved as version N", "Not saved yet", countdown. · D12 Visual 4: team dialog and Notice (screenshots in my walk). · D13 Accessibility 4: alertdialog, focus back, axe 0, 512 px fits (warning 87–297 of 384 px). · D14 Team look 4. · D15 Speed 3: not measured against `STANDARDS.md` §9 budgets. · D16 Testability 3: Nits 1 and 2. · D17, D20 simulated only. · D18 Provenance 4: version author and reason. · D19 Closure 4: warn → stay or sign out → card → sign in again.

## BIC-01 to BIC-20
N/A: our own console, not a case-side screen (`EXPERIENCE.md` §6 scope).

## Journey test (reviewer role; the one journey score for this check)
Journeys: (1) Owner working, idle, warned, Stay by Enter; (2) ignored, card says why; (3) Owner changes idle by keyboard, bad value, reason empty, Save; (4) stale save; (5) step-up keeps the form; (6) Support reads, no form; (7) 12-hour band at 10 min, alert at 2 min; (8) mode Off: nothing shows; (9) Sign out from the warning; (10) 200 % zoom. Data checked in the copy's database each time (row `last_active_at`, `ended_code`, versions).
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1-8 end as expected |
| Next step obvious | 1 | Stay focused; the card's reason and sign-in field |
| Plain words | 1 | warning and card copy; field errors in the server's words |
| Feedback and state | 1 | countdown, "Saved as version 2.", "Not saved yet" |
| Correct data | 1 | one version per save; row moved only by the person's requests |
| Error recovery | 1 | stale panel, step-up, Stay retry keeps focus (breaker m4) |
| Accessibility and screen sizes | 1 | axe 0 at 1024/1440; Tab order; 512 × 384 fits, no sideways scroll |
| Speed | ½ | not timed against budgets; no `JOURNEY_STRICT` run (a sign-out's 401 logs a console error) |
| Visual quality | 1 | team dialog, warn band above the h1 |
| Trust and sources | 1 | who, when and reason on each version; no AI |
**Score 9.5/10, pass.** To raise speed: run the check with `JOURNEY_STRICT=1` (allowing the expected 401 at a sign-out).

## Questions (left-out work, REVIEW.md §1)
* "Sign out" in the warning does not end the server row (my walk: row still open); concept §9 "Not built", challenge m5: needs its follow-up row if not already there.
* Breaker m5 (part 1's words) open by intent: the tech lead's follow-up row.
* The question for the tech lead (input counts as activity, M7) is in the PR body; the build already does it.

## Not checked
A real screen reader (the live region is checked in the DOM only); an intended user's unaided walk (D17, D20 stay with the founder); production (mode hidden: Node check only, by design).

Fresh reviewer: Approve 2728915e105de489abb59e32e28a92cd5e41471a

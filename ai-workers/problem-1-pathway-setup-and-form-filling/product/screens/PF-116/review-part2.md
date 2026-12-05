# PF-116 part 2 (staff auto-logout on screen, R1.116): independent review, round 1

Reviewed: branch `claude/beautiful-wozniak-008tko`, head `be1df0e933bb86d8e6d680eba701c1315d7fa292`, diff against `origin/main` `954cd93aa0`.
Rules applied: root `REVIEW.md`, `rules/review-judgement-rules.md` (LR-155, the reviewer's judgement checklist), `screen-review` and `journey-test` skills, `concept-part2.md` §8 and §9, `challenge.md` round 3 and the lane answers, the row's Done when.
**Risky PR** (REVIEW.md §5: sign-in and sessions). Each Important must be fixed, or resolved with a one-line reason, before Approve.

**1 Important, 3 Nit, 2 Pre-existing**

## Runs (isolated copy `pf116r` on :4481, own database; :4400 and the breaker's :4483 not touched; live AI off, US$0)
* `tests/check_pf116_auto_logout_contract.ts`: 27/27. It runs only as its usage line says (`tsx --tsconfig studio/api/tsconfig.json …`); the brief's plain `npx tsx` form fails on the API's decorators.
* `tests/check_pf116_staff_timeout_browser.ts`: run 5 times. **35/35 three times, 34/35 twice**: "F fail (stale)" failed both times (Important 1).
* Own reviewer walk (Playwright, script in the scratch folder, not committed), all held:
  * Tab order idle → absolute → mode → reason → Save.
  * The idle warning over an open "Revert to version" dialog. Escape = Stay; the Revert dialog stays open with its typed reason and gets focus back.
  * The 12-hour alert sits on top of that dialog (hit-test) and the band stays after "I understand".
  * axe-core 0 and no sideways scroll at 400, 720 (200 % zoom of 1440) and 1024 with the warning open.
  * "Sign out" in the warning lands on the card.
  * A 600-character reason is refused under the field ("At most 500 characters.").
  * No page or console error.
* Graph (P-86, the capability graph): `graph.mjs` ran; GRAPH.md has no PF-116 rows yet, so it raised nothing for this screen.

## Findings
**1. Important: the browser check is flaky on the stale-version step (bug class: race in a test / stale view shown as current).**
* The check: `tests/check_pf116_staff_timeout_browser.ts:228-231` reads `[data-theirs]` as soon as `[data-stale]` appears.
* The form: `auto-logout-form.tsx:58-59` sets `stale` at once and only asks `reload()`. So `auto-logout-form.tsx:78-79` first renders the **old cached** setting as "their version" (your own base version and value) until the refetch lands.
* Result: 2 of 5 runs fail on a merge-gating suite. A person also sees, for a moment, their own old value labelled as someone else's.
* Fix (root cause): show the stale box only once the reloaded `s.version` is newer than `based` (or keep the 409's version and wait for it). Then make the check wait for `[data-theirs]` to contain "55 min idle" (a poll, not a single read). Rerun twice.

**2. Nit: Mode is a select, the concept says a radio** (bug class: concept mismatch).
* `auto-logout-form.tsx:73-75` renders `<Select>`. §9 says "Mode only when offAllowed (radio: Enforced / Off in this environment)".
* Fix: two radios in a fieldset with the legend "Mode", or a one-line amendment in §9.

**3. Nit: the 12-hour alert shows again after each page change in the last 2 minutes** (bug class: state lost on remount).
* `acked` (`session-watch.tsx:28`) lives in the per-page `SessionWatch`. Every route renders its own `SystemFrame`, so it remounts. My walk: "I understand", then client navigation to Maintenance, then the alert is back.
* Safe, but it repeats. Fix: keep the acknowledgement at module level beside `lastPing` (`session-watch.tsx:24`), keyed by session id.

**4. Nit: Save forces `mode: "ENFORCED"` while the session read is pending or failed** (bug class: silent default write).
* `auto-logout-form.tsx:23,31`: `offAllowed` falls back to `false`, so `valueNow` writes ENFORCED whatever is stored. Off production, with a stored DISABLED and a slow or failed `GET /session`, saving the idle minutes silently turns the mode back on. ENFORCED is the safe direction, so this is a Nit.
* Fix: keep the stored mode when `offAllowed` is unknown (`sq.data === undefined`), or disable Save until the read answers.

**P1. Pre-existing: the Approved domains stale box has the same render-before-reload pattern** (`security-page.tsx:100-102`, PF-115 part 2, PF-115 is the Security settings page). Same fix as 1; log for a PF-115 row, not this PR.

**P2. Pre-existing: part 1's cross-field message reads as a statement, not an instruction.**
* "The idle minutes are fewer than the absolute minutes." comes from `api/src/platform/platform-settings/service.ts:34`.
* The form copies it word for word, as §9 requires (`auto-logout-contract.ts:271`).
* Fix (part 1's file): "Make the idle minutes fewer than the absolute minutes."

## Concept fit (§9) and Done when
* **Met:**
  * The session clock: a background read at mount, every 60 s, on focus and on visible. Scheduled from `performance.now()` plus the server's milliseconds.
  * The warning 2 minutes before the idle end, skipped only when `max <= idle` (round 3 m1).
  * Fail closed at the due end: 10 s timeout, then the idle words.
  * The maintenance poll is marked background, GET only.
  * One stay swap at sign-in and at step-up; a failed stay refuses in words (m5). The stay token keeps the sign-in time (`session-policy.ts:121`), so the 5-minute step-up rule is not weakened.
  * Stay and the input ping never swap the token.
  * The ping pace is min(5 min, idle/3) (M1). Input is ignored while the warning is up.
  * The alertdialog: no close button, outside click ignored, Escape = Stay, focus returns.
  * The countdown is shown as m:ss and spoken at open and at 30 s. The hidden-tab title changes.
  * The 12-hour band at 10 minutes and the alert at 2 minutes (M2).
  * `endedWords` handles SESSION_IDLE and SESSION_MAX_AGE.
  * The form: part 1's schema words, a 422 summary, `refusalOf`, `useStepUp`.
  * The clock re-reads after a Save and after a Revert.
  * Support reads the text only, and its direct PUT gets a 403 in words.
* **Done when:**
  * Proven: the warning before the 60-minute sign-out on a fake clock; the card's reason; the Owner's change; the refusal for others; axe 0 at 1024 and 1440.
  * "Keyboard only": proven for sign-in, the warning, the alert and the first Save. The stale and step-up steps use `click`/`fill`; my Tab walk covers the form.
* **Not built (P-26 scope, not findings):** Sign out ending the server row (round 1 m5, a follow-up row). Production's hidden mode is proven in Node only.

## D1–D20 (staff console; D17 and D20 simulated only)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | 4 | §9 met point by point; Mode control differs (Nit 2) |
| D2 Data integrity | 4 | server is the authority; versioned PUT with expectedVersion; Nit 4 |
| D3 Reuse | 5 | `Versions`, `refusalOf`, `useStepUp`, `reasonProblem` reused; no new route or package |
| D4 Rule integrity | 5 | contract check pins form = server schema (pass and fail) |
| D5 Stability and recovery | 4 | Stay network failure keeps the dialog; fail closed; flaky stale view (1) |
| D6 Governance | 5 | each change is a version with a reason, newest first |
| D7 AI trust | N/A | no AI |
| D8 Orientation | 5 | Platform › Security settings › Auto-logout section |
| D9 Flow | 5 | one clear action in each dialog |
| D10 Language | 4 | plain words, span rule; P2 |
| D11 Feedback and state | 4 | "Not saved yet", saved line, stale box (1) |
| D12 Visual quality | 5 | screenshots at 400 and 1440 are clean, team tokens |
| D13 Accessibility | 5 | axe 0 at 400/720/1024/1440, keyboard, focus return |
| D14 Team look | 5 | the console's Dialog shell and controls |
| D15 Speed | 4 | no per-row requests; one read a minute; LCP not measured |
| D16 Testability | 3 | rules tested pass and fail, but one step flaky (1) |
| D17 First use | sim. | not walked by an intended user |
| D18 Provenance | 5 | the versions name who and why |
| D19 Closure | 5 | warning → sign-out → card with the reason |
| D20 Pain solved | sim. | an unattended console closes, with no work lost by surprise |

**BIC-01 to BIC-20 (best-in-class scorecard, EXPERIENCE.md §6):** N/A. §6 covers case screens; this is our staff console.

## Journey test (reviewer role; the one journey score for this check)
**Journeys:**
* Main path: a working person idles, gets the warning, and stays, or is signed out and the card says why.
* Alternates: Escape; Sign out from the warning.
* Recovery: the warning over an open Revert dialog; the 12-hour alert over it; navigation.
* Error: the end read fails; Stay after the server ended the session; bad values (4 minutes, a 600-character reason); a stale version.
* Wrong role: Support by page and by direct PUT.
* Sizes: 400, 720 and 1024.

The data was checked underneath (`plat_system_session` row, the versions).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | all journeys complete |
| Next step obvious | 1 | one primary button in each state |
| Plain words | ½ | P2's statement-style error |
| Feedback and state | 1 | countdown, saved, not saved, stale |
| Correct data | 1 | row moved only by the person's requests; versions exact |
| Error recovery | 1 | fail closed, Stay retry words, step-up keeps the form |
| Accessibility and sizes | 1 | axe 0 at four widths, keyboard, focus return |
| Speed | ½ | not run with `JOURNEY_STRICT=1` (LR-125, the strict journey mode); LCP and CLS not measured |
| Visual quality | 1 | clean dialogs at 400 and 1440 |
| Trust and sources | 1 | no AI; policy origin shown in the versions |

**Score: 9/10 (pass: 8 or more, no 0).**

## What I could not check
* A real screen reader. The spoken countdown is in an `aria-live` region filled at mount, and live regions present at insertion are not always announced; the dialog's description leaves out the time (`session-watch.tsx:159-161`).
* An intended user's unaided walk (D17, D20).
* Production's Cognito path.
* Hidden-tab timer throttling over real hours.
* The idle-5 typing case in a browser: the server's real clock cannot be moved with the fake one. The arithmetic and the Node pin hold.

## Questions (left-out work, P-582)
* Sign out does not end the server row (round 1 m5): the Lead adds the follow-up row if it is not in yet.
* P1 needs a PF-115 row.

**Verdict: Changes.** Fix Important 1 (stale view rendered before the reload; flaky check), then round 2 on the diff only.

Reviewer: Changes be1df0e933bb86d8e6d680eba701c1315d7fa292

## Round 2 (565fd4bc57, then fa3c8c5043)
Diff only (REVIEW.md §6, P-277): `git diff be1df0e933..565fd4bc57`, then `565fd4bc57..fa3c8c5043`. The second commit only renames the form's markers to `data-al-*`; I checked that nothing still points at the old names (PF-115's own `data-theirs` and `data-load-theirs` in `security-page.tsx` and its check are separate). Reviewed head: `fa3c8c504399fd6fa791107c2863ee2085820c28`. This is a risky PR (sign-in and sessions, §5).

**1 Important, 1 Nit, 0 Pre-existing**

### Runs (isolated copy `pf116r` on :4481; :4400 and :4483 not touched; AI off, US$0)
* Contract check: 27/27.
* Browser check: 5 runs.
  * Run 1 at 565fd4bc57: 36/37.
  * Run 2 is void. The working copy moved to fa3c8c5043 in the middle of the run, so the test file and the running page did not match.
  * Run 3, at fa3c8c5043 on the same copy: 36/37.
  * Runs 4 and 5, at fa3c8c5043 on a newly started copy: 37/37 both times.
  * Runs 1 and 3 failed on the same step: "W fail (breaker M1)", `{"warnedOffline":false}` (Important 5).
* My own probes (scripts kept in the scratch folder, not committed):
  * M1 as the check does it (only GET `/api/system/session` blocked). At 58 min the sign-in card is already up and no warning ever shows. The server, not the page, ended the session: the maintenance poll `GET /api/system/maintenance/indicator` got 401.
  * M1 as a real network loss (every GET to `/api/**` blocked). The warning shows at 58 min, the card is not up yet, and at the end the card gives the idle words. **The fix works**; the check measures it wrongly.
  * Network loss, then one click to another console page (Maintenance). After 2 h 1 min of fake time there is still no warning and no card, and the page stays open (see "Outside this round" below).

### Round-1 findings
* **1 (Important, stale box shown before the reload): Resolved, root cause.**
  * `auto-logout-form.tsx:82` shows the box only when `stale && based !== null && s.version > based`, so the old cached value is never labelled as theirs.
  * The check now polls `[data-al-theirs]` (`check_pf116_staff_timeout_browser.ts:243`). The stale step passed in all 4 valid runs.
* **2 (Nit, mode as radios): Resolved.** It is a fieldset with the legend "Mode" and two radios (`auto-logout-form.tsx:74-78`). A check line pins it.
* **3 (Nit, the 12-hour "I understand" lost on a page change): Resolved.**
  * `ackedEnd` is now kept at module level (`session-watch.tsx:26`), keyed on the end minute rather than the session id. This is acceptable: a new session has a different end time.
  * If the computed end time crosses a minute boundary between pages, the alert shows once more. That is the safe direction.
* **4 (Nit, Save writing ENFORCED before the mode is known): Resolved.**
  * Save is busy while the session read is pending (`auto-logout-form.tsx:90`).
  * If that read fails, the stored mode is kept (`:32`), which also covers breaker m3.

### Breaker fixes in this diff (checked, not re-raised)
* **M1 (a failed read before the warning cancelled the idle end): fixed in code, for a page that already had one answer.**
  * `session-watch.tsx:53,66` keeps the last answer's schedule going, aged by the time since it came. A due end with no answer ends the session (fail closed).
  * Its check is flaky (Important 5).
* **m2:** a failed read at the 12-hour end now gives the 12-hour words. Held.
* **m4:** after a failed Stay, focus goes back to Stay (`:156`). On success the focus still returns to the reason field (check line passes).
* **m6:** the absolute line uses `span` ("12 hours"). Held.
* **m7:** the time left is spoken at open (`:134`). See Nit 6.
* **m5:** not changed, as agreed (follow-up for the tech lead; round 1 P2).

### Findings
**5. Important: the breaker-M1 fail check is flaky, 2 failures in 4 valid runs** (bug class: test does not isolate what it claims, plus a single read where a poll is needed).
* Where: `check_pf116_staff_timeout_browser.ts:159-168`.
* Cause:
  * It blocks only GET `/api/system/session`.
  * Then it moves the server row to 61 minutes idle *before* running the clock.
  * The unblocked maintenance poll is still live under the fake clock. When it fires inside the 58 minutes, it gets the server's 401 SESSION_IDLE and the card replaces the page before the warning time.
  * `warnedOffline` is then a single `count()` straight after `runFor`.
* So the step tests "the server ended it" as often as "the page's own schedule ended it". When the poll happens to be late it passes, which is a merge-gating flake on a risky PR.
* Fix (root cause):
  * Block every GET to `**/api/**` (a real network loss; my probe shows the code then passes).
  * Move the row only before the end, or not at all.
  * Wait for the warning with `waitFor({ timeout: 10_000 })` instead of one `count()`.
  * Assert that no request returned 401, so the end is proven to be the page's.
  * Rerun at least 3 times.

**6. Nit: the time left is spoken again at every session read while the warning is up** (bug class: repeated announcement).
* Where: `session-watch.tsx:134`. The effect is keyed on `warn.endsAt`, and every read during the 2 minutes (each minute, on focus, on visible) calls `setWarn` with a new `endsAt` (a float).
* Result: the assertive region speaks again. §9 says "at open and at 30 s".
* Fix: guard it with a ref, as `said30` does, or key it on the warning's opening.

### Outside this round (not raised, REVIEW.md §6: needs a row, the tech lead decides)
* `last` and `lastAt` are kept per page (`session-watch.tsx:35`), while `lastPing` and `ackedEnd` are module-level.
* After the network drops, one client-side page change mounts a new clock with `last = null`. Its first read fails, `:66` then has nothing to age, and the console never warns or ends.
* My probe: Maintenance page, 2 h 1 min of fake time, still open with its data.
* This is breaker M1 surviving in a narrower form. The cause, keeping the answer per mount, is older than this diff, so I do not count it here.
* Suggested fix: keep the last answer and its time at module level beside `lastPing`.
* **Lead, please decide: same PR or a follow-up row (risky: sessions).**

### Journey test (reviewer role, round 2 delta)
I re-walked the failure journeys in this diff: network loss (both forms), the stale version, a failed Stay retried with the keyboard, and the 12-hour end words. Round 1's 9/10 stands. Error recovery stays at 1 for a page that already has an answer; the gap after a page change above is the tech lead's call. **Score: 9/10.**

**Verdict: Block.** Important 5 is open after round 2 (REVIEW.md §6: the tech lead decides; a fix needs `Lead allows round 3:` or a fresh reviewer). Fix: Important 5, the M1 check made deterministic as above.

Reviewer: Block fa3c8c504399fd6fa791107c2863ee2085820c28

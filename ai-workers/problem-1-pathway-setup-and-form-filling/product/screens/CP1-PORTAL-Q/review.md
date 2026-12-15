# Review round 1: CP1-PORTAL-Q (R1.62, client portal: the questionnaire door), runtime lane, 13 Dec 2026

Head `5ed059ab4adbf77f253adcb6c2e8ebbf71e62275` (branch `claude/runtime-portal-q`), diff `origin/main...5ed059ab4a`. A fresh reviewer that did not build it. Copies :4438 (the PR) and :4439 (the merge base), never :4400. US$0, live AI off. This PR is **risky** (permissions: a portal session is let in as the case's runtime client login), so REVIEW.md §5 applies.

**1 Important, 3 Nit, 1 Pre-existing.** Journey score **9.5 / 10** (pass): `journey-test-reviewer-2026-12-13.md`.
Skill verdict: Ship after fixes. Reviewer verdict: **Changes**. The approach is sound and every door refuses correctly today (my probe), but 8 of the 10 new doors have no test that would fail if their check were removed.

## What I checked, and what held
* **Permissions (`api/src/portal-questionnaire.ts:30-39`).** `familyLogin` checks the case is the client's own (`ClientIdentity.case`: firm and `fo_person`, UUID). It then checks the portal is on and the case is open. Only then does it take `client_actor_id`; it refuses any login that is not a simulated client with the `answer` duty. All 10 handlers call it first. Runtime's `reach` then checks the actor against the case again (`runtime.ts:187`), which makes it a second gate. Results:
  * Another client (same firm): 404 on read and on all 6 kinds of write (my probe).
  * No session: 401. The `x-actor` header alone: 401. An own-link session: 401.
  * `?mode=agent` is ignored (the client's SQR view is always served, `:48`).
  * Writes on a private adult's answers: 403 on answer, add row and none-apply.
* **Another firm.** `ownCases` scopes by `firmId` (`service.ts:154-157`), so another firm is the same 404. It is not tested here but is held by the portal's existing ownership query.
* **Route parity.** All 10 routes mirror `RuntimeController` (`runtime.ts:1254-1266`), with the same `${s}/${rel}` subject for relatives.
* **No token, link or email.** `familyLogin` mints nothing. Q7 and the browser check count `person_link`, `demo_message`, `msg_outbox` and `msg_email` before and after: unchanged.
* **Shared wizard (`web/src/runtime/questionnaire.tsx`).**
  * Privacy lines and the hand-off now render only when `io.mode === "client"`. They were `!link` before, so the family link and the own link behave exactly as before.
  * Reconfirm goes through the transport and falls back to `RUNTIME_IO`, so the family link is unchanged.
  * `check_c616_privacy_browser.cjs` (family link plus own link) gives 50/50 on a fresh PR copy, the same as on main.
* **No `/api/runtime/*` or `x-actor` from the portal page.** Every call goes through `portalApi`. The browser check's request watcher is empty. In portal mode `usePeoplePrivacy(null)` sends no request.
* **Builder's checks, rerun:**
  * `check_cp1_portal_q.ts`: 26/26.
  * `check_cp1_portal_q_browser.ts` with `JOURNEY_STRICT=1`: 18/18.
  * `check_cp1_portal_todo.ts`: 20/20 on a fresh database.
  * `check_cp1_portal_todo_browser.ts`: 14/14.
* **Mutation by reading.** Removing the `portalOn` check fails Q1/Q8; removing `open` fails Q8; making privacy `!link` again fails the browser off-plane check. Removing `this.as` from a write door other than answer fails nothing (I1).
* **Graph (P-86).** `graph.mjs` ran (exit 0). No new page or route is listed as untested. The routes are named by the two checks, except as I1 says.
* **Untouched as required:** `api/src/front-office/signing/`. No migration.

## Findings
**I1, Important (test proves nothing; missing auth test on a permissions PR).**
* Where: `tests/check_cp1_portal_q.ts:96-101` and `:130-134`.
* Problem: they test the refusals (another client, portal off, closed) only on `GET questionnaire` and `PUT answers/:subject/:field`. The other 8 doors in `api/src/portal-questionnaire.ts:52-71` are never called by any test, for refusal or for success:
  * the relative answer;
  * reconfirm;
  * add row and relative add row;
  * remove row and relative remove row;
  * none-apply and relative none-apply.
* Effect: dropping `await this.as(req, id)` from any of them, or calling `this.r.*` with the wrong case id, passes CI. That would be a cross-client write with no failing test. The PR's "Done when" claims "another client's case, portal off, closed → the one 404" for the door as a whole.
* Today's behaviour is correct: my probe got 404, 401 and 403 as expected, add row on the client's own case gave 201, and reconfirm reached the runtime's own 409.
* Fix: in Q5 and Q8, loop the refusal over all 10 method/path pairs (B's session, portal off, closed → 404; no session → 401). Add one pass each for add row, remove row and none-apply on the client's own case, and one 403 for add row on the private adult in Q6. Fail first by temporarily removing one `this.as`.

**N1, Nit (wording).** `web/src/runtime/questionnaire.tsx:525`: in the portal the overview's heading reads "Client questionnaire", a staff word. The tab title is "Your questions" (`questions-page.tsx:25`). Fix: when `io.mode === "portal"`, use "Your questions", as the own link does.

**N2, Nit (double read).** `api/src/portal-questionnaire.ts:33`: `reachByLink` loads the whole `REACHED` case only to read `clientActorId`, and every `Runtime` method then loads it again with `reach`. So every save does two heavy reads. Fix: select only `clientActorId` (and `firmId`) here.

**N3, Nit (wording).** The case is named two ways in the portal. The questions page names it by its reference ("Case CP1SN-…", `caseWords`, `questionnaire.tsx:526`); portal Home and the case page name it by its case number ("C-2026-00002"). Fix: in portal mode, pass the case number the portal uses.

**P1, Pre-existing (stale read / missing state check).**
* Where: `api/src/runtime.ts:181-193`. `reach`, and every runtime write, never looks at `closedAt`, so the family link already saves answers on a withdrawn or closed case.
* Through the portal, a case closed between `familyLogin`'s `open` check and the write still takes that one save (a narrow race). It is no worse than the family link today.
* For a later row: refuse writes on a closed case inside `Runtime.reach(…, "answer")`, in the same transaction as the write.

## Scorecards
D1 Requirement fit 1 (every "Done when" line holds, I1 aside) · D2 Data integrity 1 (stale `expectedId` gives 409, saves stored once as the family link's) · D3 Reuse 1 (no new flow, one wizard) · D4 Rule integrity 1 (follow-up questions resolve as on the family link) · D5 Stability ½ (reload keeps the part; a garbage `?todo=` falls back to the overview; P1's race) · D6 Freshness N/A · D7 AI trust N/A · D8 Orientation 1 ("Part 5 of 85", back to case and cases) · D9 Flow 1 (to-do → its part in one step) · D10 Language ½ (N1, N3) · D11 Feedback 1 ("Saved", error summary) · D12 Visual 1 · D13 Accessibility 1 (axe clean at 375 and 1440 px, keyboard path, 200 % zoom no sideways scroll) · D14 Team look 1 · D15 Speed 1 (Home 650 ms, to-do → part 165 ms) · D16 Testability ½ (I1) · D17 simulated only · D18 Provenance 1 (answers keep channel and officer marks) · D19 Closure 1 (the portal's answer door is closed) · D20 simulated only.

BIC (case-side checks, applied to the client's screen): BIC-01–04 Met (the family link's own engine) · BIC-05–07 N/A (no document values here) · BIC-08, 09, 12, 15, 16, 17 N/A · BIC-10 Met (overview is a task list) · BIC-11 Met (one primary, "Save and continue") · BIC-13 Met (summary names each field) · BIC-14 Met (HelpTip, "Why we ask") · BIC-18 Met (the portal's 404 and read-failed states) · BIC-19 Partly (85 parts in one long list at 1024 px, the family link's own layout, not this PR's) · BIC-20 Met. Evidence: my screenshots at 1024 px and 200 % (reviewer scratchpad), and the builder's 375/1440 px shots.

## Questions for the tech lead (left-out work, P-582)
1. The builder's own Q1: portal answers are recorded as the simulated login `user-P` (channel `questionnaire`), not `person:<fo_person id>`. No audit line names the portal session. I agree it fits "no new flow"; it needs a row if the founder wants the portal named.
2. The breaker run (permissions) and the mutation run are still pending, per the PR body.
3. P1 above: a row for a closed-case write refusal in the runtime.

## What I could not check
* A visible, headed browser, a real screen reader, or an intended user walking it unaided (D17/D20 stay with the founder).
* The family link's reconfirm through the browser on the PR. `check_c618_officer_background.ts` (16/20: "Visitor visa is not ready for new cases") and `check_bk4c_browser.cjs` (stops: "Request context disposed") fail on the merge base too, so they say nothing about this diff.

Verdict: Changes 5ed059ab4adbf77f253adcb6c2e8ebbf71e62275

## Fresh review (76338c88..fdd96ce0)
Fresh reviewer (REVIEW.md §6), first time on #6805. The scope is this PR's own lines in `76338c88..fdd96ce0`, plus the push the coordinator named during the review, `fdd96ce0..44ed8bfa` (only `tests/check_cp1_portal_q.ts`, Q9's portal step). Main's merged changes are not reviewed. Paths are under `prototype/studio/`.

**Summary: 1 Important, 1 Nit, 1 Pre-existing.** The code fix in `case.ts` fixes the root cause of CodeQL js/polynomial-redos (pattern takes polynomial time on a crafted input). It is correct and linear. The proving test, Q9, fails at the head because its portal step expects the wrong save contract.

### What I checked, with evidence
* **The length check runs before any pattern.** `engine/runtime/case.ts:219-222`: `emailProblems` counts the characters and returns the length refusal before `EMAIL.test` runs. In `checkType` (`:325`), only `/email/.test(field)` runs first, and that is on the field key, not the answer.
* **The new pattern is linear.** In `/^[^\s@.]+(\.[^\s@.]+)*@[^\s@.]+(\.[^\s@.]+)+$/` every run excludes `.` and `@`, and every repeat starts with a literal `.`, so there is only one way to split any input. I timed the raw pattern with no length cap on five hostile shapes (`!@!.!.…`, `a…@b… `, `a@b.b.… `, `a.a.… `, `a@b.c.c….`) at 200,000 characters: at most 5 ms each. The old pattern took 1,855 ms at 50,000 and 29,084 ms at 200,000.
* **The limit is min(box, 254).** `Math.min(maxLength, EMAIL_MAX)`. A box of 40 gives "Keep it to 40 characters (it is 66).", and no box gives 254. `shapeIn` (`:177`) always returns a number (box minimum, or 500 / LONG_TEXT_MAX), so the `NaN` case cannot arise. Even if it did, the pattern is linear.
* **Ordinary addresses are unchanged.** These pass as before: `name@example.com`, `first.last@sub.example.org`, `a+b@x.co`, `a_b-c@x-y.io`, `Name@Example.COM`, `é@ü.de`, `"q"@x.com`, `a@[1.2.3.4]`. Two kinds of change, both stricter, see N1:
  * Four dot-edge shapes the old check took are now refused: `a.@b.c`, `a@.b.c`, `a@b.c.`, `a..b@c.d`.
  * An email answer now has a length limit at all. The old branch returned before the `maxLength` check.
* **The refusal words are clear.** "Keep it to 254 characters (it is 50000)." and "Enter an email address like name@example.com." are plain and say what to do.
* **No other caller uses the old pattern on client input.** I searched `engine/`, `api/src/`, `contracts/` and `web/src/`, and the inline pattern is gone.
  * `engine/field-format.ts:49` (`…\.[A-Za-z]{2,6}$`) has a bounded tail, so it is linear (0.1 ms at 20,000). It also runs only after `checkType` passes, so the input is at most 254.
  * `api/src/person-link.ts:46` and `api/src/platform/messages/demo-inbox.ts:30` use `normaliseAddress`, not this pattern.
  * `engine/runtime/form-review.ts:58` and `api/src/platform/observability/redact.ts:40` are a related class; see P1.
* **The census counts match the lists.** `csw3-spike.sh census` lists 74 files, including `api/src/team-handover.ts` and `api/src/portal-questionnaire.ts`. `PROVEN` has 61 keys, both included. SETS_FIRM stays 13, and the notes read in order.
* **Q9's unit lines pass at the head.** 0.7 ms against 1,839 ms for the old pattern, 250 characters in 0.17 ms, and the plain and malformed cases. On the old code they fail, because `emailProblems` does not exist there.
* **I ran Q9 end to end twice** (`isolated.sh frq 4437`, stopped after each run; never :4400):
  * At fdd96ce0, 39/40: the "4000-character" answer is 4,002 characters of JSON, so it hit the API's 400.
  * At 44ed8bfa, 39/40 again: see I1.

### Findings
**I1, Important. Bug class: the test asserts the wrong contract, and the proof was never green. Severity: the PR's own "Done when" line fails at the head.**
* Where: `tests/check_cp1_portal_q.ts:211-212`, and the header at `:23-24`.
* Problem: the portal step expects the 3,998-character answer to be refused with 422 and nothing stored.
* What happens: the runtime stores invalid answers and flags them. `contracts/runtime.ts:186-188` says "Invalid values are saved and flagged; validation never blocks saving (P-47)", and `api/src/runtime.ts:931` returns `{ answer: { id, problems: checkValue(…) } }`.
* Observed at 44ed8bfa: `{"big":400,"status":200,"text":"{\"answer\":{\"id\":\"acbe4ea6-…\",\"value\":\"!@!.!.…`, with the whole call taking 153 ms. So the line fails. Its "nothing stored" claim is also false: the answer is stored and flagged.
* Fix:
  * Assert `put9.status === 200`, and that the returned answer's `problems[0]` matches `/^Keep it to 254 characters/`. That match is what fails on the old code, which gives "Enter an email address …".
  * Optionally, bound the call time.
  * Replace "refused (422), nothing stored" in the line and the header with "saved and flagged in words (P-47)".
  * If the earlier answer matters to Q8, put it back afterwards.
* Then run the file green on an isolated copy and quote the line in the PR.

**N1, Nit. Bug class: a behaviour change not written down.** `engine/runtime/case.ts:214-216`. The comment describes only the ReDoS fix. The fix also refuses four dot-edge shapes (`a.@b.c`, `a@.b.c`, `a@b.c.`, `a..b@c.d`) and puts the box limit on email answers. Under P-47, an answer stored before this change can show a new flag on its next view. Both changes are right. Fix: one line in the comment and the PR body naming them.

**P1, Pre-existing. Bug class: unanchored polynomial pattern.**
* Where: `engine/runtime/form-review.ts:58` (`CONTACT_VALUE`) and `api/src/platform/observability/redact.ts:40` (`EMAIL`, global).
* Problem: both have an unanchored leading `[…]+` run, so they are quadratic. At 20,000 characters: about 500 ms and 400 ms; at 4,000: 44 ms and 17 ms.
* Not reachable by this PR in a harmful way: `CONTACT_VALUE` only sees values cut to 500 characters by `plain()`. I did not trace whether a client's answer text can reach a redacted log line.
* For a later row: anchor the leading run on a non-word boundary, or cap the input before matching.

### Questions for the tech lead
1. P1: a row to check `redact.ts` against long client text, if a log line can carry it.

Fresh reviewer: Changes 44ed8bfa9b45bf63835898f98fc425d0d4c3d600

## Diff-only after the queue failures (15877c305b..8d2237fd3b)
This is a diff-only review of a push made after Approve (REVIEW.md §6, P-293). It counts as a round. The push is two commits:
* **6163f877d9**, a merge of origin/main.
* **8d2237fd3b**, two test-only changes.

I raise nothing outside this diff. Paths are under `prototype/studio/`. I ran the suites with `run-suites.sh --only` on isolated copies (ports +14000, never :4400), US$0, live AI off.

**Summary: 0 Important, 1 Nit, 1 Pre-existing.** Journey score: **9.5 / 10**, carried over from round 1 (`journey-test-reviewer-2026-12-13.md`). I did not walk it again: the push changes no app line of this PR, and the merge's only overlap with it is the one auto-merged hunk described below.

### What I checked, with evidence
* **Nobody resolved the merge by hand.**
  * `git merge-tree --write-tree 15877c305b 80230c9351` gives tree `2a3cef6b98…`, which is exactly `6163f877d9^{tree}`. So the merge commit is git's own automatic result.
  * `git show --cc` has one hunk, `web/src/runtime/questionnaire.tsx` at `SqrOverview`. It joins two neighbouring line changes, one from each side:
    * This PR's `usePeoplePrivacy(io.mode === "client" ? …)` is kept.
    * Main's `const at = personAt(view.case.people)` (QA-439, the questions in the order the client is asked) replaces the inline `at`.
* **This PR's code fits main's new code.**
  * The portal's `io` (`web/src/modules/portal/questions-page.tsx:42`) already gives the `freshKey` that main's `leave()` reads (`questionnaire.tsx:637`).
  * The portal renders the client view with `byPerson(view)`, whose default is `staff=false`. The family link does the same, so both doors still share one part order and one `?part=N`. B2 proves this, and it passes.
* **Staying on a part is the intended behaviour, and the push did not introduce it.**
  * `questionnaire.tsx:640-641` sets `flagged = … || now.missing.length > 0` and `stay = !ok || invalid || flagged`.
  * Git blame dates these lines to 0c0db6b725 (11 Dec), and they are byte-identical at 15877c305b. This is QA-36 (Lead decision under P-47): an empty required question keeps the client on the part, with the summary and "leave them for now and continue".
  * What changed is main's QA-439 order. The first "To answer" to-do became the principal's Personal details, which has four questions. So answering one of them correctly stayed on the part, which is the queue's `{"moved":false,"n0":4,"n1":3,…}`. That was the test's assumption failing, not the page.
* **B3 still tests what its line claims, and it is not weaker.**
  * The line requires `moved` (the URL's `part` changes), `n0 > 0` and `n1 < n0`.
  * The to-do now has exactly one question still needed, so the line can only pass if that item has left Still needed (n0 = 1 → n1 = 0) and the wizard went on.
  * A page that does not save leaves n1 = 1, and the line fails. A page that saves but does not move leaves `moved` false, and the line fails.
  * The second B3 line (`:115`) used to check the case's page only when n1 = 0. It now always does, so it is stricter than before.
  * B2 still checks this to-do's part and heading against the family link's "Open".
  * If no one-question to-do existed, `t` would be undefined. The run would then crash into the failing line "the check ran to its end", so it would never pass silently (see N1).
* **The route-access row is right** (`tests/sweep/route-access.ts:188`).
  * Plane `portal` and key `null`: the route is mounted under `<PortalGate>` (`web/src/modules/portal/routes.tsx`, the `cases/:id/questions` entry). The gate is a portal session, not a staff key, and this matches the sibling `/portal/:firmKey/cases/:id` row.
  * `why`: `api/src/portal-questionnaire.ts:50` is the `@Get(":id/questionnaire")` line. Its `@PortalClient` reads "own open cases whose portal is on; any other id is the one 404", and the row's words say the same.
  * Its `sample` uses the sweep's `$CASE`, like the sibling row.
* **Results at 8d2237fd3b:**
  * `check_cp1_portal_q_browser.ts`: **PASS 18/18** (180 s).
  * `check_all_screens_sweep_browser.ts`: 9/10, 160 routes × 5 roles, 795 visits, 0 errors, 0 blank. The two failures from the queue now pass:
    * "every route the router lists has a row in tests/sweep/route-access.ts" passes: `[]`.
    * "every Sample query … runs" passes, so the new row's query ran.
  * The sweep's one FAIL is P1 below. It is not this PR's.

### Findings
**N1, Nit. Bug class: unclear failure message. Location: `tests/check_cp1_portal_q_browser.ts:62-64`.**
* The to-do is chosen with a non-null assertion (`asked.find(…)!`). If the Sample family ever has no one-question to-do, the run reports "crashed: Cannot read properties of undefined (reading 'id')" rather than saying why.
* The list filter matches the item's words (`/^Entries in /`), so the choice depends on that wording.
* Fix: add `ok("Q browser setup: a To answer to-do whose item asks one question", !!t, items.map(i => i.questions))` before the `t.id` use. If the items carry a kind, filter on it rather than on the words.

**P1, Pre-existing. Bug class: a sweep row that depends on run order. Location: `tests/sweep/route-access.ts:143` (`/front-office/bookings/:id`).**
* Its `sample` needs a `fo_booking` row in sample-firm, which only other suites create. Nothing in the sweep's setup or the copy's seed makes one, and the row has no `fallback`.
* So on a fresh copy running only these two suites, the line fails: "an address to open (its Sample row)".
* This PR's diff does not touch that row or bookings. The queue batches passed this line, because there the copy already held a booking.
* Fix (ALL-SCREENS-SWEEP's owner, not this PR): give the row a `fallback` (`/front-office/bookings/${NO_ID}`, as the other `:id` rows have), or create one Sample booking in the sweep's setup.

Reviewer: Approve 8d2237fd3b413a8f64dc7c3ae35a6f9815f939d5

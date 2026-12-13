# AG11-DOCCHASE: code review, round 1

Branch `claude/runtime-ag11-docchase`, head `e3aa70652fbf14782bc89d2a9f17a4b26aa54ec2`, diff `git diff origin/main...e3aa70652f`.
Reviewer: an independent Claude Code reviewer context (did not build this row). Rules: root `REVIEW.md`, and its §9 judgement rules (`product/rules/review-judgement-rules.md`).
Not risky under REVIEW.md §5: no money, permissions, schema, migration or CI files. The new firm setting is a code-registered key, and its definition row is written by `writeSetting`.

**1 Important, 2 Nit, 1 Pre-existing**

## What I ran
* `tests/check_ag11_docchase.ts` at e3aa70652f (main checkout, clean, local Postgres 127.0.0.1:54329). Result: **23/23 passed**. It uses its own scratch database and drops it.
* I did not start the app. This row has no screen (runtime/API only), so the journey test (`.claude/skills/journey-test/SKILL.md`) does not apply. **Journey score: not applicable (no screen).** The two new rows on My account › Automatic messages are covered by the existing PF-20s browser suite (its setup line was changed, see below).

## Done when: each line against its proof
| Done-when line | Check | Fails without the change? |
|---|---|---|
| request day 0 for 3 → chase day 5 listing 3 | C1 pass and fail | yes |
| one uploaded day 8 → day-12 chase lists 2 | C2 pass and fail | yes (the re-read in `chase()`) |
| all received → no further chase | C3 | yes (stops on `nothing missing`, no job left) |
| 4 chases then none | C4 pass and fail (also: the outbox read twice queues one chain) | yes |
| firm cadence 3/2 applies to later requests only | C5. Covers a request read before the change and one read after it, so `cadenceAt`'s audit `from` path is proved. Limits are refused in words. | yes |
| client upload → one acknowledgement + one review task; staff upload none | A1 pass and fail. Uses the real `storeOnLine`. The read is repeated, and staff uploads and never-asked lines are tested. | yes |
| row switched Off sends nothing | O1. Both rows Off; the task is still made. | yes |
| another firm's case → nothing | F1. Covers a job and a receipt carrying firm B's id, and firm B's own chase running in firm B. | yes |

Every Done-when line is proved by a named check that would fail without the change. The PR body still holds `MUTATION_PLACEHOLDER` and `CHECKS_PLACEHOLDER`; they must be filled before the label is added (not a code finding).

## Areas checked, nothing found
* **Firm isolation.** `caseOf` reads `{ id, firmId }`. Every later read hangs off that firm-checked case id. The lines query filters `e.firm_id`. The cadence comes from `readSetting`/`platformFirmSetting`/`auditEvent` with `firmId`. `systemTask` uses `firmScope` and only assigns ACTIVE staff of the firm. The sweep reads `module_event` across firms with no scope and takes each event's own `firm_id`, as `case-deadlines/reminders.ts:144` does. An event with no firm is logged and skipped.
* **Idempotency across restarts.** Job keys never queue twice, even after the job ran (`ports/jobs.ts:13-15`; pg-boss keeps finished rows, `pgboss-jobs.ts:7-8`). Message idempotency keys are `docchase:…:<n>` and `case.document.received:<doc>`. The task `source_key` uses `ON CONFLICT (firm_id, source_key) DO NOTHING`. C4 ("read twice") and A1 (sweep twice) prove it.
* **Second request for the same line.** The `NOT EXISTS … n.seq > e.seq` in `chase.ts:241` lists a line only under its newest `document.requested`. The AG9-REQUEST "asked again" path (`case-checklist.ts:470-474`, `keep`) writes that event, so the newer chase takes the line over.
* **Cadence at request (AG-11-76, the firm may change the cadence).** The setting writes `from` to its audit line even on a first-ever write (the default, `settings.ts:169`). So "the first change after `at`" gives the value in force at `at`. Later changes cannot reach a queued chain, because the chain carries its cadence in the payload.
* **On/off and step mode.** `message()` reads the firm's `auto_recipe` copy and falls back to the registry. "Ask me first" cannot be chosen on the page (`automatic-messages-page.tsx:9`). Stopping the chain on Off matches the engine's `setOn`, which ends running runs (`engine.ts:124`).
* **Raw timestamp compare.** `chase.ts:240` compares against a JS `Date`. adapter-pg sends it as a UTC string with no offset, and the app pool sets `TimeZone=UTC` (`firm-scope.ts:648`), so the compare is correct.
* **PF-20s suite change.** `check_pf20s_automatic_messages_browser.ts:65` now checks only the `fo` module's follow-ups. The check is narrowed to match the new rows' `defaultOn: true`, not weakened.

## Findings

### 1. Important: the file owner is told "A client was reminded" when no reminder went
`api/src/documents/chase.ts:255-258`. **Bug class:** notice not gated on outcome (wrong data).
`notifications.notify(… DOCUMENTS_CHASED …)` runs whatever `messages.send` returned. It still fires when:
* the state is `SUPPRESSED`: the consent gate, and AG18-QUIET's Not started skip once that lands;
* the state is `FAILED` or `BOUNCED`;
* `r.repeated` is true: a retried job, for example one where the commit succeeded but the `jobs.schedule` for the next chase at `:262` threw.

So the file owner reads "A client was reminded about missing documents" (`web/.../notifications/contract.ts:36`) when nothing went, and reads it twice on a retry. The PR body says "The file owner is told each time a reminder goes". The test only proves this with a stub that never suppresses (`tests/check_ag11_docchase.ts:66-74`), so it does not prove the claim.
**Fix:** compute the `sent` value from `:259` first, and call `notify` only when it is true (not repeated, not SUPPRESSED/FAILED/BOUNCED). If the owner should also hear about a suppressed reminder so they can chase by hand, make that a separate kind with its own wording. Add a check: a stub `send` that returns `SUPPRESSED` → no `documents-chased`; and a second `runChase` of the same job (repeated) → no second notice.

### 2. Nit: the re-read lines are not held until the send commits
`api/src/documents/chase.ts:242-254`. **Bug class:** stale read (A622, a value read then acted on after another request may have changed it).
The transaction runs at READ COMMITTED. A client upload that commits between the `checklistLine.findMany` and the chase's commit is still listed in the email that is dispatched just after. The window is milliseconds, and the result is an annoying email, not wrong data.
**Fix:** read the lines with `SELECT … FOR SHARE` (or `FOR UPDATE`) inside the transaction. `storeOnLine`'s `recount` updates the line, so it waits, and the email is true when it is written.

### 3. Nit: the sweep's cursor moves past an event that failed
`api/src/documents/chase.ts:123-124`. **Bug class:** cursor advances past a failure.
A transient error in `onRequested` or `onReceived` is logged, and then `this.seen = e.seq` skips that event until the process restarts. That request is never chased, or that file never acknowledged or tasked, if the restart comes more than 48 hours later. The same pattern is in `case-deadlines/reminders.ts:158-159`, but that sweep also has a re-arm backfill (`:174`); this one has none.
**Fix:** stop the batch at the first failed event (leave `seen` at the previous seq, so the next minute retries it). Or add a nightly re-read from 0, which is safe because every consumer is idempotent.

### 4. Pre-existing: AG9-REQUEST stamps the request with the wall clock, not the clock port
`api/src/case-checklist.ts:462` (`const now = new Date()` in `ask`), and `writeSetting`'s `changedAt: new Date()` (`api/src/platform/settings.ts:174`). **Bug class:** clock not from the port (P-607).
This is why the suite has to walk its FakeClock around the real time (`tests/check_ag11_docchase.ts:62-64, 143-166`). The diff did not cause it. Log it for a later row.

## Questions for the tech lead (left-out work, REVIEW.md §1)
* **Off then On.** A chase whose job fires while the row is Off ends for good (`chase.ts:246`, `more: false`, and the key is used). Switching back On does not resume chases for requests that are still open. This is consistent with the engine's `setOn`, but it is worth one line on AG12-AUTOPAGE, or an X-row if resuming is wanted.
* **Rejected after the chain stopped.** When every line of a request arrived, the chain stops. If one is later rejected without being asked again, nothing chases it. A rejected line asked again does write `document.requested` and starts a new chase.
* The builder's own questions 1-3 (on by default; Timings vs `case.document_chase`; Sample wording) stand. Question 2 matters: the Timings page edits a wait that this chase ignores.
* Review file path: the caller named `screens/AG11-DOCCHASE/review.md`; some reviews live under `product/screens/`.

## Verdict
Changes requested: fix finding 1 with a failing check first. Findings 2 and 3 are optional.

Reviewer: Changes e3aa70652fbf14782bc89d2a9f17a4b26aa54ec2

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

# Round 2 (0d7cae0da56b8388d46e6c7c668958f22c1be125)

Diff only (P-277): `git diff e3aa706..0d7cae0`. Ran `node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_ag11_docchase.ts` from `prototype/studio` (postgres on 54329, app not started): **32/32 passed**. Journey score: not applicable (no screen, as in round 1).

**0 Important, 3 Nit, 0 Pre-existing.**

## Earlier findings
| Finding | Status | Evidence |
|---|---|---|
| Review 1 (Important): notice not gated on send | Fixed | `chase.ts` computes `sent` (not repeated, not SUPPRESSED/FAILED/BOUNCED) before `notify`, which runs only `if (sent && …)`. R1 checks: a SUPPRESSED stub gives 0 sends and 0 notices; the same job run twice gives 1 send and 1 notice (`calls` counts every `notify` call, not the fake's de-duplicated records). |
| Review 2 (Nit): stale read | Fixed | Lines are re-read `FOR SHARE` inside the send's transaction; `storeOnLine`'s `updateMany` on the line waits for the commit. No check proves the race (acceptable for a Nit). |
| Review 3 (Nit): sweep skips a failed event | Fixed | A failed seq goes into `retry` and is read again first on each later sweep, up to `EVENT_RETRIES` (30, Sample), then dropped with `document_chase_event_dropped`; a ZodError is dropped at once. R1 "review N2" check: read twice, queued once. |
| Break I1: draft names | Fixed | `names()` now uses the injected `typeName` (`CaseChecklists.typeName`, the case's pinned release); `documentType` is no longer read. The library query is gone. See Nit 2. |
| Break I2: partial set counted as asked | Fixed | `case-checklist.ts:660` now needs `met`, and for a Requested line at least one `document.requested` for that line. A1 "break I2" check: 0 events, 0 acks, 0 tasks. |
| Break I3: one firm's event stalls all | Fixed | `seen` now always moves on; failures retry on the side. R1 "break I3" check: firm B's request is queued in the same sweep as firm A's failing one, and firm A's is queued once it stops failing. |
| Break n4: per-member acks | Fixed | the `met` guard: an "all of" set writes `document.received` once, on the file that completes it. |
| Break n5: closed-case receipt | Fixed | `onReceived` returns `case closed` when `status !== "OPEN"`; A1 "break n5" check. |
| Break n6: Off/close ends chain | Fixed | Off and closed now return `more: p.n < reminders`. Two O1 "break n6" checks: On again, the day-12 reminder comes; reopened, the day-12 reminder comes. The behaviour now differs from the engine's `setOn` (which ends runs); the row text says so. That is the tech lead's call (round-1 question), not a finding. |

## New findings in the diff

### 1. Nit: FOR SHARE can deadlock with an upload whose file also meets another line of the same request
`api/src/documents/chase.ts:265` with `api/src/case-checklist.ts:647` and `:679` (`recount`). **Bug class:** lock-order deadlock.
The upload locks its own line, then `recount` updates any other line the same file meets. The chase share-locks every line of the request in one statement, in no set order. If the chase gets line B first and the upload holds line A, each waits on the other. Postgres aborts one side: either the chase job retries, or the client's upload fails with a 500. This is rare, because it needs one file to meet two lines of one request at the very moment the chase runs.
**Fix:** take the share lock with `NOWAIT` and, on a lock error, end the job so it retries (or skip this reminder). Or lock only after reading `mine`, in `ORDER BY id`, and have `recount` lock its lines in the same order.

### 2. Nit: the real name source is not exercised
`tests/check_ag11_docchase.ts:89` stubs `typeName` with a map, and `features/case-document-chase.ts:36` wires it in. A wrong wiring (for example the type key, or the library's draft) would still pass. The "no draft name" check (C2 fail, break I1) only shows that the stub is used.
**Fix:** in one check, pass `typeName` from a real `CaseChecklists` (or call `checklists.typeName` for a case whose library has a later DRAFT), and assert the published name.

### 3. Nit: the new "was it asked" count reads `module_event` by `subject_id` with no index
`api/src/case-checklist.ts:660`. **Bug class:** unindexed query on a hot path. It runs on every client upload to a Requested line. The only indexes are `(seq)` and `(firm_id, seq)` (`prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:296-299`), so this scans the firm's whole outbox. The chase's `NOT EXISTS` uses the same shape.
**Fix:** add an index on `(firm_id, type, subject_id)` in a later row, or use `findFirst`/`EXISTS` now so the scan stops at the first match.

## Not code
The PR body still has `CHECKS_PLACEHOLDER` (the mutation line is now filled). Fill it before the label is added.

## Verdict
**Verdict: Approve.** Every round-1 and breaker finding is fixed, with a named check for each Important. No Important is open; the three Nits are optional.

Reviewer: Approve 0d7cae0da56b8388d46e6c7c668958f22c1be125

Round 2 confirm: Approve 54f8e707dc582a2700fcfd752905935a4c37e786 (diff since 0d7cae0 is the PR body and the review files only, no code; CHECKS_PLACEHOLDER and MUTATION_PLACEHOLDER are gone; the Checks section answers the 3 review Nits and the breaker's 3 Nits accurately, each left as a follow-up with a one-line reason).
Round 2 confirm: Approve 68c81acaed867306cff048a7cdbf4742117609d5 (diff since 54f8e70 adds no app code. The new pf19r row for documents/chase.ts (messagePort 2, anySend 2) matches the two this.d.messages.send( calls at chase.ts:230 and :277. check_pf19r_every_sender.ts: 23 passed, 0 failed).
Round 2 confirm: Approve c11aa6f5a29b0fea900bf25894aae2e77e2dae3a (diff since 2d45741: only check_csw3_firm_scope.ts. Putting documents/chase on SETS_FIRM is correct: onReceived and runChase run in withFirm, and onRequested's cadence read does too. caseOf filters firmId, the request query filters firm_id, and the setting, recipe and staff reads use firmScope. The line reads hang off the firm-checked case. Wording Nit, not a finding: the sweep's outbox read is deliberately cross-firm, so 'every query names the firm' is a little broad. The census lines pass locally (72 files, 13 SETS_FIRM); the suite's later HTTP part needs a running app, so I did not run it here).

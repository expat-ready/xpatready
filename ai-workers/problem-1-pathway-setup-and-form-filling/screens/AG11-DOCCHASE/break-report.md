# AG11-DOCCHASE: break report

Branch `claude/runtime-ag11-docchase`. Asked to attack e3aa70652f. While I worked, the branch moved to **260fca5a08** ("review round 1": I1, N1, N2). Every attack below ran against 260fca5a08. The code that findings 1-4 hit is the same at e3aa70652f, so they apply to both commits. Finding 5 exists only at 260fca5a08.
Breaker: an independent Claude Code context that did not build this row. No screen, so there are no browser, keyboard or zoom checks.
How I ran it: tsx scripts copied from `tests/check_ag11_docchase.ts` (FakeClock, fakeJobs, stub MessagePort, the real `storeOnLine`), each on its own scratch database `xr_studio_brk_ag11_<pid>` on 127.0.0.1:54329, dropped at the end. I did not start the app. No repository file was changed except this one.
Line numbers are at 260fca5a08 and refer to `prototype/studio/`.

**3 Important, 3 Nit, 0 Pre-existing.** Verdict: **changes requested.**

## Findings

### 1. Important: a chase can show a client an unpublished draft name, and the names can differ from the client's checklist
`api/src/documents/chase.ts:175-180` (`names()`). It names a line by the live document-type library: the newest PUBLISHED version, or else the newest version of any status (DRAFT, SUPERSEDED, RETIRED).
* **Did:** gave type `visa_old` a v1 SUPERSEDED "Previous visa" and a v2 DRAFT "WIP do not show - SME to confirm if still needed". Then opened a case with that line, requested it, swept and walked to day 5.1.
* **Expected:** the name the client's checklist shows, i.e. the case's pinned release (`case-checklist.ts:268` `typeName` from `snapshotOf(c).document_types`; `CaseChecklists.typeName`, `case-checklist.ts:204`, already does this for the re-upload email).
* **Actual:** the email body reads `- WIP do not show - SME to confirm if still needed (due 2026-12-27)`. The acknowledgement and the "Review …" task title use the same `names()`.
* **Also:** when a type is renamed and republished after a case started, the client is chased under a name that is not on their own checklist. These are internal authoring words reaching a client.
* **Dup:** `typeName` exists already.

### 2. Important: a document no one asked for gets "Document received" and a review task (set lines)
`api/src/case-checklist.ts:646` and `:657`. An upload that leaves an "all of" set unmet moves the line to **Requested** itself (`state: met ? "received" : "requested"`). The hook reads `row.state === "requested"` as "staff asked".
* **Did:** a line on Not requested, with an all-of set {bank, police}. The client's own link (`person:<subject>`) uploaded "bank", then "police". There was no `document.requested` event.
* **Expected:** no event, no acknowledgement, no task. This is the row's Done when ("a client upload *against a request*") and the suite's own A1 fail case ("a line never asked … no event").
* **Actual:** after "bank" the line is `requested`. "police" writes `document.received`, which produced 1 acknowledgement and 1 task "Review Passport (test)", with `requestedEvents: 0`.

### 3. Nit: one asked set line gives one acknowledgement and one review task per member file
* **Did:** requested a line with an all-of set of 2, then the client uploaded both members.
* **Actual:** 2 acknowledgements, and 2 identical "Review Passport (test)" tasks for one line. The first task arrives while the line is still Requested (incomplete set), and `accept` refuses it from that state.
* **Expected:** one review task when the line reaches Received. Or keep one per file, but name the member and not the line.
* Same place as finding 2. `sourceKey` is per document (`chase.ts:209`), not per line.

### 4. Nit: a receipt on a closed case still sends the acknowledgement and makes a task
`api/src/documents/chase.ts:199-213`. `onReceived` never reads `c.status`, but the chase stops on `status !== "OPEN"` (`:241`).
* **Did:** a requested line on a case set to CLOSED (CLOSED_BY_STAFF), then `onReceived` for it.
* **Actual:** `{ acknowledged: true, task: true }`.
* **Note:** I found no guard in the upload doors that refuses a closed case, so this is reachable as far as I can see.

### 5. Important (260fca5a08 only, from review fix N2): one firm's bad event stops every firm's acknowledgements, tasks and chases
`api/src/documents/chase.ts:127`. Any error that is not a ZodError now `return`s before `seen` moves. A failure that happens every time (a poison event) is retried every minute, forever, and every event after it waits behind it, for every firm.
* **Did:** wrote firm A's `case.document_chase` row as `{"firstDays":0,…}`, a value outside the schema; `readSetting` then throws a plain Error (`settings.ts:91`). Then made a request in firm A and a request in **firm B**, and swept 5 times.
* **Actual:** `document_chase_consume_failed` on seq 8, five times. `{"firmA_bad_queued":false,"firmB_queued_after":false}`: firm B's chase is never queued, and no later receipt in any firm is acknowledged or gets a task.
* **Expected:** firm A's bad row affects only firm A's event.
* **Fix direction (not applied):** count attempts per event and pass after N. Or keep the cursor per firm. Or record the failed seq and carry on.

### 6. Nit (also a question in the review): a chase that ends while Off, or while the case is closed, never resumes
`chase.ts:241`, `:254` (`more: false`), and the job key is spent.
* **Did:** Off at the first chase, then On, then walked 30 days → 0 chases, 0 waiting. Closed at the first chase, reopened, walked 30 days → 0 chases, 0 waiting.
* Both requests still had 3 lines Requested.
* Closing and reopening is not covered by the review's Off/On question.

## Already raised by others (not counted)
* The owner was told "A client was reminded" on SUPPRESSED, FAILED or repeated sends (e3aa70652f): fixed in 260fca5a08 (review I1). Re-run: SUPPRESSED gave 0 notices, a retry gave 1 send and 1 notice.
* The Timings page edits a wait that the chase ignores, and no route writes `case.document_chase`: the builder's question 2.

## What held
* **Cross-firm:** `onReceived` and `runChase` with another firm's id did nothing (F1, re-read). The payload `caseId` and `subjectId` must belong together: the line is read by `{id, caseId, subjectId}`, the address by `{caseId, subjectId}`, and the chase's lines by the event's firm, case and person. Job keys carry a uuid. Each sweep event uses its own `firm_id`.
* **Outbox ordering:** I tried to make an upload transaction commit after a later event had been swept. It cannot happen: the `module_event_next_seq` trigger takes an advisory lock, so the second writer waited (my held transaction timed out).
* **Duplicates:**
  * Reading the outbox twice gives one chain.
  * The same job run twice gives 1 send.
  * Task `source_key` is `ON CONFLICT DO NOTHING`.
  * Two uploads on one line are stopped by the line's version lock.
  * A line asked twice belongs only to the newer request (`NOT EXISTS … n.seq > e.seq`).
* **Cadence:**
  * Changing it twice after the request and before arming (5/7/4 → 2/2/2 → 9/9/9) still armed **5/7/4**.
  * Values out of range are refused by zod in words.
  * The chain carries its cadence in the job payload.
* **Who counts as the client:** staff never hold the `answer` duty (`identity/keys.ts:42-49`). The staff door passes the staff actor's id, and the client-link door only reaches the link's own line. So a staff upload is never counted as the client's.
* **Message content:** only the line's name, its due date, and the firm's or the registry's wording. No other person's names and no internal state words (apart from finding 1).

## Re-check (0d7cae0da56b8388d46e6c7c668958f22c1be125)
Diff-only, `git diff 260fca5..0d7cae0`. Suite: `tsx tests/check_ag11_docchase.ts` on 54329 → **32/32 passed**. Not on port 4400.
* **1 (draft names) fixed.** `names()` now calls the injected `typeName` (`chase.ts:188-194`), wired to `CaseChecklists.typeName` (pinned release, `features/case-document-chase.ts:35-36`); the live-library read is gone. Gap: the test injects a fake `PINNED` map (`check_ag11_docchase.ts:89`), so "no draft name" (`:143`) cannot fail; the real wiring has no test here.
* **2 (partial set counted as asked) fixed** for the case reported: `met &&` plus a `document.requested` count for the line (`case-checklist.ts:660`); test `:209-215` (line set to Requested by SQL, `set: null`).
* **3 (per-member acks) fixed in code** (`met` gate). No test runs a real set (`upload()` passes `set: null`, `:186`).
* **4 (closed-case receipt) fixed:** `chase.ts:218`; test `:216-220`.
* **5 (one bad event stalls all) fixed:** retry map, `seen` moves on (`chase.ts:123-145`); test `:270-281` (another firm's request queued in the same sweep). The drop after `EVENT_RETRIES` (30) and a ZodError on a retried event are not tested.
* **6 (Off or closed ends the chase) fixed:** `more` is kept (`chase.ts:257`, `:270`); tests `:229-245`.

### Attacks on the fixes
* **New, Nit: a set line asked again after Rejected can lose its receipt.** A line Received from a client's upload that nobody asked for, then Rejected (reject writes no `document.requested`; the only writer is `case-checklist.ts:474`). The client uploads member 1 of an all-of set: `met` is false, so no event is written and the line moves to Requested. Member 2: the state is Requested, the request count is 0, so no event. Result: no acknowledgement and no review task for a file staff asked for again. Before the fix, member 1 wrote one. Found by reading `:646`/`:660`; not run.
* **Nit:** the guard counts *any* `document.requested` the line ever had, so a request that was later withdrawn still counts as asked.
* **Nit (cost):** `typeName` runs once per line, and each call does `reachByLink` plus a snapshot on `this.db`, outside the open chase transaction. So a 20-line chase holds one connection and does 20 case reads on another. A 404 from `reachByLink` would fail the whole job.
* **Held:** the retry list (`again`) and new events (`fresh`) never overlap (seq ≤ `seen` vs > `seen`). A retried request keeps its first job key (`requestedAt`), so it still makes one chain. A closed case's kept chain ends at `reminders`. An Off row still makes the review task.

**Verdict on 0d7cae0da56b8388d46e6c7c668958f22c1be125: approved with nits.** All 3 Important findings are fixed; the new finding is a Nit.

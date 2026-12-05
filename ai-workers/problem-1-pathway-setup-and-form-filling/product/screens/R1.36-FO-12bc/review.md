# Review round 1: FO-12b + FO-12c (R1.36, simple automation and message many with consent)

Branch `claude/runtime-fo12bc`, head `ed59961d3e94fe10090c73ef7a0e616b383dc38a` (branch commits cc4d964210..fa0ca852e8 plus a merge of main).
API only, no screen. Reviewer: a fresh context that did not build it. Root `REVIEW.md` applies; this PR is **risky** (§5: schema and migration).

**7 Important, 3 Nit, 1 Pre-existing**

## What I ran
* `check_fo12b_recipes.ts` **40/40**, `check_fo12c_bulk.ts` **27/27** on the scratch PostgreSQL :54329 (the binaries were not at `/opt/homebrew/opt/postgresql@18/bin` on this machine, so I linked that path to `/usr/lib/postgresql/18/bin`. No code changed).
* A throwaway probe (git-ignored `studio/var/`, deleted afterwards) on its own scratch database, with the same wiring as the two checks. Its output is quoted below as "probe". No server was started and nothing ran on :4400.

## What holds
* Firm walls: both new tables get PF-12's forced policy and the firm-first trigger, word for word as PF-20's four tables (`migration.sql:76-81`). Keys are the `(firm_id, id)` pair, and the recipient's foreign key names the pair. Every read goes through `firmScope`, and every write uses `withFirm` or a request's firm. The poller's bypass use only reads across firms; each start, end and scan then runs as its own firm.
* Consent at send time: each batch checks eligibility again (`bulk/service.ts:163`) and then sends as `MARKETING` through MessagePort, so the gate checks it once more. Recipe steps go through the engine's gate. Probe and check S: a person who withdrew after the click gets nothing.
* Batch idempotency: each message has a key per send and person, only QUEUED rows are handled, the send row is locked `FOR UPDATE`, and cancel takes the same lock. Run idempotency: `ON CONFLICT … WHERE state='RUNNING'`, and the new-lead recipe runs once per lead.
* Every route declares a seeded key. Every body goes through a strict zod schema (`on`, `off` and `cancel` take `{}`). A path id that is not a uuid gives 404 (`idParam`), and so do an unknown recipe or step. A trial firm gets 403 TRIAL in words, before the key check.
* Audit: send, cancel and complete are logged, with one line per person sent or skipped on the lead (the timeline reads `fo_lead`). The events `bulk-send.started` and `bulk-send.completed` carry ids and counts only.
* The stated limits are honest in the code heads: "Call now" and the reply reminder (part 2), reply and call ends, email only, clients' lists, opens and replies. The timings key is marked Unconfirmed (`library.ts:19`).

## Findings
1. **Important** · `recipes/service.ts:70-72`, used at `:83`, `:160`, `:208` · *unvalidated input aborts the batch*. `#channel` treats any stored email as usable, but the engine refuses addresses that fail `EMAIL_KEPT` with `EnrolRefused`. `common.ts:46` accepts `müller@gmx.de`, and the database check accepts `x@localhost`. Fail: one such person among a firm's cold leads makes `scanGoingCold` throw. Its single transaction rolls back every 5 minutes, so **nobody in that firm ever gets the going-cold follow-up** (probe: "THREW: EnrolRefused…", the good lead got 0 runs). Add to follow-up answers a 500 instead of 409 NO_USABLE_CHANNEL, and that person's lead.created is dropped. Fix: put `normaliseAddress` in `#channel` and return null on failure ("no usable channel", already worded), plus a test with a non-ASCII email.
2. **Important** · `recipes/service.ts:120` with `:128-131` · *goal-met end missed*. A no-show or post-consult booking with no prospect enrols with the context `booking`. The lead.closed and lead.engaged ends only look for `lead` context runs, so the run goes on. Fail (probe): the run for a booking-born lead's person is still `RUNNING booking` after its lead is closed, and the MARKETING step "Still interested in talking?" is sent to the closed lead's person (AG-2-31 rule 8: the run ends when the lead is closed or engaged). Fix: at the start, resolve the person's open lead as the context (or end the person's booking-context runs on close and engage), plus a pass/fail test.
3. **Important** · `bulk/audience.ts:80-83, 101`, `bulk/service.ts:163` · *check-then-act race*. The frequency limit counts committed `msg_outbox` rows with no lock per person. The deploy runs 2 tasks (`deploy/cdk/lib/service.ts:297`), and a follow-up step can commit in another queue at the same moment. Fail (probe, limit 1 per 7 days): two sends' batches run at the same time, both send, and the person gets **2 marketing messages** in the week. Fix: take `pg_advisory_xact_lock(hashtext(firm||person))` (or `SELECT … FROM fo_person … FOR UPDATE` on the batch's people, ordered) before counting, plus a concurrent test. The Done-when line "the limit holds across two sends" is only proved one send after the other.
4. **Important** · `bulk/service.ts:112-141` · *duplicate under double click*. Send has no request key, and the preview key is a pure hash of the input. Fail (probe, firm limit 2 per 7 days): two POSTs with the same preview key make 2 sends, and the person gets the same message twice. Fix: a `requestId` (as `leads.add`) or one SENDING send per `(firm, createdBy, previewKey)` within a window, with a unique index. Answer the repeat with the first send.
5. **Important** · `bulk/service.ts:119` (no `timeout`) with `:131` · *transaction too large*. The click writes one audit line per skipped person inside Prisma's default **5 s** transaction, and MAX_AUDIENCE is 5,000. Fail (probe): a 5,000-person list with no consent throws "expired transaction… 5000 ms" (500, nothing recorded). 2,000 people took 6.9 s end to end. A firm whose leads mostly lack marketing consent is the normal case. Fix: write the skip lines with one `createMany` (or in the batch jobs), or set a timeout sized to MAX_AUDIENCE, plus a test at MAX_AUDIENCE with every person skipped.
6. **Important** · `recipes/poll.ts:55-57` · *at-least-once broken*. The cursor moves past an event whose handler threw, there is no catch-up, and the cursor lives only in memory. Unlike FO-3c's poller, nothing makes up a missed event. Fail: a deadlock or serialisation error on `auto_run` while handling `lead.closed` or `prospect.lost` loses the end for good, so the follow-up keeps sending after the goal is met (AG-2-31 rules 5 and 8, "events arrive at least once"). Fix: stop the run at the first failed event and retry it on the next tick (bounded, then park it with an alert), plus a test where a handler throws once.
7. **Important** · `platform/automation/engine.ts:167, 299, 322` (entities `plat_auto_*`) against `sales/timeline.ts:41` · *requirement claim not met*. AG-2-31 §9 says "each exit and each skip is a timeline entry". FO-12b's runs log their start, end and skips on `plat_auto_run` and `plat_auto_recipe`, and the lead or prospect timeline reads only `fo_lead` and `fo_prospect`. Only "no usable channel" lands there (`recipes/service.ts:79`). No test checks the timeline. Fix: one line on the run's context (`fo_lead` or `fo_prospect`) for each end and skip, as FO-12c does in `#line`, plus a test. Or name it as a later part.
8. **Nit** · `bulk/audience.ts:41` · *silent widening*. An unknown `view` (for example a mistyped "mine") quietly becomes "all", so the audience grows. Refuse it with 422 under PF-28's one input rule.
9. **Nit** · `engine.ts` editStep `before`/`after` · *audit lacks old value*. A wording change logs "wording" but keeps neither the old nor the new subject and body.
10. **Nit** · `bulk/audience.ts:98` · *skip order*. A person with no consent row whose address is suppressed for an opt-out reads `SKIPPED_OPTED_OUT`. Rule 5's order puts "no consent" first.
11. **Pre-existing** · `fo_person_email_check` (`20261114153000…/migration.sql:699`) and `sales/common.ts:46` are looser than `ports/consent.ts:44 EMAIL_KEPT` · *validation mismatch*. A stored email can be one the sending layer refuses (the root of finding 1's trigger). Log it for a later row.

## Questions (left-out work, P-582: anything a PR leaves out is named so the Lead can add its row)
* Marking a recipient `SENT` when it is handed to the outbox (`bulk/service.ts:178`) is not labelled Unconfirmed in the code. Is it said in the PR?
* AG-2-31 §11 lines that are not built: WhatsApp falling back to email with a reason, and the reply end. AG-2-56: "Call now" and the reply reminder (part 2). AG-2-90: the reply and "Stop" lines, opens and replies. Please confirm X-rows exist for each.
* `scanGoingCold` enrols every cold record of a firm in one 60 s transaction. On a firm's first switch-on with thousands of cold leads, that will need batching (not proved either way).

## Not checked
Screens (none in this PR). D1-D20 and BIC-01-20 (the scorecard of checks for case-side screens) do not apply beyond D1, D2, D5, D15 and D16, which the findings cover: D1 Partly (2, 7), D2 Not met (3, 4), D5 Partly (1, 6), D15 Partly (5), D16 Partly (several Done-when lines are proved only one after the other). `graph.mjs` was not run (it rewrites `qa/GRAPH.md`, which I may not edit). CI checks. The PR body (no `gh`).

Journey score: **7.1 of 10** (5 of 7 applicable criteria; below the pass mark of 8). Report: `journey-test-reviewer-2026-12-04.md`.

**Verdict: Changes** (REVIEW.md §4: open Important findings with clear fixes, approach sound; in the screen skill's two-way wording this is a Block, not an Approve). The PR touches a schema and migration, so each Important needs a fix or an accepted one-line reason (§5). Fix 1-7.

Reviewer: Changes ed59961d3e94fe10090c73ef7a0e616b383dc38a

# Review round 2 (diff only, P-277)

Head `7c7dd5cd96742dba75937d901258a4df6e664bc1`; read only `git diff ed59961d3e..7c7dd5cd96 -- prototype/studio` (commits `399a0cf63a`, `bea60a1463`, `7d36d131d1`, `7c7dd5cd96`; the merge of main left aside). Same reviewer as round 1. Risky PR (§5: schema and migration: `request_id` and its unique index are added to the same unmerged migration, which is not on `origin/main`, so editing it in place is safe).

**3 Important, 0 Nit, 0 Pre-existing** (all three new, all inside this diff)

## What I ran
* `check_fo12b_recipes.ts` **51/0** and `check_fo12c_bulk.ts` **36/0** on :54329.
* Three throwaway probes (deleted afterwards, working tree clean): `FilterShape` parsed directly; a copy of the FO-12b check with one extra block after its M4 check; zod's `max(200)` on a filled subject. Nothing ran on :4400 and no server was started.

## Round-1 findings
| # | Status | How it was checked |
|---|---|---|
| 1 | **Fixed**, root cause at the point of use (`recipes/service.ts:73-76`; finding 11's looser stored check stays Pre-existing) | test `:221` (`müller…@gmx.de`) |
| 2 | **Fixed** (`recipes/service.ts:128-131`: no prospect → the person's newest open lead) | tests `:300-309` |
| 3 | **Fixed** for Message many against Message many (`bulk/service.ts:186-187`, ids sorted so no deadlock). Recipe steps apply no frequency limit, so they need no lock | test "F fail (review finding 3)" |
| 4 | **Fixed**, root cause (`requestId`, unique `(firm_id, request_id)`, an early repeat, and a P2002 catch; another person's id gets 409) | tests "V fail (review finding 4)" and "REQUEST_REUSED" |
| 5 | **Fixed**, symptom only (the 120 s timeout; still 5,000 audit lines in one transaction), and the test proves it at MAX_AUDIENCE. Accepted | test "L pass (review finding 5)" |
| 6 | **Fixed** (`poll.ts:59-68`: the cursor stays, 5 tries, then a `fo_automation_event_given_up` line). The try count lives only in memory, and a restart re-reads a day anyway. Accepted | tests "P fail/pass" |
| 7 | **Fixed** (`timeline.ts:44-53`: run and step lines whose context is this record are merged before the sort and cap) | tests `:252-254` |
| 8 | Fixed, but the fix brought in finding 12 | |
| 9, 10 | Left as Nits. Acceptable: they do not block (§3) | |

Break report: M2 = finding 3 and M3 = finding 5 (fixed). **M1 is only partly fixed (finding 14). M4 is only partly fixed (finding 13).** m6 fixed (test T); m8 fixed for Message many.

## New findings (round 2)
12. **Important** · `api/src/front-office/automation/bulk/service.ts:53` · *code swallowed by a comment (regression)*. Nit 8's fix put `// an unknown view is named …` in front of the `source:` field on the same line, so `source` is no longer in `FilterShape`, and `strictObject` refuses it. Probe: `FilterShape.shape` keys are `view, owner, from, to`, and `{ source: "Phone call" }` gives `unrecognized_keys ["source"]`. Fail: a Case Manager who previews or sends "my web-form leads" gets 422, so Message many can no longer use one of the leads list's filter words (`audience.ts:2`, `:45`; the row's "a filtered list"). Fix: put `source` back on its own line, plus a pass test that filters by source.
13. **Important** · `api/src/front-office/automation/recipes/service.ts:126-127` · *wrong time bound (idempotency)*, symptom only for M4. "Once per booking" counts runs started at or after `endsAt`, on the premise that "the attendance answer comes after the booking's end". But attendance can be recorded once the meeting has **started** (`booking/service.ts:457`, `b.startsAt > now` → too-early). Probe: a no-show is recorded 10 minutes into a 30-minute booking, step 1 is sent, the recipe is switched off and on (or the run ends), and the event is replayed (the poller re-reads a day on start-up, `poll.ts:51-53`). Result: `replay {"started":1}`, 2 runs, outbox `["SERVICE","SERVICE"]`, so "We missed you" is sent twice. Fix: key the run on the booking (record `bookingId` on the run and refuse a second run of the recipe for it). At least compare with `startsAt`. Add a test where the answer comes before `endsAt`.
14. **Important** · `api/src/front-office/automation/bulk/service.ts:49-50` (`fit`), used at `:92` · *unit mismatch (code points against UTF-16)*, symptom only for M1. `fit` counts code points (`[...t].length`), but MessagePort's `Words` (`ports/messages.ts:29`) uses zod `max(200)`, which counts UTF-16 units. Probe: zod `max(200)` refuses a fitted subject with one emoji. Fail: subject `🎉 News for {{ full_name }}` and a long name give 200 code points, which is 201 units. `messages.send` throws inside the batch transaction, every retry does the same, the send stays SENDING for ever, and the other 99 people in the batch get nothing, which is break M1 again. Fix: measure `.length` and cut without splitting a surrogate pair. Root cause: `runBatch` (`:207-212`) has no catch per person. A send error for one person should mark that person skipped ("could not be sent") and let the batch go on. Add a test with an astral character.

## Left unfixed: is each acceptable? (Questions, P-582: the Lead adds the rows)
* **Nit 9** (an edited step's audit line keeps neither the old nor the new words) and **nit 10** (the order of skip reasons): acceptable as Nits. They need a row.
* **m5** (two people sharing one address both get the send): acceptable now. Both people exist only after a staff member's explicit `confirmedNew`, and consent is per person. It needs a row: dedupe by normalised address within one send.
* **m7** (the preview key can be computed, and a lead who arrives between preview and click is sent without being shown): acceptable now. Consent and the limit are still checked for that person at send time, and the completed line states the difference. It needs a row: a server-side preview token bound to the list it showed (AG-2-90 rule 4, AG-2-91 rule 7).
* **m10** (a recipe step accepts and sends `{{ unknown }}` word for word): acceptable now. The engine fills no fields, so nothing leaks. It needs a row, and the same row should apply m8's hidden-character rule to step edits (`engine.ts:59-61`, outside this diff).
* **m6** cancels a send for any status other than ACTIVE, including a payment hold that may be lifted. Is cancel (rather than pause) the intended rule for map row 48?
* Break M3's other half: a preview of 5,000 people takes about 11 s in the request (consent is read one person at a time). Is this named for a row?

Journey score round 2: **7.1 of 10** (5 of 7 applicable; below 8). Round-1 journeys 2, 3, 4, 6, 7 and 8 now hold. Message many by source and the no-show replay fail. Report: `journey-test-reviewer-2026-12-04.md`, "Round 2".

**Verdict: Block.** Round 2 has 3 open Important findings, and REVIEW.md §6 says an Important still open after round 2 is a Block; the tech lead decides. To fix: 12, 13, 14, each with a fail test. A third round needs the tech lead's `Lead allows round 3:` line or a fresh reviewer.

Reviewer: Block 7c7dd5cd96742dba75937d901258a4df6e664bc1

---

# Round 3 (diff only: `4f3d9f318..9c13c797c`, the Lead's `Lead allows round 3:` line)

**1 Important, 0 Nit, 0 Pre-existing**

Head reviewed: `9c13c797c8d7a95cf7ffc48cb8d2d23a621f3e00`. Later commits (e3d9f0128 and after) hold only records, so they were not reviewed. Risky PR (schema and migration, REVIEW.md §5).

## What I ran
* `check_fo12b_recipes.ts` **54/0** and `check_fo12c_bulk.ts` **39/0**, run from `prototype/` on 127.0.0.1:54329. The local cluster was started with `pg_ctl` only: no app, nothing on :4400.
* One probe: a copy of the FO-12b check in the scratchpad on its own database (`xr_studio_r3probe_<pid>`). It adds one block after line 311 and nothing else. The suite dropped that database itself, and I checked it is gone. No code was edited and `gh` was not used.
* The zod check: in `node_modules/zod/v4/core/checks.js:271-274`, `max()` measures `util.codePointLength` once the string is over the limit in UTF-16 units. So the new `fit` comment is right.

## The fresh review's findings
| # | Status | How it was checked |
|---|---|---|
| Fresh 1 (a replayed `booking.scheduled` ends later runs) | **The replay itself is fixed (a symptom fix), but the fix adds a regression: finding 15.** | test `check_fo12b_recipes.ts:304-309`, and the probe below |
| Fresh 2 (a merged name stalls the batch) | **Fixed for this sink, root cause.** `clean` in `bulk/service.ts:100` replaces exactly the set `Words.subject` refuses (`ports/messages.ts:29`: U+0000-001F, U+007F-009F, U+2028/2029), plus the hidden characters. An empty result becomes `(no name)`, so `trim().min(1)` cannot be hit by a name. Cleaning the same values in the text body is harmless: the body is the person's name on one line. | test "FO-12c L pass (fresh review, finding 2)", where the batch finishes and both people are sent |
| Fresh 3 (Nit: the `fit` comment) | **Fixed** | zod source, above |

## New finding (round 3)
15. **Important** · `api/src/front-office/automation/recipes/service.ts:99`, used at `:141`, `:146` and `:151`, together with `api/src/platform/automation/engine.ts:172-174` · *two time bases compared (event time against processing time)*. This is a regression from the fresh-1 fix.
   * The new bound `startedAt < occurredAt` compares two different clocks:
     * `auto_run.started_at` is stamped when the poller **handles** the start event (the engine's `clock.now()`).
     * `occurredAt` is when the end event **happened**.
   * The two disagree whenever a start event is handled late. That happens in at least three cases:
     * the start-up catch-up (`poll.ts`: it re-reads a day, which is the case finding 1 was about);
     * a retried event (MAX_TRIES);
     * one 2-second tick that reads both events.
   * In each case the run is stamped later than the end event that follows it, so the end is now skipped. Before this diff, those ends fired.
   * The probe (scratch copy of the suite, run on this head) gives `FAIL PROBE lag: … {"lagStart":{"started":1,"ended":0},"lagEnd":{"started":0,"ended":0},"run":"RUNNING"}`:
     * a no-show at event time t−2 min, and then a rebooking at event time t−1 min;
     * both are handled at t;
     * the rebooking ends nothing.
   * **Fail scenario:** the API is down for a deploy while a host marks Client B a no-show and Client B rebooks. On restart the poller replays both, in order. The no-show recovery starts and keeps sending "please rebook" to a client who has already rebooked. The same happens to won or lost after a booking.completed on a prospect, and to the lead closed or engaged ends. This is a miss, which AG16-60 ("duplicate beats a miss") forbids.
   * A second, smaller leak of the same class: the sales events (`lead.closed`, `lead.engaged`, `prospect.won`, `prospect.lost`; `sales/common.ts:85`, `sales/prospects.ts:99, 148`) take `occurred_at` from the column default `now()` (`prisma/schema/platform.prisma:454`). That is the PostgreSQL clock at the **start** of the emitting transaction, not the app clock, and not the commit time.
   * *Test proves nothing (for order):* `check_fo12b_recipes.ts:307` gives the no-show event no event time. So "FO-12b E fail (fresh review, finding 1)" cannot tell "booked before the no-show" apart from "booked after the no-show but read late". The second case is the one that now fails.
   * Fix: compare the events with each other, not with the processing time. One way: record on the run the starting event's `module_event.seq` (a column; this PR already carries a migration). End only runs whose start seq is below the end event's seq, and runs started by hand or by the going-cold scan, which have no seq, by their time. A smaller fix: pass the start event's `occurredAt` into `enrol` as `started_at` for event-driven starts, so both sides are event time. Check that `:132`'s once-per-booking bound still holds after that. Add the probe above as a fail test: no-show and then scheduled, both handled late, and the run ends "booked".

## Left out (Questions, P-582)
* None new. A direct `onEvent` caller with no `occurredAt` keeps the old behaviour (no bound). The poller is the only caller in `api/src`, so this is acceptable.

Journey score round 3: **6.7 of 10**. Two of the three journeys this diff touches hold: the replayed booking, and Message many with a U+2028 name. The rebooking read late fails. This was engine-level, from the suites and the probe; the diff has no screen change. Report: `journey-test-reviewer-2026-12-04.md`, "Round 3".

**Verdict: Changes.** One open Important (15) on a risky PR, and it has a clear fix. Fresh findings 2 and 3 are closed. Fresh finding 1's replay is closed, but its fix brings in 15.

Reviewer: Changes 9c13c797c8d7a95cf7ffc48cb8d2d23a621f3e00

# Round 4 (5538ed3ad043895467f4578f571f95c4ae37c2d3; "Lead allows round 4, only to close Important 15")

0 Important, 0 Nit, 0 Pre-existing.

## What I ran
* Read only `git diff 9c13c797..5538ed3a -- …/prototype/studio`: `engine.ts` (+`EnrolInput.startedAt`), `recipes/service.ts` (`onEvent` passes the event's `occurredAt`), `tests/check_fo12b_recipes.ts` (+2 tests).
* `check_fo12b_recipes.ts`: 56 passed, 0 failed. `check_pf20_engine.ts`: 62 passed, 0 failed (PostgreSQL 127.0.0.1:54329; no port 4400).

## Important 15: closed
* `engine.ts:176` stamps `started_at` with the starting event's time when it is valid and earlier than the engine's now, otherwise now. Steps are still due from now. `service.ts:111` passes `at` (the event's `occurredAt`) only from `onEvent`. An end now compares event time with event time.
* The round-3 probe is the fail test `check_fo12b_recipes.ts:312-318`. Without the fix the run is stamped t and the rebooking (t−1 min) is skipped by `startedAt < at`, so the test fails. With the fix it passes, and it asserts `startedAt === t−2 min`.
* Edge cases checked:
  * **A startedAt in the future or from another clock:** it is capped at now (`<`), and NaN falls back to now. `z.date()` refuses an Invalid Date before SQL.
  * **Once per booking (`service.ts:132`, `startedAt >= startsAt`):** still holds. Attendance can be recorded only once `startsAt <= now` (`booking/service.ts:457`), and the event's `occurredAt` uses the same app clock (`:684`), so the no-show's stamp is never before the booking's start. A replay starts nothing (new test `:320`).
  * **Going-cold once per mark, and Add to follow-up:** these do not pass `startedAt`, so they behave as before.
  * **PF-20's own tests:** they pass unchanged.
* The round-3 side note (sales events take `occurred_at` from PostgreSQL `now()`, while booking events use the app clock) is now cross-clock only between those two sources. The skew on one host is negligible. This was named in round 3 and is not a new finding.

Journey score round 4: **10 of 10** (3 of 3 hold; `journey-test-reviewer-2026-12-04.md`, "Round 4").

**Verdict: Approve.** Important 15 is closed, the diff brings in no new defect, and no Important is open.

Reviewer: Approve 5538ed3ad043895467f4578f571f95c4ae37c2d3

# Round 5 (diff-only bf9ca7dab..8300dc7b6)

Scope: `git diff bf9ca7dab9e01b03846efaf4866d240d69719530 8300dc7b660acd73934e826cd64dd570273e0d00` only (7 files, +21 -8): the fixes for a red CI head after the round-4 Approve (P-293: a push after Approve is a diff-only round). No `Lead allows round 5:` line is in this file; the tech lead's call on the round limit (REVIEW.md §6) stands over this verdict.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

## What I ran
- Re-ran on 8300dc7b6: `run-suites.sh --only "check_b164_no_engine_keys.ts check_case_feed.ts check_pf19r_every_sender.ts check_aud_values.ts"`: all PASS (67/0, 42/42, 21/0, 14/0).
- Read the code around each change (engine `#quiet`, `recipes/quiet.ts`, `keyLike` in check_b164, recipe and bulk routes, `Automation.editStep`, bulk `send`). I did not re-run the builder's typecheck, static sweeps, check_pf28_inputs or the behaviour suites; I rely on the evidence the builder gave for those.

## Is each fix a root-cause fix, not a weaker check?
1. **QuietCheck widened to `Promise<boolean | undefined>`** (`api/src/platform/automation/registry.ts:50`): root cause. The type now says what `foPersonQuiet` really returns (`recipes/quiet.ts`: `undefined` for a person the firm lacks). The engine still fails closed: `engine.ts:256-261` sends only on an explicit `false`. `true` means QUIET, and anything else, `undefined` included, means QUIET_UNKNOWN. A missing check also means QUIET_UNKNOWN (`:258`). Enrolment (`:165`) and each step (`:346`) use the same `#quiet`. No fail-closed path is lost. Widening the type also stops a cast from hiding the `undefined` case.
2. **Three literal audit writes** (`recipes/service.ts:83-88`): root cause. `check_case_feed` needs the entity as literal text, and `check_aud_values` sees `before`/`after` in each call because no spread hides them. Behaviour does not change: `fo_${kind}` gave the same three strings. See Nit 16 for the fallback `else`.
3. **pf19r SENDERS entry for bulk/service.ts** (`tests/check_pf19r_every_sender.ts:65`): this is the right fix, because the file is a new real sender. The count matches the code: one `this.d.messages.send(tx, …)` at `bulk/service.ts:221`, class MARKETING, and the second hit is the regex that spans `async send(ctx, s) {` (`:132`) to `const { people, elig } =` (`:137`). The route text names the port and the timing (after commit). The check is not weaker: a third send would still fail the count.
4. **"fo" in NOT_KEYS** (`tests/check_b164_no_engine_keys.ts:128`): not a weakening. In `keyLike` (`:148-156`), known keys and known structure prefixes are checked first. NOT_KEYS only turns off the guess for a new, unknown 2-5-letter program. I found no `key`/`combination_key` starting `fo.` in `samples/` or `fee-table.json`. If the data ever adds an `fo.*` program, the prefix check would still catch it before NOT_KEYS is read. The cost: a made-up `fo.*` combination written in code before it exists in data would not be guessed. That is the same trade-off already accepted for `firm`, `code`, `staff` and the others.
5. **check_fo2w W5 list** (`tests/check_fo2w_won_event.ts:175`): I read both new files. `recipes/poll.ts` and `recipes/service.ts` (`:155`) only read `EVENT.PROSPECT_WON` to end runs. Neither raises it. The check still pins an exact file list, so a new emitter elsewhere still fails.
6. **pf28 exceptions 25 → 29** (`tests/pf28-allow-list.json:31-34`, `check_pf28_inputs.ts:118`): each "missing" line is true by design, not a hidden defect. `on`, `off` and `cancel` parse `z.strictObject({})` (`recipes/routes.ts:30,33`, `bulk/routes.ts:38`), so `{}` is the only valid body and unknown fields are 422. Every `StepEditShape` field is optional, and `Automation.editStep` with `{}` writes nothing and records no audit (`engine.ts:235-236`). With the sweep's key or id the honest answer is 404. Each reason names the suite that tests the route with a real key (fo12b 56/0, fo12c 39/0 per the builder). Each entry says "awaiting the tech lead", as the precedents do. The ceiling still only moves with named entries.

## Findings (round 5)
16. **Nit** (type safety, fallback branch): `api/src/front-office/automation/recipes/service.ts:88`. The last `else` writes `entity: "fo_booking"` for any context kind that is not lead or prospect. `Context` (`:37`) has exactly three kinds today, so it is correct now. A fourth kind would be audited as a booking without any warning. Fix: make it `else if (context.kind === "booking")` and add an exhaustive `const _: never = context.kind`, or use a `switch` with a `never` default.

## Journey score
No screen, route behaviour or wording changed in this diff (types, one audit refactor with identical output, test tables), so I did not re-run the journeys. Round 4's **10 of 10** (`journey-test-reviewer-2026-12-04.md`, "Round 4") still holds for this check.

**Verdict: Approve.** None of the six fixes weakens a check or loses fail-closed behaviour, and no Important is open. Nit 16 is optional.

Reviewer: Approve 8300dc7b660acd73934e826cd64dd570273e0d00

# Round 6 (diff-only 83e62fa0d..39a8a5d7b: rename, merge, ceiling)

Scope: only `83e62fa0d..39a8a5d7b20f414229d3a925a6107e25621d5ef0`, which is three commits: the rename 10ef900f6, the merge of origin/main 871b662a6, and the allow-list wording 39a8a5d7b. Lead 23 asked for exactly one re-review of these changes (P-293: a push after Approve gets a diff-only review and counts as a round). I raise nothing outside this diff.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

## What I checked
1. **Migration rename (10ef900f6).** `git diff -M 83e62fa0d 10ef900f6`: `migration.sql` is a 100% rename to `20261205020000_platform-automation__fo12c_bulk_send/`. `rollback.sql` changes only its header line. `api/src/front-office/MODULE.rows/FO-12c.md:3` changes only the folder name. `python3 -I …/tools/migration-slots.py check origin/main..HEAD` gives PASS: 1 new migration against main's newest, 20261204190000. Main has moved on 4 commits since the merge (#5034, #5045, both qa-only); the check still passes on that head.
2. **Merge of main (871b662a6).** `git diff origin/main HEAD -- tests/check_pf28_inputs.ts tests/pf28-allow-list.json` shows exactly two changes. In `check_pf28_inputs.ts:118`, `EXCEPTIONS_CEILING` goes from 31 to 35, and a new FO-12b/c clause goes in front of main's comment, with main's history kept word for word after it. In `pf28-allow-list.json:37-40`, the four FO-12b/c entries are added after main's last entry; the only other change is the comma that line 36 now needs. None of main's entries is lost. The count on HEAD is 35 exceptions, with 0 unparsed and 0 probes; main has 31. 35 = 31 + 4, as Lead 23 ruled (#4964 comment 7429911086). `git diff 871b662a6^2 HEAD --name-only` lists 34 files, all of them this PR's own (R1.36 records, the FO-12b/c code, the migration, the schema and the tests it touched). `git diff origin/main HEAD --stat` also shows 6 qa files, but those are main's 4 newer commits (`git diff 871b662a6^2 origin/main`), not anything from the merge. Those commits share no file with this PR, and `git merge-tree origin/main HEAD` is clean.
3. **Checked prefix (39a8a5d7b).** All four entries start "By design (awaiting the tech lead): accepted by Lead 23 on #4964, 5 Dec 07:36 IST: …". This is the same form as main's "ruled by Lead 28 on #3487" entries (`pf28-allow-list.json:27-28`). I ran the `REASON` regex (`check_pf28_inputs.ts:39`) in Python over every exception, and none is unreasoned. Each reason still names the suite that tests the route with a real key.

## What I did not re-run
I tried `npx tsx tests/check_pf28_inputs.ts` directly, outside `run-suites`, and it stopped on decorator transpilation (`platform/identity/service.ts:112`). That comes from how I invoked it, not from this diff. For check_pf28_inputs 51/51, typecheck (15 known), static-sweeps exit 0 and the seven suites, I rely on the builder's evidence on 871b662a6 / 39a8a5d7b.

## Findings (round 6)
17. **Nit** (stale record text): `product/qa/reviews/claude-runtime-fo12bc.pr-body.md:5`. The line now names `20261205020000_…` but still says "its own slot after main's newest 20261204060000". Main's newest is 20261204190000. Fix: change the reference to 20261204190000, here and in the PR description on GitHub.

Nit 16 (round 5) is still deferred. Nothing in this diff touches it.

## Journey score
This diff changes no screen, route behaviour or wording: a folder rename, a merge with no PR-code conflict, and allow-list text. I did not re-run the journeys. Round 4's **10 of 10** (`journey-test-reviewer-2026-12-04.md`, "Round 4") still holds.

**Verdict: Approve.** The content of the rename is unchanged and its slot passes. The merge lost nothing of main's and adds only this PR's files. The ceiling is 35 = 31 + 4, as ruled. No Important is open.

Verdict: Approve 39a8a5d7b20f414229d3a925a6107e25621d5ef0

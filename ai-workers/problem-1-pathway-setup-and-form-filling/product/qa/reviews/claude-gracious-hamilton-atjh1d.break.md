# Break pass round 1: PR #5692, "runtime: PF-19mi part 3 (R1.52)", commit bc9dc0f609

**Verdict: Changes.** 1 Major, 5 Minor. No Blocker.

**How I tested.** There is no route yet, so I called the services directly from a scratch script, `/tmp/claude-0/s/044576955975/scratchpad/break_pf19mi3.mts`, modelled on `tests/check_pf19mi_inbound.ts`. It builds a scratch database `xr_studio_break5692_<pid>` from every migration (PostgreSQL 127.0.0.1:54329), and the database is dropped at the end of each run. It uses fakeMailbox, fakeAudit, fakeFiles and fakeNotifications, plus the real `PrismaNotificationPort` and the real `Prospects.read`. I ran it with `node_modules/.bin/tsx --tsconfig api/tsconfig.json`. The existing check passes at this commit (101 passed, 0 failed). I changed no source file.

Paths below are under `prototype/studio/` (S). Some codes in this report: SA-11-37 = no mail content in logs or audit lines; SA-11-39 = Move and Un-file are one audit event type; AG-10-83 = the "Also in, Move, Un-file" requirement card; AG-10-11 and AG-10-69 = who the record owner's notice goes to.

## Findings

### M1 (Major): Move and Un-file never check that the person may open the records involved. Anyone with the Unmatched key can un-file an email from a record they cannot open and then read it in Unmatched.
- **Source:** `domain/requirements-2026-11-02/02-functional-requirements/agent/AG-10-communication-hub_v1.26_2026-10-27.md` line 1286 (AG-10-83 §8 Access) says: "`agent/communication:resolve-unmatched` plus access to both records (Open question 32(b), closed with the nearest existing key, AG16-55)". The same file, line 933 (rule 7), says that in a person's own mailbox, "Move / Un-file … follow the role's normal permissions". The PR body (question 4, line 61) says "the sources leave it to AG-10 and SA-06". The card above shows they do not.
- **Repro 1 (firm mailbox):** firm A, prospect P2 owned by AGENT. AGENT2 holds `resolve-unmatched` and `agent/prospect:show` but does not have view.all.
  1. `Prospects.read(AGENT2, P2)` gives 404: AGENT2 cannot open P2.
  2. An email from P2's contact reaches info@ and is filed to P2 by rule.
  3. `inbox.unfile(AGENT2, emailId)` returns ok.
  4. `inbox.list(AGENT2)` now shows that email with its subject and sender.
  So a person who could not open the record now reads that record's mail.
- **Repro 2:** the same AGENT2 can `move` a firm email onto P2, a record they cannot open (returns ok).
- **Repro 3 (personal mailbox):** AGENT has no keys at all, the Read-only case. AGENT can move their own personal email onto a colleague's prospect P1, which AGENT cannot open, and can then un-file it. Both return ok. Rule 7 says such a role gets "Your role can't file emails".
- **Lines:** `api/src/platform/messages/mailbox/sync/unmatched.ts:92-100`. `filedEmail` checks only which mailbox the email is in (`this.seen(ctx)`), not who may open its record. Lines 107-108: `move` checks only that the target `exists` in the firm.
- **Note:** this conflicts with the Lead ruling I was given ("a firm mailbox's email needs the key; a personal mailbox's email is its owner's only"). A conflict between the requirements and a ruling goes to the founder (AGENTS.md rule 2). Under the ruling as written, every check below held.

### m1 (Minor): if `notify` fails, the email is not stored and the mailbox stalls
- **Repro:** give the sync a notifications port whose `notify` rejects, then sync info@ twice.
- **Result:** both runs return `error: "sync_failed"`. The filed email is not stored, and neither is the unmatched email behind it. The cursor does not move, so the mailbox makes no progress for as long as `notify` keeps failing.
- **Second case:** a rejection that carries `code: "P2002"` is counted as a duplicate (`sync.ts:223`). That email is lost for good, because the cursor moves past it (`t1Stored: false`, `duplicate: 1`).
- **Lines:** `sync.ts:213`, where notify runs inside the filing transaction, and `sync.ts:223`.
- **Why only Minor:** the real `PrismaNotificationPort` uses ON CONFLICT and skips a recipient who is not this firm's active staff, so I found no real-world trigger. The notice is still secondary to filing (AG-10-11).

### m2 (Minor): an owner lookup that throws synchronously stops the run
- **Detail:** `sync.ts:234` calls `owner?.(firmId, record)` and then `.catch(...)` on the result. A matcher whose `owner` is not `async` and throws escapes that `.catch`. The run ends with `sync_failed` and the email is not stored.
- **Repro:** replace `owner` with `() => { throw … }`.
- **Why it matters:** the comment at `sync.ts:231` says "A failing lookup tells nobody and never stops the filing". `FrontOfficeMailMatcher.owner` is async, so the front office is safe today. A future module might not be.

### m3 (Minor): un-filing leaves the learned address in place, so the next email files itself to the same record again
- **Repro:**
  1. Link an Unmatched email to P3 with "Add this address" (`learnAddress: true`).
  2. `unfile` it.
  3. A new email arrives from the same sender.
- **Result:** the new email files to P3 again by rule `learned-address`, and `msg_address_link` still holds 1 row.
- **Line:** `unmatched.ts:123-137`. `msg_address_link` is never touched.
- **Why it matters:** the person said "wrong record", and future mail from that person keeps going there (AG-10-83 §10: "Person decides … whether a filing is wrong"). No source line requires forgetting the address, so I record this without proposing a change.

### m4 (Minor): a lead's notice uses the kind new-inbound-message where the source names lead-replied
- **Source:** AG-10-11 (line 592 of the AG-10 file) says the notice is "a `lead-replied`/`new-inbound-message` Notification", and the older Doc-3 text says "`notif/lead-replied` if a lead".
- **Build:** `matcher.ts:62` returns item kind `lead` with kind `new-inbound-message` (`sync.ts:213`). No `lead-replied` kind exists in `ports/notifications.ts`.
- **Repro:** an email from an open lead's address to info@ tells AGENT2 with `{kind: "new-inbound-message", item: "lead"}`.

### m5 (Minor): an id that is not a string reaches `.toLowerCase` and errors (it would be a 500)
- **Repro:** `inbox.unfile(ctx, { toString: () => emailId })` throws "id.toLowerCase is not a function".
- **Line:** `unmatched.ts:93-94`. `UUID.test` turns its argument into a string, so the object passes the test.
- Over HTTP a route parameter is always a string, so this matters only to in-process callers.

## What held
- **Owner-only rule as written:**
  - A colleague who holds the key, or an Admin with the key, trying to move or un-file another person's personal mail gets NOT_FOUND.
  - An agent without the key trying a firm-mailbox email gets NOT_FOUND.
  - Firm B against firm A's mail, and firm A against B's, gets NOT_FOUND.
  - An unknown id and an email you may not see get the same 404.
  - An unfiled firm email asked for by someone without the key gets 404, not 409 (no oracle).
- **Malformed input:** 16 malformed bodies (null, an array, missing or extra fields, an upper-case or over-long kind, a bad id) give 422 INVALID. A kind no module owns (`case`, `constructor`) gives RECORD_NOT_FOUND. Empty, padded and SQL-like ids give 404. Upper-case uuids are normalised.
- **Other firms' records:** firm B moving its own mail onto firm A's prospect, and a personal owner moving onto firm B's prospect, both give RECORD_NOT_FOUND.
- **Concurrency:**
  - Move against un-file: one wins, the other gets 409 CHANGED, and there is one audit line.
  - Three un-files at once: 1 ok and 2 NOT_FILED, with one line and one Unmatched entry.
  - Two moves at once: one wins, the other gets CHANGED.
  - Un-file, then two links at once: 1 linked and 1 RESOLVED.
  - Un-file again, then link using the old entry id: 404, with exactly one OPEN entry left.
- **DISMISSED entries:** un-filing an email whose entry was DISMISSED (filed by direct SQL) replaces the entry with one OPEN entry. A dismissed email that is not filed gives NOT_FILED for both move and un-file.
- **Disconnected mailbox:** move and un-file still work (review round 2's R2-M1).
- **Owner notice, who is told:**
  - Firm mailbox: the prospect's owner, and the open lead's owner.
  - A colleague's personal mailbox: the record's owner (AG-10-69).
  - Nobody is told for: the owner's own mailbox, mail we sent, Unmatched mail, a closed lead, or another firm's address arriving in firm A's mail.
  - Firm B's own owner is told only for firm B's mail.
- **Owner notice, other checks:**
  - The notice item is `{kind, id}` only.
  - A rogue `owner()` that returns firm B's staff makes the real port write 0 rows, and the email still files.
  - The real port's normal path writes one row to the right person.
- **Audit (SA-11-37, SA-11-39):** 16 `mail.refiled` lines and every other audit line hold no subject, no body and no address. A move line carries action, from, to and the rule (`by-hand` after a person's move).
- **Prospect label, through the real `Prospects.read`:**
  - An agent who sees only their own prospects gets a label for their own only. Colleagues', unassigned and firm B prospects get nothing, and a firm B reader gets nothing of firm A.
  - A reader without the key gets nothing.
  - Malformed or duplicate ids are skipped.
  - A 200-character CJK name with an emoji is cut to 160 characters plus the number.
  - 150 ids are capped at 100 and took 609 ms.
  - The label is the person's name and number only. A name typed as an email shows as typed, and only to someone who may open the prospect.
- **Not findings:** a deactivated person's ctx can un-file their own mail at service level, but the guard checks staff status before the service is reached (routes come with #5621). Move to a closed or ENGAGED lead is accepted, the same as Link; AG-10-83 says Move goes to "another case, client or lead".

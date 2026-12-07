# Round 2: break pass on PR #5692, "runtime: PF-19mi part 3 (R1.52)", code head ca15ab7cd0

**Verdict: Approve.** There is no Blocker and no Major. I found 4 Minor: 2 carried from round 1 and 2 new. The round-1 Major is fixed.

**How I tested**
- **Service level.** Script: `/tmp/claude-0/s/044576955975/scratchpad/break2_pf19mi3.mts` (30 checks). It builds a scratch database `xr_studio_break2_<pid>` from every migration on 127.0.0.1:54329 and drops it at the end.
  - It uses the real `PrismaNotificationPort` with `PrismaNotificationPrefs`, the real `Leads.read` and `Prospects.read`, and the real `FrontOfficeMailMatcher`.
  - It also uses fakeMailbox, fakeAudit and fakeFiles.
- **HTTP.** Script: `/tmp/claude-0/s/044576955975/scratchpad/break2_http.sh`. It ran against an isolated copy (`isolated.sh brk2 4489`, PLATFORM_IDENTITY=local), which I stopped afterwards (its database was dropped).
- **The PR's own suite.** `tests/check_pf19mi_inbound.ts`: 125 passed, 0 failed.
- I changed no source file.

Paths below are under `prototype/studio/` (S). Codes used:
- AG-10-83 §8: Move and Un-file need "resolve-unmatched plus access to both records".
- SA-11-37: no mail content in logs or audit lines.
- SA-11-39: linking, moving and un-filing are one audit event type.
- AG-10-11 / AG-10-69: the record owner's notice.

## Round-1 findings: status
- **M1 (Major), Move and Un-file did not check record access: fixed.**
  - `unmatched.ts:144` checks the record the email is filed to. `:162` checks the target. Both ask `MailMatchRegistry.visible`.
  - I compared `visible` with `Leads.read` and `Prospects.read` for 5 viewers × 7 records, with `platform.everyone_sees_all` on and with it off. They agree in all 70 cases.
  - Each case below gives NOT_FOUND, or RECORD_NOT_FOUND for a target:
    - a keyholder without view.all, for another person's prospect;
    - a lead whose owner is deactivated (Unassigned): refused without view.all or assign, allowed with assign;
    - the firm setting off: even an Admin holding view.all is refused;
    - firm B's prospect id as the target;
    - kinds `case` and `constructor` as the target;
    - an `fo-lead` kind given a prospect's id;
    - an email filed (by SQL) to a kind no module owns, or to firm B's record id: refused for the Admin (fails closed).
- **m1, notify failure: half fixed.** A P2002 from notify is no longer counted as a duplicate (`sync.ts:226` now re-counts the row; the suite's N1 line passes). The stall remains: see m1 below.
- **m2, an owner lookup throwing at once: fixed.** The suite line passes. A matcher that answers a bad staff id and an unknown notice kind tells nobody, the email files, and the run ends with error null.
- **m3, un-file keeps the learned address: not changed, by the PR's decision.** `unfile` (`unmatched.ts:177-194`) never touches `msg_address_link`. It is still Minor, and still no source line asks for it.
- **m4, notice kind: fixed.** The real port wrote `lead-replied` with item `prospect`, and `lead-replied` with item `lead`.
- **m5, non-string id: fixed.** `unmatched.ts:138` has a `typeof` check.

## Findings
### m1 (Minor, carried): a notify that keeps failing stalls the whole mailbox
- **Repro:**
  1. Give `MailboxSync` a notifications port whose `notify` always throws `Error("notify down")`.
  2. Deliver one email that a rule files (other-p@ → info@) and one that goes to Unmatched (an unknown sender).
  3. Sync 3 times.
- **Actual:**
  - Every run returns `sync_failed`, and the cursor stays at `1013`.
  - Neither email is stored. That includes the Unmatched one, which needs no notice.
  - Once notify works again, both are stored.
- **Lines:** `sync.ts:215` (notify runs inside the filing transaction) and `sync.ts:227` (rethrow).
- **Why Minor:** I found no lasting cause in the real port. Its switch being off returns early. A staff member of another firm writes 0 rows. A bad owner answer is filtered at `ownerToTell` (`sync.ts:239-245`). The PR states this choice ("a failing notify still stops the run").

### m2 (Minor, new): a person without the key can un-file their own personal email, and then nobody can file it again
- **Repro:**
  1. OWN holds `agent/prospect:show` only, without `resolve-unmatched`. An email in OWN's personal mailbox is filed by rule to OWN's prospect.
  2. `unfile(OWN, e)` returns ok.
  3. `link(OWN, entry, P_OWN)` gives 403 NOT_ALLOWED (`unmatched.ts:108`, #5621).
  4. `move(OWN, e, …)` gives 409 NOT_FILED.
  5. The Admin does not see the entry in `list`, and `link` by the Admin gives NOT_FOUND.
- **Result:** the email stays in Unmatched until OWN gains the key.
- **Lines:** `unmatched.ts:137-146`. `filedEmail` lets the owner of a personal mailbox act with no key check, under Lead 48's ruling. Link needs the key (`:108`).
- **Note:** this is the concrete cost of the PR's open question 8. The PR's proposed alignment (the key for every email) removes it. Per the brief, it is not a Major.

### m3 (Minor, carried): un-filing leaves the learned address in place (round-1 m3, unchanged)

### m4 (Minor, new, PR record only): the PR body describes code that does not exist
- `qa/reviews/claude-gracious-hamilton-atjh1d.pr-body.md:75` says the module answers "through the optional `MailMatchPort.opens(viewer, records)`" and that "a module without `opens` lets nobody move or un-file".
- The code has no `opens`. It uses the required `MailMatcher.visible` through `MailMatchRegistry.visible` (`ports/mail-match.ts:63,111`).
- The PR's "What it does" bullet and the code agree with each other; only the M1 answer line is stale.

### Observation (not a finding)
With `everyone_sees_all` off, a person cannot un-file or move an email in their own personal mailbox that a rule filed to a colleague's prospect. They get 404 "No such email." This follows AG-10-83 §8 ("access to both records") and rule 7. The wording, though, says "no such email" to the mailbox's own owner.

## What held
- **Routes over HTTP (:4489):**
  - No token gives 401.
  - A malformed id gives 404 NOT_FOUND before the body is read: `not-a-uuid` with `{"bogus":1}`, a random uuid, and `%20<uuid>`.
  - These bodies give 422 INVALID: an empty body, `{}`, a record id that is not a uuid, an extra top-level field, an extra field inside `record`, and `[1]`.
  - `null` and broken JSON give 400.
  - A `case` kind gives RECORD_NOT_FOUND.
  - Firm B's Owner gets NOT_FOUND for both routes.
  - A firm-A keyholder's un-file gives 200. The second un-file gives 409 NOT_FILED.
  - GET on the route gives 404.
  - Upper-case ids are normalised.
  - An extra body on `/unfile` is ignored, and the route reads no body.
  - The audit row holds ids, kinds and the rule only. The planted subject and address appear in no audit row and not in api.log.
- **Owner notice, real port:**
  - Firm mailbox: the prospect's owner is told.
  - A colleague's personal mailbox: the owner is told, as one row.
  - A second email re-raises the same row as unread, not a second row.
  - The lead's owner is told with item `lead`.
  - Nobody is told for: the owner's own mailbox, outbound mail, Unmatched mail, an Unassigned prospect, a deactivated owner, firm B's client writing to firm A, or an owner whose in-app "client messaged me" switch is off (the email still files).
  - Firm B's owner is told only for firm B's mail.
  - A matcher naming firm B's staff writes 0 rows, and the email still files.
  - `msg_notification` has no column that could hold a subject, body or address.
- **Concurrency, 12 rounds each:**
  - Move + un-file + un-file at once: 12 ok, 13 CHANGED, 11 NOT_FILED.
  - Un-file + a link on the stale LINKED entry + un-file: 12 ok, 12 RESOLVED, 12 NOT_FILED, with exactly one entry per email.
  - A link on the fresh OPEN entry + un-file + move: 12 ok, 24 NOT_FILED.
  - In every round each email ended either filed with no OPEN entry, or unfiled with exactly one OPEN entry, with one audit line per success.
- **Audit (SA-11-37, SA-11-39):**
  - 76 `mail.refiled` lines. Each line's detail holds only action, the from and to kinds and ids, the rule, and learned.
  - No subject, body or address appears in any audit line or in any byte the process wrote.

# Review r1: PR #5446, PF-120 part 3a ("Send me a test" for ExpatReady's own templates)

Head reviewed: 278f4880ceb7182daf849f99c93bb763bb58730e (round 1, full diff `origin/main...HEAD`, 7 files plus the PR body).
Requirement: SA-5-78; concept BR-8 and §6 "3a"; brief 3a Done-when; Lead 39's ruling (every test in ExpatReady's own layout).

**2 Important, 2 Nit, 0 Pre-existing**

## Important
1. **The main path, "the published version" when there is no draft, has no test** (bug class: test proves nothing).
   `test-send.ts:98-104` (`wording()`: the newest platform version when no draft exists) is never reached by a passing
   T8 case: every test-send call in `tests/check_pf120_templates.ts:323-353` is on `sales.pf120_check.test`, which only
   ever gets drafts. Publish deletes the draft (T3), so the concept's own journey (Publish, then "Send me a test") always
   takes this branch. A plausible bug (`orderBy` asc, so version 1 is sent instead of the published one; a lost
   `firmId: null` filter) would pass every T8 case. Fix: one pass case that publishes a version (or reuses `E`, which
   has versions 1-4), sends a test with no draft, and checks `sent === <newest version>` and that version's subject in
   the outbox file or the answer's `subject`; optionally publish a newer version and check the number moves.
2. **A Done-when line has no evidence at this head** (bug class: claim not proved). The PR body says
   "`run-suites.sh --changed origin/main..HEAD`: result below when it ends" (`pr-body.md:25`) and the by-hand mutation
   is "recorded below once run" (`:29`); neither result is there. Done-when names `run-suites.sh --changed` exits 0.
   Fix: paste the exit code and the mutation's FAIL line into the body for the head that is labelled.

## Nit
1. `tests/check_pf120_templates.ts:342-345`: the brief's Done-when is "a holder without system/template:test-send gets
   403 **and one REFUSED line**"; the PR's Done-when dropped the line and the case asserts only the status. The guard
   writes that line (`system-identity/guard.ts:153`), so add `lines("REFUSED", TS, SUPPORT) === 1` (test gap only).
2. `test-send.ts:77` passes `english = true` to `refusals()`, so a French draft with no English version yet is sent as
   a test, where Publish refuses it (NO_ENGLISH_BODY, `service.ts:156`). Sending yourself a French draft early is
   reasonable, but the PR body and the header comment say "a draft Publish would refuse is refused for a test in the
   same words". Either compute `english` as publish does, or say in the comment that this one rule is left out on purpose.

## Questions for the tech lead (left-out work, P-582)
* Idempotency is a server-made `randomUUID()` per request (`test-send.ts:83`), as the brief says; a client retry of the
  same click sends a second test, and nothing caps how many tests one person sends themselves (platform rows have no
  daily cap). Harmless while it only reaches the caller's own inbox; 3b disables Send in flight. Worth a row only if wanted.
* The 503 MAIL_NOT_SET_UP order (after the body and channel, before the wording) has no test; it leaks nothing.

## What is sound
* **Address:** only `platSystemStaff.email` of `me.staffId`, read inside the transaction; `z.strictObject` refuses any
  other field before anything is written. Mutation run here: `strictObject` → `object` makes T8's "typed address"
  case FAIL (and the WhatsApp count case); restored with `git checkout` of that one file.
* **No firm's outbox:** `platformAccount: true` goes through `MessagesMail.sendIn` → `sendPlatform` (audience
  PLATFORM_ACCOUNT, `firmId: null`, ExpatReady's neutral layout); T8 asserts the row shape, one `platform` job and an
  unchanged firm-row count.
* **Audit:** exactly one line per call: the guard skips its own line on a `@SystemChange` route, ALLOWED is written in
  the transaction with key, channel, language and version only (T8 checks no address and no wording in `target`),
  REFUSED once in the catch with the key only. Same shape as `service.ts` `change()` and `staff.ts` `change()`.
* **Rollback:** outbox row and ALLOWED line share one transaction; any throw after `sendIn` undoes both and `dispatch`
  is never called (it only runs after commit). `dispatch` swallows its own errors (`mail.ts:75`), so no second line.
* **Permissions:** guard key plus the key re-read from the database inside the transaction, with the session-revoked
  check, as `service.ts` `change()`. Unknown key 404 before the body (QA-884 order); T8 proves it with a bad body.
* **Bypass use:** `defineBypassUse` in its own `*.bypass.ts`, one route regex, `audit: "platform"`, `direct: true` as
  `platform.console.templates`; nothing nests inside it (`sendIn` opens no bypass). `check_bypass_uses.ts` 52/0;
  `check_pf19r_every_sender.ts` 23/0; `check_pf120_templates.ts` 36 PASS, 0 FAIL on this head.
* Subject `[Test]` + cut to 200 within the mail port's limit; refusals run before fill, so no raw `{{ }}` reaches it.

Note for the Lead: another process was editing `tests/check_pf120_templates.ts` and running suites in this same
checkout while this review ran (uncommitted, not mine); my mutation window on `test-send.ts` was about two minutes and
may have overlapped a suite run there. The tree is back at the head for every file I touched.

Reviewer: Changes 278f4880ceb7182daf849f99c93bb763bb58730e

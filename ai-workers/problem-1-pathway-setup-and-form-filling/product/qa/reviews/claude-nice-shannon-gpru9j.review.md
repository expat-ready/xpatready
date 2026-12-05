# Review: PF-120 part 1 (R1.120, ExpatReady's own global templates), schema + runtime

Round 1, full review of head `361fac6efdd4a3b9b8275d029157ee7c9ed141f9` against origin/main (branch claude/nice-shannon-gpru9j).
Reviewer in a fresh context (did not build it). Risky PR (REVIEW.md §5): schema, migration with triggers and row-level
security, new system/* permission keys.

**1 Important, 3 Nit, 0 Pre-existing**

## What I ran (exit codes, on Postgres 127.0.0.1:54329, never :4400)
* `tests/check_pf120_templates.ts`: 25 passed, 0 failed, exit 0.
* Neighbours of the new `msg_template` trigger and the new keys: check_pf19a_messages_schema 94/94, check_pf19b_sending
  42/42, check_bypass_uses 52/52, check_pf4s_system_signin 104/104, check_pf12_walls 110/110 (all exit 0).
  check_pf28_a2_fields exit 1 only because it needs a running copy on :4798 (connection refused): not this change.
* Not run: check_pf19s_templates_browser (PF-19c's firm template publish in a browser; needs Playwright and a copy).
  By reading: the new trigger refuses only a firm row whose key is an EXPATREADY_EMAIL in the catalogue, which is empty on
  main, so PF-19c's publish (`templates/templates.ts:108`) is unchanged today. CI should run that suite.

## What holds (checked in the code, and by a test that fails without it)
* A draft never reaches a firm or a send: drafts sit in their own table with a firm-null wall (`migration.sql:195-197`);
  PF-19b picks only `msg_template_version` rows (`send/messages.ts:120-123`); T3 proves both with a firm-session read
  under `xr_app` and a refused send.
* Versioning: one advisory lock per key, channel and language (`service.ts:181-183`) taken before the current version is
  read; `expectedVersion` gives 409 STALE_VERSION; versions stay PF-19a's write-once rows; the note is insert-only.
* Platform Owner only, twice: the service re-reads roles under the change (`service.ts:200-204`, `216-219`) and the note
  trigger checks an active, unended platform-owner grant (`migration.sql:161-165`). Tests T4, T5 and the database check.
* SECURITY DEFINER functions: owned by `xr_wall_reader`, search_path pinned with pg_temp last, EXECUTE revoked from PUBLIC,
  CREATE on public granted and revoked around it, as FO-14 and PF-8b F4 (`migration.sql:173-184`).
* Bypass use `platform.console.templates`: routes are exactly the five console routes, firm-less platform line.
* Audit: ALLOWED in the change's transaction, REFUSED after rollback with its code, never the wording.
* Keys: twelve rows, exactly the Lead's ruling; pf4s's pinned list updated with them.
* Rollback.sql removes everything in one transaction and the migration applies again; `prisma migrate diff` empty.
* Each Done-when bullet T1-T7 has a pass and a fail in the suite.

## Findings

**1. Important. `service.ts:138-146` (publish). Bug class: lost update, unchecked draft version.**
Publish takes whatever draft is in the table now. Its only guard, `expectedVersion`, is about the *published* version;
the draft itself is never checked, and its stored `base_version` (`service.ts:125`) is read by nothing. Two real ways
wrong wording goes live for every firm at once (SA-5-61):
(a) the Platform Owner opens an ExpatReady email's draft, a Content publisher (holds `:edit`) saves a new draft, the
Owner clicks Publish: the Content publisher's unseen wording is published under the Owner's name, which empties the
Platform-Owner-only rule (SA-5-25) of its point;
(b) a draft written on version 3 survives a rollback to version 1 (version 4); a later publish with `expectedVersion: 4`
publishes the old draft and silently undoes the rollback.
Fix: refuse with 409 (in words, "The draft changed since you opened it" / "The draft was written on version N; open it
and save again") when the draft's `base_version` differs from the current version, and when a draft token sent by the
publisher (the draft's `updated_at` or a revision number returned by GET and PUT draft) differs from the row; a failing
test first for each of (a) and (b).

**2. Nit. `migration.sql:122-138`. Bug class: check-then-insert race.** `plat_template_catalogue_new` and
`plat_template_firm_copy` each check the other table without a lock, so a catalogue create of an EXPATREADY_EMAIL and a
firm's first PF-19c publish of the same key, in parallel, both pass under READ COMMITTED. Unlikely (PF-19c's keys are
lead messages), but the database claim is "refuses". Fix: take `pg_advisory_xact_lock(hashtext('pf120_key:' || key))` in
both functions.

**3. Nit. `service.ts:196-204` with `routes.ts:184`. Bug class: partial re-check.** The publish route needs `:edit` and
`:publish`, but the re-check under the change reads one key (`need`). Fix: let `change()` take a list and re-check both.

**4. Nit. `migration.sql:151-169` and the PR's "the note's trigger refuses it in the database too". Bug class: claim
wider than the guard.** The database refuses a *note* naming a non-Owner publisher, but not a platform version of an
ExpatReady email written with no note at all. Fix: say "a version's note" in the PR text, or add a deferred constraint
trigger on `msg_template_version` requiring a note for catalogue keys.

## Questions (left-out work to name, P-582)
* Rollback "starts the 7-day notice" (BACKLOG row) is part 2; `:test-send` has no route until part 3: both named in the PR.
* Feature-only (SA-5-49) filters what a firm is *offered*; PF-19b's send path does not read `feature_only`. Fine while
  only feature modules fire those messages; worth one line in R1.121's row with `FIRM_TEMPLATE_FEATURES`.
* Catalogue content from SA-05 Appendix A and B: the builder's Question 2 for the tech lead stands.

## Journey test
Not scored: part 1 has no screen to walk (parts 3 and 4 are the screens; the score belongs to those checks). The API
journeys (our staff create, draft, publish, roll back; a firm reads and is refused) are walked by the suite above. No
journey-test report file is written (the caller allowed only this file).

## Verdict
Changes: Finding 1 is open (risky PR: fix it with a failing test, or answer it with a one-line reason I accept).
Nits 2-4 do not block.

Reviewer: Changes 361fac6efdd4a3b9b8275d029157ee7c9ed141f9

## Round 2 (head 2431021…)

Diff only: `git diff 361fac6efdd4a3b9b8275d029157ee7c9ed141f9..24310219158e71ce29eac48c8bd9a0723c0e8548` (catalogue.ts,
service.ts, migration.sql, the suite, the PR body). Nothing outside it is raised.

**0 Important, 1 Nit, 0 Pre-existing**

### What I ran (exit codes, Postgres 127.0.0.1:54329, never :4400)
* `tests/check_pf120_templates.ts` on the head: 32 passed, 0 failed, exit 0.
* Each fix reverted in a throwaway worktree (not this branch), suite re-run: all exit 1.
  Token check off → "DRAFT_CHANGED" fails; base-version check off → "DRAFT_OUTDATED" fails; the firm-copy trigger's
  advisory lock removed → "break m6" fails; P2002 mapping off → "one 201 and five 409 KEY_TAKEN" fails (a 500 appears);
  PLATFORM_WORDING_EXISTS check off → "break B1" fails; reserved-name pre-check on `fields` off → "break m2…m5" fails.

### Round 1 findings
* **1 (Important): fixed** (root cause). Publish now needs the draft token (`service.ts:45`, `:154`): another person's
  later save → 409 DRAFT_CHANGED; a draft written on an older version (the rollback case) → 409 DRAFT_OUTDATED
  (`service.ts:155`). Both checks run after the per-key lock and the draft read, inside the change's transaction. The
  token comes back from PUT draft and GET template (`service.ts:103`, `:139`); the draft trigger sets `updated_at` with
  `clock_timestamp()` on every save (`migration.sql:151`), so the token moves on each save.
* **2 (Nit): fixed.** Both triggers take `pg_advisory_xact_lock(hashtext('pf120_template_key'), hashtext(key))`
  (`migration.sql:127`, `:137`); the two-int lock space is separate from the service's one-bigint lock (`service.ts:196`),
  so no clash; the firm-copy trigger returns before locking for the platform's own rows, so the platform publish path takes
  no new lock. Tested with two connections.
* **3 (Nit): fixed.** `change()` takes a list and re-checks `:edit` and `:publish` (`service.ts:218`).
* **4 (Nit): fixed** in the PR text (what the note trigger refuses, and what it does not).

### Checked for breakage
* PLATFORM_WORDING_EXISTS (`service.ts:115`): on main the only platform-owned `msg_template` row is PF-21c's
  `platform.security_incident_notice`, so no other key is blocked; its catalogue entry is the builder's Question 2.
* P2002 → KEY_TAKEN (`service.ts:123`): the only unique key on the catalogue is `key`; REFUSED is written after rollback.
* Reserved names: checked on the raw object before zod's record (which drops `__proto__`); `mustKeep` and publish's
  field lookups use `Object.hasOwn` (`catalogue.ts:46`, `:76-77`).

### Findings (round 2)
**1. Nit. `service.ts:232` (`tokenOf`). Bug class: lossy version token.** The token takes `updatedAt` as a JS `Date`, so
milliseconds only, while `updated_at` holds microseconds. Two saves of one draft within the same millisecond (the second
waits on the lock, then writes at once) give the same token, and the earlier reader's publish passes. Very narrow; fix
when convenient: a revision number on the draft row bumped by the trigger, or the token from `updated_at` in microseconds.

### Journey test
Not scored, as round 1: part 1 has no screen.

Verdict: Approve

Reviewer: Approve 24310219158e71ce29eac48c8bd9a0723c0e8548

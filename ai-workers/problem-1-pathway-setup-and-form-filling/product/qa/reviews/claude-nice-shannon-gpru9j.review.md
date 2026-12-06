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

## Re-review after the main merge (head 0914b44…)

Diff only (`git diff -M 2431021..0914b44` on this PR's paths), asked by the tech lead; counts as a round after Approve (P-293).

**0 Important, 0 Nit, 0 Pre-existing.**

What changed for this PR:
- Migration renamed `20261205160000_shared__pf120_templates` → `20261205213010_shared__pf120_templates`: `migration.sql` 100% identical; `rollback.sql` changes only its usage comment and the `_prisma_migrations` row it deletes (both now the new name). The new stamp is after main's newest, `20261205213000_shared__pf118_analytics`, and is the last folder in `prisma/migrations/`.
- The new name is carried consistently in `platform-templates-catalogue.prisma:5`, `tests/check_pf120_templates.ts:27` (`NEW`), `tests/check_pf4s_system_signin.ts:325` (comment) and `MODULE.rows/PF-120.md:1`. No reference to the old stamp is left in these paths.
- The other schema and `check_pf4s_system_signin.ts` hunks in the range (`PlatSystemSession`, the analytics, staff invites and assessment-share models, StaffInvites providers, the approved domain seed) are main's (PF-116, PF-117, PF-118, AS-2c), brought in by the merge. `git diff <merge-base>..0914b44` on these paths shows only this PR's own lines.

Clash check with main's merged migrations (161700 pf117_staff_invites, 174000 as2c_assessment_share, 184500 pf116_staff_session, 213000 pf118_analytics):
- None of them touches `msg_template`, `msg_template_version`, `plat_system_role_permission` or the system roles; they only add their own tables and walls.
- This migration's seed block works out its lifted (FORCE RLS) and gated (`0_pf12_firm_first`) table sets from `pg_class` and `pg_trigger` when it runs, not from a fixed list. So it picks up main's new forced tables (`fo_assessment_share`, `platform_feature_usage`, the staff and analytics tables) and turns each back on afterwards. Its rollback does the same.
- On main's side, the system identity code changes are additive: the guard's `@Optional()` PF-116 session check, `sessionId?` on the staff context, and invites. PF-120's routes, keys and bypass use (`platform.console.templates`) are unchanged.

Re-ran on this head: `npx tsx --tsconfig api/tsconfig.json tests/check_pf120_templates.ts` → 32 passed, 0 failed, exit 0. This covers "the migration has its own stamp, after every one before it (newest before: 20261205213000_shared__pf118_analytics)", applying, rolling back and applying again, and an empty `prisma migrate diff` after every migration in order.

Journey test: not scored, as before (part 1 has no screen).

Verdict: Approve

Reviewer: Approve 0914b44ae4650ec0d1e3ca382457aced406b0a4f

## Re-review: the schema rule line (head b7e92ac…)

Round: diff only (P-277, P-293). I read `git diff 0914b44ae4650ec0d1e3ca382457aced406b0a4f b7e92ac417ab794f5a52b0495eeb3ae4292b8c9f` and nothing else. The tech lead asked for this re-review after the earlier approval.

**0 Important, 0 Nit, 0 Pre-existing.**

- Code side: one added line, line 1 of `prototype/studio/prisma/schema/platform-templates-catalogue.prisma`: `// platform-templates-catalogue.prisma — ExpatReady's own templates: the catalogue, drafts and version notes (PF-120). Owner: Lead B (platform, contracts §9).` It matches check F's regex in `tests/check_prisma_schema.ts:54` (`areaFaults`): `^// platform-templates-catalogue\.prisma — .+ Owner: .+\.\n`. The file name is exact, the dash is an em dash, the line ends in a full stop and then a newline. The old first comment line (PF-120 part 1 …) is now line 2 and nothing else changed. The owner wording is the same as in `platform-messages.prisma` and `platform-register.prisma` (`Lead B (platform, contracts §9)`), which fits because these tables sit next to PF-19a's message templates.
- Records side: only review, PR-body and PR-comment files (commit 364f01556b). No code in them.
- Run once (Postgres 127.0.0.1:54329, never :4400): `npx tsx --tsconfig api/tsconfig.json tests/check_prisma_schema.ts` gave **8 passed, 0 failed**. F pass reports 58 area files, each with its rule line. M pass reports 0 known differences (diff exit 0). I did not run check_pf120_templates again because no test or API code changed in this diff. The builder reported 32/32.
- Earlier Importants: none were open at 0914b44. Nothing new is raised outside this diff.

Reviewer: Approve b7e92ac417ab794f5a52b0495eeb3ae4292b8c9f

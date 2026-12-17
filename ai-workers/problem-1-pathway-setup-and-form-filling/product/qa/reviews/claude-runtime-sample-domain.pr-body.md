Title: runtime: STAGING-SAMPLE-DOMAIN — migration: the settings registry takes a system: who; staging's content-staff task adds the Sample domain (R1.115)

**Migration** (`20261215230100_shared__setting_version_system_who`, one changed check on PF-115's `plat_setting_version`; schema path: Lead read before Ready, the breaker, qa on the PR head). Permissions path: a task, not a Platform Owner, appends a version of `staff.approved_email_domains`, on staging only. No route, no screen, no workflow file (no founder merge). Live AI off, US$0.

## What and why
Staging's console has no staff sign-in, so no Platform Owner can add the Sample domain `expatready.example.com` to `staff.approved_email_domains` by hand, and the real run of `staging-content-staff` would stop on `EMAIL_DOMAIN_NOT_APPROVED` (dry run 49592637659). Lead 4 (15 Dec) took the recommendation: one PR on this row, two commits, one read.

* **Commit 1, the migration.** `plat_setting_version`'s "who" check (`plat_setting_version_facts_set`) also accepts `system:<name>`, the same pattern as the other platform tables (legal holds, data requests, switches, maintenance, web address). Every other part of the check is word for word as PF-115 made it. "Only version 1 is a seed's", the version order, write-once (no UPDATE, DELETE or TRUNCATE), the known keys, the row policy and the grants are not touched. `rollback.sql` puts the old check back, and is refused while a `system:` version exists (versions are never deleted).
* **Commit 2, the row.** `tools/staging-content-staff.ts`, before the people are made: when `PLATFORM_ENVIRONMENT=test` and `expatready.example.com` is not on `staff.approved_email_domains`, it appends a NEW version (old list plus the domain), signed `system:staging-content-staff`, reason `Sample content staff on staging (STAGING-SAMPLE-DOMAIN)`. Dry run prints only `Would add expatready.example.com to staff.approved_email_domains (version N+1)`. A rerun changes nothing. Anything but `test` is refused in words, exit 2, nothing written.
  * **No line in our staff's trail** (`plat_system_audit`): that trail takes only our own staff as the actor (`actor_kind = 'expatready_staff'`, PF-4s). The version row itself records who (`system:staging-content-staff`), when and why.

## Plan
1. Migration + `tests/check_setting_version_system_who.ts` (pass and fail per rule, measured right after the migration, then after its rollback). Push.
2. The tool's write (same key lock as `PlatformSettingService.write`, the key's own zod schema, inside the run's one serializable transaction after every refusal check, so a refusal still writes nothing) + `tests/check_staging_content_staff_job.ts` (a)–(d). Header line changed. Push.
3. Fresh exact-head review + breaker; Lead read; qa on the head.

## Done when; stop after 3 tries
* `tsx --tsconfig api/tsconfig.json tests/check_setting_version_system_who.ts` exit 0: staff:/seed: rules hold, a system: version cannot overwrite a version.
* `tests/check_staging_content_staff_job.ts` exit 0 on a scratch database: (a) test env, domain missing -> exactly one new version; (b) rerun -> no new version; (c) production -> refused, nothing written; (d) dry run -> nothing written; and `tools/staging-content-staff.sh` step 4's PASS line unchanged.

Mutation: the domain's create run on a dry run too (`if (!a.dryRun)` dropped) -> tests/check_staging_content_staff_job.ts fails (43/46, exit 1: "2 (d) dry run ... writes no setting version", "2 (a) exactly one new version" and "4 dry run ... no setting version written" red)
Mutation: the race guard dropped (`if (!raced(e)) throw e;` -> `throw e;`) -> tests/check_staging_content_staff_job.ts fails (exit 1: the raced run escapes as PrismaClientKnownRequestError UniqueConstraintViolation instead of the refusal in words)
Mutation: the "already on the list" test dropped (always append) -> tests/check_staging_content_staff_job.ts fails (43/46, exit 1: "2 rerun: nothing changed", "2 (b) rerun: no new version" and "4 resume" red: the schema refuses the domain twice, so a rerun is refused instead of a no-op)

Explainer: staging's sign-in job can now let its three Sample content staff in by itself, because the job adds their Sample email domain to the approved list on staging only, as a new recorded version signed by the job.

## How the write works (commit 2)
In `linkContentStaff`'s one serializable transaction, the same as the people:
1. a real run first takes the registry's own key lock (`pg_advisory_xact_lock(hashtext('plat_setting_version'), hashtext(key))`, `PlatformSettingService.write`'s). Under Serializable that first statement also takes the snapshot, before it waits (review I1): a version another writer commits while this run waits is not seen, so this run's insert of the same number fails on the unique index (or a write conflict). That is answered as `Refused: staff.approved_email_domains or these people changed while this ran ...; nothing changed: run it again.`, exit 2; the whole transaction is undone; a rerun reads the new version;
2. after every person check, it reads the newest version of `staff.approved_email_domains` and checks it with the key's own zod schema (`PLATFORM_SETTINGS`). A newest version that fails it, a missing one, or a list the domain cannot join (at most 50) is refused in words, exit 2, and nothing is written. Any refusal still writes neither the version nor the people;
3. if `expatready.example.com` is missing, it creates version N+1 (old list plus the domain), `changed_by = system:staging-content-staff`, `changed_by_name = Staging content-staff task`, reason `Sample content staff on staging (STAGING-SAMPLE-DOMAIN)`. The database's own triggers keep the order (N+1 exactly) and write-once;
4. then the people, as before.

The tool's earlier WARN ("this task never changes that setting") is gone: the header says what the task now does, word for word from the brief. `tools/staging-content-staff.sh` is not changed, so step 4's PASS line is unchanged (the job test asserts it word for word on a real run).

## Checks and results (this copy, live AI off, US$0)
* At 7f2a58ae (round 1): `check_setting_version_system_who.ts` 14/14, `check_staging_content_staff_job.ts` 46/46. After the round-1 fixes: 16/16 (adds the check's text word for word before, after and after rollback) and 50/50 (adds the Owner race, two runs at once, and the CLI with production, Test and no environment), each exit 0.
* `run-suites.sh --changed` selects ALL (a `shared` migration), so per `/next` §4 only the touched files' suites ran here, each exit 0: `check_pf115_registry` 26/26, `check_pf115_security_contract` 21/21, `check_pf117_invites` 38/38, `check_pf117_deactivate_handover` 34/34, `check_pf4s_system_signin` 104/104 (at 7f2a58ae); the PR's GitHub check runs the rest. `graph.mjs --check` exit 0; `count-any.mjs` 413 = base.
* `check_staging_content_staff_job.ts` (round 1 numbering): (a) "2 (a) test env, domain missing: exactly one new version (2) ..." and "2 (a) no line in our staff's trail"; (b) "2 (b) rerun: no new version"; (c) "2 fail (c): PLATFORM_ENVIRONMENT=production is refused in words (exit 2) and writes nothing: no person, no setting version" (also local, the stand-in, another pool); (d) "2 (d) dry run ..." and "4 dry run ... no setting version written"; step 4's PASS line: "4 real run, domain not approved: the task adds it ... and step 4's PASS line is unchanged". Also: a person refusal writes no version; a domain a Platform Owner took off is added again as a new version; a newest version that fails its schema is refused, nothing written.
* `migration-slots.py check origin/main..HEAD` PASS; `own-migration-guard.py` PASS.

Docs read: none (no new library API)

On the demo: nothing (staging only; no screen).

Cost: US$0.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("STAGING-SAMPLE-DOMAIN": no row, the brief is Lead 4's of 15 Dec; "approved_email_domains": only PF-115 and PF-117, which built the setting and its sign-in check), open PRs over REST (titles and bodies for "approved_email_domains", "STAGING-SAMPLE-DOMAIN", "plat_setting_version", "staging-content-staff"), main's code (no writer of plat_setting_version but PlatformSettingService and the PF-115 seed), qa/BUGS.md ("EMAIL_DOMAIN_NOT_APPROVED", "approved_email"); none

## Review round 1 (fresh reviewer, whole head, at 7f2a58aebf21911039a2cbce9fc43adb8a268db6; `screens/STAGING-SAMPLE-DOMAIN/review.md`)
Reviewer: Changes, 1 Important, 2 Nit, 0 Pre-existing. Answered in the next commit:
* **I1** (stale read: the key lock is taken after the serializable snapshot, so the comment and step 1 claimed an order the code does not give; fail-closed, but a bare exit 1): fix (b). The comment, header and step 1 now say what is true. A unique-key or serialization/write conflict (P2002, P2034, 40001) is a refusal in words, exit 2, nothing written. A test races a Platform Owner's version against a waiting real run (the run is refused, the Owner's version is kept, nothing of the run's is written, and the rerun adds the domain on top of the Owner's list). Its mutation fails.
* **N1** (the in-transaction "not test" refusal is unreachable): kept as a guard for a later caller, now commented as such.
* **N2** (the migration test proved behaviour, not "word for word"): it now compares `pg_get_constraintdef` before and after the migration and after `rollback.sql`.

## Break round 1 (breaker, at 7f2a58ae; `screens/STAGING-SAMPLE-DOMAIN/break-report.md`)
Breaker: Approve, 0 Blocker, 0 Major, 3 Minor, all fixed in the same commit:
* **m1:** the same as I1.
* **m2** (two runs at once: one done, the other a bare exit 1): now the second is refused in words, exit 2. Tested: the domain is added exactly once, and each run is done or refused in words.
* **m3** (`PLATFORM_ENVIRONMENT=Test`, empty or unset made the settings loader throw: exit 1, "failed (ConfigRefused)"): the CLI now answers `Refused: this runs only where PLATFORM_ENVIRONMENT is test ...; nothing changed.`, exit 2. Tested through the CLI with production, Test and none; no version written.

What held, per the breaker:
* the check matches the old one word for word, with `system` added;
* firm sessions write nothing; xr_data UPDATE, DELETE and TRUNCATE are refused;
* odd `system:` words are refused; seed: on version 2 and bad `revert_of` values are refused;
* rollback.sql behaves as its comment says;
* a dry run writes nothing; a rerun changes nothing; a person refusal writes nothing;
* only expatready.example.com can be added;
* nothing secret is printed;
* `get` and `list` read a `system:` version, and the console shows "Staging content-staff task".

## For the tech lead (by design; the breaker's note)
On staging, each real run puts `expatready.example.com` back if a Platform Owner removed it (as a new version, signed `system:`). So while the job runs, the console cannot keep that domain off staging's list. This is what the row asks for ("when ... missing, append"). Say if you want it otherwise.

## Questions
None open (Lead 4 answered the design on 15 Dec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJ3qUeXbQf5LrCyEgZ

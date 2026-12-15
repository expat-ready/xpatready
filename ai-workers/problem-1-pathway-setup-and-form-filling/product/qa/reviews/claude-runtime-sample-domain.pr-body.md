Title: runtime: STAGING-SAMPLE-DOMAIN — migration: the settings registry takes a system: who; staging's content-staff task adds the Sample domain (R1.115)

**Migration** (`20261215171500_shared__setting_version_system_who`, one changed check on PF-115's `plat_setting_version`; schema path: Lead read before Ready, the breaker, qa on the PR head). Permissions path: a task, not a Platform Owner, appends a version of `staff.approved_email_domains`, on staging only. No route, no screen, no workflow file (no founder merge). Live AI off, US$0.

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
Mutation: the "already on the list" test dropped (always append) -> tests/check_staging_content_staff_job.ts fails (43/46, exit 1: "2 rerun: nothing changed", "2 (b) rerun: no new version" and "4 resume" red: the schema refuses the domain twice, so a rerun is refused instead of a no-op)

Explainer: staging's sign-in job can now let its three Sample content staff in by itself, because the job adds their Sample email domain to the approved list on staging only, as a new recorded version signed by the job.

## How the write works (commit 2)
In `linkContentStaff`'s one serializable transaction, the same as the people:
1. a real run first takes the registry's own key lock (`pg_advisory_xact_lock(hashtext('plat_setting_version'), hashtext(key))`, `PlatformSettingService.write`'s), before the snapshot;
2. after every person check, it reads the newest version of `staff.approved_email_domains` and checks it with the key's own zod schema (`PLATFORM_SETTINGS`). A newest version that fails it, a missing one, or a list the domain cannot join (at most 50) is refused in words, exit 2, and nothing is written. Any refusal still writes neither the version nor the people;
3. if `expatready.example.com` is missing, it creates version N+1 (old list plus the domain), `changed_by = system:staging-content-staff`, `changed_by_name = Staging content-staff task`, reason `Sample content staff on staging (STAGING-SAMPLE-DOMAIN)`. The database's own triggers keep the order (N+1 exactly) and write-once;
4. then the people, as before.

The tool's earlier WARN ("this task never changes that setting") is gone: the header says what the task now does, word for word from the brief. `tools/staging-content-staff.sh` is not changed, so step 4's PASS line is unchanged (the job test asserts it word for word on a real run).

## Checks and results (this copy, live AI off, US$0)
* `check_setting_version_system_who.ts` 14/14, exit 0.
* `check_staging_content_staff_job.ts` 46/46, exit 0: (a) "2 (a) test env, domain missing: exactly one new version (2) ..." and "2 (a) no line in our staff's trail"; (b) "2 (b) rerun: no new version"; (c) "2 fail (c): PLATFORM_ENVIRONMENT=production is refused in words (exit 2) and writes nothing: no person, no setting version" (also local, the stand-in, another pool); (d) "2 (d) dry run ..." and "4 dry run ... no setting version written"; step 4's PASS line: "4 real run, domain not approved: the task adds it ... and step 4's PASS line is unchanged". Also: a person refusal writes no version; a domain a Platform Owner took off is added again as a new version; a newest version that fails its schema is refused, nothing written.
* `migration-slots.py check origin/main..HEAD` PASS; `own-migration-guard.py` PASS.

Docs read: none (no new library API)

On the demo: nothing (staging only; no screen).

Cost: US$0.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("STAGING-SAMPLE-DOMAIN": no row, the brief is Lead 4's of 15 Dec; "approved_email_domains": only PF-115 and PF-117, which built the setting and its sign-in check), open PRs over REST (titles and bodies for "approved_email_domains", "STAGING-SAMPLE-DOMAIN", "plat_setting_version", "staging-content-staff"), main's code (no writer of plat_setting_version but PlatformSettingService and the PF-115 seed), qa/BUGS.md ("EMAIL_DOMAIN_NOT_APPROVED", "approved_email"); none

## Questions
None open (Lead 4 answered the design on 15 Dec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJ3qUeXbQf5LrCyEgZ

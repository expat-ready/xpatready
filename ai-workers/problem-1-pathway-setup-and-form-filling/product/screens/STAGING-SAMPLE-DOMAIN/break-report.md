# STAGING-SAMPLE-DOMAIN: break report

Commit attacked: `7f2a58aebf21911039a2cbce9fc43adb8a268db6` (PR #7281). Scope: the tech lead's row (Lead 4, 15 Dec). That
covers the migration `20261215171500_shared__setting_version_system_who` and `tools/staging-content-staff.ts`. There is
no screen in this change.
Method: I built a scratch database `xr_breaker_ssd` from every migration on PostgreSQL 18 (:54329) and dropped it at the
end. I ran direct SQL as `xr_studio`, `xr_data` and `xr_app`, with and without `app.firm_id`. I called
`linkContentStaff` and `PlatformSettingService` from my own tsx scripts kept outside the repo, and I ran the real CLI
under staging-like settings (all Sample values). Both repo checks pass at this SHA: `check_setting_version_system_who`
14/14 and `check_staging_content_staff_job` 46/46.

## Verdict: Approve (no Blocker, no Major). Three Minor findings.

## Findings

| # | What I did | Expected | Actual | Sev | Where |
|---|---|---|---|---|---|
| m1 | An Owner-style write held the registry key lock (`pg_advisory_xact_lock(hashtext('plat_setting_version'), hashtext(key))`), inserted version 2, slept 4 s and committed. A real run started 1 s in. | The comment says the lock is taken "before the transaction's snapshot, so the newest version read below is the one the new version follows". The run should wait, then add version 3 on top of the Owner's list. | The run waited for the lock, then read the stale version 1 and tried to insert version 2: `P2002` unique violation on `plat_setting_version_key_version_key`. The CLI says `staging-content-staff failed (PrismaClientKnownRequestError)`, exit 1. Nothing was written and a rerun succeeds. Cause: under `Serializable` the snapshot is taken at the transaction's first statement, and that statement is the lock `select` itself. So the lock serialises nothing for the read; only the unique index saves it. The comment is wrong. | Minor | tools/staging-content-staff.ts:83-85, :133 |
| m2 | Two real runs at once (same args, version 2 newest, people missing). | One adds version 3 and the people. The other waits, then finds "already on … nothing changed". | One added version 3 (old list plus the Sample domain, once) and the three people. The other threw `P2034` ("write conflict or deadlock"), which the CLI reports as exit 1, `failed (PrismaClientKnownRequestError)`. There was no double write and no skipped version. Same root cause as m1: the second run is not told in words to rerun. | Minor | tools/staging-content-staff.ts:85, :133, :148 |
| m3 | Ran the CLI with `PLATFORM_ENVIRONMENT` set to `Test`, ` TEST`, empty, or unset. | The row says production "or anything other than test is refused in words, exit 2". | `production` and `local` are refused in words, exit 2. `Test`, ` TEST`, empty and unset throw `ConfigRefused` in `platformConfig()`. The run prints only `staging-content-staff failed (ConfigRefused)` and exits **1**, without saying why. In every case nothing was written (no connection is made). `test ` (trailing space) is trimmed by the loader and runs as test, which is correct. | Minor | tools/staging-content-staff.ts:143, :148 (main, existing path) |

Note, by design and not a finding: on staging every rerun puts `expatready.example.com` back after a Platform Owner
removes it. I checked this: an Owner revert to version 11, then the next run wrote version 12, signed `system:`. That is
what the row asks for ("when … missing"), but the tech lead should know the console cannot keep the domain off staging
while the job runs.

## What held

**The migration and the database.**
- Under a firm session (`app.firm_id` set, as `xr_app` or `xr_data`), a `system:` insert is refused. The row policy
  hides every row (count 0), so `plat_setting_version_next` refuses version 2 ("newest is 0") and the RLS WITH CHECK
  refuses version 1.
- `xr_data` UPDATE, DELETE and TRUNCATE are refused (permission denied). A superuser UPDATE or DELETE hits
  `plat_setting_version_kept`; the repo check covers this and I confirmed it.
- The odd `system:` words are refused by `plat_setting_version_facts_set`: `system:`, `system:-x`, `system::x`,
  `system:a b`, `system:a;b`, `System:x`, `SYSTEM:x`, a leading or trailing space, a trailing newline, `system:é`,
  `systemx:a`.
- `system:a/../b` is accepted. The charset is unchanged from the old `staff:` rule, and nothing parses this column.
- `seed:` on version 2 is still refused.
- `revert_of` checks still apply to `system:` rows: 0, the row's own version, and a missing version are refused; a real
  earlier version is accepted, exactly as for `staff:`.
- An unknown key is refused (`known_key`).
- A `system:` row cannot take a taken or skipped number.
- The new check is word for word the PF-115 check with `system` added.
- No privilege is new: outside a firm, `xr_app` could already insert any `staff:` word.
- `rollback.sql` with a `system:` row present fails on `facts_set`. Under `-1` nothing changes: the `_prisma_migrations`
  row is kept and the check still has `system`.
- On a fresh database with no `system:` row, `rollback.sql` restores the old check and deletes the migration row, and
  the migration re-applies cleanly afterwards.

**The tool.**
- `production` and `local` passed directly are refused (code 2) and nothing is written.
- A dry run writes nothing: it prints "Would add … (version 2)" and the versions, staff and audit counts are unchanged.
- A rerun changes nothing. It prints "already on … (version 3); nothing changed" and the three people "already here".
- A person refusal (a deactivated reviewer) while the domain is missing writes neither the version nor the people
  (code 2).
- No domain other than `expatready.example.com` can be added. It is a constant, there is no flag for it, and `--staff`
  accepts only the three Sample emails.
- A newest version holding 50 domains is refused in words ("cannot join … (At most 50 domains.)", code 2); 49 domains
  become 50.
- A newest version that fails the schema (`UPPER.COM`, `Expatready.Example.com`) is refused in words ("newest version
  (N) does not pass its rules", code 2).
- The old list is always kept: the Owner's `owner.example.org` survived.
- No line is written to our staff's audit trail (`plat_system_audit` stayed at 0).
- Output shows counts and Sample emails only. No sub or setting value is printed, and the error path prints only the
  error's class name.

**The reads.**
- `PlatformSettingService.get` returns the `system:` version's list.
- `list` shows `valid: true`, `changedBy: system:staging-content-staff` and `changedByName: Staging content-staff task`.
- A Platform Owner's `revert` on top of a `system:` version works: version 11, a `staff:` signature, `revertOf` 9 and
  an ALLOWED audit line.
- The console's `whoWords` (web/src/modules/system/security-settings-contract.ts:115) shows `changedByName` first, so it
  reads "Staging content-staff task".
- Nothing in `api/src` or `web` parses `plat_setting_version.changed_by`. The `staff:` parsers found by grep (complaints,
  maintenance, front office) read other tables.

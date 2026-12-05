# AS-2c review, round 3 (Lead allows round 3, Lead 31, PR comment 7441794724): `git diff 3008530755 29aaf189d2` (PR #5102)

Reviewed: head `29aaf189d2737b956d5afab80de965043bb6b219`, **diff only** against `3008530755` (4 commits: `d281d6dc6e`, `b00b9e6724` the utc-day fix; `9837fd2cfa` records; `29aaf189d2` Copilot's two findings). The round is allowed by the tech lead's line on the PR: "Lead allows round 3: one more diff-only round, covering the utc-day fix (b00b9e6724) and both Copilot fixes together." Nothing outside this diff is raised.
The PR is risky (schema and migration, LR-133 (risky PRs: each Important fixed or answered before Approve)). This round does touch the migration, so that check applies here.
Journey score: none this time. The diff changes which day the copy prints, one database rule and one label on the copy. It changes no screen, route or step. Round 2's reviewer journey, **9/10** (`journey-test-reviewer-2026-12-05-r2.md`), still stands.

**0 Important, 0 Nit, 0 Pre-existing**

## 1. The utc-day fix (b00b9e6724): unchanged
* `git diff b00b9e6724 29aaf189d2 -- share.ts` touches only the `source:` line (`share.ts:115-116`). The zone read (`:93-95`), `day = localDate(zone, d)` and `shared_on: localDate(zone, new Date())` (`:127`) are exactly as approved in `review-r4-utc-day.md`. DW4's Toronto day (`check_as2c_client_copy.ts:159`) and DW12 (`:262-273`) are unchanged too. I rely on that review's Approve and do not repeat it. Its one Nit (DW12 could also check "Assessed on" and "Reviewed on" in the zone) stays where that review left it: optional, for AS-2cs.

## 2. Copilot finding A: the key must be in its own run's folder (migration.sql)
`prisma/migrations/20261205143000_shared__as2c_assessment_share/migration.sql:39`: the shape CHECK adds `split_part("file_key", '/', 2) = "assessment_id"::text`.
* **The service always passes it.** `share.ts:132` builds `assessment/${r.id}/client-copy-<12 hex>.<pdf|docx>`, and `:137` inserts `assessmentId: r.id`, so the folder and the column come from the same value. `r` is the row Prisma read from a `uuid` column, so `r.id` is Postgres' canonical text form (lower-case, hyphenated, 36 characters), the same as `"assessment_id"::text`. The lookup also lower-cases `aid` first (`:71`). `fileKey` is `stored.key`, and the regex on that column already required the `assessment/` prefix, so that is the key built at `:132`. The 32/32 run on this head confirms every share in the suite passes the new rule.
* **The comparison is exact.** The regex fixes the shape as `^assessment/<36>/client-copy-…$` with no other `/`, so `split_part(…, 2)` is the whole folder segment. Equality with the uuid's text form leaves no room for case, prefix or suffix tricks. An upper-case or other non-canonical folder fails: it matches the regex's character class only in lower-case, and equality needs the canonical form. Both columns are `NOT NULL`, so the CHECK can never be left unknown.
* **It stays additive.** The CHECK belongs to the table this same migration creates. The migration is not on `origin/main` (`git ls-tree origin/main prisma/migrations/` has no AS-2c folder), so no deployed database applied the earlier text. The builder reports check-migration-additive 59/0 and migration-slots PASS. The header's "one new table … one check" is still true.
* **rollback.sql still matches.** It drops the table, which takes the constraint with it, then the stamp function and the `_prisma_migrations` row. Nothing new needs undoing.
* **The test proves it.** `check_as2c_client_copy.ts:219-220` inserts a row for run `aP` whose key sits in `aNeutral`'s folder (same firm A) and expects the `fo_assessment_share_shape` error. That key passes the old regex, so only the new condition can refuse it. Postgres checks CHECK constraints before the foreign key, so the error names the shape check. The builder's mutation 1 (condition removed) fails this case. This fixes the root cause: the database now refuses the mismatch, so it is no longer only the service's habit.

## 3. Copilot finding B: a rule with no source prints the Sample label (share.ts)
* `share.ts:116`: `!x.source || "sample" in x.source ? "Source: Sample (not an official value)" : …`. The no-source branch now gives the same string, character for character, that the copy already printed for a Sample source. AGENTS rule 4 (unsourced values are labelled Sample) is met.
* **Nothing else prints "not given" for a source.** `grep -rn "not given"` over `api/src`, `engine`, `web` and `prisma` finds only code comments and the maintenance page's "Estimated end: … not given" (`platform/maintenance/state.ts:255`), which is not a source. The copy template's factor line (`client-copy-template.ts:31`, `{words}: {state}. {source}`) takes only this field.
* **The test proves it.** `check_as2c_client_copy.ts:251-260` saves a run whose rule has `"source": null`, reviews it, shares it, and requires `Sample unsourced rule: Met. Source: Sample (not an official value)` with no "not given" anywhere in the copy. A share that does not return 201 makes the text `status N`, so the case fails rather than passing on nothing. The builder's mutation 2 ("not given" restored) fails it. This is a root-cause fix: the single place that builds the label is the one that changed.

## Checks run
* Read `git diff 3008530755 29aaf189d2`, `git diff b00b9e6724 29aaf189d2 -- share.ts`, the migration and rollback.sql at head, `share.ts:60-145`, and the tech lead's comment 7441794724.
* As the brief asked, I ran no DB suites and started no servers. I rely on the builder's evidence: check_as2c_client_copy 32/32, both mutations red, migration-slots PASS, check-migration-additive 59/0, utc-day-check ok. j_107 and the related suites are being run separately.

## Note (not a finding)
A builder or qa database that applied the earlier text of this migration (any isolated copy made before `29aaf189d2`) will see a Prisma checksum mismatch. Those copies need a fresh database, which the tech lead's brief already asks for ("on a fresh copy"). Main and the demo never had the earlier text.

Reviewer: Approve 29aaf189d2737b956d5afab80de965043bb6b219

Verdict: Approve 29aaf189d2737b956d5afab80de965043bb6b219

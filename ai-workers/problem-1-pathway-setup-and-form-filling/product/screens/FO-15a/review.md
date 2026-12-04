# FO-15a review, round 1: the lead's assessment record (schema only)

0 Important, 2 Nit, 0 Pre-existing

* **Row:** FO-15a (the lead's facts and frozen assessments; part of R1.106, pathway assessment AS-1, and R1.107, AS-2 client copy). Branch `claude/focused-gauss-ob7lkd`, head `271a4756ea741537468749a120fc3f514a28efb6`, diff `origin/main...271a4756`.
* **Risky PR** (schema and migration, REVIEW.md §5). The tech lead reads the migration before the label (P-600, P-601).
* **Reviewer:** a fresh context that did not build it. Ports used: scratch databases on 127.0.0.1:54329 only. Nothing ran on :4400. Live AI was off; cost US$0.

## What I ran (on the head commit)
| Check | Result |
|---|---|
| `tests/check_fo15a_assessment_schema.ts` | 34 passed, 0 failed |
| `check_pf12_walls.ts` / `check_pf21d_fo_eraser.ts` / `check_fo9b_merge.ts` / `check_fo1a_sales_schema.ts` | 110/0, 57/0, 88/0, 124/0 |
| Drift check: every migration applied to a new database, then `prisma migrate diff --from-config-datasource --to-schema prisma/schema` | "This is an empty migration": no drift anywhere, so the Prisma part of `migration.sql` matches the schema exactly |
| `migration-slots.py check origin/main..271a4756` | PASS: 1 new migration, later than main's newest (20261203115100) |
| Break-it as the app's data role `xr_data` (and `xr_app`, `xr_staff_bypass`) | See the next table |

| Attempt as `xr_data` in firm A's session | Outcome |
|---|---|
| Insert an assessment with `created_at` = 2000-01-01 | Stored. The time is the database's (`fo_assessment_stamp`). |
| Insert firm B's assessment | Refused by the row-level policy |
| `UPDATE fo_assessment` | Permission denied (grant revoked). The trigger is a second barrier. |
| `SET session_replication_role = replica` (the trigger bypass) | Permission denied |
| `ALTER TABLE … DISABLE TRIGGER` | Refused: "must be owner". The owner is `xr_studio`. `xr_data` has no TRIGGER privilege. |
| Move its own fact to firm B and firm B's person | Refused by the row-level policy (WITH CHECK) |
| Call `fo_assessment_kept()` directly | Permission denied (EXECUTE revoked from PUBLIC) |
| `has_table_privilege` UPDATE, DELETE or TRUNCATE on the three insert-only tables, for `xr_app`, `xr_staff_bypass` and `xr_case_lookup` | All false |

## The Done-when lines: a pass and a fail each
| Line | Fail test | Pass test | Held? |
|---|---|---|---|
| DW1: updating `result` is refused by the trigger | Refused, matching the trigger's own message (run as the cluster owner, so the trigger itself is what refuses) | The result is unchanged | Yes |
| DW2: delete refused | Delete refused; truncate cascade refused | Both rows are still there | Yes |
| DW3: an empty override reason is refused by the check | Empty and blank reasons are refused, naming `fo_assessment_override_reason` | An override with a reason is stored | Yes |
| DW4: an override of another firm's assessment is refused by the composite key | Refused, naming the composite foreign key. So are another firm's person or prospect on an assessment, another firm's person on a fact, and a review of another firm's assessment. | Firm B overrides its own | Yes |
| DW5: a second fact for the same person, role and key is refused | Refused, naming the unique index | The spouse's fact with the same key, and another key, are accepted | Yes |
| DW6: the migration re-stamps cleanly (P-600 (d)) plus rev 16.7 | A second apply is refused | Found by pattern, not hard-coded. Its stamp is later than all earlier ones and unique. The rollback names its own folder, runs in one transaction, leaves 0 objects and clears its `_prisma_migrations` row. The migration applies again, then the later ones apply on top. | Yes |

Rev 16.7 holds: the test applies migrations only up to its own, checks there (`check_fo15a_assessment_schema.ts:36`), and applies the later ones last (`:126-129`). It never assumes it is the newest. On this head there are 0 later migrations.

## Specific checks the tech lead asked for
* **Additive migration:**
  * It creates 3 enums, 4 tables, indexes, foreign keys, checks, 2 functions, their triggers and the wall.
  * It changes no existing object. The only grant changes are a REVOKE on its own new tables and the usual CREATE grant and revoke pair for `xr_wall_reader`, the same as FO-14.
* **PF-12's wall (firm separation):**
  * All four tables have row-level security enabled and forced, with the `pf12_firm` policy (USING and WITH CHECK).
  * Each has the `0_pf12_firm_first` trigger, which sorts before `fo_assessment_*`, so it fires first.
  * Both functions are SECURITY DEFINER, owned by `xr_wall_reader`, with `search_path = pg_catalog, public, pg_temp` and no EXECUTE for PUBLIC. This matches FO-14 line for line.
* **Rollback (`rollback.sql`):**
  * It drops the tables first, which removes their policies and triggers, then the functions, then the enums, then its own `_prisma_migrations` row. The order is correct.
  * The suite runs it with `-1`, so it runs in one transaction.
* **Nullable composite key `(firm_id, prospect_id)`:**
  * The default MATCH SIMPLE skips the check only when `prospect_id` is NULL, which is the intended "no prospect".
  * `firm_id` is NOT NULL and also carries the person key, so a NULL cannot open a way to another firm's rows.
  * Pointing at another firm's prospect is refused, and the test proves it.
* **Knock-on inventories:**
  * Merge STAYS, for both columns. It is honest: assessments are insert-only, and moving facts would collide with the unique key.
  * Erasure KEEP, under the new class `assessment_not_yet_erasable` (`eraser.ts:103-104`, words at `:135`). These rows are counted, and any count above 0 gives the outcome KEPT (`eraser.ts:177,191`), never a false COMPLETED.
  * PF-21d's generic guard ("every table classified KEEP is counted", `check_pf21d_fo_eraser.ts:247-250`) and FO-9b's "every person column is classified" guard both cover the new columns.
  * Overrides and reviews have no person column. They exist only under a counted assessment.
* **Files outside the row's Touch list:** the merge and erasure inventories, the eraser and FO-1a's list of function prefixes. Each is named in the PR, with the suite that was red without it (judgement rule 12).

## Findings
1. **Nit: test proves nothing, for one protection.**
   * The test's header says DW1 also covers "the app's own update in its firm too" (`tests/check_fo15a_assessment_schema.ts:3`). No line runs that update as `xr_data`.
   * The `REVOKE UPDATE, DELETE, TRUNCATE … FROM xr_data` (`migration.sql:159`) can be removed and the suite still passes 34/34.
   * By hand, I confirmed the revoke holds today: "permission denied".
   * Fix: add one line to the test, an update as `xr_data` in firm A's session that is refused with "permission denied for table fo_assessment", plus `has_table_privilege('xr_data', …, 'UPDATE')` = false. Or drop the claim from the header.
2. **Nit: missing foreign-key index.**
   * `fo_assessment_firm_id_prospect_id_fkey` (`migration.sql:108`) has no index on `(firm_id, prospect_id)`. Only `(firm_id, person_id, created_at)` is indexed (`front-office-assessment.prisma:78`).
   * As a result, a check when a prospect row is deleted, and any "assessments of this prospect" read, scan the whole table.
   * Fix: add `@@index([firmId, prospectId])` and its CREATE INDEX line. FO-15b can carry this if it is the first reader by prospect.

## Questions (left-out work to name, REVIEW.md §1)
1. **Merge, for assessments.** The merge inventory's reason (`duplicates/merge/columns.ts:37`) says "FO-15b's reads take every record merged into the asked one, down the chain". FO-15b's row (`BACKLOG.md:904`) does not say this. The PR's Question 2 covers only facts. The tech lead should add the line, for both assessments and facts, to FO-15b's row.
2. **Erasure.** The assessment records are kept and named "not yet erasable". No row carries their clearing yet (the PR's Question 1). AG-3-1's "immutable" sits against the person's right to erasure; that is Unconfirmed: no counsel. The clearing needs an X-row or an FO-15b line, like FO-14's narrow exception.

## Journey test (reviewer role), score: N/A of 10
This row has no screen and no route, so no surface exists that a person can walk. Each of the ten criteria is N/A. The data-level journeys and break-it pass (8 attempts, all held) are in `journey-test-reviewer-2026-12-04.md` in this folder. The builder's j_106 and j_107 results are partial by design: they wait on FO-15b, AS-1c and AS-2c.

## What I could not check
* The real demo database's migrate: :4400 is off limits.
* CI's full run of every suite: the PR's own check runs it.

**Verdict: Approve** (no open Important finding; the 2 Nits are optional).

Reviewer: Approve 271a4756ea741537468749a120fc3f514a28efb6

---

# FO-15a review, round 2 (diff only, P-277): `271a4756..d3dfc418`

0 Important, 2 Nit, 0 Pre-existing

* **Scope:** only `git diff 271a4756ea741537468749a120fc3f514a28efb6 d3dfc418acc9758a1e2812e346cdb7d722c4093e` (REVIEW.md §6). Code in the diff: `migration.sql` (the checks, the stamp trigger, one index), `front-office-assessment.prisma` (one index), `import-targets/person.ts` (2 LINKS rows), `tests/check_fo15a_assessment_schema.ts` (+10 checks). The migration is not on `main` yet, so editing it in place is safe.
* **Risky PR** (schema and migration, §5). Round 1 had one Important (breaker F1). It is fixed and tested; see below.
* Scratch databases on 127.0.0.1:54329 only (PostgreSQL 18.3, UTF8, C locale), dropped afterwards. Nothing ran on :4400. No model call, cost US$0.

## What I ran (on `d3dfc418`)
| Check | Result |
|---|---|
| `tests/check_fo15a_assessment_schema.ts` | 44 passed, 0 failed (34 in round 1, plus 10 new) |
| `tests/check_pf10t_targets.ts` | 38 passed, 0 failed. It runs the import-undo "linked since" query, so the 2 new LINKS rows name real columns. |
| `tests/check_pf21d_fo_eraser.ts` | 57 passed, 0 failed |
| Drift: all 209 migrations applied with psql to a new database, then `DATABASE_URL=… npx prisma migrate diff --from-config-datasource --to-schema prisma/schema --script` | "This is an empty migration". The new `@@index([firmId, prospectId])` and its `CREATE INDEX` match. |
| The regex's characters, decoded from the file | Every one of the 11 uses is the same class: `[^[:space:][:cntrl:] U+00A0 U+1680 U+180E U+2000-U+200F U+2028-U+202F U+205F-U+2064 U+3000 U+FEFF]` |

## The breaker's F1 and F6 reproductions, rerun as `xr_data` in firm A's session
| Attempt | Round 1 | Now |
|---|---|---|
| RERUN reason `E'\t\n'`, `U&'\00A0\3000'`, `U&'\200B'`, `E'\t\r\n'`, `U&'\00A0\2003\3000\200B\FEFF'`, `''` | Stored | Refused, `fo_assessment_rerun_reason` |
| Override reason `E'\t\n'`, `U&'\00A0\3000'`, `U&'\200B'`, `E'\t\r\n'`, `''`, `E'\u0085'` | Stored | Refused, `fo_assessment_override_reason` |
| Disclaimer `E'\n\t'`, `''`, `U&'\3000\200B'` | Stored | Refused, `fo_assessment_shape` |
| `created_by` / `set_by` of `E'\t'` | Stored | Refused, `fo_assessment_shape` / `fo_assessment_fact_shape` |
| MANUAL reason `''`, `E'\t'` (F6) | Stored | Refused, `fo_assessment_shape` |
| Pass cases: RERUN reason `E'\tNew answers\n'`, override reasons `'Reviewed (Sample)'`, `é`, `中` | Stored | Stored |

The escapes work in PostgreSQL 18's regex engine (ARE): the class is built from literal UTF-8 characters, and each one is refused above.

## Each round-1 finding
| # | Finding | Status | Evidence |
|---|---|---|---|
| Breaker F1 (Important) | Blank text: `btrim()` let tabs, line breaks and invisible spaces through | **Resolved: root cause.** Every "not blank" check now uses one "has words" class instead of `btrim()`, on all 11 columns the breaker listed (`migration.sql:126-140`). | The table above. Fail tests: `check_fo15a_assessment_schema.ts:84` (5 blanks on a RERUN), `:97` (the same on an override), `:86` (disclaimer). Pass test: `:87`. Each would fail on the round-1 checks. |
| Breaker F2 (Nit) | A fact's `set_at` was whatever the caller sent | **Resolved.** `fo_assessment_stamp` also covers `fo_assessment_fact`, BEFORE INSERT OR UPDATE (`migration.sql:149-150,157`). | As `xr_data`, a backdated insert (1990) and a backdated update (1980) were both stamped with the current time. Tests `:114`, `:116`. |
| Breaker F3 (Nit) | A prospect from the same firm but a different person is accepted | **Resolved with a reason, accepted.** The firm wall holds (the composite key). Matching the prospect to the person is FO-15b's job, because it writes the row. | See Questions. |
| Breaker F4 (Nit) | No size cap on JSON | **Resolved.** `octet_length(result::text) <= 1000000` and `octet_length(value::text) <= 20000` (`migration.sql:125,128`). | As `xr_data`: a 1,000,001-byte result and a 20,001-character value are refused; a value of 19,992 bytes is stored. Tests `:88`, `:117`. |
| Breaker F5 (Nit) | The import undo did not list the new tables | **Resolved.** `fo_assessment_fact` (`set_at`) and `fo_assessment` (`created_at`) are added to `LINKS` (`person.ts:51`). Because of F2's stamp, `set_at` is now a real "worked on since" time. | `check_pf10t_targets.ts` 38/0 runs the query. There is no test that fails on this line alone, which is acceptable for a Nit. |
| Breaker F6 (Nit) | A MANUAL run could store an empty reason | **Resolved** (the same class, `migration.sql:130`) | Test `:85` |
| Reviewer Nit 1 | No test of the `xr_data` revoke | **Resolved.** Update, delete and truncate as `xr_data` are refused with "permission denied" (`check_fo15a_assessment_schema.ts:71-73`). Without the revoke, the update would hit the trigger's message instead, so the test would fail. | 44/0 |
| Reviewer Nit 2 | No index for the prospect key | **Resolved** (`front-office-assessment.prisma:79`, `migration.sql:93`) | Drift is empty |

## New findings (in the diff only)
1. **Nit: the "has words" class misses some invisible characters.**
   * Bug class: incomplete blank check.
   * The comment at `migration.sql:120-122` says the class covers "invisible Unicode space or format character". Some invisible characters are not in it, and as `xr_data` each of these was **stored** as an override reason: `U+00AD` (soft hyphen), `U+034F`, `U+115F`, `U+3164` (Hangul fillers), `U+2066-U+2069` (direction isolates), `U+FE0F` (variation selector) and `U+E0020` (tag space).
   * This is not Important. Each one has to be typed on purpose, the wall and the attribution still hold, and FO-15b's own input check comes first.
   * Fix: add the rest of Unicode's Default_Ignorable_Code_Point set, at least `­͏؜ᅟᅠ឴឵⁥-⁯ㅤ︀-️ﾠ\U000E0000-\U000E0FFF`. Or narrow the comment's claim.
2. **Nit: invisible literal characters in the migration source.**
   * Bug class: unreadable source.
   * The class is written with raw invisible UTF-8 characters (`migration.sql:123-140`). In a diff it shows as spaces. An editor that normalises whitespace would change it without anyone noticing; the tests catch only the 4 characters they use.
   * Fix: write it with regex escapes, for example `'[^[:space:][:cntrl:]  ᠎ -‏…]'`. I checked that this form works in PostgreSQL 18: `E'\t' ~ '[^[:space:][:cntrl:]  -‏]'` returns false, and `'a' ~ …` returns true.

## Questions (left-out work to name, §1)
1. **F3, for FO-15b's row:** FO-15b's write path must check that `prospect_id`'s subject is the assessed person, with a fail test. The database checks only that both are in the same firm.
2. Round 1's Questions 1 and 2 (merge reads down the chain; clearing kept assessments on erasure) are still open for the tech lead.

## Journey test (reviewer role), score: N/A of 10
This row still has no screen or route. The data journeys this round ran are the rerun reproductions above (24 attempts, every one as expected), plus the 44 suite checks. The round-2 note is in `journey-test-reviewer-2026-12-04.md`.

**Verdict: Approve.** No Important is open. Breaker F1 (the only Important) is fixed at the root cause and tested both ways. F2, F4, F5 and F6 are fixed. F3 is resolved with a reason I accept. The 2 new Nits are optional.

Reviewer: Approve d3dfc418acc9758a1e2812e346cdb7d722c4093e

---

# Fresh reviewer (whole head): `e29c26802cc43ad5d13fd42ad59b2523e7671ed9`

0 Important, 2 Nit, 0 Pre-existing

* **Scope:** the whole change, `git diff 44ad507f..e29c2680` (44ad507f is the merge base with the moved `origin/main`), REVIEW.md §6 past round 2. I had no earlier round on this PR. Row FO-15a (the lead's facts and frozen assessments; schema only, no screen, no route).
* **Risky PR** (schema and migration, §5).
* Ran on 127.0.0.1:54329 only (PostgreSQL 18.3), in a clean `git archive` copy of the head commit (see "Environment" below). Nothing on :4400. Live AI off, US$0. My scratch database is dropped.

## What I ran (on `e29c2680`)
| Check | Result |
|---|---|
| `tests/check_fo15a_assessment_schema.ts` | 45 passed, 0 failed |
| `tests/check_fo9b_merge.ts` | 88 / 0 |
| `tests/check_pf21d_fo_eraser.ts` | 57 / 0 |
| `tests/check_pf10t_targets.ts` | 38 / 0 (it runs the import-undo query, so the 2 new LINKS rows name real columns) |
| `tests/check_fo1a_sales_schema.ts` | 124 / 0 (the `fo_assessment_` prefix covers `fo_assessment_stamp` and `fo_assessment_kept`) |
| `tests/check_pf12_walls.ts` | 110 / 0 |
| Drift: a new database, all 209 migrations applied with psql, then `DATABASE_URL=<it> npx prisma migrate diff --from-config-datasource --to-schema prisma/schema --script` (`prisma.config.ts:7` reads `DATABASE_URL`) | "This is an empty migration". The `release_id TEXT` and `content_hash VARCHAR(200)` change in 5a3c4fa matches the schema. |
| `migration-slots.py check origin/main..e29c2680` against the moved main | PASS: 1 new migration, later than main's newest (20261203115100) |

**Environment (not a finding on this PR):** the shared working copy holds an **untracked** folder `prisma/migrations/20261204120000_platform-permissions__fo15b_assessment_keys/` from the FO-15b lane. With it present, `check_pf10t_targets`, `check_fo1a_sales_schema` and `check_pf12_walls` fail while applying that folder (duplicate `agent/assessment:view` in `platform_permission_key`). It is not in this PR's commits, so I ran every suite on a clean export of the head instead. FO-15b's lane should know its migration is unsafe to apply as it stands in this copy.

## The "has words" check with `\u` escapes, run as `xr_data` in PostgreSQL 18
The migration source is now pure ASCII (0 characters above U+007F), and all 11 uses are one identical class. With `standard_conforming_strings = on` (the default, and what Prisma runs with), the escapes reach the regex engine, which accepts `\uXXXX` and `\UXXXXXXXX` inside a bracket expression.

| Value, as `xr_data` | `~ W` | Expected |
|---|---|---|
| `E'\t\n'`, `E'\t\r\n'`, `''`, `E'\u0085'` | false | blank |
| `U&'\00A0\3000'`, `U&'\200B'`, `U&'\FEFF'`, `U&'\200E\200F'`, `U&'\2060\2064'`, `U&'\1680'`, `U&'\180E'` | false | blank |
| `U&'\00AD\034F\115F\3164'`, `U&'\2066\2069\FE0F'`, `U&'\FFA0'` | false | blank |
| `U&'\+0E0020'` (tag space), `U&'\+0E0061'`, `U&'\+0E007F'` | false | blank |
| `'Réexamen demandé'`, `'中文理由'`, `'한국어'`, `'سبب'`, `'कारण'`, `'👍'`, `U&'\1681'`, `U&'\00A0ok'`, `'1'`, `'-'` | true | words |
| `U&'\061C'`, `U&'\17B4\17B5'`, `U&'\180B'`, `U&'\+0E0100'` | **true** | blank (see Nit 1) |

## Done-when lines: a pass and a fail each
| Line | Fail test (`check_fo15a_assessment_schema.ts`) | Pass test | Held? |
|---|---|---|---|
| DW1: updating `result` is refused by the trigger | `:70` (as the owner, so the trigger is what refuses, matched on its message); `:72` as `xr_data` (grant revoked) | `:74` the result is unchanged | Yes |
| DW2: delete refused | `:76` delete, `:77` truncate | `:78` both rows remain | Yes |
| DW3: empty override reason refused by the check | `:101-103` empty, spaces, the 8 blank forms | `:100` | Yes |
| DW4: override of another firm's assessment refused by the composite key | `:104` (plus another firm's person `:106`, prospect `:107`, fact person `:125`, review `:111`) | `:105` firm B overrides its own | Yes |
| DW5: a second fact for the same person, role and key refused | `:116` | `:117` spouse's same key, another key | Yes |
| DW6: re-stamps cleanly (P-600 (d)), rev 16.7 | `:145` a second apply is refused | `:136-144` found by pattern, stamp later and unique, rollback in one transaction leaves 0 objects and clears its row, re-applies; `:150` later migrations apply on top | Yes |

5a3c4fa's port change: `:94` stores the fake's `sample-release-visit-1` / `sample-hash-visit-1` (as `ports/fakes/eligibility.fake.ts:27` gives them); `:95` refuses a blank or 201-character id or hash. That matches `ports/eligibility.port.ts:20,25` (`z.string().min(1).max(200)`).

## Other checks
* **PF-12's wall:** all four tables have row-level security enabled and forced, the `pf12_firm` policy (USING and WITH CHECK) and the `0_pf12_firm_first` trigger, which sorts before the area's triggers (`migration.sql:174-182`). Suite `:131-132`: firm A's session sees only firm A's rows, and with no firm it sees nothing.
* **Insert-only:** the trigger refuses update, delete and truncate on `fo_assessment`, `_override` and `_review` (`:165-170`). The grants are also revoked from `xr_data` (`:171`). Both functions are SECURITY DEFINER, owned by `xr_wall_reader`, with a pinned `search_path` and no EXECUTE for PUBLIC. A fact is edited in place by design (AG-3-2). Its time is stamped on insert and update.
* **Rollback:** drops the tables, then the functions, then the types, then its own `_prisma_migrations` row. The order is correct, and the test proves it.
* **Knock-on files:**
  * Merge: STAYS for both person columns (`merge/columns.ts:37-38`).
  * Erasure: KEEP, counted under `assessment_not_yet_erasable` (`erase/columns.ts:39-40`, `eraser.ts:103-104,135`). Any count above 0 gives KEPT, never a false COMPLETED.
  * Import undo: the LINKS rows use real columns (`import-targets/person.ts:51`).
  * FO-1a's prefix list (`check_fo1a_sales_schema.ts:442-445`).
  * These are the same inventories FO-14 touched for its person tables. None is missing.
* **Fact key format** (`^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$`, at most 120): it agrees with the house fact-key rule that refuses a segment starting with a digit (`tests/check_ai_drafting.ts:39`). The port's fake keys (`sample.travel_document`) fit.

## Findings
1. **Nit: incomplete blank check** (what is left of round 2's Nit 1, which was mostly fixed; not a new cause).
   * The comment at `migration.sql:120-122` claims "variation selectors" and "direction marks".
   * As `xr_data`, these still count as words: U+061C (Arabic letter mark), U+17B4-U+17B5, U+180B-U+180D and U+180F (Mongolian variation selectors), and U+E0100-U+E01EF (variation selectors 17-256).
   * Each has to be typed on purpose. The wall and attribution hold.
   * Fix: add `؜឴឵᠋-᠏\U000e0100-\U000e01ef` to the class (11 places), or narrow the comment.
2. **Nit: test proves nothing (one side).**
   * The "has words" pass cases in the suite are ASCII only (`:89`, `:94`, `:100`). A class that swallowed a letter range (for example a mistyped ` -￿`) would still pass 45/45.
   * I checked by hand that accented, CJK, Hangul, Arabic and Devanagari text passes (table above). The suite should prove it too.
   * Fix: add one pass line, such as a RERUN reason `'Réexamen 中文 한국어'`, stored.

## Questions (left-out work, §1)
Round 1's Questions 1-2 and round 2's Question 1 are still open for the tech lead: merge reads down the chain, clearing kept assessments on erasure (Unconfirmed: no counsel), and FO-15b checking that the prospect belongs to the assessed person. I am not raising them again.

## Journey test (reviewer role), score: N/A of 10
There is no screen or route, so none of the ten criteria applies. The data journeys are the `xr_data` regex trials above (34 values, 30 as expected, 4 shown under Nit 1) and the 45 suite checks. The note is appended to `journey-test-reviewer-2026-12-04.md`.

**Verdict: Approve.** No Important finding is open. Every Done-when line has a pass and a fail test. Drift is empty, the wall, the insert-only triggers and the rollback hold, and the knock-on files are complete. The 2 Nits are optional.

Fresh reviewer: Approve e29c26802cc43ad5d13fd42ad59b2523e7671ed9

## Diff-only review of bd6c1e4

Scope (REVIEW.md §6, diff only): `git diff 4fa6c558..bd6c1e48`, 2 files, 5 lines. CI fix, symptom (the two text checks read literal text; behaviour was already right).

**0 Important, 0 Nit, 0 Pre-existing.**

* `prisma/migrations/20261204060000_shared__fo15a_assessment_record/migration.sql:178-179`: the combined `ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY` is now two `EXECUTE`s, ENABLE then FORCE, still inside the same loop over the same four tables (`fo_assessment_fact`, `fo_assessment`, `fo_assessment_override`, `fo_assessment_review`) and still before the `pf12_firm` policy and the `0_pf12_firm_first` trigger. Same end state, same order; behaviour unchanged.
* `prisma/schema/front-office-assessment.prisma:1-3`: comment re-wrap only, `Owner: the front office.` now on line 1. No model line changed.
* Nothing else in the diff.

Re-run at bd6c1e4 (studio, local DB 127.0.0.1:54329): `tests/check_prisma_schema.ts` 8 passed, 0 failed; `tests/check_pf8b_f7_data_walls.ts` 17/17 passed; `tests/check_fo15a_assessment_schema.ts` 45 passed, 0 failed.

**Verdict: Approve** bd6c1e487a91f809fbb5133828ade38d01bdc638

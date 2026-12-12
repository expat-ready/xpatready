# AG18-CASE (R1.35) review, round 1

Reviewed: branch `claude/runtime-ag18-case`, head **656d8761122a3570f08af0a21027ac83a678140c** (`git diff origin/main...656d8761`, 13 files).
Reviewer: an independent Claude Code reviewer, following root `REVIEW.md`. The PR is risky (REVIEW.md §5) because it adds a schema migration, so each Important must be fixed, or resolved with a one-line reason, before Approve.
Row: runtime, no new screen. Journey test: **not scored**. No screen changed, and the caller asked for no browser walk unless one was needed. The engine path was exercised in process instead (below).

**3 Important, 3 Nit, 1 Pre-existing**

## What I ran
* `zsh tools/isolated.sh rev_ag18case 4761 start --ttl 60`, then `npx tsx --tsconfig api/tsconfig.json tests/check_ag18_case.ts 4761 xr_studio_rev_ag18case`: **25/25 passed**. The copy was stopped afterwards.
* `EXPLAIN` of the new case-search predicate with `enable_seqscan=off`: a BitmapOr of `runtime_case_workspace_id_firm_id_case_number_key` and the new `runtime_case_firm_id_old_system_number_idx`. The new index is used.
* Prisma probe on the same copy (a scratch script, not committed): `platformStaff.findMany({ where: { email: { equals: X, mode: "insensitive" } } })` produced `WHERE "email" ILIKE $1`. `se_ond.representative@…` matched `second.representative@…`, and `%` matched all 5 staff rows.

## Findings

**I1. Important. Unescaped LIKE wildcard: the client and owner lookups by email are pattern matches, not equality.**
* Where: `api/src/case-import-target.ts:146` (client: `foPerson … email: { equals: v.clientEmail, mode: "insensitive" }`) and `:159` (owner: `platformStaff.findFirst … mode: "insensitive"`).
* The bug: Prisma turns `equals` + `mode: "insensitive"` into `ILIKE $1` and does not escape `_` or `%` (probe above). `normaliseEmail` accepts both characters (`ports/matching.ts:16`).
  * A row for `a_b@x.com` finds the firm's client `axb@x.com`. The case opens for the wrong client: a similarity match with no person's confirm, which BR-2 forbids (AG-18-23 rule 1).
  * The owner lookup uses `findFirst`, so `j_smith@firm` can pick up `jxsmith@firm` as case officer.
  * When both people exist, the wildcard also raises a false `client_ambiguous`.
  * Firm isolation holds (both lookups are firm-scoped). The mistake is which record inside the firm gets matched.
* Also: the ILIKE cannot use `fo_person_firm_id_email_idx`, so every row's resolve, run twice (dry run and run), reads all of the firm's people.
* Fix: both columns are stored lower case by database checks (`fo_person_email_check`; `platform_staff_email_lower`), and `normaliseEmail` lower-cases the cell. Use plain `email: v.clientEmail` / `email: v.owner` with no `mode`. Add a test: a client `a_b@…` absent and `axb@…` present gives `client_not_found`.
* Bug class: unescaped LIKE wildcard / unintended fuzzy match.

**I2. Important. The dry run and the run decide differently: `resolve()` misses refusals that `createCase` then raises, and the run records them only as "Row: could not be saved".**
* The claim it breaks: the port's contract (`ports/import-target.ts`, the `resolve` doc: "the same answer in both for an unchanged firm") and the row's "the trial run shows 'Starts at: <stage>' on every row". With the firm unchanged, these rows show `CREATE` + "Starts at: …" in the trial run, then end as `ERROR write_failed` in the run (`engine.ts:370`).
* Refusals `resolve()` does not foresee, all deterministic at preview time:
  * **Client kind mismatch:** `resolve` finds only `displayKind: "PERSON"` clients (`case-import-target.ts:147`), but the program can be mapped to a Corporate pack program. `createCase` then refuses `CLIENT_KIND_MISMATCH` (`api/src/runtime.ts:403`).
  * **Representative of record:** in a firm with more than one licensed representative and no default, `openingTeam` returns a field error (`engine/runtime/team.ts:43`, called at `runtime.ts:358`). Every row of the batch fails in the run.
  * **Importer without case duty or full view:** an importer without the case duty fails `need(actor, "case")` (`runtime.ts:315`; AG-18-23 §8 requires `agent/case:create` beside `agent/import:run`). An importer with the own-cases-only view, when the owner or default officer is someone else, fails `staffWouldNotSee` (`runtime.ts:362`).
  * **Firm service's program not startable:** a `SERVICE:` pick whose program is not startable. `resolve` checks only `releases: { some: {} }` (`case-import-target.ts:178`), while `createCase` checks `startableMissing` (`runtime.ts:352`). The engine's `offered` check covers this only for `PROGRAM:` picks.
* Fix: in `resolve`:
  * refuse the kind mismatch as a named row reason (`groupOfCombination(tx, combinationId) === "corporate"` with a PERSON client);
  * check the opening team once per batch (the representative of record) and the importer's case duty;
  * check startability for a service's program.
* Each must be a reason with words, shown in the preview. Add a pass and a fail for the kind mismatch at least.
* Root cause: the target re-implements part of `createCase`'s guards instead of asking it. A `createCase` "check only" path would remove the class; that is the builder's choice, not required here.
* Bug class: preview/commit divergence.

**I3. Important (risky PR, rule): the migration exceeds the row's "at most one additive column".**
* Where: `prisma/migrations/20261212173000_cases__ag18_case/migration.sql:10-14`.
* The row's text (BACKLOG `AG18-CASE`: "**migration: at most one additive column (case-side baton)**") allows one column. The migration adds four: `old_system_number`, `automation_state`, `start_stage`, `submitted_on`.
  * `automation_state` is covered by Lead 14 (2).
  * `start_stage` and `submitted_on` are not. AG-18-95 field 7 says "No new field" (the stage is AG-07's `currentStageId`, the dates `CaseMilestone`).
* The PR raises this openly as Question (1), so it is not a silent deviation. On a schema PR it still needs a resolution before Approve (REVIEW.md §5).
* Fix: the tech lead's one-line answer to Question (1) on the PR (keep both until AG-07's stage list, or drop them). With that line this finding is resolved, and nothing in the code needs to change.
* Bug class: row limit exceeded.

**N1. Nit. A resumed row can turn into an error even though its case was made.**
* Where: `case-import-target.ts:206-207` with `runtime.ts:325-339`.
* The replay is guarded by a fingerprint over the whole request. That request includes values `resolve` re-derives on resume: the client's display name, and `caseOfficers`. If either changes between the crash and the resume (the client renamed, the owner deactivated), the resumed row gets a 409 "idempotency key already used…" and becomes `ERROR write_failed`. Its case exists, but no RUN row points to it.
* No second case is made, so DW6's claim holds; only the batch's tally and the case's link to its row are lost.
* Fix: fingerprint an import opening on `import:<batch>:<row>` plus the combination and client only.
* Bug class: stale read across a crash.

**N2. Nit. The audit lines disagree on an unassigned imported case.**
* Where: `runtime.ts:444`.
* After the commit, `createCase` writes "case officers <default officer>". The import's own line, and the ended team row, say the case is unassigned.
* Fix: say the default officer's row was ended in the import's line (it is in the team row's `endReason`), or pass `caseOfficers: []` if `openingTeam` is allowed to accept that.
* Bug class: misleading audit text.

**N3. Nit. "After today" uses the UTC day, not the firm's day.**
* Where: `case-import-target.ts:131`.
* A Vancouver firm importing in the evening accepts tomorrow's local date. Elsewhere the code reads the firm's day (`readFirmCalendar`).
* Bug class: time-zone day boundary.

**P1. Pre-existing. Imported openings skip the open-offer guard.**
* Where: `runtime.ts:463` with `runtime.ts:406`.
* `createImportedCase` always passes an `inTx` to `createCase`, so `OFFER_OPEN` (`given && !inTx && …`) never applies to an imported case. That guard exists to keep a won prospect's case opening from its offer.
* It comes from AG7-IMPORTCASE, not this diff. Log it for a later row.

## Checked and fine
* **Re-run key:** a crash between the case's own commit and the engine's row write is replayed by `import:<batch>:<row>`. `createCase` checks this key before and inside its advisory-locked transaction, so two jobs on the same row also get one case; the losing row write hits P2002, and the engine's `other` branch skips it. DW6 proves the crash case, and mutation M1 is recorded in the PR.
* **No lock between the two transactions:** the engine's row transaction holds only `FOR SHARE` on the combination or service (`import-programs.ts:29-32`). The opening's foreign keys take `FOR KEY SHARE`, which does not conflict. No advisory lock is taken, because the case target has no natural key.
* **Firm isolation:**
  * Client: `firmScope` on `fo_person` plus `firmId` on `case_client`; DW8.
  * Owner and service: `firmScope`.
  * Importer: `firmScope` on staff, and `createImportedCase` also refuses a batch of another firm.
  * Combinations are configuration-wide by design, as in `offeredCheck`.
* **Unassigned:** ending the default OFFICER row in the opening transaction matches PF-29c's own predicate (`case-tasks-host.ts:51`: no current `OFFICER`). The representative row stays.
* **Migration:**
  * Additive only: nullable columns, or a constant default (no table rewrite).
  * The three checks hold for existing rows (`NULL = NULL`-safe via `IS NOT DISTINCT FROM`).
  * The SUBMITTED/date coupling is tested (DW2 fail).
  * `rollback.sql` is one transaction.
  * The expression index has a precedent (`fo9a_duplicate_match`).
* **Search:** whole-value, upper case, firm-filtered. Hidden imported cases are counted in `hidden`, never listed. The ranking treats an old-number hit as exact.
* **Existing targets and engine paths:** `resolve`, `ruleWords` and `lines` are optional and read only where a target has them. `reasonWords` is unchanged without them, and `rowNumber` is optional on a strict schema. The builder reports pf10a/b/t and CLOSEDa green; I did not rerun them.

## Questions (left out, for the Lead's register)
* Find-door reach of AG-18-102 rule 2: `findQueryOf` sends a number only when the text matches `^[A-Za-z]{1,6}-?[0-9]…` (`ports/find.ts:39`) and inserts a dash ("OF2219" becomes "OF-2219"). Old numbers that are digits only ("2219"), contain a slash, or are stored without the dash cannot be found from Find. DW1's OF-2219 passes.
* AG-18-95 rule 4 says an unknown status text "starts at the first delivery stage". The code starts it at Submitted when a submission date is carried (dates win, as in rule 1). This looks right, but the card's wording differs.
* The PR's own Questions (2)–(4) (removing the check-only scaffolding target, undo of imported cases, Corporate clients by email) stay open for the Lead.

## To fix before Approve
1. I1: exact email equality for the client and owner lookups, plus a test with `_` in the address.
2. I2: `resolve` foresees the client-kind, representative-of-record, importer-duty and service-startability refusals as named row reasons, plus a test for the kind mismatch.
3. I3: the tech lead's line on Question (1) (four columns against "at most one").

Verdict: Changes 656d8761122a3570f08af0a21027ac83a678140c

# CS-98b part 1: fresh reviewer, whole head (REVIEW.md §6)

* Branch `claude/runtime-cs98b`, head `a4fe967a311386c0bd9488faa70627630fc08bb0`, against `origin/main` (`git diff origin/main...a4fe967a`).
* Scope: BACKLOG CS-98b part 1, "Open and set up an LMIA file". The brief is `design/briefs/CS-98b.md` with Lead 4's amendment (DW16 to DW18). The PR body is `qa/reviews/claude-runtime-cs98b.pr-body.md`. API only, no screen. This is a **risky PR** (schema, migration and permissions, §5).
* The reviewer had no earlier round on this PR. The earlier reports (r1, r2, break r1) were read only after these findings were written, to check for anything missed and to avoid repeating one.
* Suites re-run on the head (`run-suites.sh --only`, logs in `/tmp/fresh98b`): `check_cs98b_lmia_setup.ts` **46/46 PASS**; `check_cs98a_corporate_schema.ts` **33 passed, 0 failed, PASS**. Both match the builder's report.
* Journey test: **not applicable, no score.** This PR has no screen, and nothing changes at the demo until CS-98s1. No journey can be walked.

**1 Important, 3 Nit, 1 Pre-existing**

## Checked and sound
* **Firm scoping and RLS (row-level security).** Each file route goes through `locked()` or `file()`/`summary()`. These read the case under CS-K3's `caseScopeWhere` with the session's `firmId`, so another firm's file, or one the viewer may not see, gets 404. Client routes read `caseClient` by `id` and `firmId` (`setup.ts:78-84`). The new `corp_warning_pass` table carries CS-98a's full wall: ENABLE and FORCE RLS, the `pf12_firm` policy, `0_pf12_firm_first` and `corp_firm_fixed` (`migration.sql:288-292`). The composite FK runs to `corp_job(case_id, firm_id)`. The DW7 sweep (14 routes, all 404, firm B's row unchanged) passes.
* **Transactions and audit lines.** Every write runs in `run()`: it locks the case row (`for update`), writes one `lmia_file.*` line through `Audit` on the same `tx`, then calls `recomputeStep`. The opening uses createCase's `inTx`, so the job, positions, audit line, `case.opened` and the stored step commit or roll back with the case. `CS-98b 9` proves a rollback leaves no line, including on the opening.
* **Permission keys.** These match AG17-D28 and the brief, with no new key: show for reads; create for the proposal and the opening; edit for locations, job, positions, acknowledge and the override; waive-deficiency for waive. Read only gets 403 on waive and on the override DELETE (tested).
* **The opening gate.** It matches `open-for-client.ts` and `prospect-won.ts`:
  * WITHDRAWN or CHANGED offer → 409. An OPEN offer is used once, read again inside the transaction with `exceptCase`.
  * With no offer, `clearanceOfParty` is checked before the opening and again inside it under `lockParty`. A POTENTIAL_CONFLICT → 409 in the same words.
  * `case.opened` and the front-office line are written inside the transaction.
  * The idempotent replay skips the gate, as in `open-for-client.ts`.
  * createCase still holds the plan limit, the case number, the client and the pin.
* **Pinned release.** `factsOf` → `rulesOfCase` reads the newest `PackWorkPin`'s release, and the warnings, PATCH and stored wage check use it. Before a case exists, the proposal and the REQUIRED_FIELD test read the combination's newest release, which is the release createCase pins. No immigration value is in code: thresholds, caps and prevailing wages come from `corporate_rules`, and the fixtures are labelled Sample.
* **Migration.** It is additive: eight nullable columns, one new table, two CHECKs (on the new columns and table only), and a matching `rollback.sql`. The `migration-additive` and `migration-slots` results are in the PR body. The `check_cs98a` re-stamp change is reasoned and prints its diff; it is outside the touch list (Question 5, open).
* **Done-when tests.** Each has a pass and a fail. The three mutations in the body hit real guards.

## Findings

### I1 (Important): the region-list check rejects every CMA code, so REFUSAL_TO_PROCESS can never be raised on the cited rules
* **Bug class:** validation too narrow, a check switched off; the test fixture hides it.
* **Where:**
  * `api/src/case-delivery/corporate/setup.ts:111-117`. `addLocation` accepts a province or region code only if it is a current `reference_lists` row with `list === "REGION"`.
  * `checks.ts:98-100` raises the CRITICAL only when a location's region code equals a refusal row's `region`.
  * The shipped cited rules, `samples/lmia-rules.json`, have a REGION list of the 13 provinces and territories only (`:114-126`, Sample). All 30 refusal-to-process rows are keyed by `cma.*` codes (`:49` on; for example `cma.halifax`, `cma.calgary`). None of those codes is on the REGION list.
  * The test hides this. `tests/check_cs98b_lmia_setup.ts:86` puts `cma.sample` and `cma.refused` on its fixture's REGION list, which the real data never does.
* **Failure scenario:** On the cited release, staff add the employer's Halifax plant with `regionCodes: ["cma.halifax"]`. They get 400 "\"cma.halifax\" is not on the release's region list." Leaving the code out is the only way through, and then a low-wage file opened there raises no REFUSAL_TO_PROCESS CRITICAL. The AG-17-11 check this row adds is dead on real data, and it fails silently. This was introduced by the round-1 M3 fix (`61a302e5b4`), which fixed the symptom (free text) but cut off the codes the check matches.
* **Fix (root cause):**
  * Accept as region codes the release's REGION codes **plus** every region the release's own rule rows name (`restrictions[].region`, `prevailing_wages[].region`). Better still, accept a CMA list if the Lead prefers one in `reference_lists`; ask in the PR if so.
  * Add a fail-then-pass test whose fixture REGION list holds only provinces, as the shipped data does. The test adds a location with a refusal row's `cma.*` code (201) and expects the CRITICAL on a low-wage file there.

### N1 (Nit): the DW16 walk compares only `current_step`
* **Bug class:** the test proves less than it claims.
* In part 1, PATCH job, add or remove a position, waive and acknowledge never change the computed step: Set-up items are always started, and recruitment rows are CS-98c's. A recipe for any of these routes that skipped `recomputeStep` would still pass the walk.
* The one effect such a skip would have, a stale `placed_*` mark after the computed step reaches it (DW14), is not compared by `fresh()` (`tests/check_cs98b_lmia_setup.ts:122`).
* The DW16 "fail" (`:346-348`) sets the mark in SQL, so it proves the comparator, not a route.
* Fix: compare `placed_step` too, and before each recipe set up a mark the computed step has already reached.

### N2 (Nit): a low-wage proposal points to no combination
* **Bug class:** wrong recorded data, latent.
* `checks.ts:57` returns `combinations: []` for `low_wage`, and `setup.ts:180` then treats every combination as "differs". Confirming a real low-wage combination would demand a reason and record "stream chosen against the proposal".
* It is latent because `main` has only `lm.high_wage`. Name it in the PR body, so the row that adds a low-wage combination maps the band to its combinations.

### N3 (Nit): `step.ts:25` reads Compliance as soon as a start date is recorded
* **Bug class:** off-by-time.
* Any position with `startOn` and a worker moves a submitted file to Compliance, even when the start date is in the future or there is no decision yet. AG-17-18 says Compliance starts "at the first worker's start date".
* It is latent in part 1, which writes no `startOn`; CS-98e will. Compare `startOn` with today.

### P1 (Pre-existing): createCase writes its own "opened" line after its transaction commits
* **Bug class:** audit outside the transaction.
* `api/src/runtime.ts:446` (`this.audit.log(… "opened" …)` follows the `$transaction`). If the process fails between the two, a committed LMIA file has no "opened" line. This PR's own `lmia_file.file.opened` line is inside the transaction.
* Logged for a later row; not for this PR.

Already raised earlier and not repeated here: the reused idempotency key with a different body (break r1 m7), round 2's Nit 1 (a renamed client on an offer opening) and Nit 2 (REGION union).

## Questions (left-out work, for the Lead's X-rows; not findings)
* Sector caps (`naics:23`, `naics:311`, `naics:622`, `naics:623` at 20%) can never match, because the job holds an occupation and no employer sector (`checks.ts:102`). A construction or food-processing employer reads the 10% `low_wage.any` row instead: a CRITICAL that may be false, though it can be waived. This belongs with Question 3 (the cap formula) or a row that adds the employer's sector.
* The open questions 1 to 7 in the PR body (size, DW9 business number, cap formula, DW8, the cs98a test file, passing after submission, using the offer) stay with the tech lead and were not counted.

## Verdict
This is a risky PR, and I1 is open with a clear fix. To fix: **I1** (`setup.ts:111-117` and the test fixture at `tests/check_cs98b_lmia_setup.ts:86`).

Fresh reviewer: Changes a4fe967a311386c0bd9488faa70627630fc08bb0

---

# Round 2 (fresh reviewer, diff only): `a4fe967a..05fa9f891925ce6c7adf6001e609d38ec3d79487`

I read only `git diff a4fe967a311386c0bd9488faa70627630fc08bb0 05fa9f891925ce6c7adf6001e609d38ec3d79487` (P-277). The code changes are in `setup.ts` (one block) and `tests/check_cs98b_lmia_setup.ts`. I re-ran the suite on the head: `check_cs98b_lmia_setup.ts` **47/47 PASS** (logs in `/tmp/fresh98b-r2`).

**0 Important, 1 Nit, 0 Pre-existing**

| Round 1 | Status |
|---|---|
| I1: city-area codes were refused, so REFUSAL_TO_PROCESS could never be raised | **Fixed (root cause).** `setup.ts:113-118` now accepts the current REGION codes plus every region named by the release's own current `wage_thresholds`, `prevailing_wages` and `restrictions` rows. That covers the 30 `cma.*` refusal rows in `samples/lmia-rules.json`. The fixture's REGION list is now provinces only, as in the shipped data (`tests:86-87`). The new check "fresh review I1 pass" proves the city-area location is added (201), stored, and a low-wage file there raises the CRITICAL. The round-1 M3 fail (`SP.toUpperCase()`, `cma.unknown` → 400) still holds. |
| N1 to N3 | Answered in the PR body; Nits do not block. |

### N4 (Nit): the province field now accepts a city-area code
* **Bug class:** check too wide.
* `setup.ts:119` checks `b.province` against the same widened set, so `province: "cma.halifax"` is accepted.
* `thresholdOf` then finds no threshold row for that "province", so the proposal says it cannot propose. Staff choose the stream by hand, and the threshold is not checked.
* Fix: check `province` against the REGION codes only, and use the widened set for `regionCodes`.

## Verdict
No Important finding is open. This is a risky PR (schema and permissions), and I1 is fixed with a test.

Fresh reviewer: Approve 05fa9f891925ce6c7adf6001e609d38ec3d79487

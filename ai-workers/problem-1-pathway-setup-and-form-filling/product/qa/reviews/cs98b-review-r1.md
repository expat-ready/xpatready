# Review round 1: CS-98b part 1, open and set up an LMIA file (branch `claude/runtime-cs98b`)

4 Important, 3 Nit, 1 Pre-existing

* Reviewed head: `ed843c64e94a7855618d0325fb8105ab7467b9f6`, against `origin/main` (`git diff origin/main...HEAD`, 15 files, +1245/-2).
* Inputs read: root `REVIEW.md`, `product/rules/review-judgement-rules.md`, the brief `design/briefs/CS-98b.md` (with Lead 4's amendment, DW16-DW18), the PR body `qa/reviews/claude-runtime-cs98b.pr-body.md`, and the whole diff.
* This is a **risky PR**: it adds a schema migration and new permission-keyed routes. REVIEW.md §5 applies, so every Important must be fixed, or resolved with a one-line reason, before Approve.
* Journey test: does not apply. The PR is API only, there is no screen, and :4400 does not change. There is no journey score.

## What I ran (fresh isolated copy `rv_cs98b`, :4699, DB `xr_studio_rv_cs98b`; stopped and removed afterwards)

| Check | Result |
|---|---|
| `tests/check_cs98b_lmia_setup.ts 4699 xr_studio_rv_cs98b` | **36/36 passed, exit 0** (the PR's claim reproduces) |
| `tests/check_cs98a_corporate_schema.ts` on this head | **exit 1**: an exception at `:147` (`relation "corp_job" does not exist` while applying `20261213120000_shared__cs98b_lmia_setup`); see I3 |
| The same check, with `origin/main`'s migrations and test | 33 PASS, exit 0 |
| `CorpJobPatch.safeParse({ duties: "…" })` (zod 4.6.7) | `{"wageCurrency":"CAD","duties":"…"}`; `safeParse({})` → success `{"wageCurrency":"CAD"}`; see I2 |
| After the suite: the Sample company client of firm A | 7 cases open on it, 0 `fo_conflict_check` rows, 0 `case.opened` module events; see I1 |
| `corp_warning_pass` in `pg_class` | `relrowsecurity = t`, `relforcerowsecurity = t` (the wall is live) |

## What checks out

* **Firm scoping.**
  * Every case route goes through `locked()` or `file()` (`setup.ts:77-86`, `:180-185`). That is CS-K3's `caseScopeWhere` plus `firmId: ctx.firmId`, so another firm's file answers 404.
  * Client routes go through `company()` (`:68-74`).
  * `CS-98b 8` checks 14 routes, all 404, and firm B's row is byte-for-byte unchanged.
  * The new table carries PF-12's forced wall, the firm-first trigger and `corp_firm_fixed` (`migration.sql:45-50`). This is the same as CS-98a's `:278-282`.
* **Transactions.**
  * Every case write locks `runtime_case … for update`, writes, writes one audit line and calls `recomputeStep` in the same transaction (`setup.ts:206-301`).
  * The opening's job, positions, audit line and step run inside `createCase`'s `inTx`. `CS-98b 9` proves a forced rollback leaves nothing.
  * The location add holds an advisory lock.
* **Permission keys per route** (`routes.ts:17-63`) match the brief and AG17-D28 (no new key):
  * show for reads;
  * create for the proposal and the opening;
  * edit for job, positions, acknowledge and override;
  * `waive-deficiency` for waive.
  * Read only gets 403 (`CS-98b 7`, `DW18`).
* **Checks read only the release.**
  * `checks.ts` holds no immigration value; the fixtures are Sample.
  * The file's warnings read the case's pinned release through `rulesOfCase` (`summary.ts:133-137`), taking the newest pin, so an adopted release is read.
  * The proposal runs before any pin exists, so it reads the released corporate combinations. That is correct.
* **The migration** is additive:
  * eight nullable columns;
  * one new table;
  * a CHECK that holds for existing rows (all the new columns are null);
  * a rollback that drops only what it adds;
  * the latest stamp.
* **DW16** walks the controllers' own Nest metadata (not a hand-made list), and the PR's mutation is named.

## Findings

### I1, Important: the LMIA door opens a case on an existing client without the client door's rules (bug class: gate bypass, missing check)
`api/src/case-delivery/corporate/setup.ts:141-176` calls `Runtime.createCase(actor, { clientId, … }, inTx, "staff:<id>")` directly. On `main`, a signed-in staff member opens a case for an existing client through `openCaseForClient` (`case-clients/open-for-client.ts:93-123`) or `openCaseFromOffer`. These doors:
* check FO-13c's conflict-check clearance, before the opening and again under `lockParty` in its transaction;
* refuse a client whose "Open a case?" offer is still OPEN;
* write `case.opened` and the front office's audit line in the opening's transaction.

The new door does none of the three. The offer rule is skipped as a side effect: `runtime.ts:417` checks the offer only when `!inTx` ("openCaseFromOffer, the one caller that passes inTx"), and `openFile` now passes `inTx` too. The PR body's "What could break (1)" ("unchanged") is therefore not true.

* **Failure scenario:** a production firm opens an LMIA file for a company client with no clearing conflict check, or whose won-prospect offer is still open. The file opens 201 with no `case.opened` event. After that, `offerOf` reads the offer as USED, so the offer's own opening and its event never happen.
* **Evidence:** on the isolated copy, the suite's company client has 7 cases, 0 conflict checks and 0 `case.opened` events. QA-621 closed the persona route for exactly this reason ("cannot make a client with no conflict check", `runtime.ts:320-324`). `by = staff:` passes that guard.
* **Fix:** in `openFile`, run the client door's steps:
  * `clearanceOfParty` before the opening, and again inside `inTx` under `lockParty`;
  * the `offerOf(...).state === "OPEN"` refusal (409 `OFFER_OPEN`);
  * `case.opened` (`client_type: CORPORATE`) plus the `fo_company` audit line inside `inTx`.

  Better still, take these out of `open-for-client.ts` into one shared helper that both doors call.
* **Tests to add:**
  * fail: no clearing check → 409, no case;
  * fail: offer OPEN → 409 `OFFER_OPEN`;
  * pass: one `case.opened` with `client_type` CORPORATE.
* This needs one file beyond the brief's touch list (`open-for-client.ts`, if shared), so ask the tech lead (see Questions).

### I2, Important: every job PATCH overwrites `wage_currency` with CAD, and an empty PATCH is accepted (bug class: wrong data, silent overwrite)
`contracts/case-corporate.ts:52` gives `wageCurrency` a `.default("CAD")`, and `:78` builds `CorpJobPatch` by wrapping each field in `.optional()`. Under zod 4.6.7, the default still applies inside an optional property. `setup.ts:218-222` then spreads it into `corpJob.update`.

* **Failure scenario:** a job opened in USD (the contract allows any three capitals) gets `PATCH …/job { duties }`. The stored currency silently becomes CAD while the wage figure stays the same, so the wage is now read in the wrong currency (AG-16-22: never converted). The audit line lists `wageCurrency` as changed.
* **Second effect:** `PATCH {}` passes "Change at least one field." (`:79`) and writes a "Job details changed (wageCurrency)" timeline line.
* **Evidence:** the `safeParse` outputs in the table above.
* **Fix:** build the patch shape from fields without defaults (for example, one `currency` schema with no default, with the default added only in `OpenLmiaFileBody`).
* **Tests to add:**
  * pass: a USD file is still USD after `PATCH { duties }`;
  * fail: `PATCH {}` → 400.

### I3, Important: `check_cs98a_corporate_schema.ts` no longer runs (bug class: broken neighbouring suite)
* The brief's Done-when requires `check_cs98a_corporate_schema.ts` to "pass unchanged".
* On this head it throws at `tests/check_cs98a_corporate_schema.ts:147`. Its DW6 re-stamp applies `all.filter((d) => d !== NEW)` before CS-98a's migration, and that set now includes this PR's migration, which does `ALTER TABLE "corp_job"` (`migration.sql:4`) before `corp_job` exists.
* On `main` it passes (33 PASS, exit 0).
* **Failure scenario:** the CS-98a suite exits 1 for every later head. CS-98c, CS-98d and CS-98e add `corp_` migrations too, so each would hit the same failure.
* **Fix:** the root cause is in the CS-98a test's re-stamp. Apply the migrations earlier than CS-98a's, then CS-98a's, then the later ones in order, and compare the shape of the `corp_` tables.
* This touches a test outside the touch list, so state it in the PR and get the tech lead's OK (see Questions). Paste the passing result line.

### I4, Important: two of the brief's part-1 Done-when lines are neither tested nor named as left out (bug class: claim the tests do not prove, silent omission)
* The brief's Done-when (`CS-98b.md:75`) requires DW1-DW9 and DW13-DW18 for part 1.
* The PR's Done-when list maps the BACKLOG lines and DW16-DW18. It names DW9 as not built (Question 2), but says nothing of:
  * **DW8:** a newer release of the stream's combination → the file shows C9.5's adopt offer and stays on its version; adopting after submission → refused. There is no test and no mention.
  * **DW14's third clause:** "the computed step reaching it → the mark is cleared". The clearing branch is `step.ts:217-219`. No test exercises it: the AG-17-55 test covers forward and backward placing only, and DW18 clears the mark through DELETE. Removing `clear` from `recomputeStep` would leave all 36 checks green.
* **Fix:** add a DW8 pass and fail, and a DW14 auto-clear test. For DW14: place the file on Advertising & recruitment, start a recruitment item, write, and expect `placed_step` to be null. Alternatively, name DW8 as left out with the tech lead's OK.

### N1, Nit: the opening's proposal and prevailing wage are read outside its transaction (bug class: stale read, A622)
* `setup.ts:149` and `:153-156` read the newest release before `createCase`, and `createCase` reads its release separately (`runtime.ts:358`).
* If a release is published in between, `wage_check`, `prevailing_wage_minor` and `threshold_read` come from release N while the file is pinned to N+1.
* The warnings themselves recompute from the pin, so the impact is small.
* **Fix:** compute the stored wage check inside `inTx` from `rulesOfCase(tx, o.id)`.

### N2, Nit: no test proves the new table's wall (bug class: claim the tests do not prove)
* The PR says `corp_warning_pass` is "walled like CS-98a's seven".
* The migration does wall it, and I checked the live flags by hand, but no check asserts it. CS-98a's count of 7 only migrates up to CS-98a.
* **Fix:** add one line to the CS-98b test: forced RLS on, plus an insert as `xr_app` in firm B naming firm A's file refused.

### N3, Nit: one of the 14 cross-firm routes in `CS-98b 8` proves nothing (bug class: test proves nothing)
* `check_cs98b_lmia_setup.ts:203` acknowledges code `X`, which is 404 in any firm.
* **Fix:** use a code that is open on firm B's file, so the 404 comes from the firm check.

### P1, Pre-existing: `createCase`'s own "opened" audit line is written after its transaction commits
* `runtime.ts` (after the `$transaction` block, `this.audit.log(… "opened" …)`) writes the line outside the transaction.
* A crash between the commit and the line leaves a case with no "opened" line.
* This PR's own `corporate.file.opened` line is inside the transaction. Log the main line for a later row; do not fix it here.

## Questions (left-out or widened work, for the tech lead)
1. **Size:** 1,162 changed lines, above P-610's 800 (the PR's Question 1). This is a CI-enforced limit, so it is not a finding here; it needs the tech lead's ruling.
2. **DW9 (missing business number CRITICAL) is not built** (the PR's Question 2). It should become an X-row or an FO row as the PR proposes.
3. **The touch list is widened:** schema, migration, `api/tsconfig.json`, and the `MODULE.cases.rows/CS-98b.md` card. All are declared in the PR body, and the release Lead's migration read applies. Fixing I1 (`open-for-client.ts`) and I3 (the CS-98a test) widens it further.
4. **A low-wage proposal points to no combination** (`checks.ts:121`, `setup.ts:150`). Today's data has no low-wage combination, so this is correct now. Once one is released, confirming it (the proposal) will still demand a reason, against AG-17-9. The rule data needs a marker of a combination's band.
5. **Changing the wage or location** in `PATCH …/job` does not re-propose the stream or refresh `threshold_read` (AG-17-8, -9). Is that part 2's Change stream, or should the PATCH warn?
6. **Part 2 items** (Change stream, Copy from a previous LMIA, the AG-17-95 file check, DW10-DW12, DW15's retainer half) are named in the PR as the next PR.

Reviewer: Changes ed843c64e94a7855618d0325fb8105ab7467b9f6

# Fresh review: RQ-04 (R1.3, "a case's client kind matches its pathway"), whole head 0d5c8fb760

**2 Important, 2 Nit, 0 Pre-existing.**

The fresh reviewer (REVIEW.md §6) read the whole head `0d5c8fb760f1eac80aeb4b6e17e574638d779e7f` (`git diff origin/main...0d5c8fb760`, 11 files). This is a risky PR because it adds a migration (§5). The scope is the one the tech lead's ruling on #6563 amended it to: a PERSON client on a Corporate combination is refused by the API and by the database, and a COMPANY client on an Individual combination stays allowed (FO-98c, a won company's case on its worker's program). I formed my view before I read `review.md` and `break-report.md`. Neither of them raises the two Important findings below.

## What I ran (my own isolated copy and scratch clusters; never :4400)
* `check_case_rq04_client_kind.ts 4771 xr_studio_rq04f` on the fresh copy `rq04f` (configured checkpoint loaded): **17/17, exit 0**.
* `check_pf8b_f7_data_walls.ts 15467` (PF-8b F7, data statements in migrations behind the firm walls; throwaway PostgreSQL 18 cluster): **1 failed**. It names only this PR's migration (output under Important 1).
* `check_pf12_walls.ts` (PF-12, the database walls between firms): **110 passed, 1 failed**. It names only this PR's function (output under Important 2).
* I read the code paths that write `runtime_case.client_id` or `combination_id`: `runtime.ts:410` (`createCase`, which the offer door also uses), `case-stages.ts:266` ("Start next stage"), `prospect-won.ts:88-91` (a client changes kind only while it has no case, under the firm's opening lock) and `case-count.ts:59` (`groupOfCombination` uses the same Pathway read as the SQL `case_client_kind_of`).

## What holds
* **API (`runtime.ts:395-398`).** The check runs inside the opening's transaction, after the plan-limit check and the firm lock and before any row is written. It is a 409 in plain words with a field line, and the suite's A lines prove that nothing is written (case and client counts are unchanged). A new client gets its kind from the combination, so it always matches.
* **Trigger order.** `case_client_for_case` fires before `case_client_kind_match` (BEFORE triggers fire in name order), so a case written with no client passes, as line D shows. Filtering on `workspace_id` and `firm_key` leaves the refusal of another firm's client to the foreign keys, in their words (CS-K1, case clients, 65/65 per the builder).
* **The pre-check and the rollback.** On a superuser runner the pre-check stops the migration in words with the count and the first case, and leaves no trigger behind (line M). `rollback.sql` drops the trigger, the function and the migration row in one transaction.
* **`case-rule.json`.** The seven `programs` keys map to the right baskets. Line B has one pass per basket and two fails, and an unknown key stays PROGRAM_NOT_KNOWN. The engine code is unchanged.
* **CS-K1 fixture (`check_csk1_client.ts:177`).** The edit keeps what the line proves (a client of the firm is kept) on a Corporate combination that now needs a COMPANY client.

## Findings

**1. Important: the migration's existing-data check reads walled tables without lifting FORCE (PF-8b F7, data statements in migrations behind the firm walls).**
* Where: `prisma/migrations/20261212090100_cases__rq04_client_kind_match/migration.sql:44-54`.
* Bug class: the check passes without reading any row (a silent no-op under row security).
* Problem: `runtime_case` and `case_client` have FORCE ROW LEVEL SECURITY (CS-W4 part 3b, `20261207223000_shared__csw4_case_walls_4:25-41`). On a migration runner that is neither superuser nor BYPASSRLS (Amazon RDS's admin, the tables' owner: the case PF-8b F7 exists for), `SELECT count(*) … FROM runtime_case c JOIN case_client k` sees no firm and reads 0 rows. The check then passes and installs the trigger over cases that already break the rule. The row's "stops in words if one fails" then holds only on a superuser. Line M runs as `xr_studio`, which is superuser, so the suite cannot catch it. The house guard does catch it:
  `FAIL every data statement on a walled table runs with FORCE lifted in its own DO statement (62 guarded in 29 migrations): [{"migration":"20261212090100_cases__rq04_client_kind_match","table":"runtime_case",…},{…"table":"case_client",…}]`
* Fix: wrap the `$chk$` block in the F7 pattern. Copy `20261116030000_fo7mv_move_list/migration.sql:21-38` and its restore:
  * an `ARRAY['runtime_case','case_client']`;
  * `IF NOT (rolsuper OR rolbypassrls)`: `LOCK … ACCESS EXCLUSIVE`, then `NO FORCE ROW LEVEL SECURITY`;
  * the check;
  * FORCE put back in the same DO statement.
* Proof: `check_pf8b_f7_data_walls.ts` goes green.

**2. Important: the new trigger function on a walled table neither runs as the wall reader nor is on the named allow-list (PF-12, the walls between firms; CS-W4).**
* Where: `migration.sql:56-73`, against `tests/check_pf12_walls.ts:34-66` (`FIRM_FILL_INVOKER`) and its guard at `:146`.
* Bug class: a trigger function on a walled table is missing from the wall guard's list.
* Problem: `case_client_kind_match()` is `SECURITY INVOKER` on `runtime_case`. Every trigger function on a firm table must run as `xr_wall_reader` (definer, `search_path` pinned) or appear on the reviewed list with its reason. The suite fails on this head:
  `FAIL PF-12 guard pass: … every trigger function on a firm table runs as xr_wall_reader or is on the named allow-list … — ["runtime_case trigger function case_client_kind_match"]`
* Why INVOKER is sound here: it reads only a `case_client` row of the case's own workspace and firm key. Under the walls, the writing session is the case's firm (the policy's WITH CHECK and `0_pf12_firm_first` enforce it), so the firm's own client is visible. The earlier reviewer showed this by hand as `xr_app`. This is a missing list entry, not a hole in the walls.
* Fix: add `case_client_kind_match: "RQ-04: a case's client kind, reading the case's own firm's client in the caller's walls (another firm's client is the foreign keys' to refuse)"` to `FIRM_FILL_INVOKER` in `check_pf12_walls.ts`. That file is outside the row's touch list, so name it in the PR body as the CS-K1 fixture line is. The alternative is to make the function `SECURITY DEFINER` owned by `xr_wall_reader`, as CS-W4 did for the older guards.
* Proof: `check_pf12_walls.ts` goes green.

**3. Nit: "Start next stage" onto a Corporate stage answers a 500.**
* Where: `case-stages.ts:266`. `main.ts` does not map `case_client_kind_match`.
* Bug class: a database refusal with no API mapping.
* No Sample route crosses Pathways (`samples/routes.json`: `study_then_work`, both Individual), and nothing is written. Already listed in the PR body as Nit 1 / F1.
* Fix (follow-up row): a 409 mapping, plus the kind check in the stage preview.

**4. Nit: the trigger is not ENABLE ALWAYS, unlike `case_client_for_case` and `case_firm_*`.**
* Where: `migration.sql:72-73`.
* Bug class: rows written with the replica role skip the check.
* Writes made with the replica role (owner only) skip it. This is defensible for fixtures and restores. Already listed in the PR body as Nit 2 / F4.

## Questions (left-out work, P-582: for the tech lead to row)
* The database does not guard later changes to `case_client.display_kind`, or a program re-parented under a Corporate Pathway. No API path does either today. These are F2 and F3 in the PR body.
* The suite has no line that runs as a non-superuser. Line M, run as a non-BYPASSRLS owner, would have caught Important 1 inside the row's own test. `check_pf8b_f7_data_walls.ts` covers it for now.

## Journey score (reviewer role; one score for this check)
The row has no screen. The 409 reaches the existing opening screens as text. I walked the journeys through the API and the database on `rq04f` (port 4771), using the suite's lines plus a code read:
* the main path (a person on an Individual program, 201);
* the error (a person on a Corporate program, 409, nothing written);
* recovery (the same client on an Individual program, 201, client reused);
* the alternate (a company on a Corporate program, twice);
* direct writes (insert and both updates refused);
* the boundary ("Start next stage", 500, Nit 3; not reachable today).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Lines A and D, 17/17 |
| Next step obvious | 1 | "Open it for the employer's client", plus the `clientId` field line |
| Plain words | 1 | No code in the sentence |
| Feedback and state | 1 | "Nothing was opened"; counts 2:2 before and after |
| Correct data | ½ | Correct on the copy; on a non-BYPASSRLS runner the migration's existing-data check is void (Important 1) |
| Error recovery | ½ | Nit 3: a 500 on a stage start across Pathways |
| Accessibility and screen sizes | ½ | No new screen; the 409 on the opening screen was not walked |
| Speed | 1 | API answers well under 1 s in the run |
| Visual quality | ½ | Not applicable to an API row; not walked |
| Trust and sources | 1 | Values labelled Sample; AG-7-5 r1, P-493 (3) and P-952 (7) cited |
| **Total** | **8 / 10** | Pass (8 or more, no 0) |

What I could not check: a browser walk of the 409, a real RDS runner (Important 1 is shown by the house guard, not on RDS), and an intended user's unaided walk (D17 and D20 stay with the founder).

## Verdict
Changes. Both Important findings have clear, small fixes, each proved by an existing house suite. Because the PR is risky (a migration), each must be fixed or resolved with a one-line reason before Approve.

Fresh reviewer: Changes 0d5c8fb760f1eac80aeb4b6e17e574638d779e7f

## Re-review (diff only: 0d5c8fb760..80eb542176; REVIEW.md §6, the fresh reviewer's second round)

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff). Both earlier Important findings are fixed. Nits 3 and 4 stay as follow-ups, as before.

I read only `git diff 0d5c8fb760f1eac80aeb4b6e17e574638d779e7f..80eb542176058d93244d435300dc507865c1dbbc`: `migration.sql` (+17/-2), `check_pf12_walls.ts` (+4), the PR body, and this file as committed (the same as my copy).

* **Important 1: fixed (root cause).** `migration.sql:15-38` now handles the walls inside the `$chk$` DO block, in the PF-8b F7 shape of `20261116030000_fo7mv_move_list`:
  * the walls `ARRAY['runtime_case','case_client']`;
  * the `rolsuper OR rolbypassrls` test;
  * `LOCK … ACCESS EXCLUSIVE`, then NO FORCE on the tables that were forced;
  * the `0_pf12_firm_first` step-aside;
  * after the check, the gate enabled again and FORCE put back.

  When the check refuses, the transaction rolls back and the walls come back with it. The step-aside is not needed for a read-only check, but it matches the house pattern and does no harm.
* **Important 2: fixed.** `check_pf12_walls.ts:58-61` names `case_client_kind_match` in `FIRM_FILL_INVOKER`, with the reason I accepted in round 1: it reads only the client of the case's own firm, inside the caller's walls, and writes nothing. The PR body names this file outside the touch list.
* My runs at 80eb542176 (never :4400):
  * `check_pf8b_f7_data_walls.ts 15468`: **17/17, exit 0** (1 failed at 0d5c8fb760);
  * `check_pf12_walls.ts`: **111 passed, 0 failed, exit 0** (1 failed at 0d5c8fb760);
  * `check_case_rq04_client_kind.ts 4772 xr_studio_rq04g` on a fresh copy: **17/17**.
* Risky PR (§5): both Important findings are fixed, and none is open. The journey score stands at 8/10.

Fresh reviewer: Approve 80eb542176058d93244d435300dc507865c1dbbc

## Re-review 2 (diff only: c6c228066e..2017aaa0e9; a push after Approve, REVIEW.md §6)

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff).

I read `git diff c6c228066e..2017aaa0e9` (two files). I also checked `80eb542176..c6c228066e`, the commit between my last Approve and this range. It adds only my Re-review section to this file, word for word.

* **`tests/check_csw4_walls.ts:259-261`.** The pin on PF-12's allow-list size changes from `FILL_INVOKER.length === 32` to `=== 33`, with a comment naming RQ-04 and `case_client_kind_match`.
  * The pin is a census, not a guard. `FILL_INVOKER` (`:45`) is read from the keys of `check_pf12_walls.ts`'s `FIRM_FILL_INVOKER`, so the count only makes each addition a named change. The 33rd entry is the one this PR added, with its reason (Re-review, Important 2).
  * The guards on that line are unchanged: `open === ""` (no reader-run function runnable by `xr_app` or `xr_staff_bypass`), `invoker === ""` (no listed function is definer- or reader-owned) and the cross-firm temporary-table probe on `case_firm_fill`. Nothing is weakened.
* **PR body.** The sentence on what lies outside the touch list now names `check_csw4_walls.ts`. A new line records the CI `parts (14)` failure and the fix. Nothing else changed.
* **My run at 2017aaa0e9** (never :4400): `check_csw4_walls.ts`, **65 passed, 0 failed, exit 0**. This range does not touch the files behind the earlier runs (`check_pf8b_f7_data_walls.ts` 17/17, `check_pf12_walls.ts` 111/111, `check_case_rq04_client_kind.ts` 17/17), so they still stand.
* Risky PR (§5): no Important is open.

Fresh reviewer: Approve 2017aaa0e9db9fc27f72e51ffae1babf96314f26

Reviewer: Changes bed053bdc28cb3ca45f6d6db1a6b715c767df8fc
(Worse of the two round-1 verdicts. Reviewer: Changes, 2 Important, both fixed in 971283c65: I1 stale body, I2 DW6's fail case now runs the queue step itself. Breaker: Changes, 1 Important open: the reset is no longer one transaction; when another firm's case points at a demo combination it fails part way. Reports: product/screens/CS-W3-p2p3/review.md, break-report.md.)

Hand-over (CS-W3 p2 + p3, R1.3, lane 7; stop after the second round of 3 tries reached): state: check_csw3_firm_scope 72/72 on a fresh copy at 971283c65 (W1 fixed, DW6 on the queue step); touched-file suites exit 0; breaker Important open (reset atomicity). Next step: Question for the tech lead: (A, recommended) a narrow case_lookup definer that counts other firms' cases in the workspace, so the reset refuses 409 before deleting (one small migration), or (B) the whole reset in one transaction on the platform.demo.reset bypass use. Then a new try allowance, a DW7 fixture on a real combination, a fresh-copy re-run and review round 2 (diff since bed053bdc). Head: the records commit after 971283c656130e630ca3f0d55d690d1280259e73.

Lead 19 decision (pasted by the desk, word for word): "Lead 19 decision: (A), the narrow cross-firm case check with 409 and one migration. Not (B): the bypass role widens a permission path for a demo fix."

Hand-over (CS-W3 p2 + p3, R1.3, lane 7; the lane is at ~87% context and hands over to a fresh lane):
* **Done:**
  * Parts 2 and 3 are built. check_csw3_firm_scope passes 72/72 on a fresh copy at 971283c65, and the touched-file suites pass (exit 0).
  * Review round 1: the reviewer's 2 Important are fixed; the breaker's Important (reset atomicity) is open.
  * The Reviewer line `Changes bed053bdc` is above.
* **Left:** option (A), as Lead 19 decided.
* **Next step (fresh lane, `/next runtime CS-W3` on this branch):**
  1. `git fetch origin && git merge --no-edit origin/main` (this copy misses main's last 17 commits). Check `migration-slots.py` and take the migration baton.
  2. Write one migration, after main's newest stamp, named `<stamp>_csw3_reset_other_firms`, following `20261121100000_csw3_case_door`:
     * `case_lookup.case_other_firms_in_workspace(ws uuid, firms uuid[]) returns integer`: the count of `runtime_case` rows with `workspace_id = ws and firm_id <> all(firms)`.
     * `SECURITY DEFINER`, owned by `xr_case_lookup`, `SET search_path = pg_catalog, public, case_lookup`.
     * `EXECUTE` revoked from `PUBLIC` and granted to `xr_data`.
     * Column `SELECT (workspace_id, firm_id)` on `runtime_case`, plus the matching `TO xr_case_lookup` policy if the existing one does not cover it. Update DW8's expected function list (5 → 6).
  3. In `demo.ts` `wipe()`, before `wipeCaseSide`: if the count for the demo workspace and the Sample firm ids is above 0, `fail(...)` with 409 and plain words. Nothing is deleted.
  4. DW7: change the fixture to a non-Sample firm's case on the **real** Visitor visa combination. Pass: the reset answers 409 and every case and release is still there. Then remove the fixture and check the reset succeeds and empties the Sample cases. Keep the other-workspace case: it survives.
  5. Re-run on a fresh copy (`isolated.sh rt_csw3 4496 start PLATFORM_IDENTITY=local`; start the database with `pg_ctl` if a resumed container has it down). Then review round 2 on the diff since bed053bdc, with reviewer and breaker. Post `Reviewer: <verdict> <head>`.
* **Head:** the commit that adds this line, after 39cbd7b85dcacadc7a4ee7f9ebc8d5ec2a038e87.

Hand-over (CS-W3 p2 + p3, R1.3, round 2, fresh lane): state: Lead 19's (A) is built: migration 20261205060000_cases__csw3_reset_other_firms (case_lookup.case_other_firms_in_workspace, count only, owner xr_case_lookup, EXECUTE to xr_data) and the 409 in demo.ts wipe() before anything is deleted; DW7 on the real Visitor visa combination, DW8 at six lookups. origin/main merged (1faf7e989e; census conflict resolved, ALLOW 33). check_csw3_firm_scope 75/75 exit 0 on a fresh copy at 6b3d533b7f; the touched-file suites (7) exit 0; typecheck, graph, any-count and migration slots pass. Review round 2 (diff since bed053bdc): reviewer Approve, breaker Approve, 0 Important; the Nits (null element in the firms array, the count's reach to xr_data, a count-to-delete race by outside writes, the "one transaction" comment) are listed for CS-W4 in the body. The PR stays a draft, not labelled (the lane's brief). Next step: the tech lead marks it ready and labels it. Head: the commit that adds this line, after 6b3d533b7f2da49ba79a7798aa9ddd06b7de4ce8; the Reviewer: Approve line names it.

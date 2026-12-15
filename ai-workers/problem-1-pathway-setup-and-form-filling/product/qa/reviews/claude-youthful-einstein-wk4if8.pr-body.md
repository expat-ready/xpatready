Title: runtime: RESET-CASE-CLIENT — the demo reset clears case clients of a deleted workspace (D1 break M1, main-smoke part 19)

**RESET-CASE-CLIENT (Lead 3's brief, 15 Dec), runtime lane.** The workspace reset (D1, break M1) left a `case_client` row of a deleted workspace, so `check_d1_reset_to_six.ts` failed in main-smoke part 19 on 528b6008 (run 49459621729, job 152259164463: `[["case_client",1]]` on three checks). The reset now clears those rows. No schema, no migration, no shared contract changed. Live AI off, US$0.

## Explainer
What was wrong: the reset deletes the case side once per Sample firm (`wipeCaseSide`), then deletes the workspace, then sweeps rows of any workspace that no longer exists (`sweepOrphans`). FO-8's won-prospect catch-up (`case-clients/live.ts`, every few seconds) reads the cached workspace id. Once `wipeCaseSide` has deleted the Sample firm's won-prospect client, the catch-up makes that client again, in the old workspace, which is about to be deleted. `case_client` has no foreign key to `workspace`, so the row stays. It is also walled (CS-W4: forced row-level security by firm), so the sweep's plain delete, which runs with no firm, sees none of its rows and removes nothing. Whether it happens depends on where the catch-up's tick lands during the reset: it passed locally and failed in CI. An AG18-PEOPLE people import (`case-clients/import-client.ts`) writing a client during a reset would leave the same kind of row.
What changed (`api/src/demo.ts`):
* `wipe`: `this.ws.forget()` now runs as soon as the old workspace is deleted, before the sweep, so the catch-up's next tick makes its client in the fresh workspace. The later `forget()` stays; it is harmless.
* `sweepOrphans` ends with `sweepOrphanClients()`: on the reset's named bypass use `platform.demo.reset` (in `BYPASS_USES` already: no new use), in one transaction. It reads the firms of `case_client` rows whose workspace is gone and writes one `platform.bypass` line on each firm's own trail (`touchFirm`; a firm-less line naming the step `demo.reset.orphan-clients` for a client with no firm). Then it deletes those rows. **Order:** a client that a `runtime_case` or a `corp_employer_location` still points at (both ON DELETE RESTRICT) is skipped and left for a later reset, never forced; client notes go with their client (`case_note_follow_client`). When there is no such row, which is the normal case, it writes nothing. A failure is logged and never fails the reset, like the rest of the sweep.
What could break: only rows of a workspace that no longer exists are touched, never a row of a live workspace (the `NOT EXISTS (… workspace …)` filter is on both the read and the delete). The demo workspace only: `wipe` refuses elsewhere.

## Plan
1. Reproduce from the CI log (done: part 19's three FAIL lines name `case_client`). 2. Find the writer (done: FO-8 catch-up's cached workspace id). 3. Fix in the reset (done). 4. Pass check plus mutation (done). 5. A fresh reviewer on the exact head.

## Done when; stop after 3 tries on any step
* **Pass:** a case client planted under a workspace that no longer exists is gone after the next Reset to the six. New check "D1 pass (RESET-CASE-CLIENT): …" in `tests/check_d1_reset_to_six.ts`. The existing "D1 pass (break M1): rows of a workspace that no longer exists …" check now also covers it, through its `orphans()` over every table.
* **Fail side, unchanged:** the break M1 race checks (a blank Reset during Reset to the six → 409; no table keeps a row of a deleted workspace) pass.
* `check_d1_reset_to_six.ts` passes twice on fresh copies, and part 19 passes in this PR's suites.

Mutation: demo.ts `await this.sweepOrphanClients()` commented out -> "D1 pass (RESET-CASE-CLIENT)", "D1 pass (break M1): rows of a workspace that no longer exists" (`[["case_client",1]]`, the CI failure word for word) and "D1 fail: a failure in the load part …" fail (exit 1)

## Checks and results (on d5472de8)
* `run-suites.sh --only check_d1_reset_to_six.ts` (fresh isolated copy each run, its usage line): run 1 26 passed, 0 failed, exit 0; run 2 26 passed, 0 failed, exit 0. Mutation run: 23 passed, 3 failed, exit 1.
* Nearest suites (the reset, the walls, FO-8, the clients), `run-suites.sh --only`, fresh copies, exit 0: `check_bypass_uses` 52/0, `check_csk1_client` 65/65, `check_csw3_firm_scope` 166/166, `check_demo_reset_timeline` 9/9, `check_fo8_prospect_won` 50/50, `check_pf12b_bypass_audit` 70/0, `check_qa1077_demo_reset_signup` 22/0, `check_qa1077_reset_off_demo` 6/0, `check_s7_reset` 4/0.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (`demo.ts` is shared). Per `/next` §4, only the touched and nearest suites were run here; pr-suites runs the rest on GitHub, part 19 included.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413 (no rise). `tsc --noEmit`: no error in `demo.ts`.
* `module-cards.py`: fails on main too in this clone (`.claude/rules/modules` missing; `MODULE.cases.md` 41 lines and stale fragments in other cards), none from this PR. This PR adds `MODULE.demo.rows/RESET-CASE-CLIENT.md`.

Duplicate check: searched BACKLOG.md (RESET-CASE-CLIENT, case_client in the reset), open PRs (title RESET-CASE-CLIENT / case client), main's code (`sweepOrphans`, `wipeCaseSide`, callers of `caseClient.create`) and qa/BUGS.md; none. The row is not in main's BACKLOG.md yet: built from the Lead's brief.
Docs read: none (no new library API; `Prisma.sql` as used elsewhere in api/src).
Card unchanged: no; `MODULE.demo.rows/RESET-CASE-CLIENT.md` names the table and the test.

On the demo: nothing changes on a screen. On :4400, Demo › Reset to the six leaves no `case_client` row of the old workspace (`select count(*) from case_client where workspace_id not in (select id from workspace)` → 0).
Cost: US$0. Live AI off.

## Questions
1. **The writer itself (recommendation: a later row, not this PR):** FO-8's catch-up could also check that its workspace still exists inside its own transaction, so no write lands in a workspace being deleted. This PR keeps to the reset's clean-up, as briefed.
2. **The row:** RESET-CASE-CLIENT is not in main's BACKLOG.md. Please add it in a records PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKH1MsCyppcmUadwenZ

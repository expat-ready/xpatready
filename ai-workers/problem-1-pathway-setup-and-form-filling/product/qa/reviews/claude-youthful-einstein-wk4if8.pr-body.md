Title: runtime: RESET-CASE-CLIENT — the demo reset holds the won-prospect poll and clears case clients of a deleted workspace (D1 break M1, main-smoke part 19)

**RESET-CASE-CLIENT (Lead 3's brief, 15 Dec; round 2 on Lead 3's 16:08 IST comment), runtime lane.** The workspace reset (D1, break M1) left a `case_client` row of a deleted workspace. So `check_d1_reset_to_six.ts` failed in main-smoke part 19 on 528b6008 (run 49459621729, job 152259164463: `[["case_client",1]]` on three checks). The same race can count 2 clients in `check_pl2_golden.ts` (main's pr-suites part 13, run 49475077050). The reset is now deterministic against that writer, and clears any such row left by an older reset. No schema, no migration, no shared contract changed. Live AI off, US$0.

## Explainer
What was wrong: the reset deletes the case side once per Sample firm (`wipeCaseSide`), deletes the workspace, then sweeps rows of any workspace that no longer exists (`sweepOrphans`). FO-8's won-prospect poll (`case-clients/live.ts`, every few seconds) reads the cached workspace id. Once `wipeCaseSide` has deleted the Sample firm's won-prospect client, the poll can make that client again, in the workspace being deleted. `case_client` has no foreign key to `workspace` and is walled (CS-W4), so the row stays and the sweep (no firm) cannot see it. It depends on where the poll's tick lands, which is why it passed locally and failed in CI.

What changed:
* **Round 2, deterministic (Lead 3's first option):** `ProspectWonPoll.hold(fn)` (`case-clients/live.ts`) waits for a run already going, starts no run while `fn` runs (`tick()` does nothing while held), and lets the poll run again afterwards, even if `fn` throws. Holds nest. `Demo.wipe` (`api/src/demo.ts`) runs every delete with the poll held: the per-firm case side, people with no firm, the workspace's tables and the workspace, the cached id forgotten, and the orphan sweep. A run that was going when the reset began wrote, if at all, before `wipeCaseSide`, which deletes it. No run starts until the old workspace is deleted, swept and forgotten. The poll's next run makes the won prospect's client in the fresh workspace. Where the poll is not in the app (a test module), the reset runs as before.
* `sweepOrphans` ends with `sweepOrphanClients()`, on the reset's named bypass use `platform.demo.reset` (already in `BYPASS_USES`), in one transaction. It deletes `case_client` rows whose workspace is gone, except a client that a `runtime_case` or a `corp_employer_location` still points at (both ON DELETE RESTRICT; that one is left in place, never forced). The delete returns its firms (`RETURNING`), and exactly those get one `platform.bypass` line on their own trail (`touchFirm`; a firm-less line naming the step `demo.reset.orphan-clients` for a client with no firm). A failed line rolls the delete back; the error is logged and never fails the reset. Client notes go with their client (`case_note_follow_client`). With the hold, this now clears only rows left by an older reset.
* `check_pl2_golden.ts` prints every client row it counts for the won prospect, with its workspace id, whether that workspace still exists, its creating actor and its time. The check's own detail carries them too, so a count other than 1 names its cause.

What could break: the poll is paused for the length of the reset's deletes (seconds), and a won prospect waits that long for its client. Only rows of a workspace that no longer exists are swept. The demo workspace only: `wipe` refuses elsewhere.

## Plan
1. Reproduce from the CI log (done). 2. Find the writer (done: FO-8's poll and the cached workspace id). 3. Sweep (round 1, done). 4. Hold the poll during the deletes (round 2, done). 5. Print the counted rows in check_pl2_golden (done). 6. Proofs under load (done). 7. A fresh reviewer on the exact head; the Reviewer line goes in the hand-over comment, with no commit after it.

## Done when; stop after 3 tries on any step
* **Hold pass/fail:** `tests/check_reset_case_client_hold.ts` (no server): a run already going is waited for; no run starts while held; the next tick runs after release; holds nest; a throwing work still releases; single-flight unchanged.
* **Sweep pass:** a case client planted under a workspace that no longer exists (a Sample firm's, by key) is gone after the next Reset to the six ("D1 pass (RESET-CASE-CLIENT)" in `tests/check_d1_reset_to_six.ts`); the break M1 race checks pass.
* **Golden:** `check_pl2_golden.ts` passes 3 times in a row on an isolated copy under CPU load (two runs of the suites in parallel), and prints one client row, in the live workspace, by `system:prospect.won`.
* Part 19 and part 13 pass in this PR's suites.

Mutation: live.ts `tick()`'s hold check disabled (`if (false && this.holds)`) -> "no run starts while held", "after release the next tick runs" and "holds nest" fail (4/7, exit 1)
Mutation: demo.ts `await this.sweepOrphanClients()` commented out -> "D1 pass (RESET-CASE-CLIENT)", "D1 pass (break M1): rows of a workspace that no longer exists" (`[["case_client",1]]`, the CI failure word for word) and "D1 fail: a failure in the load part …" fail (23/26, exit 1; round 1)

## Checks and results (code at a8ac1838)
* **Under load, as Lead 3 asked:** two `run-suites.sh` runs at once on this container (4 CPUs), each with its own `COPY_PREFIX` (own slot, ports, copies and log folder); load average about 2.7 to 3.0 throughout.
  * Run A, `check_pl2_golden.ts` 3 times in a row: 41/0 (640 s), 41/0 (642 s), 41/0 (666 s), each exit 0. Each printed one row, for example `{"workspace_exists":true,"created_by":"system:prospect.won"}` in the live workspace.
  * Run B, beside it, the touched suites in a loop, 4 rounds, each exit 0: `check_csk1_client` 65/65, `check_csw3_firm_scope` 166/166, `check_d1_reset_to_six` 26/0, `check_fo8_prospect_won` 50/50, `check_reset_case_client_hold` 7/7, every round.
* Before that, without parallel load, 3 more golden runs on a8ac1838: 41/0 each, one row each.
* The other reset-path suites once, exit 0: `check_bypass_uses` 52/0, `check_pf12b_bypass_audit` 70/0, `check_qa1077_demo_reset_signup` 22/0, `check_qa1077_reset_off_demo` 6/0, `check_s7_reset` 4/0, `check_demo_reset_timeline` 9/9.
* Round 1 (6663cdfb): `check_d1_reset_to_six` 26/0 twice. `check_pl2_golden` 41/0 twice, on this head and on origin/main e295204b with this PR merged in locally; its count of 2 was not reproduced there, with or without the sweep.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (`demo.ts` is shared). Per `/next` §4, only the touched and nearest suites were run here; pr-suites runs the rest, parts 13 and 19 included.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413. eslint clean on the changed files. `tsc --noEmit`: no error in them.
* `module-cards.py`: fails on main too in this clone (`.claude/rules/modules` missing; other cards' stale fragments), none from this PR. This PR adds `MODULE.demo.rows/RESET-CASE-CLIENT.md` and `MODULE.cases.rows/RESET-CASE-CLIENT.md`.

Duplicate check: searched BACKLOG.md (RESET-CASE-CLIENT, case_client in the reset, a hold or pause on the won-prospect poll), open PRs (RESET-CASE-CLIENT / case client), main's code (`sweepOrphans`, `wipeCaseSide`, `ProspectWonPoll`, callers of `caseClient.create`) and qa/BUGS.md; none. The row is not in main's BACKLOG.md yet: built from the Lead's brief.
Docs read: none (no new library API; `Prisma.sql` and Nest's `ModuleRef.get` as used elsewhere in api/src).
Card unchanged: no; the two row files above name the entry point, the table and the tests.

On the demo: nothing changes on a screen. On :4400, Demo › Reset to the six leaves no `case_client` row of the old workspace, and the Sample firm's won prospect gets its client in the fresh workspace a poll later.
Cost: US$0. Live AI off.

## Questions
1. **The row:** RESET-CASE-CLIENT is not in main's BACKLOG.md. Please add it in a records PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKH1MsCyppcmUadwenZ

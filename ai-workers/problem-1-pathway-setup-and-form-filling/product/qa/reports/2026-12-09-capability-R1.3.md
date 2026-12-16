# qa capability R1.3 (Walls between firms), 9 Dec 2026

Run: cloud qa (Opus 5.5 medium), the founder's "go" of 9 Dec 21:3x IST (one qa lane per built row waiting on qa: R1.3, R1.5, R1.52, R1.1; P-880). Report to Lead 87.
Tested on: main **c084c48b88** (main's head when the round started; its studio tree is identical to d710a9bfee, #6062's merge, CS-W3-r1). Live AI off, US$0, no priced button, :4400 not touched.
Evidence folder: `qa/reports/2026-12-09-capability-R1.3/`.

## Verdict: Partial (1 of 2 clauses), not Works. Parts missing: CS-W4-party (BACKLOG, QA-933)

| Clause | Status | Why |
|---|---|---|
| 1. With two firms, every PF/FO table (and every case-side table once it has a row) refuses a read and a write of the other firm's row at the database, even with no firm filter | **not** | `party` is still not walled on main: firm B reads firm A's party row (1, expected 0) and its delete removes 1 row (rolled back). CS-W3-r1 (#6062) merged the census and repair that CS-W4-party waits on; it did not wall party (and was not meant to). |
| 2. The cross-firm test is a merge-queue gate | **confirmed** (unchanged, 8 Dec) | check_csw4_walls 64/64 and check_pf12_walls 111/111 green again here. |

The row cannot move to Works until BACKLOG row **CS-W4-party** is built and merged. Its "waits on: CS-W3-r1 (#6062) merged" is now met, so it is ready to start (question 1).

## GitHub runs read (P-339)
* **walks [48340376226](https://github.com/expat-ready/xpatready/actions/runs/48340376226)** (push, d710a9bfee, #6062's merge), job `walk j_3` (148433080912): **34 PASS, 0 FAIL**. W4 (A's runtime_case refused for B's firm) and W5 (R1.4's first step) pass.
* walks [48342214503](https://github.com/expat-ready/xpatready/actions/runs/48342214503) on main's head c084c48b88: walk job skipped (no studio change since d710a9bfee; `git diff --stat d710a9bfee c084c48b88 -- prototype/studio` is empty).
* j_3 does not test `party`, so its green does not prove clause 1 (same as 8 Dec).

## Walk (isolated copies, headless; this container has no display, so no headed walk)
* `walk.mjs j_3` on a fresh copy of c084c48b88, twice: **34 PASS, 0 FAIL** each time (`walk-j3-local.txt`, `walk-j3-local-2.txt`), 68 step screenshots each. Matches GitHub line for line.
* W1-W3 unchanged: both Owners sign in on the card, each adds a lead on the screen, each firm's lead and case pages by URL refuse the other firm, API reads and writes of the other firm's rows are refused.

## Underneath
* **QA-933 check** `tests/qa/check_qa933_party_wall.ts` on a fresh copy (`check-qa933.txt`): `party` forced = f; own row reads (PASS); firm A's row reads 1 for firm B (FAIL); delete of firm A's row deletes 1, rolled back (FAIL); row still there after rollback (PASS). **2 passed, 2 failed**, as on 8 Dec.
* **Row-level security probe** (`rls-probe.txt`): forced on answer_subject, party_profile; not forced on party, case_client_counter (firm_key, named exception), audit_event, module_event (the trail and the bus, named exceptions).
* **CS-W3-r1 census** on the fresh copy: `case_party_firm_census(false)` lists 0 links to a no-firm principal. check_csw3r1_party_repair 18/18 (it seeds one and repairs it).
* check_csw4_walls still holds `NEXT = ["party"]` (`studio/tests/check_csw4_walls.ts:120`).

## Suites rerun locally on c084c48b88 (run-suites.sh --only, fresh copies; `suites-run.log`)
check_csw3_firm_scope 164/164 · check_csw3r1_party_repair 18/18 · check_csw4_walls 64/64 · check_pf12_walls 111/111. All green; none tests party across firms.

## Bugs
* **QA-933** (Gap · Major) re-tested on c084c48b88: still open, unchanged. Owner: runtime (BACKLOG CS-W4-party).
* No new bugs.

## Not tested this round
* Headed walk (no display in the cloud container); the 400/1024/1440 px replays (j_3's screen steps are sign-in and one lead form, scored 8 Dec; nothing on them changed).
* Coverage (c8), graph and decision-impact: not rerun for one capability that did not change; the next after-merge or milestone round covers them.
* Shared demo :4400 read-only walk: the cloud container has no :4400.

## Questions for the Lead
1. CS-W4-party's "waits on" (CS-W3-r1, #6062) merged at 15:45 UTC today. Start it on the runtime lane now? It is the only part between R1.3 and Works; after it, j_3 plus check_qa933_party_wall 4/4 and `NEXT` empty would let qa score Works.
2. Should j_3 gain a `party` line (W4b) so the recorded walk proves clause 1 for party, not only runtime_case? Today a green j_3 can sit beside an open clause.

## Suggestions
* j_3 W4b: firm A's party row reads 0 and cannot be deleted for firm B. *Needed for the proof* · *Capability* (test only).

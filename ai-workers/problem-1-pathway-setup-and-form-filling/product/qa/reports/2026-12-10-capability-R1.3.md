# qa capability R1.3 (Walls between firms), 10 Dec 2026

Run: cloud qa (Opus 5.5 medium), Lead 90's answer of 10 Dec 00:3x IST (CS-W4-party #6158 merged; give j_3 a party step). Follows `2026-12-09-capability-R1.3.md`.
Tested on: main **14719ed0ad** (#6158's merge, main's head). Isolated copies, live AI off, US$0, no priced button, :4400 not touched.
Evidence folder: `qa/reports/2026-12-10-capability-R1.3/`.

## Verdict: Works (2 of 2 clauses)

| Clause | Status | Evidence |
|---|---|---|
| 1. With two firms, every PF/FO table (and every case-side table once it has a row) refuses a read and a write of the other firm's row at the database, even with no firm filter | **confirmed** | `party` is now forced (#6158). j_3 W4 and new W4b: A's runtime_case and A's party read 0 for B's firm, a delete of A's party deletes 0. check_qa933_party_wall 4/4. Only `audit_event` and `module_event` (the trail and the bus, named exceptions in check_csw4_walls) have firm_id without a forced wall. |
| 2. The cross-firm test is a merge-queue gate | **confirmed** | check_csw4_walls (65/65, `NEXT` now empty) and check_pf12_walls (111/111) ran green in merge batch [48371356510](https://github.com/expat-ready/xpatready/actions/runs/48371356510) ("merge queue: merged #6158"). |

## GitHub runs read (P-339)
* **walks [48380000798](https://github.com/expat-ready/xpatready/actions/runs/48380000798)** (push, main 14719ed0ad), job `walk j_3` (148575323144): **34 PASS, 0 FAIL**, W4 and W5 pass. This is j_3 as on main, without W4b.
* **ci [48371356510](https://github.com/expat-ready/xpatready/actions/runs/48371356510)** (merge batch of #6158): success.
* j_3 with W4b (this PR) records on GitHub when this PR's walks run and again on its merge; the qa lane cannot start walks.yml (Question 1).

## Walk (isolated copies, headless; this container has no display)
* `walk.mjs j_3` with W4b on fresh copies of 14719ed0ad, twice: **39 PASS, 0 FAIL** each (`walk-j3-local.txt`, `walk-j3-local-2.txt`), 78 step screenshots each. The 34 lines of main's j_3 match GitHub; the 5 new W4b lines pass.
* W1-W3 unchanged: both Owners sign in on the card, each adds a lead on the screen, lead and case pages typed by URL show nothing of the other firm, API reads and writes of the other firm's rows are refused, nothing lands underneath. W5 ends at R1.4's first step and passes.
* Forced tables after the walk: case_id 41/42, firm_id 193/195.

## Underneath
* **check_qa933_party_wall** on a fresh copy (`check-qa933.txt`): party forced = t; **4 passed, 0 failed**.
* **Unforced firm_id tables** (`rls-probe.txt`): audit_event, module_event only. `case_client_counter` keyed by firm_key, named exception, as before.
* **Suites** on 14719ed0ad (`suites.txt`, run-suites.sh --only, fresh copies): check_csw3_firm_scope 165/165 · check_csw3r1_party_repair 18/18 · check_csw4_walls 65/65 · check_pf12_walls 111/111.

## Bugs
* **QA-933 closed** (Gap · Major): retested on 14719ed0ad (check 4/4, j_3 W4b). Moved to `qa/BUGS-CLOSED.md`.
* No new bugs. 0 Blocker · 0 Critical · 0 Major · 0 Minor open on R1.3.

## Test change in this PR
* `studio/tests/journeys/j_3.ts` W4b (Lead 90's answer 2): the party of each case's principal (case_participant -> answer_subject -> party); as the app role with B's firm set, A's party reads 0, its delete deletes 0 (rolled back), B's own reads 1, A's row is still there. On a main before #6158 the read and delete lines fail (the same SQL as check_qa933_party_wall, which failed 2/4 on c084c48b88 on 9 Dec).

## Not tested this round
* Headed walk (no display); the 400/1024/1440 px replays (j_3's screens unchanged since 8 Dec).
* Coverage (c8), graph and decision-impact: left to the next after-merge or milestone round.
* The shared demo :4400 (not in this container).

## Questions for the Lead
1. Works is scored on main's GitHub walk (48380000798, 34/34) and merge batch 48371356510, with W4b proven locally twice. If the rule needs W4b itself on GitHub's runners, hold R1.3 at Works until this PR's merge walk is green, and re-score it Partial if W4b fails there.

## Suggestions
* None new.

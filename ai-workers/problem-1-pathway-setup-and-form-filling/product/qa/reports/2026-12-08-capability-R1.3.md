# qa capability R1.3 (Walls between firms), 8 Dec 2026

Run: cloud qa (Opus 5.5 medium), Lead 70's night plan row 1 (lead68-night-plan §2), started by Founder desk 11, after #5865 (CS-W4 part 3b, "fixes QA-897") merged at 19:11 IST.
Tested on: main **9f0d8ae9c6** (#5865's merge, main's head when the round started). Live AI off, US$0, no priced button, :4400 not touched.
Evidence folder: `qa/reports/2026-12-08-capability-R1.3/`.

## Verdict: Partial (1 of 2 clauses), not Works. j_3 is green (34/34), but clause 1 fails on one case table: `party` (new QA-933)

| Clause | Status | Why |
|---|---|---|
| 1. With two firms, every PF/FO table (and every case-side table once it has a row) refuses a read and a write of the other firm's row at the database, even with no firm filter | **not** | #5865 walled `runtime_case`, `case_client`, `case_party_index` and `pack_work_pin`; j_3's W4 now passes. One case table with a `firm_id` is still not walled: **`party`**. (`case_client_counter`, keyed by `firm_key`, is also unwalled; it is a named exception on check_pf12_walls' allow file and is not scored here.) It gets a row when a case opens. As the app role with firm B set, firm A's `party` row **reads 1**, and a delete of it **deletes 1** (rolled back). QA-933. |
| 2. The cross-firm test is a merge-queue gate | **confirmed** | `check_csw4_walls` (64/64) and `check_pf12_walls` (111/111) run in every code batch. Green in batch [48064575200](https://github.com/expat-ready/xpatready/actions/runs/48064575200) ("merged #5865") and here. |

The brief said "Works if it passes". It does not pass on clause 1, so the row stays Partial (`clauses.py check`: Works needs every clause). j_3 tests only `runtime_case` at the database, so a green j_3 alone does not prove clause 1. See question 1.

## GitHub runs read
* **walks [48072896906](https://github.com/expat-ready/xpatready/actions/runs/48072896906)** (push, main 9f0d8ae9, #5865's merge), job `walk j_3`: **34 passed, 0 failed**. W4: firm A's `runtime_case` reads 0 for firm B. W5 (R1.4's first step) passes. Forced: case_id 39/40, firm_id 189/192 (`gh-walk-j3-48072896906.txt`, taken from the job log because the artifact host is outside this container's network).
* **merge batch [48064575200](https://github.com/expat-ready/xpatready/actions/runs/48064575200)** ("merge queue: merged #5865"): ci success.

## Walk (isolated copies, PLATFORM_IDENTITY=local, headless; there is no display in this container)
* `walk.mjs j_3` on a fresh copy: **34 PASS, 0 FAIL** (`walk-j3-local.txt`). It matches GitHub line for line.
* j_3 again on copies qar13h and qar13i, kept open after the walk to look underneath: 34/34 each time.
* W1-W3 are unchanged from 7 Dec: screens, URL, API and writes refuse the other firm. QA-896's lines still pass.

## Underneath
* **Unforced tables** after a case at each firm (`rls-probe.txt`, `party-probe.txt`): `audit_event` (firm_id, case_id) and `module_event` (firm_id), the trail and the bus, which check_csw4_walls names as exceptions. The third is **`party` (firm_id)**. On 7 Dec there were 12.
* **party probe** (`party-probe.txt`, copy qar13i after j_3; as `xr_app` with `app.firm_id` = firm B):
  * read firm A's party row: **1** (expected 0);
  * update its firm to B: refused by trigger `case_cases_firm_fixed` ("a party row keeps its firm");
  * delete it: not refused by any wall. The delete reached firm A's `answer_subject` row (forced) through the foreign key and stopped only because a `case_stage` row still points at it. A party with no case stage would be deleted.
  * firm A's `party_profile` (forced, the person's details) reads 0. The leak is the row itself (id, workspace, kind, created time, firm) and the right to delete it, not the person's name.
* **New check** `studio/tests/qa/check_qa933_party_wall.ts`: a bare party row at each firm. As firm B: own row reads 1 (PASS), firm A's row reads 1 (FAIL), delete of firm A's row deletes 1, rolled back (FAIL). Today 2 passed, 2 failed (`check-qa933.txt`). It passes when party is walled.
* **Why party is open:** check_csw4_walls keeps `NEXT = ["party"]`, and check_pf12_walls `FIRM_ID_ELSEWHERE` says "walled after BACKLOG row CS-W3-r1 repairs people with no firm (CS-W4 part 3a)". CS-W3-r1 ("before the first customer, repair every party with no firm that a case links to") is not built. #5606 (part 3a) merged with the four evidence tables only.

## Suites rerun locally on 9f0d8ae9 (run-suites.sh --only, fresh copies)
`suites.txt`: check_csw4_walls 64/64 · check_pf12_walls 111/111 · check_csw3_firm_scope 164/164. All green. None of them tests party across firms (it is on NEXT).

## Bugs
* **QA-897 closed** (Gap · Major): every table it named in its 7 Dec re-test is now forced except `party`: runtime_case, case_client, case_party_index, pack_work_pin (#5865), and form_instance, answer_check, checklist_line, document_review, read_value (earlier CS-W4 parts; all forced on 9f0d8ae9, `rls-probe.txt`). Its headline line, firm A's `runtime_case` read by firm B, now reads 0 here and on GitHub. Recorded in `history/qa-bugs-closed-2026-12-08-r13.md`.
* **QA-933 new** (Gap · Major, R1.3 clause 1): `party` is not walled; firm B reads firm A's party row and can delete it. Owner: runtime (CS-W3-r1, then a CS-W4 part that walls party). Check: `tests/qa/check_qa933_party_wall.ts`.
* Totals open for R1.3: 0 Blocker · 0 Critical · 1 Major (QA-933) · 0 Minor.

## Could not test
* A headed walk: no display. The walk is j_3 headless, at its own width.
* The recording (video, trace) of run 48072896906: the artifact host is outside this container's network. The verdict lines come from the job log.

## Questions for the tech lead
1. **party and clause 1.** Recommendation: keep R1.3 at Partial until party is walled (CS-W3-r1, then the wall). Add a party line to j_3's W4 in the same PR that walls it, so the GitHub walk proves it. The other choice is for the Lead to accept party as a named exception, as audit_event and module_event are. It holds no personal details, which sit in the forced `party_profile`. That choice would also need the cross-firm delete closed, so I do not recommend it.
2. **The brief named QA-897 as fixed by #5865.** It is, for the tables #5865 walled, so it closes. The remaining table has its own row (QA-933) rather than keeping QA-897 open. Recommendation: accept the split.

## Suggestions
* Add W4 lines for `party` (read and delete) to j_3 when party is walled. *Needed for the proof* · *Capability*.
* A one-line census in check_csw4_walls: every table with firm_id is forced or a named exception, and NEXT must be empty before R1.3 can read Works. *Needed for the proof* · *Scaffolding*.

# qa capability R1.3 (Walls between firms), 7 Dec 2026

Run: cloud qa (Opus 5.5 medium), Lead 52's brief Q-3 (7 Dec 18:2x IST), after #5534 (CS-W4 part 2) merged at 17:41 IST.
Tested on: main **38064eb3a2** (it holds fb6e4d01, #5534's merge, and cea92632, #5518's QA-896 merge). Live AI off, US$0, no priced button, :4400 not touched.
Evidence folder: `qa/reports/2026-12-07-capability-R1.3/`.

## Verdict: Partial (1 of 2 clauses), unchanged status; parts missing: CS-W4 part 3 (#5606 open, #5721 open)

| Clause | Status | Why |
|---|---|---|
| 1. With two firms, every PF/FO table (and every case-side table once it has a row) refuses a read and a write of the other firm's row at the database, even with no firm filter | **not** | PF/FO holds (screens, URL, API, database). Case side: 10 case tables still have no forced wall, `runtime_case` among them. As the app role with firm B set, firm A's case row reads 1 (expected 0). QA-897, narrowed. |
| 2. The cross-firm test is a merge-queue gate | **confirmed** | `check_csw4_walls` now tests the real migration's walls on 44 case tables (not a fixture). With `check_pf12_walls` it runs in every code batch (neither is quarantined). Both were green in batch [47810519406](https://github.com/expat-ready/xpatready/actions/runs/47810519406), the batch that merged #5534. QA-898 closes. |

The row does not move to Works. All clauses are needed (`clauses.py check`), and the case walls' last part is not merged (P-606).

## GitHub runs read (lanes cannot dispatch)
* **walks on #5534's merge:** [47817507200](https://github.com/expat-ready/xpatready/actions/runs/47817507200) (push, fb6e4d01). Its plan said: "skipped: #5534: R1.3 (title): no j_3.ts on main, nothing to walk". No walk job ran. R1.3 has no recorded journey (see Question 1).
* **item-proof** [47817507478](https://github.com/expat-ready/xpatready/actions/runs/47817507478): `prove` skipped.
* **merge batch** [47810519406](https://github.com/expat-ready/xpatready/actions/runs/47810519406) ("merged #5609, #5534"; ci success, 24 shards). Wall suites: `check_csw4_walls` 43/43 · `check_pf12_walls` 111/111 · `check_csw3_firm_scope` 162/162 · `check_qa896_staff_session_door` 31/31.
* PR CI on #5534's head 26ceabc0 (pr-suites [47792397481](https://github.com/expat-ready/xpatready/actions/runs/47792397481)): green; the same suites ran.

## Walk: two firms, one Owner each (isolated copies, PLATFORM_IDENTITY=local)
Firm A = sample-firm (user-R), firm B = sample-solo (user-S). Scored runs on copies qar13d and qar13e (start logs not kept; earlier tries on qar13a-c failed on set-up, missing database and browser path, and are not scored). Each Owner signed in on the card at /account and added a lead on Front office › Leads (the form). A case was opened at each firm. Headless Playwright replays the same walk. There was no headed browser in this cloud container. Screenshots: `shots-1440/`, `shots-400/`.
* Run 1, 1440 px (copy qar13d): **32 passed, 1 failed** (`walk-r1-1440.txt`).
* Run 2, 400 px (copy qar13e): **32 passed, 1 failed** (`walk-r2-400.txt`). Same lines, so no flakiness.
* **W1 screens:** each Leads list shows its own lead only. PASS.
* **W2 by URL:** B types A's lead URL and sees "Lead not found · There is no such lead in your firm" (`b-url-a-lead.png`). B types A's case URL (`/cases/<id>`): nothing of A's case shows. This was QA-896's FAIL on 6 Dec and passes now, after #5518. A types B's lead URL and sees nothing. PASS.
* **W2 API under the screen:** B's session sent as the browser sends it (`x-staff-session`), with firm A's simulated person, on A's case: **404**, nothing of A's case. PASS. With `x-actor` alone, no session at all, on this **local** copy: 200 (INFO). That is the Studio's simulated-person door, Known gap Q2. Off a local copy every runtime route needs a staff session (fail-closed, Lead 44 on #5518; `check_qa896_staff_session_door` 31/31). It moved to QA-622 (#5518 question 1).
* **W3 API:** B's token reads and writes A's lead, person, note and case: 404/403, never 200. A's rows are unchanged underneath (md5 before and after). PASS.
* **W4 data:** as `xr_app` with B's firm set, A's `fo_lead` and `fo_person` rows read 0. PASS. **A's `runtime_case` row reads 1. FAIL (clause 1).** Forced RLS: 177 of 189 `firm_id` tables (6 Dec: 132 of 184), 32 of 40 `case_id` tables (6 Dec: 6 of 40).
* Unforced tables (`rls-probe.txt`): `firm_id`: answer_check, audit_event, case_client, case_party_index, checklist_line, document_review, form_instance, module_event, pack_work_pin, party, read_value, runtime_case. The trail (`audit_event`) and the bus (`module_event`) are named exceptions in check_csw4_walls. The other **10 are case tables**. All are on check_pf12_walls `FIRM_ID_ELSEWHERE`, which holds 11 case entries with `case_client_counter`. 5 are still read by an ALLOW file: runtime_case, case_client, case_party_index, pack_work_pin, form_instance. 5 are on check_csw4_walls's NEXT list: party, answer_check, checklist_line, document_review, read_value. CS-W4 part 3a (#5606: party plus the four evidence tables) and part 3c (#5721) are open.

## Suites rerun locally on 38064eb3 (run-suites.sh --only, fresh copies)
See `suites-r1.txt`, `suites-r2.txt` (two rounds): check_csw4_walls, check_pf12_walls, check_csw3_firm_scope, check_qa896_staff_session_door. Both rounds green: check_csw4_walls 43/43 · check_pf12_walls 111/111 · check_csw3_firm_scope 162/162 · check_qa896_staff_session_door 31/31. They ran on the branch head 209d13f294, which is main 38064eb3 plus qa records and qa's own check, with the same app tree.

## Bugs
* **QA-896 closed** (Bug · Major): the screen line passes twice (1440, 400). B's staff session gets 404 on A's case. The bare-`x-actor` local door goes to QA-622, as #5518's question 1 recommended. The basis is Lead 43's condition on #5518, met in 5574043da9: off a local copy, case routes with no staff session are refused. Lead 44 read that as fail-closed. Recorded in `history/qa-bugs-closed-2026-12-07-r13.md`.
* **QA-898 closed** (Gap · Major): clause 2 confirmed (above).
* **QA-897 stays open, narrowed** (Gap · Major, clause 1): 10 case tables, `runtime_case` reads across firms. Owner: CS-W4 part 3 (#5606, #5721).
* New: none. Totals open for R1.3: 0 Blocker · 0 Critical · 1 Major · 0 Minor.

## qa check changes (`studio/tests/qa/check_qa_r13_two_firm_walk.ts`)
* The not-found test read only the first 300 characters of the page. The Sample ribbon (#5613) and the 1440 px sidebar pushed "Lead not found" past that cut, so a correct page FAILed once at 1440. It now tests the whole text. This was a check defect, not an app defect (`b-url-a-lead.png` shows the right state).
* W2 API: the bare-`x-actor` line is INFO on a local copy (Q2, QA-622). A new line sends B's session as the browser does (`x-staff-session`, #5518) and expects 404 with nothing of A's case.

## Coverage
Not rerun this round. No app code was changed since 6 Dec's R1.3 coverage beyond #5518 and #5534. Their own suites ran green in the batch.

## Could not test
* A headed walk: no display in this cloud container. The walk is the screen-only Playwright journey, at two widths.
* A live off-local copy (test or production configuration) for the bare-`x-actor` refusal. That is proven by `check_qa896_staff_session_door` part 1 (door logic, off-local) only.
* 1024 px and 200% zoom, axe: not rerun for this data-layer capability. There is no new screen; #5518 only adds a header.

## Questions for the tech lead
1. **R1.3 has no recorded journey (`j_3.ts`), so walks skip it ("nothing to walk").** P-339 needs a GitHub run id for Works. Recommendation: a small qa or runtime row adds `tests/journeys/j_3.ts` from `check_qa_r13_two_firm_walk.ts` (W1, W2, W4). Then CS-W4 part 3's merge has a recorded walk, and the row can read Works on it.
2. **Clause 2 and the remaining case tables.** I confirmed clause 2: the gate exists and runs real walls in every batch. Its allow file still exempts 11 case entries, each with a reason. 5 are still read by an ALLOW file, 5 are on csw4's NEXT list (no ALLOW reader; the reader check skips them), and 1 is the counter. check_csw4_walls fails if any other exempted table loses its last ALLOW reader. Recommendation: accept, since the gap is clause 1's (QA-897) and closes with CS-W4 part 3.

## j_3 (added after Lead 53's answer to question 1)
`studio/tests/journeys/j_3.ts`, tests only. It walks W1-W4 as above, then W5 at R1.4's first step: as the app role with no firm set, the walk's two leads read 0. Locally through `walk.mjs`: 33 PASS, 1 FAIL (W4 `runtime_case`, QA-897). The GitHub run the desk dispatches on this branch sets R1.3's run id.

## GitHub run of j_3 (scores the row, P-339)
#5794 merged at 14:36 UTC (main 2abbc6c5) before a dispatched run came. The push walk on that merge ran j_3, so it is the scoring run.
* **walks [47843943532](https://github.com/expat-ready/xpatready/actions/runs/47843943532)** (push, main 2abbc6c5), job `walk j_3`: **33 passed, 1 failed**. The FAIL is W4 clause 1: firm A's `runtime_case` row reads 1 for firm B at the database (QA-897). Forced: firm_id 177/189, case_id 32/40. W5 (R1.4's first step) PASS. The job shows "success" because a push walk records and does not block. Its walk line says 1 FAIL.
* PR walk [47829173883](https://github.com/expat-ready/xpatready/actions/runs/47829173883) (head 74b66d7e): the same 33 and 1, the same line.
* Verdict: **Partial, run id 47843943532.** Clause 2 confirmed, clause 1 not (QA-897). It turns Works on a green j_3 walk after CS-W4 part 3 (#5606, #5721) merges.
* The artifact (walk.json, video, trace) could not be downloaded here: its storage host is outside this container's network. The verdict lines above come from the job log.

## Suggestions
* j_3 recorded journey (above). *Needed for the proof* · *Capability*.

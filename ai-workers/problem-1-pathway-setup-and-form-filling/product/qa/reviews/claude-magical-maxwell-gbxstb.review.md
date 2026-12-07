# Review: claude/magical-maxwell-gbxstb (qa capability R1.3), head f54dbf0019

Fresh, independent reviewer (did not write it). Diff read: `git diff origin/main...HEAD` (16 files, records plus qa's own check `studio/tests/qa/check_qa_r13_two_firm_walk.ts`). GitHub read-only: runs 47810519406, 47817507200, 47817507478; PRs #5518 (body and comments), #5534, #5606, #5721.

## What I verified

1. **Claims against evidence.**
   * Walk logs `walk-r1-1440.txt` and `walk-r2-400.txt`: both 32 passed, 1 failed; the only FAIL is W4 clause 1 (`caseRead: 1`); forced 177/189 `firm_id`, 32/40 `case_id`. Matches the report, the row and QA-897's new text.
   * `rls-probe.txt`: 12 `firm_id` tables not forced = 10 case tables + `audit_event` + `module_event`; 8 `case_id` tables not forced. Matches "10 case tables" and 177/189, 32/40.
   * `suites-r1.txt`, `suites-r2.txt`: csw4_walls 43/43, pf12_walls 111/111, csw3_firm_scope 162/162, qa896_staff_session_door 31/31, both rounds. They ran on 209d13f294; `git diff 38064eb3a2 209d13f294` touches only qa records and qa's own check, so the app tree is main's (the report says so).
   * Run 47810519406: `ci`, merge queue "merged #5609, #5534", success. Shard logs carry `check_pf12_walls.ts | PASS | 111 passed, 0 failed`, `check_qa896_staff_session_door.ts | PASS | 31 passed`, `check_csw4_walls.ts | PASS | 43 passed`, `check_csw3_firm_scope.ts | PASS | 162/162 passed`. Confirmed.
   * Run 47817507200 (walks, push, fb6e4d01): plan log "skipped: #5534: R1.3 (title): no j_3.ts on main, nothing to walk"; the walk job skipped. Confirmed. 47817507478 item-proof on fb6e4d01: confirmed as the run named.
   * 38064eb3 holds fb6e4d01 (#5534, merged 12:11 UTC = 17:41 IST) and cea92632 (#5518). #5606 and #5721 are open. Confirmed.
2. **Clause 2 confirmed: justified.** `check_csw4_walls.ts` reads the two real walls migrations (`20261206094900_…`, `20261207100000_…`; part 1's 23 + part 2's 21 = 44 tables) and tests them on scratch databases built from every migration, with planted fail probes; it fails if a forced table is still on `FIRM_ID_ELSEWHERE` or if an exempted table (other than the trail, the bus, the counter and NEXT) loses its last ALLOW reader. `check_pf12_walls.ts` fails any unforced firm table not on `FIRM_ID_ELSEWHERE`. Neither is on `QUARANTINE` in `product/tools/run-suites.sh` (line 141), and `pr-suites-quarantine.txt` has no entries. Both ran green in the batch that merged #5534. The remaining exemptions are clause 1's gap (QA-897), raised honestly as question 2.
3. **QA-896 closed: justified.** #5518's own fix covers the screen (the browser sends `x-staff-session`, `web/src/lib/api.ts:48-51`; the door answers 404 "No such case." for another firm's case, `api/src/features/case-firm-door.ts:121-128`). Lead 43's condition on #5518 ("if `x-actor` is not switched off in test and production, a request with no staff session must be refused on the case routes off local") was met in 5574043da9 (`staffSessionRequired`, line 135), and Lead 44's permissions read calls it fail-closed. The bare-`x-actor` read on a local copy is the documented Q2 simulator (QA-622). The check edit is fair: the new line sends B's raw session token as `x-staff-session` exactly as `api.ts` does (`tB` from `pageToken`, no `Bearer`), with firm A's simulated person, and requires 404 with neither "Sample Client A" nor the case reference in the body. Only the local-simulator line moved from FAIL to INFO, and the off-local refusal is held by `check_qa896_staff_session_door` (31/31 in the batch).
4. **Records hygiene.**
   * BUGS.md: every `| QA-` row keeps its column count (7-column rows 313 → 311, the two closed rows; no other count changed). QA-896 and QA-898 rows are in `history/qa-bugs-closed-2026-12-07-r13.md` verbatim; QA-897 keeps its old text after "Before:".
   * CAPABILITIES.md: 252 lines before and after (over the 100-line rule before this PR; pre-existing, not blocking). One row changed, old text kept after "Before:".
   * `python3 product/tools/clauses.py check`: 301 clauses, 110 R1 rows, 0 problems.
   * No personal names (roles, Sample firms and Sample people only), no secrets, nothing under `sources/`, `code/`, `archive/`, no PDF. Screenshots are gitignored (`.gitignore:79`), not committed.

## Findings

### Important
None.

### Nit
1. **Question 2 understates the allow file.** The report says `FIRM_ID_ELSEWHERE` "still exempts the 6 ALLOW-read case tables" and that "6 still have an ALLOW reader", with `party` among them. `check_pf12_walls.ts:74` says `party` has no ALLOW reader, and the list exempts 11 case entries: the 10 unforced tables plus `case_client_counter`. 5 have an ALLOW reader. The other 5 (`party` and the four evidence tables) are on `check_csw4_walls`'s NEXT list, which skips the reader check. The Lead is asked to accept this, so the numbers should be exact: "11 case entries; 5 with an ALLOW reader, 5 NEXT, 1 counter".
2. **Copy names do not match the evidence.** The report says the walks ran on copies qar13d and qar13e, but the committed `copy-start.txt`, `copy-r1.txt` and `copy-r2.txt` show qar13a, qar13b and qar13c. Either commit the d/e start lines or correct the names.
3. **The PR body's "Files" lists screenshots in the evidence folder.** They are gitignored and exist only locally. Say "screenshots (local)".
4. **A stale comment in the check.** `check_qa_r13_two_firm_walk.ts:115` still says "The browser's /cases pages send only x-actor … never the staff session". Since #5518 this is no longer true. And the new INFO line's "(off a local copy: refused)" states something this walk does not test; it should cite `check_qa896_staff_session_door`.
5. **The not-found test is a little more lenient.** It now matches its regex anywhere in the whole page text (`not available`, `no access` and so on), so a panel or sidebar phrase could satisfy it. The leak test (`mustNot`) still guards the real risk. Scoping `textOf` to the main region would keep the not-found test strict.
6. **The basis for moving the local `x-actor` line to QA-622 is cited loosely.** No Lead comment on #5518 answers question 1 directly. The basis is Lead 43's condition (refuse no-session case routes off local), which 5574043da9 met, and Lead 44's fail-closed read. Cite Lead 43's condition alongside Lead 44.
7. **The PR body's heading "Local checks on 38064eb3"** covers suites that ran on 209d13f294 (the same app tree). The report states this correctly; the body could too.

## Verdict
Approve. Every score and closure is backed by the committed evidence or the named GitHub runs. Clause 2 and QA-896's closure are justified. The check edit tests #5518's real door and does not hide a regression. The nits are wording and evidence-labelling fixes for a follow-up records commit or the next R1.3 pass.

Reviewer: Approve f54dbf001909cafa2692d365317b85e0257d5f9c

## Round 2: delta f54dbf0019..2c1fad6537 (diff only)

9 files changed. Every change is one of the nit fixes or the round-1 review file, committed exactly as I wrote it.
* **Nit 1 (counts), fixed.** The report, the PR body's question 2 and QA-897's row now read: 11 case entries on `FIRM_ID_ELSEWHERE`. 5 are still read by an ALLOW file (runtime_case, case_client, case_party_index, pack_work_pin, form_instance). 5 are on NEXT (party and the four evidence tables). 1 is `case_client_counter`. This matches `check_pf12_walls.ts:61-79` and `check_csw4_walls.ts:107`. QA-897's row keeps 7 columns.
* **Nit 2 (copy names), fixed.** The stale qar13a-c start files are removed. The report names qar13d and qar13e and says their start logs were not kept.
* **Nit 3 (screenshots), fixed.** The PR body says they are local only and git-ignored.
* **Nit 4 (check), fixed.** The change is comment and log text only (the stale line-115 comment, and the INFO text now points to `check_qa896_staff_session_door`). No assertion or control flow changed.
* **Nit 6 (basis), fixed.** Lead 43's condition, met in 5574043da9, is cited beside Lead 44 in the report, the history file and the PR body.
* **Nit 7 (heading), fixed.** The PR body says the walk ran on 38064eb3 and the suites on 209d13f294 (the same app tree).
* **Nit 5 is left open.** That is acceptable: the leak test still guards the risk.
* `clauses.py check`: 0 problems. Nothing else changed.

Verdict: Approve.

Reviewer: Approve 2c1fad65379e37591763af49fd0a24353b530c38

## Round 3: delta 20c736b4..0e25d826 (diff only)

3 files: the new `studio/tests/journeys/j_3.ts` (tests only), 3 report lines and the PR body. 20c736b4 itself only commits the round-2 review and the staged comments.

1. **The journey convention holds.**
   * The header matches `walk.mjs` `copyOf()`'s pattern: `isolated.sh j3 4403 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap … stop' EXIT && tsx … j_3.ts j3 4403`. No other journey uses port 4403.
   * Name and port come from argv[2] and argv[3], as `walk.mjs` passes them. Port 4400 is refused (exit 2).
   * Screenshots go to `product/screens/J-3/screenshots`, by the same relative path as j_22.
   * Chromium is launched through `acceptance/lib/launch-options.cjs` `chromiumOptions`, as j_22 does. The header carries a "Done when" line quoting the R1.3 row, as j_22's does.
2. **The walk is faithful to R1.3 and nothing is weakened.** From `const ok` to the W4 assertion, `diff` against `tests/qa/check_qa_r13_two_firm_walk.ts` shows only two changes: the launch line, and "(QA-897 until CS-W4 part 3)" added to the W4 label. Every condition, every leak list and every W3/W4 database check is identical. W4 still requires `runtime_case` to read 0, so the journey FAILs on main until CS-W4 part 3, which is right.
3. **W5 is R1.4's first step** (CAPABILITIES R1.4: "a query with no firm set returns nothing (fail case)"). As `xr_app`, in a fresh psql session with no `app.firm_id` set, it counts this walk's own two leads (`lA`, `lB`) and expects 0. W4's "B's own lead reads 1" is the control that those rows exist and can be read with the firm set.
4. **The records lines are accurate.** "33 PASS, 1 FAIL" is 32 from the qa check plus W5, with the one FAIL at W4 (QA-897). The PR body title and the report section describe the file correctly. I could not check the local `walk.mjs` run itself: no walk log is committed. Lead 53's answer is not yet in `STATE.md`/`CURRENT-LEAD.md`, which still name Lead 52. The coordinator relays it, and the Lead's records will carry it.

Nits:
* **R3-N1.** Commit the local `walk.mjs` output (the `walk.log` verdict lines) beside the report, or rely on the desk's walks.yml run id once dispatched.
* **R3-N2.** The not-found regex leniency (round 1, Nit 5) carries into j_3 too. The leak test still covers the risk.

Verdict: Approve.

Reviewer: Approve 0e25d826aa11200fdf8ecb374ddc17bd3fff8a57

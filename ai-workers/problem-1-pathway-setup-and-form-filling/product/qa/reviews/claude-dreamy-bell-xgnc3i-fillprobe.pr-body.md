**What and why.** Item R1.3 (Walls between firms), bug **QA-897** (the case side is not walled at the database): CS-W4 part 3c, the CS-W2 answers table still without a wall. Lead 47 (via Founder desk 3): "the CS-W2 answers and evidence tables next, in their own PR … check what already exists on main first; build only what is missing". Lead 49 on #5606 (issuecomment-7475870390) picked option 1, the narrow definer function.

**What already exists (checked first):**
* **CS-W2 answers tables:**
  * `answer_snapshot`, `entered_section`, `validated_copy` and `answer_subject` are walled on main (CS-W4 part 1).
  * `client_canonical_answer`, `client_fact_record` and `client_group_answer` are walled by #5534 (part 2).
* **CS-W2 evidence tables:** `checklist_line`, `document_review`, `read_value` and `answer_check` are walled by #5606 (part 3a).
* **Missing: only `form_instance`.** Its readers with no firm set: `health.ts`'s fill probe, and (found by the reviewer and the breaker, round 1) the fill queue's start-up recovery and its no-firm mark in `fill-case.ts`. `sample-validated` already reads in the case's firm (CS-W3's PROVEN list).

**The change:**
* **Migration** `20261207120000_shared__csw4_form_instance_wall` (after part 2's 20261207100000 and part 3a's 20261207110000):
  * The no-firm guard runs first, as in parts 2 and 3a: it refuses the migration, naming the table and its count, and deletes nothing.
  * Then the wall on `form_instance`: FORCE RLS, the `pf12_firm` policy and the `0_pf12_firm_first` gate.
  * Its two older trigger functions, whose search_path was not pinned, move to the wall reader with it pinned, as in parts 1 and 2: `runtime_form_instance_guard` and `runtime_form_instance_insert`. Neither reads another row.
  * **`fill_queue_probe()`** is new. It is `SECURITY DEFINER`, owned by `xr_wall_reader`, with search_path pinned (pg_temp last). It returns only `(waiting bigint, oldest timestamptz)` for QUEUED/RUNNING copies across every firm, never a column of a row, and it builds no SQL at run time. EXECUTE is revoked from PUBLIC and granted to `xr_app` only.
  * **Round 1 (review I2, breaker M1): two more narrow definers, the probe's shape.** Behind the wall, `CaseForms.onModuleInit` (no firm set) marked and found no copy, so after any restart a RUNNING copy stayed RUNNING, queued copies never resumed, and after 15 min `/api/health` stayed bad. The no-firm mark in `runInCaseFirm` changed 0 rows the same way.
    * `fill_queue_restart()`: marks RUNNING copies failed ("Interrupted by a restart; generate a new copy.") and returns the QUEUED copies as `(id, case_id)` only, oldest first. Each then runs in its case's firm, as before.
    * `fill_copy_no_case_firm(copy)`: marks one copy failed with `NO_CASE_FIRM`'s words, only while QUEUED and only when its case has no firm. It returns 0 or 1.
    * Both: fixed statements and words, no SQL built at run time, owner `xr_wall_reader`, search_path pinned, EXECUTE for `xr_app` only.
  * `rollback.sql` is beside it.
* **`api/src/health.ts` and `api/src/fill-case.ts`:** the fill probe asks `select waiting, oldest from fill_queue_probe()` instead of counting `form_instance` (which would read 0 behind the wall with no firm set). There is no bypass use, so there is no audit line per health probe (Lead 49's reason). The verdict (`health-verdict.ts`) is unchanged. `fill-case.ts` calls the two queue functions instead of `formInstance.updateMany`/`findMany`.
* **Gate lists:**
  * `check_csw3_firm_scope`: `health` leaves CS-W3's ALLOW list (4 → 3, review I1), and the census goes 70 → 69 files (health no longer reads a case table). Its DW6 stand-in now expects `fill_copy_no_case_firm`.
  * `check_pf12_walls`: `form_instance` leaves FIRM_ID_ELSEWHERE.
  * `check_csw4_walls`: 45 forced tables.

**Plan:** (1) the migration, the probe and health.ts; (2) the gate lists; (3) pass and fail lines in `check_csw4_walls` and `check_m1_health`; (4) every suite that touches `form_instance`; (5) rollback on a copy; (6) reviewer and breaker (permissions: a new definer function).

Duplicate check: searched BACKLOG*.md (the CS-W4 rows; QA-897), open PRs touching `prisma/migrations` and `health.ts` (#5534 part 2 and #5606 part 3a; neither touches `form_instance` or health), main's `tests/check_pf12_walls.ts` FIRM_ID_ELSEWHERE (form_instance: "ALLOW files health, sample-validated"), and qa/BUGS.md (QA-897, Open); none.

Done when:
* `tests/check_csw4_walls.ts` passes both rounds on 45 forced tables, with the part 3c lines:
  * **Pass:** as xr_app in firm A, and with no firm set, `fill_queue_probe()` counts both firms' waiting copies (2) and gives firm B's older time.
  * **Fail:** a direct read as firm A sees only its own copy (1); the probe returns only `TABLE(waiting bigint, oldest timestamp with time zone)`; it runs as the wall reader with search_path pinned, and only xr_app and its owner may run it (not PUBLIC, not xr_staff_bypass).
  * **Restart, pass:** as xr_app with no firm set, `fill_queue_restart()` fails firm B's RUNNING copy in words and returns firm A's QUEUED copy as id and case. **Fail:** the old direct steps change and find 0.
  * **No-firm mark, pass:** a queued copy whose case has no firm is marked with `NO_CASE_FIRM`'s words. **Fail:** a copy whose case has a firm is never touched (0). The rights line for both functions, as the probe's.
* `tests/check_m1_health.ts` live (review I3): **pass:** a copy made to wait is counted (the probe's count equals the owner's, at least 1); **fail:** with the probe refused to xr_app, the fill queue reads Not checked.
* `tests/check_pf12_walls.ts` and `tests/check_csw3_firm_scope.ts` pass.

Stop after 3 tries on the same test and ask the tech lead.

**Checks (local, `run-suites --only`, each on its own fresh copy):**
* `check_csw4_walls` **43/43**, `check_pf12_walls` **111/111**.
* Mutation: with `fill_queue_probe` made SECURITY INVOKER, both part 3c probe lines fail (the count reads 1, and the rights line names INVOKER); restored.
* Rollback on a fresh copy: forced tables 206 → 205, `fill_queue_probe` gone (1 → 0), the two trigger functions back to INVOKER with no pinned search_path and EXECUTE for PUBLIC (as on main), and the migration row removed.
* Round 1's head (fc8533ee38 + the missing-case line): `check_csw4_walls` **48/48**, `check_csw3_firm_scope` **162/162**, `check_pf12_walls` **111/111**, `check_m1_health` **22/22**.
* The 27 suites that touch `form_instance`, plus `check_csw1_part2`, on 0ba2402708: **28/28 suites green**. b107 28/28, b155 33/33, bk13 45/45, bk19 10/10, bk24 29/29, c102_copy_values 19/19, c102_paper_readback 8/8, c10_1_browser 12/12, c10_1_configured 48/48, c116 16/16, c72 57/57, c81_sign_browser 58/58, c95_release_update_browser 36/36, csv1 100/100, csw1_part2 16/16, csw2_answers 27/27, csw3_firm_scope 162/162, forms_channels_migration 18/18, m1_health 22/22, m3s5 29/29, pf11x 18/18, qa144 26/26, qa165 11/11, qa285 15/15, qa318 19/19, qa391_kept_forms_browser all, qa392b 14/14, vv_prepare 42/42.

**Status (P-557):** branch `claude/dreamy-bell-xgnc3i-fillprobe`, stacked on #5534's head 230302d955. Done: the migration, the probe, health.ts, the gate lists, the pass and fail lines, rollback proof. In flight: the form_instance suites, the reviewer and the breaker (permissions). Next: once #5534 merges, merge main, re-run, open the draft PR.

Card unchanged: api/src/MODULE.core.md (frozen lines); this row's tests and tables are in `api/src/MODULE.core.rows/CS-W4-3c.md`.
Mutation: see Checks.
Explainer: N/A (no screen).
Docs read: none (no new library API; PostgreSQL SECURITY DEFINER functions and row-level security as parts 1 and 2 use them; Prisma `$queryRaw` as the file's own `$queryRawUnsafe`).
On the demo: nothing visible changes. `/api/health` answers as before, and its fill queue now counts every firm's waiting copies through the probe.
Cost: US$0 (no model call, live AI off).

**Review round 1 (on e3143dc0ff): reviewer Changes (3 Important, 1 Nit), breaker Changes (1 Major, 2 Minor).** Answers, all fixed in 2a5d34bfc1:
* I1 (ALLOW count 4 → 3): fixed. I2 and breaker M1 (restart recovery and no-firm mark): fixed with the two functions above. I3 (m1_health proved nothing): a counted waiting copy and a refused probe.
* N1 (the guard cannot fire): a comment says why it stays. Breaker m1 (the reader inherits CREATE through xr_studio, as before this part): the migration's comment now says so; no function it owns builds SQL from input. Breaker m2 (cross-firm count in /api/health, as before): Lead 49's design.

**After the 3-try stop (Lead 50, 7 Dec):** the no-firm pass line now uses a copy whose case no longer exists (the only case with no firm, since `runtime_case.firm_id` is NOT NULL). Lead 50 kept `fill_queue_restart` and `fill_copy_no_case_firm` (Q1) and agreed that whichever of #5606 and this part merges second adds the other's tables (Q2).

**Review round 2 (diff-only e3143dc0ff..0ba2402708):**
* **Reviewer: Approve, 0 Important, 0 Nit.** Every round 1 finding is fixed. On a scratch database, `fill_copy_no_case_firm` changed only a QUEUED copy whose case is gone, never another firm's copy or one whose case has a firm. `fill_queue_restart` returned only `(id, case_id)`. The pg_temp hijack, an overload, switching to security invoker, and calls as xr_staff_bypass or a fresh role were all refused.
* **Breaker: Approve, no Blocker or Major.** Round 1's M1 was re-checked live with an API restart: firm B's RUNNING copy was marked failed in words, firm A's QUEUED copy was run in firm A, and `/api/health` reads ok.
  * m1 (design): xr_app could call `fill_queue_restart()` at any time. Only `onModuleInit` calls it, and xr_app can already set any firm. A second API process starting would fail the first's in-flight copies, as the old unscoped `updateMany` did.
  * m2: the restart returns every firm's queued ids and cases, which recovery needs.

**Staged for the Lead:** `Reviewer: Approve 0ba24027081e8ab47668657a0d1f6be834b7f654`, the worse of the two verdicts. The commit that adds this section changes only record files.

**Questions for the tech lead**
1. **Two more definer functions than option 1 named (review I2).** The start-up recovery and the no-firm mark read `form_instance` with no firm set, like the probe; I gave them the probe's shape rather than a bypass use (which would need a BYPASS_USES entry and an audit line per firm at each start). Recommendation: keep them. Say if you want the bypass route instead.
2. **Merge order with #5606 (part 3a):** whichever merges second adds the other's tables to `check_csw4_walls` (WALLS, FORCED 49, the PART2 slice) and FIRM_ID_ELSEWHERE.
3. **Stacking:** this branch starts from #5534's head (230302d955). Once #5534 merges, main is merged in and the draft PR opens. #5606 (part 3a) is independent: it stamps 20261207110000, and this part stamps 20261207120000.

Not the item's last PR: QA-897 also needs part 3b (`runtime_case`, `case_client`, `case_party_index`, `pack_work_pin`, read by the three remaining ALLOW files) and `party` (after CS-W3-r1), so no Completes line.

https://claude.ai/code/session_0193mKov7yE2Ux49C8iwCSCn

🤖 Generated with [Claude Code](https://claude.com/claude-code)

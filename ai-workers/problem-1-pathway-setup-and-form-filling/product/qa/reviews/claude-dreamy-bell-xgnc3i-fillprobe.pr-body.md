**What and why.** Item R1.3 (Walls between firms), bug **QA-897** (the case side is not walled at the database): CS-W4 part 3c, the CS-W2 answers table still without a wall. Lead 47 (via Founder desk 3): "the CS-W2 answers and evidence tables next, in their own PR … check what already exists on main first; build only what is missing". Lead 49 on #5606 (issuecomment-7475870390) picked option 1, the narrow definer function.

**What already exists (checked first):**
* **CS-W2 answers tables:**
  * `answer_snapshot`, `entered_section`, `validated_copy` and `answer_subject` are walled on main (CS-W4 part 1).
  * `client_canonical_answer`, `client_fact_record` and `client_group_answer` are walled by #5534 (part 2).
* **CS-W2 evidence tables:** `checklist_line`, `document_review`, `read_value` and `answer_check` are walled by #5606 (part 3a).
* **Missing: only `form_instance`.** Its one reader with no firm set was `health.ts`'s fill probe. `sample-validated` already reads in the case's firm (CS-W3's PROVEN list).

**The change:**
* **Migration** `20261207120000_shared__csw4_form_instance_wall` (after part 2's 20261207100000 and part 3a's 20261207110000):
  * The no-firm guard runs first, as in parts 2 and 3a: it refuses the migration, naming the table and its count, and deletes nothing.
  * Then the wall on `form_instance`: FORCE RLS, the `pf12_firm` policy and the `0_pf12_firm_first` gate.
  * Its two older trigger functions, whose search_path was not pinned, move to the wall reader with it pinned, as in parts 1 and 2: `runtime_form_instance_guard` and `runtime_form_instance_insert`. Neither reads another row.
  * **`fill_queue_probe()`** is new. It is `SECURITY DEFINER`, owned by `xr_wall_reader`, with search_path pinned (pg_temp last). It returns only `(waiting bigint, oldest timestamptz)` for QUEUED/RUNNING copies across every firm, never a column of a row, and it builds no SQL at run time. EXECUTE is revoked from PUBLIC and granted to `xr_app` only.
  * `rollback.sql` is beside it.
* **`api/src/health.ts`:** the fill probe asks `select waiting, oldest from fill_queue_probe()` instead of counting `form_instance` (which would read 0 behind the wall with no firm set). There is no bypass use, so there is no audit line per health probe (Lead 49's reason). The verdict (`health-verdict.ts`) is unchanged.
* **Gate lists:**
  * `check_csw3_firm_scope`: `health` leaves CS-W3's ALLOW list, and the census goes 70 → 69 files (health no longer reads a case table).
  * `check_pf12_walls`: `form_instance` leaves FIRM_ID_ELSEWHERE.
  * `check_csw4_walls`: 45 forced tables.

**Plan:** (1) the migration, the probe and health.ts; (2) the gate lists; (3) pass and fail lines in `check_csw4_walls` and `check_m1_health`; (4) every suite that touches `form_instance`; (5) rollback on a copy; (6) reviewer and breaker (permissions: a new definer function).

Duplicate check: searched BACKLOG*.md (the CS-W4 rows; QA-897), open PRs touching `prisma/migrations` and `health.ts` (#5534 part 2 and #5606 part 3a; neither touches `form_instance` or health), main's `tests/check_pf12_walls.ts` FIRM_ID_ELSEWHERE (form_instance: "ALLOW files health, sample-validated"), and qa/BUGS.md (QA-897, Open); none.

Done when:
* `tests/check_csw4_walls.ts` passes both rounds on 45 forced tables, with the part 3c lines:
  * **Pass:** as xr_app in firm A, and with no firm set, `fill_queue_probe()` counts both firms' waiting copies (2) and gives firm B's older time.
  * **Fail:** a direct read as firm A sees only its own copy (1); the probe returns only `TABLE(waiting bigint, oldest timestamp with time zone)`; it runs as the wall reader with search_path pinned, and only xr_app and its owner may run it (not PUBLIC, not xr_staff_bypass).
* `tests/check_m1_health.ts` live: the fill queue is checked (ok, a count), not "Not checked".
* `tests/check_pf12_walls.ts` and `tests/check_csw3_firm_scope.ts` pass.

Stop after 3 tries on the same test and ask the tech lead.

**Checks (local, `run-suites --only`, each on its own fresh copy):**
* `check_csw4_walls` **43/43**, `check_pf12_walls` **111/111**.
* Mutation: with `fill_queue_probe` made SECURITY INVOKER, both part 3c probe lines fail (the count reads 1, and the rights line names INVOKER); restored.
* Rollback on a fresh copy: forced tables 206 → 205, `fill_queue_probe` gone (1 → 0), the two trigger functions back to INVOKER with no pinned search_path and EXECUTE for PUBLIC (as on main), and the migration row removed.
* The suites that touch `form_instance`: (running)

**Status (P-557):** branch `claude/dreamy-bell-xgnc3i-fillprobe`, stacked on #5534's head 230302d955. Done: the migration, the probe, health.ts, the gate lists, the pass and fail lines, rollback proof. In flight: the form_instance suites, the reviewer and the breaker (permissions). Next: once #5534 merges, merge main, re-run, open the draft PR.

Card unchanged: api/src/MODULE.core.md (frozen lines); this row's tests and tables are in `api/src/MODULE.core.rows/CS-W4-3c.md`.
Mutation: see Checks.
Explainer: N/A (no screen).
Docs read: none (no new library API; PostgreSQL SECURITY DEFINER functions and row-level security as parts 1 and 2 use them; Prisma `$queryRaw` as the file's own `$queryRawUnsafe`).
On the demo: nothing visible changes. `/api/health` answers as before, and its fill queue now counts every firm's waiting copies through the probe.
Cost: US$0 (no model call, live AI off).

**Questions for the tech lead**
1. **Stacking:** this branch starts from #5534's head (230302d955). Once #5534 merges, main is merged in and the draft PR opens. #5606 (part 3a) is independent: it stamps 20261207110000, and this part stamps 20261207120000.

Not the item's last PR: QA-897 also needs part 3b (`runtime_case`, `case_client`, `case_party_index`, `pack_work_pin`, read by the three remaining ALLOW files) and `party` (after CS-W3-r1), so no Completes line.

https://claude.ai/code/session_0193mKov7yE2Ux49C8iwCSCn

🤖 Generated with [Claude Code](https://claude.com/claude-code)

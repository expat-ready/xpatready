Title: schema: R1.3 QA-897 CS-W4 part 3b — runtime_case, case_client, case_party_index, pack_work_pin walled, no-firm guard first

**What and why.** Item R1.3 (Walls between firms), bug **QA-897** (the case side is not walled at the database): CS-W4 part 3b. Lead 56 (8 Dec, 03:3x IST): "Wall runtime_case, case_client, case_party_index and pack_work_pin, the same way as parts 2/3a/3c: the no-firm guard first, the wall checks extended, and a migration stamped after main's newest. Leave party to CS-W3-r1." After this part, the database refuses one firm's cases, clients, party-index rows and release pins to another, and CS-W3's ALLOW list is empty.

* **Migration** `20261207223000_shared__csw4_case_walls_4` (after main's newest, `20261207184500_shared__fo11_whatsapp`; `migration-slots.py check`: PASS):
  * A `$nullfirm$` guard runs first, as in parts 2, 3a and 3c. It refuses the migration when any of the four tables holds a row with no firm, naming each table and its count, and deletes nothing. `case_client.firm_id` has no NOT NULL and no CHECK, so this guard is what stops a client with no firm from vanishing.
  * Then FORCE RLS, the `pf12_firm` policy and the `0_pf12_firm_first` gate on the four tables.
  * **Six older trigger functions** on these tables become SECURITY DEFINER, owned by `xr_wall_reader`, with search_path pinned (pg_temp last) and EXECUTE for no app role. This is the part 1, 2 and 3c treatment.
    * Five had no search_path pinned: `runtime_case_number_fixed`, `runtime_pin_chain`, `runtime_pin_frozen`, `runtime_pin_no_delete`, `case_client_lead_assessment_once`.
    * `case_note_follow_case` was pinned, but without pg_temp.
    * `runtime_pin_chain` and `runtime_pin_no_delete` read the pin's case and its earlier pins. As the caller behind the wall, `runtime_pin_no_delete` would fail open: the case reads as missing, so the delete is allowed. As the reader they always see the case.
  * The other trigger functions on the four tables already pin search_path with pg_temp last, and they are left as written.
  * **One new function, `config_case_counts(uuid[])`.** It is the wall reader's narrow definer (part 3c's `fill_queue_probe` shape, Lead 49 on #5606).
    * It returns every firm's cases on the given combinations, counted per combination, per release of the case's newest pin, and open or not.
    * With a firm set (a firm's session) it counts only that firm's cases, as the walls would, never another firm's numbers (breaker m1, round 1). The configuration screens run with no firm.
    * It returns only those two configuration ids, a flag and a count: never a case id or any other column.
    * It builds no SQL at run time. EXECUTE: `xr_app` only.
  * `rollback.sql` is beside it.
* **CS-W3's last three ALLOW files** (`tests/check_csw3_firm_scope.ts`):
  * `search/party-search` moves to **PROVEN** (DW11). It runs only behind the staff guard (the find door and the conflict check's port), which sets the request's firm, and it reads with `c.firm_id = the caller's firm`.
  * DW11 runs on a copy with every migration applied. Pass: each firm's officer finds its own case by its number through `GET /api/platform/find`. Fail: neither finds or names the other firm's case.
  * `form-library` (an earlier edition's "kept by") and `where-used` (`openCases`, `openCasesByRelease`) now count through `config_case_counts()`. They serve configuration people, who have no firm, and the counts span every firm, so behind the walls a direct read would give 0.
  * The census is now 67 files, with ALLOW at 0, PROVEN at 56 and SETS_FIRM at 11.
* **Two more configuration readers no census held (found by an inventory pass):**
  * `structure.ts` ("Used by": open cases per combination) and `lifecycle.ts` (a node's and a combination's uses, and the combination **delete guard's** `WHY.hasCases`) counted cases with a Prisma `_count` of `Combination.cases`.
  * Neither CS-W3's census nor CS-W4's list matched that pattern. Behind the walls it reads 0, so the screens would show no cases and offer Delete on a combination with cases.
  * Both now count through `config_case_counts()` (`where-used.ts casesPerCombination`).
  * `check_csw4_walls` gains a list line. Pass: no case-side file outside PROVEN/SETS_FIRM reads the four tables through a relation (include, select or `_count`), except one named non-read (`sample-cases`, a ternary). Fail: a planted `_count: { select: { cases: true } }` is named.
* **The audit line's case lookup** (`platform/audit/audit-event.ts caseFirmOf`) read `runtime_case` directly. Behind the wall, a case-naming line written with no firm (a job) or in another firm's scope would be refused as "names case …, which does not exist".
  * It now reads through CS-W3's narrow `case_lookup.case_firm_of_case`. `runtime_case.firm_id` is NOT NULL, so a NULL answer still means no such case.
  * `check_csw4_walls` gains a pass line and a fail line for this.
* **Wall checks extended:**
  * `check_csw4_walls`: WALLS adds the migration and 53 tables are forced. The no-firm guard line runs for part 3b too: a pin copy takes a new revision, because pins are unique on case, combination and revision.
  * Part 3b lines: the count function, pass and fail; its rights and shape; the six moved functions' rights; and the audit lookup.
  * `check_pf12_walls`: the four tables leave FIRM_ID_ELSEWHERE. `party` and `case_client_counter` stay.
* **`party` is not walled here.** It waits for BACKLOG row CS-W3-r1, as Lead 56 said.

**Checks (local, `run-suites --only`, each suite on its own fresh copy, on the code at b39c0f572e; round 1's fixes at 30fb9d43ac re-ran the suites they touch, below):**
* The wall checks: `check_csw4_walls` **62/62**, `check_pf12_walls` **111/111**, and `check_csw3_firm_scope` **164/164**, which includes the two-firm walk (W1) and DW11.
* The suites that failed in part 3a's batches: `check_c64_storage_api` 48/48, and the two-firm walk above.
* The changed readers:
  * Where-used and release update: `check_sh2_where_used` 24/24, `check_c95_release_update` 34/34, `check_c91_impact_ai` 29/29.
  * Structure: `check_w1_structure` 81/81, `check_w1_structure_r3` 41/41.
  * Library and document types: `check_forms_x5_library` 78/78, `check_c119_library_items` 70/70, `check_sh2b_doc_type_uses` 17/17.
  * Search and find: `check_css1_search` 62/62, `check_fd1_find` 61/61.
* Case-side sample (the four walled tables underneath):
  * Cases and readiness: `check_a24_case_number_api` 23/23, `check_c10_1_configured` 48/48, `check_c76_readiness_api` 34/34, `check_case_feed` 42/42, `check_cs106c_case_scores` 46/46.
  * Close, count, clients and notes: `check_csc1_close` 55/55, `check_csc1_count` 40/40, `check_csk1_client` 65/65, `check_csnt1_notes` 59/59, `check_csnt1_timeline` 36/36.
  * Reports, index, queue and audit: `check_csr1_reports` 43/43, `check_css1_index` 55/55, `check_cst1_queue` 17/17, `check_aud1b_adapter` 44/44, `check_aud1m_case_writes` 17/17.
  * Earlier walls parts, reset and schema: `check_csw1_part2` 17/17, `check_csw2_answers` 27/27, `check_csw2_cases` 21/21, `check_csw2_cases_3b` 27/27, `check_csw2_evidence` 32/32, `check_d1_reset_to_six` 25/25, `check_pf19r_case_links` 21/21, `check_m1_health` 22/22, `check_prisma_schema` 8/8.
* Four suites changed their expectations because of the walls. No product behaviour was loosened:
  * `check_csk1_client`: a case read with no firm is now 404 "No such case." (was 409 at the stage-pin check). The case itself is walled, so no person is read.
  * `check_csnt1_timeline` F5: a client moved only by its firm key keeps firm A's `firm_id`, so firm B is refused the client (404) before the notes' own filter.
  * `check_csw3_firm_scope` DW8: runtime_case now has the firm wall beside the lookup's role policy.
  * `check_c95_release_update`: its stand-in database answers the function's rows. The newest-pin rule now runs in SQL and is proved by `check_csw4_walls`.
* `--changed origin/main..HEAD` selects every suite (a shared contract changed), so the PR's full check runs the rest.
* Rollback on a fresh copy built from every migration: forced tables 217 → 213, no `pf12_firm` policy left on the four, `config_case_counts` dropped, and the six functions back as they were (invoker, owner the migration role, old search_path).
* `migration-slots.py check` and `check --batch`: PASS. `migration-check.py`: 0 reported. `graph.mjs --check`: exit 0. `count-any`: 413, equal to the base.

Mutation: (1) with `config_case_counts` picking the oldest pin (`ORDER BY p.revision ASC`), the part 3b pass and fail lines fail (`check_csw4_walls` 60 passed, 2 failed, exit 1); restored, 62/62. (2) with the function's firm clause removed, firm A sees both firms' counts and the part 3b pass line fails (`check_csw4_walls` 63 passed, 1 failed, exit 1); restored, 64/64.

Duplicate check: searched BACKLOG*.md (the CS-W4 rows; CS-W3-r1 open), open PRs touching `prisma/migrations`, `where-used.ts`, `form-library.ts`, `structure.ts`, `lifecycle.ts` and `audit-event.ts`, and qa/BUGS.md (QA-897, Open); none.

Docs read: none (no new library API: Prisma `$queryRaw` and PostgreSQL row-level security as already used in parts 1-3c).

Explainer: the four main case tables (cases, clients, the people index, release pins) are now walled at the database: one firm can never read or change another firm's rows, even if the app forgets to ask by firm. Configuration screens, which belong to no firm, still see how many cases use a combination, through one narrow counting function that returns numbers only.

Cost: US$0 (no live AI call; local PostgreSQL only).

Done when:
* `tests/check_csw4_walls.ts` passes both rounds on 53 forced tables. That includes part 3b's guard line (pass: a clean seed; fail: a row with no firm is refused and named) and the `config_case_counts` lines (pass: both firms' open cases counted with no firm set, on each case's newest pin; fail: a direct read counts none, a closed case is counted apart, and the rights are exactly `xr_app` plus the owner).
* `tests/check_pf12_walls.ts` passes with the four tables off the allow file.
* `tests/check_csw3_firm_scope.ts` passes with ALLOW empty and DW11 (party search behind the walls, pass and fail), and the two-firm walk (W1) stays green.
* `check_c64_storage_api`, `check_sh2_where_used`, `check_c95_release_update`, `check_w1_structure` and `check_forms_x5_library` stay green.

Stop after 3 tries on the same test and ask the tech lead.

**Review round 1 (on f3619e8089): fresh Opus reviewer Changes (1 Important, 2 Nit, 1 Pre-existing); breaker (permissions and schema) Changes (1 Major, 2 Minor, 3 Nit). Fixed in 30fb9d43ac:**
* **Important / Major (both).** Three command-line tools read `runtime_case` with no firm. Behind the new wall they would report the Sample case as missing, which breaks C10.1/C10.2's checkpoint recording. The tools are `tools/record-validated-samples.ts`, `finished-story-paper-copy.ts` and `xfa-writer-trial.ts`.
  * They now find the Sample case inside its firm: `sample-case.ts sampleFirmId`, the case officer's firm, the same rule `openSampleCase` uses.
  * Neither census scanned `tools/`. `check_csw4_walls` now does, and a tool that queries a forced table must set its firm (pass; fail on a planted tool).
  * Run on the demo database (no Sample firm), the tools answer in words, with no crash.
* **Breaker m1.** `config_case_counts` gave a firm's session every firm's numbers, so firm A could subtract its own count. It now counts only the session's firm when one is set.
  * `check_csw4_walls`'s pass line asserts firm A sees only its own case. A mutation that removes the firm clause fails it.
* **Reviewer Nits.** The `check_csw3` comment now names `config_case_counts` and says `party` is not walled. `check_csnt1_timeline` F5 now expects 404 strictly.
* **Left, with reasons:**
  * Breaker m2: a client can still be given no firm through `xr_staff_bypass` (no NOT NULL on `case_client.firm_id`). This is hardening, and the app always passes a firm; see question 3.
  * Breaker Nits:
    * After rollback, the functions' ACL is explicit (`{xr_studio=X, =X}`) instead of NULL. The rights are the same.
    * The schema grant stays if the file is run outside one transaction. Prisma runs each migration in one, and rollback.sql says `-1`.
    * There is no index on `runtime_case.combination_id`: about 250 ms for 400 combinations at 100,000 cases, the same shape as the old `_count`.
* **Suites on 30fb9d43ac:**
  * `check_csw4_walls` 64/64, `check_csw3_firm_scope` 164/164, `check_csnt1_timeline` 36/36, `check_c10_1_configured` 48/48.
  * `check_sh2_where_used` 24/24, `check_w1_structure` 81/81, `check_forms_x5_library` 78/78.

**Review round 2 (on 67bff2f9c3, diff since f3619e8089): fresh Opus reviewer Approve, 0 Important, 1 Nit.** The Nit: `sampleFirmId` sat between `openSampleCase`'s doc comment and its function. It is moved above in 9f97e888d0.

**ci `types` red on 67bff2f9c3 (Lead 61 via the founder desk, 8 Dec).** TS2345 at `where-used.ts:266`: `(r.releaseId && versions.get(r.releaseId)) ?? null` can be `""`. It is now `r.releaseId ? versions.get(r.releaseId) ?? null : null`, fixed in 9f97e888d0. `ci` was red only through its `types` roll-up.
* `typecheck.mjs` (CI's own check, 12 GB heap): PASS, no new type errors (15 known, 0 fixed).
* `check_sh2_where_used` 24/24, `check_c95_release_update` 34/34, `check_c91_impact_ai` 29/29, `check_w1_structure` 81/81.

**Questions for the tech lead**
1. **`case_client_validate_link_check()`** is SECURITY DEFINER owned by the migration role. Locally that role is a superuser, so it reads past the walls. If a deployment's migration role is not BYPASSRLS, its `EXISTS` sees only the session firm's clients, and `case-clients/live.ts:104` calls it with no firm, so it may raise from `VALIDATE` instead of returning false. Recommendation: leave it for this part (no change in behaviour where the owner bypasses), and note it on CS-W3-r1's row.
2. **Pre-existing, unchanged here:** `demo.ts`'s status counts (`t.case.count` and others, with no firm) already read walled tables as 0 since parts 1 and 2. `seed-sample-firms.ts unmatchedCaseFirmKeys` reads `runtime_case` with no firm (empty behind the wall: it finds no unmatched key; firm_id is NOT NULL). Recommendation: a small follow-up row if the demo's status counts matter.

3. **`case_client.firm_id` has no NOT NULL** (breaker m2). Recommendation: add it on CS-W3-r1's row with `party`. `case_client_firm_from_key` still leaves it NULL for a firm key with no platform firm, so a constraint needs that path settled first.
4. **Pre-existing, found by the new tools scan:** `tools/csd1-move-documents.ts` (CS-D1 part 1's one-off move of every firm's documents) reads `case_document` with no firm. Part 2 walled that table, so the move now finds no row. Recommendation: a small row to run it per firm, or as a declared bypass use. It is named in `check_csw4_walls` until then.

Not the item's last PR: QA-897 also needs `party` (CS-W3-r1), so no Completes line.

https://claude.ai/code/session_0193mKov7yE2Ux49C8iwCSCn

🤖 Generated with [Claude Code](https://claude.com/claude-code)

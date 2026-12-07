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

**Checks (local, `run-suites --only`, each suite on its own fresh copy, on HEAD_PLACEHOLDER):**
SUITES_PLACEHOLDER

Mutation: MUTATION_PLACEHOLDER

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

**Questions for the tech lead**
1. **`case_client_validate_link_check()`** is SECURITY DEFINER owned by the migration role. Locally that role is a superuser, so it reads past the walls. If a deployment's migration role is not BYPASSRLS, its `EXISTS` sees only the session firm's clients, and `case-clients/live.ts:104` calls it with no firm, so it may raise from `VALIDATE` instead of returning false. Recommendation: leave it for this part (no change in behaviour where the owner bypasses), and note it on CS-W3-r1's row.
2. **Pre-existing, unchanged here:** `demo.ts`'s status counts (`t.case.count` and others, with no firm) already read walled tables as 0 since parts 1 and 2. `seed-sample-firms.ts unmatchedCaseFirmKeys` reads `runtime_case` with no firm (empty behind the wall: it finds no unmatched key; firm_id is NOT NULL). Recommendation: a small follow-up row if the demo's status counts matter.

Not the item's last PR: QA-897 also needs `party` (CS-W3-r1), so no Completes line.

https://claude.ai/code/session_0193mKov7yE2Ux49C8iwCSCn

🤖 Generated with [Claude Code](https://claude.com/claude-code)

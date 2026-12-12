Title: runtime: R1.3 RQ-04 — a case's client kind matches its pathway (migration 20261212090100_cases__rq04_client_kind_match)

Migration folder: `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/prisma/migrations/20261212090100_cases__rq04_client_kind_match/` (area: **case side**, the `cases__` prefix, mig-cases in `.mergify.yml`; it writes only on table `runtime_case`, reads `case_client`, `combination` and `program_def`). It adds one trigger, `case_client_kind_match`, and its function on `runtime_case` (insert, and update of `client_id` or `combination_id`). First it checks every existing case and stops in words if one would be refused. Additive: no table, column or row changes. It ships a `rollback.sql` that drops the trigger and the function. No shared contract changed.

## Explainer
What changed: a person can no longer be the client of a Corporate (employer) application. Opening one through the API answers 409 `CLIENT_KIND_MISMATCH`: "This client is a person; this application is for an employer. Open it for the employer's client. Nothing was opened." The database refuses the same thing when a row is written straight into the table or a case is moved to another combination. Separately, the case rule's data (`samples/case-rule.json`) now also knows the sample tree's `programs` keys (visitors, study_permits, work_permits, lmia → Temporary residence; provincial_nominees, family_sponsorship → Permanent residence; individual.citizenship → Citizenship), so a caller may pass either key.
Why: RQ-04 (R1.3; AG-7-5 r1 and §7: the client type comes from the program's Pathway; P-493 (3); P-952 (7): the kind check is the case rule's only refusal in Release 1). Lead 62's answer on #5895 added the basket keys to this row.
What could break: a database holding a person client's case on a Corporate combination stops the migration in words; the checkpoint and the demo data hold none (checked below). The row's "and the reverse" (a company client on an Individual combination) is not refused, by the tech lead's ruling below: FO-98c (#5761) opens exactly that case on purpose.

## What and why
BACKLOG row RQ-04 ("RQ-02 and RQ-04 are READY" table), built to `design/rq-rows-shape-2026-11-24.md` §3 "RQ-04" and the brief `night/briefs/2026-12-12-rq04.md` (branch `lead/2026-12-12`). Touch: the migration folder (case-side baton), `api/src/runtime.ts` (`createCase`, after the given client is resolved), `samples/case-rule.json` (data only), the new `tests/check_case_rq04_client_kind.ts`, the module card's row file `MODULE.cases.rows/RQ-04.md`, and this body file. Outside the touch list, one line: `tests/check_csk1_client.ts` line 177, a fixture that wrote a PERSON client's case on its CORPORATE combination now gives it the firm's COMPANY client (RQ-04 refuses the old row; the line still proves "a case written with a client of its firm keeps it"). Also outside it, one entry: `tests/check_pf12_walls.ts` `FIRM_FILL_INVOKER` names `case_client_kind_match` with its reason (the fresh review's Important 2).
Duplicate check: searched BACKLOG (the RQ-04 rows only), history/BACKLOG-done (none), qa/BUGS.md (none), open PRs (none for RQ-04), `git log origin/main --grep RQ-04` (records only: 0946a936eb, 18a0c2d1ff, 7fcef6b169), code for `case_client_kind_match` (none) and `caseRule(` (only RQ-02's engine and test); none.
Docs read: none (no new library API).
Card unchanged: the frozen lines stay; the row's lines are in `api/src/MODULE.cases.rows/RQ-04.md`.

## Ruling: the reverse stays allowed (Lead 6, 12 Dec 11:0x IST, https://github.com/expat-ready/xpatready/pull/6563#issuecomment-7645391275)
The row said "a person client on a Corporate combination is refused, and the reverse". FO-98c (#5761, merged 7 Dec, P-916 "employer and contacts carry onto the case"; `api/src/case-clients/prospect-won.ts:233-247`) opens a won company's case on its worker's Individual program, with a contact as principal applicant, and `check_fo98c_company_case_browser.ts` C5 expects 201. The tech lead ruled that FO-98c is the newer founder decision and the reverse stays allowed. RQ-04's Done when is amended to the person-on-Corporate half: the API refuses with 409 `CLIENT_KIND_MISMATCH` and the database refuses through trigger `case_client_kind_match`, plus the `programs` basket keys with one test per basket. The Lead records the amendment in BACKLOG.

## Plan
1. Migration: check every existing case, then `case_client_kind_match()` (SECURITY INVOKER, search_path pinned) comparing `case_client.display_kind` with `case_client_kind_of(combination_id)`. A BEFORE trigger fires after `case_client_for_case` (name order), so a case written with no client gets one of the right kind and passes.
2. `createCase`: given client PERSON and the combination's group corporate → 409 `CLIENT_KIND_MISMATCH`, inside the opening's transaction before any row (the offer door reaches it through `createCase` too).
3. `case-rule.json`: the seven `programs` keys added to `programBasket`; the engine is unchanged.

## Done when; stop after 3 tries on any one failing check
Done when: `tests/check_case_rq04_client_kind.ts` passes on a fresh isolated copy (exit 0) and fails on today's main.
* **B** one test per basket for the tree's `programs` keys (Temporary residence, Corporate lmia, Permanent residence, Citizenship), plus a fail between two baskets and an unknown key that stays PROGRAM_NOT_KNOWN.
* **M** a scratch database holding a person client's case on a Corporate combination: the migration stops in words, naming the count and the case, with no trigger left. With matching cases, a company on an Individual combination (FO-98c's) included, it applies.
* **A** API: a person client on a Corporate combination → 409 `CLIENT_KIND_MISMATCH`, no case and no client written; the same client on an Individual combination → 201; a company client on a Corporate combination → 201 twice.
* **D** a direct insert, an update of `combination_id` and an update of `client_id` that leave a person client on a Corporate combination are each refused by `case_client_kind_match`; matching inserts pass, and so does one with no client.
* Migrations from empty and on top of the demo data: the fresh copy runs `prisma migrate deploy` from empty and then loads the configured checkpoint. The demo database is not in this cloud copy, so the migration's own check (M) is the proof on existing data, and the checkpoint holds no mismatched case. The reverse is out of scope by the tech lead's ruling above.

Mutation: migration.sql trigger dropped (`--mutate`) -> the three D refusal lines fail (14/17, exit 1)
Mutation: runtime.ts and case-rule.json as on origin/main, trigger dropped -> the B, A and D lines fail (8/17, exit 1)

## Checks
* `tsx studio/tests/check_case_rq04_client_kind.ts 4741 xr_studio_rq04` on a fresh isolated copy built from 71068f60de's code: 17/17 passed (exit 0).
* The same with `--mutate`: 14/17 (exit 1). With main's `runtime.ts` and `case-rule.json` plus `--mutate`: 8/17 (exit 1).
* `tsx studio/tests/check_case_rq02_case_rule.ts`: 42/42 (exit 0) with the new keys.
* `run-suites.sh --changed origin/main..HEAD` picks every suite (the migration is a shared file), so per the skill the touched files' suites ran here, each on its own fresh isolated copy by its usage line, at 71068f60de's code: `check_csk1_client.ts` 65/65, `check_fo98c_company_case_browser.ts` 38/38 (a company's case on its worker's Individual program still opens), `check_fo8_prospect_won.ts` 50/50, `check_csc1_count.ts` 40/40, all exit 0. The PR's checks run the rest.
* Found and fixed on the way: the first trigger answered another firm's client before the foreign keys could (CS-K1 "a case written with another firm's client is refused" failed, 64/65). It now judges only a client of the case's own workspace and firm key (71068f60de).
* Re-stamped (P-600): main gained `20261212090000_shared__pl16c_client_words` (columns on `section_question` and `answer_list`; no table of this row's), so pr-rules' migration-slots check refused the old stamp. The folder is now `20261212090100_cases__rq04_client_kind_match`, unchanged inside except the name in `rollback.sql`. The suites below were run under the old name, and the migration's text is the same.
* `typecheck.mjs`: no new type errors (api 15 known, web 0). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413, the same as the base. `migration-slots.py check origin/main..HEAD`: PASS. `check-migration-additive.sh`: 59 passed.
* No walk at 1440 px: this row has no screen (a 409 the existing opening screens already show as text).

## Review findings, each answered once
Round 1 on 14fb1b2801: reviewer Approve (0 Important, 3 Nit; `product/screens/RQ-04/review.md`), breaker Approve (4 Minor; `product/screens/RQ-04/break-report.md`). No Important, so no fix push. Round 2 (diff only, 14fb1b2801..1a113842e3, comments, body and records): reviewer Approve, 0 findings. Each Nit/Minor is a follow-up for the tech lead to row:
* **Nit 1 / F1:** "Start next stage" onto a Corporate stage with a person client answers 500 (the trigger refuses it, but `main.ts` ProblemErrors does not map `case_client_kind_match`, and the preview says it can start). No sample route goes from Individual to Corporate, and nothing is written. Follow-up: map the trigger to a 409 and add the kind check to the stage preview. Both are outside this row's touch list (`main.ts`, `case-stages.ts`).
* **Nit 2 / F4:** the trigger is not ENABLE ALWAYS, unlike `case_client_for_case` and `case_firm_*`, so rows written with the replica role (owner only; `xr_app` is refused) skip it. Owner-written fixtures (CS-K1's replica lines) rely on that. Follow-up: decide whether restores should be checked too.
* **Nit 3:** the suite proves the trigger as the owner; the breaker proved it as `xr_app` with `app.firm_id` set (insert, on-conflict update, multi-row update, combination update: all refused). Follow-up: an `xr_app` line in the suite.
* **F2 / F3 (database only):** changing `case_client.display_kind`, or re-parenting a program under a Corporate pathway, can leave existing cases breaking the rule. No API path does either (`prospect-won.ts:88-91` changes the kind only for a client with no cases, under the opening lock). Follow-up: a guard trigger on `case_client.display_kind` and on `program_def` if the tech lead wants the database to hold it.
* **Fresh reviewer on 0d5c8fb760 (whole head, REVIEW.md §6): Changes, 2 Important, 2 Nit** (`product/screens/RQ-04/fresh-review.md`). Both fixed, each with the house suite that caught it:
  * **Important 1, fixed:** the migration's existing-data check ran on walled tables without lifting FORCE. On a non-superuser, non-BYPASSRLS runner it would read no rows and pass silently. It now uses the PF-8b F7 pattern of `20261116030000_fo7mv_move_list`: lock, NO FORCE, the check, FORCE back, all in the same DO statement. `check_pf8b_f7_data_walls.ts 15467`: was 1 failed, now 17/17 (exit 0).
  * **Important 2, fixed:** `case_client_kind_match()` (SECURITY INVOKER on walled `runtime_case`) was missing from PF-12's list. It is now named in `FIRM_FILL_INVOKER` with its reason: it reads only the case's own firm's client in the caller's walls and writes nothing. `check_pf12_walls.ts`: was 110 passed and 1 failed, now 111/111 (exit 0).
  * Nits 3 and 4 are the same as round 1's Nit 1 and Nit 2 (the follow-ups above). The fresh reviewer's Questions (a guard on later kind changes, a non-superuser line in the suite) join F2/F3 as follow-ups.
  * After the fixes: `check_case_rq04_client_kind.ts` 17/17 (exit 0) on a fresh isolated copy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRE18j7zDcNCP4VhK9

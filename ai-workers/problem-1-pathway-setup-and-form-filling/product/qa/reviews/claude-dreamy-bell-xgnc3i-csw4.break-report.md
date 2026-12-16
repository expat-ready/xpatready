# Break report: CS-W4 part 2 (R1.3 Walls between firms), draft PR #5534

Head 84af2869aaf14ab3da646d50891db9a56b6d7568, worktree /home/user/csw4, 6 Dec. Breaker (schema, permissions).
Copies: `isolated.sh csw4brk 4598` on the branch (PLATFORM_IDENTITY=local, PLATFORM_SYSTEM_IDENTITY=local); `csw4brkm 4599`
from a `git archive` of the merge base 5fd9e4d57a ("main" below) for comparisons. Both stopped and their databases dropped. US$0, live AI off.
To catch reads that silently return nothing, the branch copy's `platform_session_firm()` was swapped for a copy that sends a
`pg_notify` whenever a query runs with no firm (copy only; put back before the suites).

**Verdict: Fail.** The walls hold everywhere I attacked them. But the PR turns at least four existing suites red that are
green on main. CI's merge-queue and nightly runs cover every suite. All four are harness or fixture problems, not product leaks.

## Broke

| # | What I did | Expected | Actual | Sev | Whose |
|---|---|---|---|---|---|
| M1 | `tsx tests/check_csc1_close.ts` (scratch database) on the branch, then on main | green on both | branch **27 passed, 28 failed** (e.g. DW1 `POST …/decisions` → 404 "No such filing on this case in your firm"); main **55/55** | Major | this PR |
| M2 | `check_csc1s_view.ts` | green | branch: DS1 POST 404, then crash `TypeError: Cannot read properties of undefined (reading 'latest')` at tests/check_csc1s_view.ts:142; main **26/26** | Major | this PR |
| M3 | `check_csr1_reports.ts` | green | branch **32 passed, 11 failed** (DW2-DW5: open review findings count 0, `{"soloCorp":0,"soloAll":0}`); main **43/43** | Major | this PR |
| M4 | `check_cst1_queue.ts` | green | branch **14 passed, 3 failed** (CST1-5: hand-over preview `"open":0`, race `[409,409]`); main **17/17** | Major | this PR |
| M5 | `check_csc1_count.ts 4598 xr_studio_csw4brk` | green | DW11/DW12 fail (`used":21` at limit 20, every opening 409 PLAN_LIMIT_REACHED), then a crash at :209. On main the comparison copy stopped earlier ("configured checkpoint did not load", the archive copy has no `sources/`), so not compared | Major (probable) | this PR (same cause) |

Cause of M1-M3 and M5: the fixtures write `filing`, `review_finding` and `case_team_member` rows with `session_replication_role = replica`
and no `firm_id`. Examples: check_csc1_close.ts:139, check_csc1s_view.ts:97, check_csr1_reports.ts:97 and :101,
check_csc1_count.ts:96 and :141. Replica mode skips `case_filings_firm_fill` and the other fill triggers, so these rows have a NULL firm, and under
the new `pf12_firm` policy no firm can see them. Part 1 fixed the same thing for `filing_record` (check_csc1_close.ts:144-145, the
"CS-W4" comment), but this PR's tables were not fixed. M4 is different: its fixture sets `firm_id`, but the suite's own Nest app has no
`CaseFirmDoor`, so `team.ts` handOver (line 125) counts with no firm. The real route works: on the copy,
`POST /api/runtime/team/hand-over` as user-R with `{"from":"user-O","to":"user-T","reason":"Sample hand-over","preview":true}` → 200 `"open":2`.
M5 shows a product risk as well: `PgCaseCount` (case-count.ts) cannot see a filing or decision that has no firm, so it counts that case as
**active**, and the plan limit refuses openings it should allow.

| # | What I did | Expected | Actual | Sev | Whose |
|---|---|---|---|---|---|
| m1 | `GET /api/demo/status` (x-actor user-A) after the finished story; database had 614 answer rows and 43 filing, group and item rows | the counts | `"Case answers (all versions) and rows":0`, `"Filings, groups and filed items":0`. The probe shows demo.ts:504/506 counting `client_canonical_answer`, `client_fact_record` and `filing` with no firm. Reset's `removed_rows` and `var/reset-log.jsonl` under-count the same way | Minor | this PR for these 3 tables; same gap for part 1's `submission_group` and `filing_item` |
| m2 | Reset (finished story with RESET): `sweepOrphans` (demo.ts) runs `DELETE FROM "<t>" x WHERE NOT EXISTS (…workspace…)` with no firm on all 21 tables | removes orphans | sees no row of a walled table, so it can never remove one (no orphans existed in this run) | Minor | pattern from part 1, extended here |
| m3 | Ran migration then rollback.sql on a scratch database, and compared its catalog with a scratch database built from main's migrations (RLS flags, policies, triggers, function owner, security, config, ACL and source hash, schema ACLs) | identical | identical, except that 17 functions now carry an explicit ACL `{xr_studio=X/xr_studio,=X/xr_studio}` where main has the default (NULL). Same rights in effect. Also, the rollback does not delete its `_prisma_migrations` row, so rolling forward again with `migrate deploy` would skip the walls without saying so (part 1's rollback has the same gap; 40+ other rollbacks do delete the row) | Minor | this PR |
| m4 | check_csk1_client.ts against the copy | the no-firm case read answers 409 "not all recorded under the case's firm" | 409 "This case's pin to its release does not match the release; … Ask the Lead.", the wrong cause in words (1 failure, 64/65) | Minor | this PR (probable; main comparison stopped, see M5) |
| m5 | Checked `firm_id` nullability | — | `firm_id` is nullable on 17 of the 21 tables, and the migration does not check for NULL rows first. `case_answers_firm_fill` (CS-W2) keeps NULL for a party with no firm. On a database with rows written before CS-W2, those rows would disappear from the app without warning. A count, and a refusal when any exist, would catch it | Minor | this PR |

## Pre-existing, found while attacking (not this PR's; for the Lead)

* **P1 (Major, part 3 scope): delete another firm's case, and its walled rows go with it.** As xr_app, `begin; select set_config('app.firm_id','<sample-firm>',true); delete from runtime_case where id='<solo case>';`
  → `DELETE 1`. Through the bypass role in the same transaction, the solo firm's case went from `stage=1 participant=3 link=1 session=1 team=2`
  to all `0`. Foreign-key cascades ignore row-level security, so this PR's walls on those children do not stop it. `update runtime_case set reference='HACKED'` on the other firm's case → `UPDATE 1`. Rolled back.
  This is reachable from SQL only (I found no API path). `runtime_case` is on the "later part" list.
* **P2 (Major, possibly a Blocker): xr_app can run wall-reader functions with owner rights.** 125 trigger functions owned by
  `xr_wall_reader` (SECURITY DEFINER) still grant EXECUTE to PUBLIC, for example `platform_limit_change_apply()`, `money_*_write()` and `fo_*`. The reader is a
  member of the migration role (`xr_studio`, INHERIT; pf12_firm_walls migration :108), so these functions run with the table owner's rights. As xr_app with no firm:
  `create temp table t3(plan_id uuid, metric text, new_value int, approved_at timestamptz, created_at timestamptz, old_value int, lowered boolean); create trigger x before insert on t3 for each row execute function platform_limit_change_apply(); insert into t3(plan_id,metric,new_value) values ('<plan>','SEATS',999);`
  → `1 -> 999`, so the shared `platform_plan` seat limit changed (rolled back). This PR's 17 functions are revoked correctly (`create trigger … case_links_firm_match()` → "permission denied"). I found no entry in qa/BUGS.md.
* The suites check_tk4_task_hosts (1 fail), check_csw2_cases (DW3.3), check_csw2_submission (DW6.3) and check_csw1_part2 (DW6) fail the same way on main in this environment.

## Held

* **(1) API as the wrong firm:** I opened a case in each firm (user-O at sample-firm, user-S at sample-solo) and gave the solo case a spouse with a link, a code and a session.
  - Firm A's staff and client get 404 "No such case." on the solo case's case, stages, team, filings, findings, reviews, assessments, checklist, prepare, filing changes, filing record, earlier facts, questionnaire, forms, privacy and release update. Send link, take back, tick and answer: also 404. The client's tick is 403 by role, before any lookup.
  - By record id (as user-S on sample-firm ids): `filings/:id/{addable-forms,ready,review,record/corrections,warnings/X/pass,form-additions}`, `reviews/:id{,/open,/decision}`, `documents/:id/{file,flags,preview-link}` and `checklist-lines/:id/documents` are all 404, apart from 400s for a bad request body that come before any lookup.
  - With staff sessions: notes, timeline, milestones, at-risk and withdraw → 404 "No such case in your firm". Note text, pin, visibility and versions on firm A's own case path with firm B's note key → 404 "No such note in your firm". The row was unchanged.
  - The link, "Send me a code", the code, consent and `/link/me` all work in the link's firm.
  - The demo inbox lists the solo firm's link and code emails (as on main; it needs no sign-in, see the PR's question 2). A client persona gets 403.
  - 120 concurrent mixed-firm requests: every answer was right (A 200, B 200, cross-firm 404, session 200).
* **(2) Work that runs with no firm:** I loaded the finished story (all stages; the partials are the expected Validate waits). It made no other read with no firm on the 21 tables, and none of their rows had a NULL firm or a missing workspace.
  - check_csw3_firm_scope **162/162** on the copy.
  - Branch suites: csw4_walls 39/39, pf12_walls 111/111, csdl1_deadlines 64/64, csdl3_milestones 43/43, csx1_export 13/13, pf11x_case_firm_export 18/18, pf26_person_export 64/64, css1_search 62/62, csnt1_timeline 36/36, csnt1_notes 59/59, aud5_keep_periods 57/57, pf4pw_portal_access 73/73, pf4p_client_identity 67/67, pf18n_notifications 34/34, csw2_filings 24/24, csw2_review 27/27, csw2_answers 26/26, csw2_cases_3b 27/27, csmv1 33/33, css1_index 55/55, fo7q, fo7t, fo7b, tk3c, pf121, a24 migration, c617 migration.
  - On the copy: hand-over, client list, at-risk and activity work.
* **(3) In the database as xr_app with firm A, all 21 tables:** firm B's rows are never seen, updated or deleted (0 each). Moving one's own row to firm B is refused (42501, the first gate). The only SECURITY DEFINER non-trigger functions xr_app can run that touch these tables are `case_firm_of_link` and `case_firm_of_link_session`, which return only a firm id for a token hash. The match checks now run as the reader.
* **(4) Rollback:** walls, policies, gates, owners, security and search paths match main (m3 lists the one cosmetic difference).

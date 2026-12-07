# Review: PR #5534, CS-W4 part 2 (R1.3 Walls between firms), round 1

Head reviewed: `84af2869aaf14ab3da646d50891db9a56b6d7568` (branch claude/dreamy-bell-xgnc3i-csw4). Reviewer: a fresh context that did not build it.
Risky PR (schema and migration, permissions): every Important is fixed or resolved with a one-line reason before Approve (REVIEW.md §5, LR-133).

**1 Important, 2 Nit, 1 Pre-existing**

## What I ran (this head, no paid calls, live AI off)
* `run-suites.sh --only` on its own copies, 15 suites. Passed: check_csw4_walls 39/39, check_pf12_walls 111/111, check_csw3_firm_scope 162/162,
  check_pf19r_case_links 21/21, check_csw2_links 24/24, check_csw2_filings 24/24, check_csw2_answers 26/26, check_csd1_files_port 24/24,
  check_pf8b_f8_seeds_nobypass 15/15, check_demo_link_seed 10/10, check_qa285_validated_files 15/15.
  **Failed: check_css1_index 54/55, check_csw2_cases_3b 26/27, check_csw2_review 26/27, check_csw2_submission 23/24** (Important 1).
  check_css1_index on `origin/main` (4051c72dd3), in a separate worktree: 55/55. So the failure comes from this PR.
* **Rollback, tested on a copy:** database A = every migration except part 2; database B = every migration, then `rollback.sql` (`psql -1`).
  I compared both catalogs (row-level security flags, policies, triggers, and each public function's owner, security, config and grants).
  They match. The only difference is on the 15 trigger functions and the 2 match checks: B lists their grants explicitly
  (`{xr_studio=X/xr_studio,=X/xr_studio}`), where A has the default (NULL). That gives the same rights. The rollback is correct.
* **Old vs new reader matcher** (`check_csw4_walls.ts:264`) on every raw-SQL file in api/src, tools/ and prisma/. Each hit the old matcher had and
  the new one drops, in a file outside PROVEN and SETS_FIRM, is only the word in a comment or message (finder, forms, library-items,
  must-verify, proposals, rule-facts, party-search's `party`). No real reader is hidden today (see Nit 1).
* **Readers with no firm set:** api/src is covered by the walls suite's scan. In the platform/ and front-office/ code, the two reads of the 21 tables
  (notifications/store.ts:61, messages/staff-routes.ts:80) run in the staff member's firm. tools/csd1-move-documents.ts reads case_document with no
  firm, but a tool process with no scope runs as the bypass role (`firm-scope.ts:575`, "direct-process"), and check_csd1_files_port DW5 passes.
  tools/restore-drill.sh reads as the bootstrap superuser. Nothing else in tools/, deploy/, engine/ or prisma/ reads these tables.
* **The 7 writer functions added to the INVOKER allow-list:** `keep` reads only NEW and OLD. A `follow` updates children `WHERE firm_id IS NULL`, and the walls
  hide those rows, so as the caller it can never write another firm. In the walled tables it does nothing, because the gate and the policy refuse a NULL firm.
  The party index functions take the firm from `case_party_index_firm_of` (the reader's definer) and read the walled tables only in the caller's firm.
  They are safe to leave as INVOKER; running them as the reader would be the risky choice. The two match checks are right to move to the reader: run as the
  caller, a single-column key let the check pass on a row it could not see. The migration's mutation (taking out `$match$`) is reported to fail, and the new
  fail line held when I ran it. I also listed every single-column key between walled tables. The stage pointers (filing, submission_group,
  review_finding, case_task) are checked by `runtime_stage_row_current`, which the reader already owns.
* **Bypass use `case.demo.inbox`:** it copies `platform.demo.inbox` (one route, `direct`, a per-firm audit line). The route still returns 404 outside the demo
  workspace and 403 to a client's persona. The query is still limited to one workspace and one address.
* **Journey (API, isolated copy :4594, then stopped):** see the section below.

## Findings
**1. Important: four suites still check how things behaved before these walls and fail on this head** (bug class: test not updated, test proves nothing).
The PR's checks list did not run them. Each one probes a table this PR walls:
* `tests/check_css1_index.ts:254-256`: `update case_participant set case_id = <firm B case>` runs as xr_app with **no firm set**. With the wall on,
  it updates 0 rows and raises no error, so the assertion "the case key refuses it" fails (`across` = `""`). The cross-firm move is still stopped, but
  by the wall, so the composite key is no longer what the test proves.
* `tests/check_csw2_cases_3b.ts:153-158` (DW3.3): the three `party_relationship` re-points have the same cause (`["","",""]`).
* `tests/check_csw2_submission.ts:124-126` (DW6.3): `asF1` now meets the new first gate or the policy on filing_person_record before
  `case_submission_firm_keep`, so the expected message no longer comes back.
* `tests/check_csw2_review.ts:161-164` (DW5.4): the test expects exactly 2 definers (`case_review_filled_now`, `case_review_mark_fill`). Migration
  `20261207010000…/migration.sql:107-117` makes `case_review_firm_match` a definer on purpose, so the list is out of date. check_csw2_links has no such list and passes.
**Fix (root cause):** run each probe in firm A, as `check_csw4_walls.ts:165` `asApp` and `check_csw2_submission.ts:122` `asF1` do, so the key, keep or fill
is again the guard that refuses. Where the wall now refuses first, assert that refusal by name: the gate or policy message, or 0 rows changed and the row
unchanged. Add `case_review_firm_match` to DW5.4's definers, with the reason "reads the named filing past the walls (CS-W4 part 2)". Then run
`run-suites.sh --changed origin/main..HEAD`, or at least every suite that names one of the 21 tables, and list the results in the PR body.

**2. Nit: the reader matcher misses some SQL forms** (`tests/check_csw4_walls.ts:264`; bug class: check narrowed). The positions it accepts
(`from|join|into|update|table|references`) miss a comma join (`FROM case_stage s, filing f`), `DELETE … USING filing`, and a schema-qualified name
(`from public.filing`). Today this hides nothing (see above), but no planted line proves the raw-SQL path. Fix: accept `,` and `using`, and an optional
`public.` or `"public".` before the name, and add a planted raw-SQL probe next to the `sign_step` one at :291.

**3. Nit: DW10 B3 now accepts either refusal** (`tests/check_pf19r_case_links.ts:154`; bug class: test proves less). The walls make the pin check
answer first, so no test reaches `person-link.ts:87`'s firm-mismatch refusal (FIRM_CANNOT_SEND) any more. The `||` would still pass if that line were
deleted. Nothing is hidden, because the outbox assertions still hold. Fix: assert only the refusal that happens (the pin 409). Name the :87 check as
defence in depth in the comment, or add an X-row to test it with the case's own rows moved too.

**4. Pre-existing: the demo inbox is open in the cloud test and production deploys** (bug class: environment gate unset). The cloud deploy sets no
`STUDIO_WORKSPACE_KEY`, so `isDemoWorkspace()` is true there, and `GET /api/demo/inbox` lists any address's link and code emails from every firm. Before this PR it did the
same through an unwalled table. Now it does it through the bypass role. The PR raises this itself (question 2, #5518's breaker). It needs the Lead's
answer, not a fix in this PR.

## Questions for the tech lead (left-out work, P-582)
1. `party` stays off the walls (the PR's question 1). I agree it belongs with the ALLOW tables in part 3; its NEXT entry keeps it visible.
2. The walls suite scans only api/src for readers. tools/ is safe today because a tool process runs as the bypass role (above), and
   record-validated-samples now sets its firm. Decide whether tools/ should join the scan, or the bypass "direct-process" rule should be written down as the reason it does not.
3. Confirm the new bypass use `case.demo.inbox`. It is a permissions change.

## Journey test (journey-test skill, reviewer role; API only: the PR has no screen)
Persona: a staff member sends a person their link; the person reads the demo inbox, asks for a code and opens a session. Steps on :4594:
link sent 201 (0.17 s) → inbox lists the link email 200 (0.03 s) → "Send me a code" 200, masked address → inbox shows "Your code is 837 503" →
code verified 200, session given → no session 401. Error and wrong-role steps: bad address returns 400 with "Enter an email address like
name@example.com." as a field error; the client persona (user-P) gets 403. Data underneath: 5 of 5 links have their case's firm, 1 of 1 sessions has its
link's firm, no demo message has no firm, and every inbox read wrote `case.demo.inbox` lines for the case's firm only (10 lines, 1 firm).
Score: task completed 1 · next step obvious ½ (not seen in a browser) · plain words 1 · feedback and state 1 · correct data 1 · error recovery 1 ·
accessibility and screen sizes ½ (not testable: no screen changed) · speed 1 · visual quality ½ (not seen) · trust and sources 1 (SI-20 stand-in, masked address).
**8.5 / 10, pass (no 0).** Not tested: a visible-browser walk, a screen reader, an intended user's own walk (D17 and D20 stay with the founder).

## Verdict
Open Important: 1. Fix it (failing test first is already the case: the four suites are red), answer it once, then ask for round 2. Round 2 reads only
`git diff 84af2869aa..HEAD`.

Reviewer: Changes 84af2869aaf14ab3da646d50891db9a56b6d7568

# Review: CS-W2 part answers (round 2, diff only)

PR branch `claude/runtime-csw2-answers`. Round 1 reviewed **44d443e05895eda015db660f316cef0738fde602**. This round read only
`git diff 44d443e05 186d8a9 -- …/prototype/studio` (code fix c5a92e3; 186d8a9 adds only the round-1 reports), as REVIEW.md
§6.2 requires (P-277). The PR changes a migration and the schema, so it is risky (§5). I acted as reviewer and re-tester. I used the isolated copy
:4434 (`xr_studio_rt_csw2b`) and suite scratch databases named by process id (dropped afterwards). I did not touch :4400 or `xr_studio_demo`.

**Summary: 1 Important, 0 Nit, 0 Pre-existing.** Both round-1 Importants are fixed at the root cause. The breaker's M1 is also fixed.
The new "parent not found" refusal breaks a neighbour suite that is not in CI (Important 3).

## Round-1 findings
* **Important 1 (chain keys checked immediately): fixed, root cause.** `migration.sql:217`, `:219`, `:221` are now
  `DEFERRABLE INITIALLY DEFERRED`. On :4434, `pg_constraint` shows `t|t` for all three composite chain keys and their plain twins.
  I replayed it by hand (update the current answer to a new id, then insert the new row, then `set constraints all immediate`). It commits,
  and the new row takes the firm. The same supersede whose new row belongs to a person of another firm is refused at a real `COMMIT` by
  `client_canonical_answer_superseded_by_id_firm_id_fkey`, and nothing is left behind.
* **Important 2 (no test replays the route's order): fixed.** `tests/check_csw2_answers.ts:174-187` adds a pass/fail pair per chain
  table: the routes' order, run as xr_app, with the check forced at commit. `:232-235` (W4) changes the date of birth through the API and
  expects 200 and a 1:1 chain. The builder's mutation "chain keys not deferred → exit 1" shows the pass/fail pair catches the break.
  My run: **26/26, exit 0**.
* **Nit 1 and Nit 2 (round 1): fixed** (`migration.sql:129-131`; `tests/check_csw2_answers.ts:93-97`, all eight tables joined to their parent).
* **Breaker M1: fixed, root cause.** `migration.sql:173-178`: `GET DIAGNOSTICS … ROW_COUNT` after the `EXECUTE … INTO` refuses a
  parent that is not found (23503). The parent columns `party_id` and `subject_id` are required (`prisma/schema/answers.prisma:4, 33, 61, 90`),
  so a real row always names a parent, and the check cannot refuse a legal row. By hand, a `client_canonical_answer` under a missing
  subject (replica role) gives `case_answers_firm_fill: a client_canonical_answer row's answer_subject row is not found`. Test `:127-131`
  covers all three party-side tables.
* Breaker m1, m2 and m3: the builder's reasons are accepted (m1 is CS-W1's; m2 and m3 close with CS-W4's NOT NULL sweep). These are not
  in this diff, so I raise nothing new on them.

## Important
**3. The new "parent not found" refusal breaks `tests/check_csc1s_view.ts`, and the "area's suites pass unchanged" line is not met.**
Bug class: **seed relied on old behaviour** (a restore-style seed with a missing parent).
* Cause in the diff: `migration.sql:176-178`. The fill is `ENABLE ALWAYS`, so it runs under `session_replication_role = replica` too.
  `tests/check_csc1s_view.ts:94` seeds each filing's person as an `answer_subject` with `party_id = randomUUID()`, a party that does not
  exist, under replica role (`:96`). Before c5a92e3, the fill found no row, read that as "a party with no firm" and let the row in with an
  empty firm. Now it refuses the row.
* Evidence: `tsx --tsconfig api/tsconfig.json tests/check_csc1s_view.ts` (its own scratch database with every migration) gives exit 1 at
  its first case: `ERROR: case_answers_firm_fill: a answer_subject row's party row is not found` (`newCase`, `:96`, from `:115`).
  The suite is not in `.github/workflows`, so CI will not catch this.
* The fix (test only; the migration is right): seed a party with each subject in `check_csc1s_view.ts:94`
  (`insert into party (id, workspace_id) values (<p>, W)` before the subject, then use that id). Rerun the suite. Add its result to the
  PR body's neighbour line. Of the other suites that seed answers under replica role, I found no other subject or answer with a missing
  parent by grep. The builder's neighbour run should confirm this.

## Checked and holding (in the diff)
* `keyCase` (`:137`) adds `set constraints all immediate`, so the key cases still test the now-deferred chain keys and are not skipped.
* The M1 test changes only the parent column: the error names the parent's table for each of the three tables, and the builder's
  "check off → exit 1" mutation confirms it.
* The header comment (`migration.sql:16-18`) states the deferral and the reason for it.

## Questions (left-out work, P-582)
* Unchanged from round 1 (other keys onto answer_subject, answer_snapshot and form_instance; PF-12 (firm walls) row policies on the eight tables).

## Journey score (reviewer; no screen in the diff, so an API and database journey on :4434)
These are the round-1 journeys. An officer opens a Visitor visa case, changes the date of birth twice, sets "none apply" on a
history group and then takes it back, adds a row, and generates a form copy (the suite's W4). Results: answer changes 200 and 200
(chain 2 superseded : 1 current). None-apply set 200, unset 200 (1:1). Row 201. Every answer, group and row of the case carries the case's firm
(`cca=0,cga=0,cfr=0` rows with another firm). Script: `/tmp/claude-0/s/022102253667/scratchpad/j/journey.mts`.

| task | next step | words | feedback | data | recovery | a11y/sizes | speed | visual | trust |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 1 (no error reached) | 1 | 1 | 1 | 1 (no screen changed) | 1 | 1 (unchanged) | 1 |

**10/10, pass**, up from 6.5 in round 1. Not tested: a browser walk (no screen changed) and a real screen reader. Important 3 is a test-suite
break, not a user-facing one, so it does not lower the journey score.

**Verdict: Block** (REVIEW.md §6.3: after round 2 an open Important is a Block, and the tech lead decides; risky PR §5).
To fix: Important 3, the seed in `tests/check_csc1s_view.ts:94`, plus that suite's result in the PR body.

Reviewer: Block c5a92e3784290659bc93c9bdacead9df0b2218bc

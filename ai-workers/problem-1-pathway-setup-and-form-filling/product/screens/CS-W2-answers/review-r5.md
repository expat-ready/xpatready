# CS-W2 part answers: review round 5 (diff only)

PR #4948, branch `claude/runtime-csw2-answers`. Round 5 allowed by Lead 23 as a diff-only review of a mechanical change (migration re-stamp after a merge of main). Round 4 approved code head `45a3d01`; last branch commit before the merge `988dff0`. Reviewed: merge `6894cdcf85` (HEAD^) and `31792892fb08a3a1e0632244118fd105e0db8786` (HEAD). No gh calls, no port 4400, no `xr_studio_demo`, live AI off.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## Checks

1. **HEAD is a pure rename plus the name updates.** `git diff -M HEAD^ HEAD`: three files, 4 lines in, 4 out.
   - `prisma/migrations/20261204110000_answers__csw2_answers_firm_id/migration.sql` renamed to `20261205014100_shared__csw2_answers_firm_id/migration.sql` (similarity 99%). The only SQL change is the folder name in the `RAISE EXCEPTION` hint (`npx prisma migrate resolve --rolled-back 20261205014100_shared__csw2_answers_firm_id`, migration.sql:140). No other SQL line changed.
   - `tests/check_csw2_answers.ts:4` (comment) and `:22` (`NEW` constant): new name.
   - `product/qa/reviews/claude-runtime-csw2-answers.pr-body.md:1`: new name.
2. **The merge brought nothing that conflicts.** HEAD^ parents: `988dff0` (branch) and `7b671f0aec` (main). `git diff 988dff0 HEAD^ -- <the 19 files of git diff --name-only origin/main...988dff0>` is empty: the merge left every file of the PR untouched. Main's new migrations in the merge are `20261204090000_shared__pf114_banner` (creates `plat_banner`, `plat_banner_dismissal`, their triggers and policies) and `20261204190000_audit__aud1c_chain_check` (creates `aud_chain_check`). Neither names any of the eight answers tables (grep for answer_snapshot, answer_subject, entered_section, form_instance, validated_copy, client_canonical_answer, client_fact_record, client_group_answer: no match). The CS-W2 migration names its tables explicitly (no information_schema / pg_class loop), so the new tables from main are outside its reach. Schema files the merge changed: `audit.prisma`, `platform-banner.prisma` only; not `answers.prisma`, `cases.prisma`, `filings.prisma`.
3. **Migration slots.** `python3 -I .../product/tools/migration-slots.py check origin/main..HEAD`: `PASS migration slots: 1 new migration(s) against main's newest 20261204190000 (20261205014100_shared__csw2_answers_firm_id)`, exit 0. `git grep 20261204110000`: one hit, `screens/CS-W2-answers/break-report-r1.md:4`, a round-1 record of what that run did under the name it had then; records keep their facts (P-188, records keep their facts), so it stays as is. Not a finding.

Builder's run on HEAD (`tests/check_csw2_answers.ts 4433 xr_studio_rt_csw2a`, log `/tmp/claude-0/s/022102253667/scratchpad/r5.txt`): `26/26 passed`. The suite's scratch database applies every migration before `NEW`, now including main's two new ones, then the CS-W2 migration and every later one, so this run also exercises the new order. Not re-run here (a neighbour run is in progress).

No journey test this round: the change is mechanical (a migration name), with no screen or behaviour change; round 4's journey score stands.

Verdict: Approve 31792892fb08a3a1e0632244118fd105e0db8786

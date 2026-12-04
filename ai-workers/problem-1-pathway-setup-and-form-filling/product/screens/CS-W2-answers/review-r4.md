# Review round 4: CS-W2 part answers (diff only)

PR #4948, branch `claude/runtime-csw2-answers`. Allowed by the tech lead: "Lead allows round 4: diff-only 08d229a..45a3d01".
I read only `git diff 08d229a68f2f3b243530ba70f17d092ed6502c1c 45a3d01289decb8d2980d7c71359c90375f8ea04`: two test files
(`prototype/studio/tests/check_css1_search.ts`, `tests/check_csw2_cases_3b.ts`) and the fresh reviewer's report
(`review-fresh.md`, a record, read for the findings only). The PR touches a migration and the schema in earlier commits, so it is
risky (REVIEW.md §5); this range changes no product code, migration or schema. The checkout head is a26c548, whose only change
after 45a3d01 is two records files (PR body and comment lines), so the suites below ran the code of 45a3d01. I did not touch
:4400 or `xr_studio_demo`, and edited no file except this one.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## Earlier findings (fresh reviewer, `review-fresh.md`)
**Important 1 (`check_css1_search.ts` bulk seed): fixed, root cause.** `check_css1_search.ts:242-248` now runs one `begin; … commit;`
per case: a temp table `bulk_p` (`on commit drop`, so the second call does not collide) holds the ids, then the parties, profiles,
subjects and participants go in as four separate statements. Each statement sees the rows of the one before, so the BEFORE INSERT
fill `case_answers_firm_fill` on `answer_subject` finds its party. The cause was the seed's single-snapshot CTE, not the trigger
(which is right to refuse a missing party), so this fixes the cause. The case-party index triggers are deferred constraint triggers
and fire at the explicit `commit`. The assertion is unchanged and passes: "CS-S1 setup (cap): the 58 bulk people are indexed", and
the two cap checks after it (55 visible, 3 hidden counted; capped for a viewer who sees all) still pass. A failure mid-way aborts
the rest of the string and `ON_ERROR_STOP=1` makes `sql()` throw, so a broken seed still fails loudly.

**Nit 1 (`check_csw2_cases_3b.ts` replica mode): fixed.** `check_csw2_cases_3b.ts:230-235`: `set local session_replication_role =
replica` is gone; the three append-only triggers (`trg_answer_append_only`, `trg_fact_record_append_only`,
`trg_group_answer_append_only`, the exact names from `20261023233000_runtime_r1_fix:41-42` and `20261025010000_runtime_r1d_none_apply:26`)
are disabled by name beside the `case_cases_firm_fixed` guards and re-enabled before `commit`. Foreign keys now run, and
`set constraints all immediate` checks them before commit. Trigger state: no migration changes these three triggers' enable mode, so
they are 'O' (origin); `alter table … enable trigger` sets 'O' again, so the prior state is restored. The ALTERs are inside the same
transaction, so on any error the rollback restores them too. (`guards(true)` re-enabling `case_cases_firm_fixed` as ALWAYS is outside
this range and was accepted earlier.) Origin mode also lets the deferred `case_party_index_answer` trigger fire on the firm-nulling
update, which replica mode used to silence; the test still passes with it, so the setup is now closer to a real write, not weaker.
The W3 legacy case is still exercised and passes unchanged: `{"emptied":"-","status":201,"legacyRel":"1:1"}`.

No assertion is changed or removed in either file; only the seed and setup SQL changed.

## Runs (45a3d01 code, isolated copies via `run-suites.sh`, PostgreSQL 18 at 127.0.0.1:54329)
`SUITES_OUT=/tmp/claude-0/s/022102253667/scratchpad/r4 bash …/product/tools/run-suites.sh --only "check_css1_search.ts check_csw2_cases_3b.ts"`

| Suite | Result | Last line |
|---|---|---|
| check_css1_search.ts | PASS (10 s) | 62 passed, 0 failed |
| check_csw2_cases_3b.ts | PASS (58 s) | 27/27 passed |

## Questions (left-out work, P-582)
None new. The left-out keys and the PF-12 (firm walls) row policies named in `review-fresh.md` stand as written there.

## Journey score
Carried over, not re-run: this range changes only two test files and one record, so no user path changed. The fresh reviewer's API
and database journey on 08d229a (`review-fresh.md`, 10/10, pass) covers the same product code as 45a3d01.

**Verdict: Approve.** Both fresh-review findings are fixed (Important 1 at the root cause), the tests still prove what they claim, and
both suites pass. No open Important on this risky PR.

Reviewer: Approve 45a3d01289decb8d2980d7c71359c90375f8ea04

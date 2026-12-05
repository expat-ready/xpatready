# FO-7m (R1.58, monthly trust check) — diff-only review after the two static sweeps

PR expat-ready/xpatready#4888, branch `claude/beautiful-ramanujan-ohnzcn`. Previous approved code head: `aeb5169d35` (`review-restamp-1.md`). Reviewed: `aeb5169d35..e7c52cd288` = `9f236ea723` (records only), `f0ca6d39dd` (merge of origin/main `e0b7453aa1`), `e7c52cd288` (the lane's sweep fixes and restamp). Diff only, following root `REVIEW.md` (round rule P-277/P-293: nothing raised outside this diff).

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## What was checked

1. **Audit write `before`/`after` (QA-594, check_aud_values sweep)** — `api/src/client-money/monthly-check/service.ts:100-101`. The `money_monthly_check.saved` entry now passes `before: null, after: { currency, statementDate, bankBalanceMinor, inTransitMinor, expectedMinor, differenceMinor, note }`. This matches the house pattern for a write that only inserts (`api/src/client-money/invoices/refunds.ts:205`, `before: null, after: {...}`). Checked against `ports/audit.ts:38-43,76-78`: every value is a scalar (string, int or null); `note` is limited to 500 characters by `SaveIn` (service.ts:43), well under the 4000 limit; field names match the regex; no name matches `SECRET_FIELD`; there are 7 fields (the limit is 60). `detail` has no `_before`/`_after` key, so the entry passes the refine at line 78. `flattenValues` writes them as `<field>_after`, which the Activity log reads as additions. The free-text note goes into the audit row, as P-687 allows (personal values shown in full). No secret is included.
2. **Shared FoldOut (BK-2 sweep)** — `web/src/modules/client-money/monthly-check/page.tsx:12,80-84`. Raw `<details>/<summary>` is replaced by `<FoldOut className="rounded-lg border border-border px-3 py-2" data-monthly-advanced summaryClassName="text-sm font-medium" summary="Advanced">`. `FoldOut` (`web/src/components/fold-out.tsx`) still renders a native `<details>`. It is closed by default, and `...rest` passes `data-monthly-advanced` through. The container classes are kept, and `cursor-pointer` plus the summary classes reach the `<summary>`. The browser's own marker is swapped for the shared arrow (`styles/index.css:31-33`), which is the change BK-2 intends. Behaviour (Tab, Enter or Space to open, closed by default, transit field inside) is unchanged.
3. **Migration restamp** — `git diff -M f0ca6d39dd e7c52cd288 -- '*migrations*'`: a 99% rename `20261204180000_shared__fo7m_monthly_check` → `20261204235400_shared__fo7m_monthly_check`. The only changed line is the rollback comment's `migration_name` stamp, so the SQL body is unchanged. `git grep 20261204180000 HEAD` finds no stale reference outside the earlier review records. The service.ts header, `MODULE.rows/FO-7m.md` and the PR body are updated. The new stamp is later than main's newest, `20261204190000_audit__aud1c_chain_check`.
4. **Merge `f0ca6d39dd`** — `git merge-tree --write-tree 9f236ea723 e0b7453aa1` gives tree `cf39ac32e0`, the same as the merge commit's tree, so this is a clean automatic merge with no hand edits. No merge change touches any of FO-7m's 22 branch files (merge-base `3e561a1b57`): `git diff 9f236ea723 f0ca6d39dd` and FO-7m's file list have no file in common, including `client-money/area.tsx` and `routes.tsx`.

## Re-run here

- `node product/tools/static-sweeps.mjs --base origin/main` (origin/main `e0b7453aa1`): exit 0, 18 PASS, including `check_aud_values.ts` and `check_bk2_fold_outs.ts`.
- `python3 -I product/tools/migration-slots.py check origin/main..HEAD`: PASS (1 new migration, `20261204235400_shared__fo7m_monthly_check`, against main's newest `20261204190000`).
- Full suites were not re-run, as the task said. The lane reports check_fo7m_monthly_check.ts 35/0 and the browser check 16/16 on an isolated copy.

Journey score: not re-run in this diff-only round. The reviewer journey score stays the one in `journey-test-reviewer-FO-7m-2026-12-04.md`. This diff changes no flow, only how the Advanced section's arrow looks.

Risky-path note (LR-133): this diff touches a money service and a schema migration (a rename only). No Important is open.

**Verdict: Approve e7c52cd2889258082b301716f34ba04c15f414a9**

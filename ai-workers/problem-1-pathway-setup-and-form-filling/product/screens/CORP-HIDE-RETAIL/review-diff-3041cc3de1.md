# CORP-HIDE-RETAIL — diff-only review a08d7d60f3..3041cc3de1

PR #7871, branch `claude/runtime-corp-hide-retail`. The whole PR was approved at 7f9f3a5fc3 (`review-fresh.md`). This review covers only `git diff a08d7d60f3 3041cc3de1` (REVIEW.md: a push after Approve gets a diff-only review, P-293). Reviewer: not the builder.

**0 Important, 0 Nit, 0 Pre-existing**

## What changed
CI's `check_b164_no_engine_keys.ts` (B164, no form box names in the engine) read the PF-3 (firm settings home) key `corporate.work` as a combination key. The key is renamed to `case_delivery.corporate_work` in 6 files, 10 lines: `employers.ts:43` (the `registerSetting` call), comments in `case-kind.ts:10` and `features/corporate-work.ts:2`, the row note `MODULE.rows/CORP-HIDE-RETAIL.md:1`, four SQL lookups in `tests/check_corp_hide_retail.ts` (lines 59, 60, 101, 136), and the PR body file. Nothing else changed.

## Checks
1. **The old key is gone.** `git grep -n 'corporate\.work' 3041cc3de1 -- …/prototype` and the PR body file: no matches. No code in `api/src` or `web/src` matches a setting key by the `corporate.` prefix (`git grep "['\"\`]corporate\."`: none). The web uses only the route `/platform/corporate-work` and the data names `corporate-work`; neither changed and neither is the setting key.
2. **The registry accepts the new form.** `registerSetting` (`api/src/platform/settings.ts:45`) checks `^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*)+$`. `case_delivery.corporate_work` passes. It follows the same pattern as `front_office.going_cold_open_days` and `front_office.booking_reminder_offsets`, with `ownerModule: "case-delivery"` unchanged. `readSetting`/`writeSetting`/`syncSettingDefinitions` look keys up by exact string in the registry. Nothing parses the prefix.
3. **B164:** `npx --prefix studio tsx studio/tests/check_b164_no_engine_keys.ts`: **68 passed, 0 failed**.
4. **Row check:** on the isolated copy at :4461 (db `xr_studio_runtime_corphide`), `check_corp_hide_retail.ts 4461 xr_studio_runtime_corphide` gives **39/39 passed**. The test counts audit lines and stored values under the new key (H1, H5), so a pass shows the running copy writes `case_delivery.corporate_work`.
5. **Stored values:** the PR is not merged, so no firm on staging or production has a `corporate.work` row and no migration is needed. `syncSettingDefinitions` does not delete unregistered definitions, so an unused `corporate.work` definition row may stay only in local or isolated databases that ran this branch. That is harmless and does not need a finding.

## Journey score
None for this round: the change renames an internal key and changes nothing on screen. The journey score from the approved full review (`review-fresh.md`) still stands.

**Verdict: Approve** (for 3041cc3de1edae77733d9f2336b9bed136debf3e)

# AS-2c review, merge push after round-2 Approve: head 61b5e087c8 (PR #5102)

Reviewed: head `61b5e087c821435ce944fc27034de793ebc898a1`, **diff only**, against the PR's head before the merge, `b43243740d25a4ac0af67ad4a85245bae1069780`. The diff covers only the PR's own files:
`git diff -M b43243740d 61b5e087c8 -- $(git diff --name-only origin/main 61b5e087c8)`. I also checked how the code main brought in works with AS-2c's code.
The push holds merge `afedda4271` (origin/main `50787a2afa` into `b43243740d`; FO-15b #4932 squash-merged) and the re-stamp `61b5e087c8`. Round 2 approved the AS-2c code at `f9fe4d356e` (`review-r2.md`). This is a diff-only review of a push after Approve (REVIEW.md §6, P-293). It raises nothing outside that diff.
This is a risky PR (a schema change and a migration, REVIEW.md §5, LR-133).
Journey score: none this time. The push changes no screen, route or behaviour. Round 2's reviewer journey, **9/10** (`journey-test-reviewer-2026-12-05-r2.md`), still stands.

**0 Important, 1 Nit, 0 Pre-existing**

## What the diff holds
* **Migration rename** `20261205070000_shared__as2c_assessment_share` → `20261205143000_shared__as2c_assessment_share`:
  * `migration.sql` is 100% similar: the bytes are unchanged.
  * `rollback.sql` changes only its two self-references (the psql line and the `_prisma_migrations` delete).
  * `tests/check_as2c_client_copy.ts:19` `NEW` is updated.
  * `screens/AS-2c/pr-body.md:1` is updated.
  * `grep -r 20261205070000` over the work folder finds no reference left.
* **`erase/eraser.ts` and `export/sections.ts`**: every changed line comes from main:
  * PF-26u's unfiled-mail count and `addresses` filter.
  * FO-15b's comment now names migration 130010.
  * FO-3s1's two calendar rows.
  * `git diff origin/main 61b5e087c8` on these files shows only AS-2c's own lines, unchanged since round 2:
    * the `assessment_copies_not_yet_erasable` kept class and its words;
    * the `assessment-client-copies` table row;
    * the file loop and the words in `frontOfficeSections`.

## How main's code works with AS-2c
* **FO-15b's `fo_assessment_kept()` (`20261205130010…/migration.sql:10-35`)**: AS-2c's `fo_assessment_share_kept` and `_no_truncate` triggers reuse this function. Its new UPDATE exception branches only on `TG_TABLE_NAME` `fo_assessment`, `fo_assessment_override` and `fo_assessment_review`.
  * `fo_assessment_share` matches no branch, so every UPDATE, DELETE and TRUNCATE still reaches the final `RAISE`, and the table stays insert-only.
  * 130010's column GRANTs to `xr_data` name only those three tables. AS-2c's `REVOKE UPDATE, DELETE, TRUNCATE … FROM xr_data` is untouched.
  * FO-15b's `rollback.sql` puts the plain refusal back, which also covers the share table.
  * AS-2c's comment "fo_assessment_kept() is reused by new triggers, unchanged" is still true: AS-2c does not change the function.
* **Migration order**: AS-2c's migration now runs after 115300 (PF-119), 120000 (PF-8s) and 130010 (FO-15b). None of them creates, alters or drops anything AS-2c uses:
  * the tables it uses: `fo_assessment(firm_id,id)`;
  * the functions it uses: `platform_session_firm()`, `platform_firm_first`, `fo_assessment_kept()`;
  * the role it uses: `xr_wall_reader`.
  * 130010 only replaces `fo_assessment_kept()`, with the same signature, owner and `SECURITY DEFINER`.
  * AS-2c's `GRANT CREATE` / `REVOKE CREATE` pair on `xr_wall_reader` follows the same pattern as 120000 and 130010.
  * `migration-slots.py check origin/main..HEAD`: `PASS migration slots: 1 new migration(s) against main's newest 20261205130010 (20261205143000_shared__as2c_assessment_share)`.
  * After `git fetch`, origin/main is still `50787a2afa`, an ancestor of HEAD. No newer migration has landed.
* **Eraser**: FO-15b's `INSERT_ONLY_SQL` rewrites `fo_assessment.result` and `reason`, but never `person_id`. So AS-2c's kept count still finds the person's copies after an erasure run: `eraser.ts:116`, which joins `fo_assessment_share` to `fo_assessment` on `person_id`. PF-26u's `MAIL_CLASS` change adds an argument only for that class's query, so AS-2c's per-person class (`$1` firm, `$2` person) is unaffected. `check_pf21d_fo_eraser.ts:249-250` runs unchanged. It checks that every KEEP table is counted and that every class has words, and AS-2c's class meets both.
* **Export**: the keys `assessment-client-copies` (AS-2c) and `calendar-connections` / `calendar-events` (FO-3s1) are distinct. `check_pf11_firm_export.ts:266` checks that FO_TABLES and FO_LEFT_OUT cover the schema, and both models are in FO_TABLES.

## Findings
1. **Nit: stale claim in a record** (bug class: stale record text). `product/screens/AS-2c/pr-body.md:3`:
   * It still says "Stacked on #4932 … approved and in the merge queue, not on `main` yet" and "Until #4932 merges, this PR's diff against `main` also shows FO-15b's files".
   * #4932 is merged, and the diff against main now shows only AS-2c's files.
   * Fix: replace the paragraph with one line: "#4932 merged; main merged in at afedda4271; migration re-stamped 20261205143000 (migration-slots PASS)."

## Questions (left-out work)
* None new. Round 2 named the clearing of a copy's file on erasure as a later row (`assessment_copies_not_yet_erasable`, "not yet erasable"). It is unchanged.

Not run here (per the brief): the DB suites (`check_as2c_client_copy.ts`, `check_fo15b_*`, `check_pf21d_fo_eraser.ts`, `check_pf11_firm_export.ts`). The builder runs them on this head. This verdict assumes they pass, which is what the reading above predicts.

Verdict: Approve 61b5e087c821435ce944fc27034de793ebc898a1

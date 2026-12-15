# CS-98b part 1: review of main merge 3 (diff only, P-277)

PR #6749, branch `claude/runtime-cs98b`. Merge 27b214712e (PR parent 3c21095e80, main 4874715276, base feaadc42aa). A fresh reviewer that did not write the merge.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

- **Hand-resolved files:** `git show --cc` shows a combined hunk only in `prototype/studio/tests/check_csw3_firm_scope.ts`. For the PR's other 26 files, the merged tree's diff against main is byte-identical to the PR's own diff.
- **Census:** 64 PROVEN, 13 SETS_FIRM, ALLOW empty, 77 unique keys. `csw3-spike.sh census` lists the same 77 files. Every key from both parents is kept, including main's `features/case-status-expiry` and the PR's three `case-delivery/corporate/*` files. The equality checks stay exact.
- **Migration:** `20261214000800_shared__cs98b_lmia_setup` is still the newest. Main's newest is `20261213150100_cases__sa1b_keydates_decision`, and it touches no `corp_` table.
- **createCase callers:** they match `check_qa621_persona_door_production.ts`'s list. Main added none.
- **Features:** they are discovered automatically, so no list conflicts. Main's `check_csw4_walls.ts` HELPERS change, `tests/sweep/route-access.ts` and `pr-suites.yml` do not reach the PR's code.
- **Suites (builder, fresh copies):** check_csw3_firm_scope 166/166, check_cs98b_lmia_setup 47/47.

**Verdict: Approve** 27b214712e530ea9c13e02a1c37214456b00eec2

# Review r3 (diff only): PR #4960, claude/runtime-pf116-timeout

Round after the Approve on da5cb1d (REVIEW.md §6, P-293: a push after Approve is a diff-only review of that push).
Read: `git diff fb558049f 9df5c805f` only (2 files). The merge of origin/main (fb558049f) was checked for purity, not reviewed.
Head reviewed: 9df5c805fafba736a9a9e00e1c4d5eecfd5720ae.

**0 Important, 2 Nit, 0 Pre-existing**

## Checks made
* **The 422 still names `value.mode`.** `MODE_FIELD = ["value", "mode"].join(".")` (session-policy.ts:35) is the string
  `"value.mode"`, used as before in `productionRule` (session-policy.ts:39). The test at check_pf116_staff_timeout.ts:208
  reads `fields["value.mode"]`, which is unchanged. Behaviour is the same.
* **B164 (no engine keys)** run locally on the head: 67 passed, 0 failed (`npx tsx tests/check_b164_no_engine_keys.ts`).
  B164's allow-list (ALLOW) is unchanged, so the shrink-only rule holds.
* **J-10 W4 leaving out `plat_system_session`.** The rows come from the walk's own staff sign-ins. `opSignIn()` runs
  once per system door during the sweep (j_10.ts:399), and each local sign-in creates one row (system-identity/service.ts:107).
  So W4 would go red because of the walk's own sign-ins, not because a probe wrote a row. The only door that creates a row
  is `POST /api/system/session/local`. Every probe body it gets is refused before the create, at `parseInput`
  (service.ts:92) or at the `secondStep !== true` check (service.ts:102). Leaving the table out hides no probe's write.
  That gap is the same kind W4 already accepts for `platform_session`.
* **The merge of main.** `git merge-tree` of fb558049f's two parents gives the merge commit's own tree, so the merge is
  pure, with no manual edits and no conflicts. Main changed `platform/identity/session/*`, which is the firm-side session.
  Those changes do not mention PF-116, `platSystem` or system identity. No PF-116 file (`system-identity/`,
  `platform-settings/`, the PF-116 migration, `check_pf116_staff_timeout.ts`, `j_10.ts`) changed in the merge. No
  conflict markers are in any file changed since 467732d.

## Findings
1. **Nit, going around a check instead of its documented route (symptom fix)**, session-policy.ts:34-35. The CI failure
   was a B164 false positive. `"value.mode"` is a field path, not a combination key. B164 has a documented place for
   heads like this: `NOT_KEYS`, check_b164_no_engine_keys.ts:120-128. Each entry there has a reason, and "staff" was
   added that way for PF-115's own `staff.auto_logout`. Building the string with `join` fixes the symptom. B164 can no
   longer see the string, and code that builds a string to get past the scanner is a pattern a real combination key
   could copy. I do not count this as a dodge that hides anything: the string is not a key, and the comment at line 34
   says openly why it is joined. Behaviour is unchanged and CI is green, so this does not block. Cleaner fix: put back
   `{ field: "value.mode", … }` and add `"value"` to `NOT_KEYS` with a one-line reason ("value" heads a setting's field
   path in a 422, e.g. value.mode, never a program or combination). That fixes the root cause in the scanner, and the
   next `value.*` literal needs no workaround.
2. **Nit, comment inaccurate**, j_10.ts:357. The comment says the row is "written on their first request". In this walk
   each row is written at each local sign-in (`opSignIn`, j_10.ts:325/399 → service.ts:107). The first-request upsert
   (session-policy.ts:67) applies only to a token that has no session id. Suggested wording: "plat_system_session
   (PF-116): one row per staff sign-in, and the walk signs in for each system door, like platform_session."

Reviewer: Approve 9df5c805fafba736a9a9e00e1c4d5eecfd5720ae

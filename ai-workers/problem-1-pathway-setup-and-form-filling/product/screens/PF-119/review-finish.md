# PF-119 part 1: diff-only re-review of the red-check fixes (P-916)

PR #4959 · branch claude/screens-pf119-integrations · range e64f3a231b..491fc50ad7 (scope: studio/prisma and the three named checks; the merge 90326a8dd9 brings PF-118, FO-3s1 and QA-844 from main, which are not reviewed here)

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

Checked:
1. **Every-sender table (PF-19r)**: `check_pf19r_every_sender.ts:78` adds `platform/integrations/adapters.ts` as `{ anySend: 2 }`. In `api/src/platform/integrations/adapters.ts:142` the call is `SESv2Client.send(GetAccountCommand)` and at `:149` it is `S3Client.send(HeadBucketCommand)`. Both are AWS SDK command dispatches that only read; no mail or message is sent. Listing them as anySend-only with the reason matches how other non-mail `.send(` calls are listed (`features/case-document-door.ts`, `consultation-agreement/controller.ts`). The fix addresses the root cause: the file was missing from the table. 21 passed, 0 failed.
2. **Schema header (check_prisma_schema F)**: `platform-integrations.prisma:1` is now one line that ends `Owner: Lead B (platform).`, like `platform-demo-firm.prisma:1`. Only comments changed; the model is the same. 8 passed, 0 failed.
3. **Migration re-stamp (migration slots, SPD-2)**: `git show -M` reports `migration.sql` as a 100% rename, so its body is unchanged. `rollback.sql` changes only in its two self-references (its usage line and the `_prisma_migrations` delete). `check_pf119_integrations.ts:244` and the comment in `check_pf4s_system_signin.ts:313` now point to the new folder. No reference to `20261205060600` is left in the repo outside the records. `migration-slots.py check origin/main..HEAD`: PASS (20261205115300 is after main's 20261205060700).
4. **Merge resolution**: `check_pf4s_system_signin.ts:313-318` keeps both Appendix A rows: `system/integration:view` with [Own, Adm, Sup] and `system/firm:edit` with [Own, Adm], each under its own comment. Nothing from either side was lost.

Journey score: not applicable. This round is diff-only and changes no screen; the round-1 review covers the journey.

**Verdict: Approve** 491fc50ad7304dca114cc320e60abc70305cbaf7

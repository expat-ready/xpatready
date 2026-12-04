# AUD-1c part 2 (R1.97, the audit-chain checker): review of head 29243293b0, a diff-only round

PR expat-ready/xpatready#4768, branch claude/great-cori-8gpc5b. The last code review approved d93c7a884. Since then there are two records-only commits (be147b3f0, b932a25f2) and one merge of origin/main (29243293b0, second parent 8bfbfcf94d). As REVIEW.md requires for a push after Approve, this round reads only the diff since d93c7a884, and only to check that the merge did not break this PR's files.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## What I checked

1. **No conflict resolutions.** `git show --cc HEAD` is empty, so the merge was clean and no hunk was edited by hand.
2. **None of this PR's files changed.** `git diff d93c7a884 HEAD` over this PR's code files shows none of them touched: features/audit-chain.ts, platform/audit/chain/{checker,checker.bypass}.ts, observability/metrics.ts, ports/alert.ts, the 20261204030000_audit__aud1c_chain_check migration, schema/audit.prisma, tools/audit-chain-verify.ts, tools/restore-drill.sh, deploy/RUNBOOK-restore.md, tests/check_aud1c_checker.ts and tests/check_pf8r_restore.ts. Everything the merge brought in is main's own work: FO-15a, PF-11p2, PF-22a/s, PF-29f, PF-8s, TK-6, FO-7s3r/b, the system pages and the stripe walk workflow.
3. **Migration order.** 20261204030000_audit__aud1c_chain_check now sits just before main's 20261204060000_shared__fo15a_assessment_record, and the two do not depend on each other:
   - FO-15a creates only fo_assessment, fo_assessment_fact, fo_assessment_override and fo_assessment_review, with their FKs to fo_person and fo_prospect.
   - Its PF-12 wall loop is a fixed list of those four tables, not "every table with firm_id", so it never touches aud_chain_check.
   - It does not mention aud_* or the chain at all.
   - aud_chain_check has no FK and changes no existing object.
   - FO-15a's own test applies every migration up to and including its own, so ours runs too. It counts only `fo_assessment%` tables, so the extra table does not affect it.
4. **audit.prisma.** Main made no change to schema/audit.prisma between the merge base (bc916a33d) and 8bfbfcf94d. Main's schema changes are only in front-office-assessment.prisma and front-office-sales.prisma.
5. **Alert port kinds and metric names.** Main did not change ports/alert.ts or observability/metrics.ts. The lines added on this branch (`audit_chain_break` fromSeq/toSeq, `chainVerifyLine` / `audit.chain_verify_ok`) are this PR's own. No string in main's diff collides with them: I searched for chain_check, chain_full, audit_chain and aud_chain and found nothing.
6. **Feature registration.** Features are one file each under api/src/features/. Main added client-money-trust.ts and front-office-firm-export.ts and did not touch audit-chain.ts, so nothing can clash.
7. **Table lists that cover every table.** aud_chain_check is mentioned only in this PR's own files. Main's firm-export changes (platform-sections, package, service, check_pf11_firm_export) do not list aud_* tables and add no "every table" query, so no new list needs our table.

## Evidence on this head (from the caller, not re-run by me)

- tests/check_aud1c_checker.ts: 44 passed, 0 failed (tsx --tsconfig api/tsconfig.json)
- graph.mjs --check: exit 0
- count-any: 413, the same as the base's 413

I tried a local `tsc --noEmit -p api/tsconfig.json` and it ran out of memory twice in this sandbox (at the default heap and at 8 GB), so no local type result. The `ci` check on this head is the type gate.

## Journey test

Not run. This round covers only the merge diff, which has no screen or user-facing change in this PR's files, and the PR is a backend checker (no screen). The approved round's evidence still stands.

Verdict: Approve 29243293b02b7357bab66ea76a7a4d305ff709f5

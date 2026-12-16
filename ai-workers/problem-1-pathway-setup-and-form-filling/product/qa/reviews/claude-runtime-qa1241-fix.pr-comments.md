# PR #7370 (QA-1241-FIX): lines and steps for the Lead (P-911)

1. Reviewer agent (Opus), round 1 on 395241faa7: Changes, 4 Important, 1 Nit (`runtime-qa1241-fix-review-r1.md`); all fixed in f8811c52c0. Round 2 on f8811c52c0, diff only: Approve, 0 Important, 2 Nit (`runtime-qa1241-fix-review-r2.md`). The commits after f8811c52c0 change records only (the PR body file, the two review files, this file): `git diff --stat f8811c52c0..HEAD`.
2. The Lead reads the diff before the label (BR-7). Lanes do not mark ready or label.
3. For the Lead's records: the brief said the QA-1240 fix merged in #7359; #7359 merged only its PR-body file, the code is in open PR #7363. This row does not depend on it.

Reviewer: Changes 395241faa75491fddb6c5176611c7a525b39e18a

Reviewer: Approve f8811c52c0ef5487c35abbed3a6f8f15fba71795

4. After the PR went ready, check `fast` failed on ea1543bacb: UTC DAY (LR-138) on `api/src/release-update.ts` line 68, where the filing record's `submitted_on` (a date column) is cut to its ISO day. Fixed in 3edd0d0ec4b427a8c1138e92da453328dc2d8932 by the reason comment the check asks for (`// utc-day: …`), the same reason `platform/analytics/routes.ts` gives; one line, comment only, no behaviour change (`git diff ea1543bacb 3edd0d0ec4 -- '*.ts'`). `utc-day-check.py origin/main..HEAD` exit 0. This would be review round 3: the lane has not launched the reviewer again and asks the Lead whether the Approve carries or round 3 is allowed.

# #6423 comments for the Lead (the lane's own PR comments are refused by auto mode, P-892; P-911)

## 11 Dec 12:0x IST
**Migration diff ready for the tech lead's read (money and migration)**: head `6cb4623dce76e279209c698f33cbcaa3b6bb7909`.
* #6422 (SA1-COUNTRY) merged at 06:18 UTC. `origin/main` is merged into this branch with no conflict.
* Migration folder: `prisma/migrations/20261211120000_shared__sa4_taxnum/`, stamped after `20261211053000_shared__sa1_country`.
  * `migration.sql` adds one table, `platform_firm_tax`, with:
    * key `firm_id`, and a key into `platform_firm` (RESTRICT);
    * the GST/HST and QST format checks, and the check that a firm marked "not registered" holds no number;
    * PF-12's forced policy and its firm-first trigger.
  * `rollback.sql`: `DROP TABLE IF EXISTS "platform_firm_tax";`.
  * Schema: `prisma/schema/platform-firm-tax.prisma`, plus one back-relation line (`tax`) in `platform.prisma`. No existing table or column changes.
* Pack on fresh isolated copies built from this head, all exit 0:

  | Check | Result |
  |---|---|
  | check_sa4_taxnum | 26/26 |
  | check_sa4_taxnum_browser | 14/14 |
  | check_r121_invoice_tax | 28/28 |
  | check_r121_invoice_number | 15/15 |
  | check_pf12_walls | 111/0 |
  | check_pf3_platform_schema | 75/0 |
  | j_21 | 17/17 |
  | check_pf5_signup_billing | 107/0 |
  | check_pf5s2_billing_browser | 55/55 |

* Next: the fresh reviewer reads only the changes since the earlier head, and challenges the concept addendum against the built section.


## Review round 1 (11 Dec 12:2x IST)
Reviewer: Changes 230e19d0e8c623c0026897f6a562b3088619377c (reviewer and breaker both Changes, one Important each).
* Fixed at 67277cc507: the save locks the firm's row and reads inside its transaction (audit lines chain under 12 saves at once); the invoice checks now prove the firm's legal name and our address; the period end clamps at month end. Each fix has a check that failed on the old code. Pack after the fixes: all exit 0 (details in the PR body, Status).
* Money note for the tech lead's read: the delta adds one `SELECT … FOR UPDATE` on `platform_firm` inside the tax-number save; the migration SQL is unchanged.
* Next: a fresh reviewer on 67277cc507, diff-only.

## Review round 2 (11 Dec 12:3x IST, diff-only 230e19d0e8..655c5ede6f)
Reviewer: Approve 655c5ede6f317763c229b8e45048f39f50dc6373
* 0 Important, 2 optional Nits (FOR NO KEY UPDATE in place of FOR UPDATE; guard the invoice slice indexes), left as they are so the approved code stays the approved code. The lock was checked under the firm walls as the app's role: firm B's row is not seen or locked from firm A. check_sa4_taxnum 28/28 on the reviewer's own copy. Report: product/screens/PF-5s/review-sa4-taxnum.md, "Round 2".
* This commit adds only this note and the review file (records, no code).
* Waiting on: the tech lead's money and migration read, then ready and label.

## After the tech lead's read (11 Dec 18:1x IST)
* Lead read: OK 8b5b2b7fa80241d98fa8a174b4da826b1964504f (Lead 1, on the PR). Reviewer round 3: Approve on the same delta (records at 8b5b2b7fa8).
* CI on 8b5b2b7fa8: every check green except CodeQL's Analyze, still running.
* Ready for review and the merge label are both refused to this lane by auto mode's rules (P-892: not tried, nothing goes around it). For the tech lead: please mark #6423 ready (no label is needed: .mergify.yml queues no PR by label any more). Tried once at 18:2x IST; refused by the P-911 hook: "everything else (labels, ready, merge, gate lines) goes in the comments file for the Lead".
* The Lead's Nit (the "R1.21 follow-up (review m8)" comment in stand-in.ts sits above OUR_LEGAL_NAME) is left for a later touch, as the read says, so the read head stays the head.

## Review round 4 (11 Dec 19:1x IST, diff-only 397a4e5962..8affee9a65: Copilot's three comments and fast's two guards)
Reviewer: Approve 8affee9a656161502581353dd2100bfa3965d026
* 0 Important, 2 optional Nits (a stale tab sending the already-stored numbers gets 409 rather than changed:false; the wait comments could say "silently drops" for the sign-up form check). Left as they are so the approved code stays the approved code.
* The reviewer ran check_sa4_taxnum 29/29, check_pf11c_purge 73/0, and a two-tab browser walk of the stale-save path 8/8.
* For the tech lead's read (money: the purge list entry and the save's version check; the migration is unchanged): Lead 2's read OK on 4929941af5 predates these code changes.
* This commit is records only: this note and the review file.

## Review round 5 (moved here from review-sa4-taxnum.md: the staging commit may touch only the .approve and this file, P-964)

## Round 5 (delta 6fe0d25e81..f9657ae94d), 11 Dec 2026
0 Important, 0 Nit, 0 Pre-existing.

Diff only (P-277, P-293: round 2 and later read only the diff): `git diff 6fe0d25e81..f9657ae94d` is one added line, the first line of
`prototype/studio/prisma/schema/platform-firm-tax.prisma`:
`// platform-firm-tax.prisma — a firm's sales tax numbers (GST/HST, QST), one row per firm. Owner: Lead B (platform).`

- **Model unchanged:** lines 2 onward of the new file are byte-identical to the file at 6fe0d25e81 (`cmp`); no `-` lines in the diff.
- **First-line rule:** matches the regex in `tests/check_prisma_schema.ts:54` (`^// <file> — .+ Owner: .+\.\n`); the same test over
  every file in `prisma/schema/` finds none failing. Same form and owner as `platform.prisma:1` ("… Owner: Lead B (platform).").
- **`npx prisma validate`:** "The schemas at prisma/schema are valid". The full `check_prisma_schema.ts` run needs the local
  PostgreSQL on :54329, which is not running here, so only its first-line check was run (by hand, above); CI runs the rest.
- No migration or SQL change; nothing outside the diff raised. Earlier Nits stay as recorded in round 4.

**Verdict: Approve** (0 open Important).

Reviewer: Approve f9657ae94d0c2ad6bda6af5229658eb7519860c2

## Review round 6 (11 Dec 21:0x IST, diff-only c3bd3d154f..21202fe287: the PF-28 fix)
Reviewer: Approve 21202fe2872f9eed29f9ce00198425a7ff4a95a5
* pr-suites part 4 failed on c3bd3d154f: check_pf28_inputs could not see the tax-number body reach its zod parse (it was parsed inside TaxNumbers.set). The route now parses it (parseInput(TaxNumbersBody, b ?? {})), as the address route does; set() takes the parsed type. Same schema, same 422, same order (permission, then parse, then the 409s).
* The reviewer found 0 Important, 0 Nit; check_pf28_inputs 52/52 on its own copy. The builder: check_pf28_inputs 52/52, check_sa4_taxnum 29/29, browser 14/14, eslint clean, typecheck no new errors.
* For the tech lead's read (money path, 3 files in billing/; migration unchanged), then the relabel.

## Review round 7 (11 Dec 22:0x IST, diff-only 56d1d85de2..384025df4c: the firm export entry)
Reviewer: Approve 384025df4ca5ca56f6be17aa22f9d9212d1127f6
* pr-suites part 20 failed on 56d1d85de2 (every other part passed): check_pf11x_p2_export_schema named PlatformFirmTax neither exported nor left out with a reason. The firm's own tax numbers now go in its full data download: `["sales-tax-numbers", "Sales tax numbers", "PlatformFirmTax", ["firmId"]]` (ordered by firm_id like PlatformStorageOver; no secret column).
* Builder: check_pf11x_p2_export_schema 16/0, check_pf11_firm_export 82/0, check_pf11c_purge 73/0. Reviewer: 0 Important, 0 Nit; 16/0 on its own run.
* For the tech lead's read (firm export, one line; migration and money unchanged), then the relabel.

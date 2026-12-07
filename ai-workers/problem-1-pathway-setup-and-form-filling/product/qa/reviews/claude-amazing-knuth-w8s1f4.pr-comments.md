# PR comments for expat-ready/xpatready#5592 (branch claude/amazing-knuth-w8s1f4; FO-98c, Lead 44's go, 7 Dec)

Posted by: screens lane (cloud copy). Code head reviewed: 65e04a43768db069761a07749edd871fd398b475. Every commit on top of it is records only (`screens/fo-4-sales/`, `qa/reviews/`).

## Line 1 (post as is)
Reviewer: Approve 65e04a43768db069761a07749edd871fd398b475

Own reviewer (Opus), round 2 on 65e04a4376: Approve, 0 Important, 1 Nit (`screens/fo-4-sales/review-fo98c.md`; round 1 on a6c5f7ad8d was Changes, 1 Important, fixed in 3caab661a5). Breaker round 1: 0 Blocker, 0 Major, 5 Minor (`screens/fo-4-sales/break-report-fo98c.md`); m1-m4 fixed in 65e04a4376, m5 Not built.

## Line 2 (post as is)
Hand-over: state — j_98 12/12 twice on fresh isolated copies at 65e04a4376 (the R1.98 journey, W6 new); `check_fo98c_company_case_browser.ts` 38/38; mutation (Corporate filter removed) 31/32 exit 1; nine nearby suites pass (PR body); graph exit 0, any 413 = 413. Reviewer: Approve for 65e04a4376 (the records commits on top change no app file; name the new head in the Reviewer line if the label guard needs the exact head). The PR opener opened it as a draft (builder branch with app code, P-915) although the order said not draft: the ready-opener marks it ready after the Approve line (P-917). Next step: post Line 1, then `ready` and the `review: approved` label. Open for the Lead: the PR body's Questions 1-3 (concept questions built on (a); a line for qa on `check_qa905_corporate_case_carry.ts`; the row's touches). Follow-up row suggested: the Nit's wording ("(name too short to be a principal applicant)" also for a name of only invisible characters) and the breaker's m5.

## Update after CI part 14 (7 Dec, 03:45 UTC)
CI part 14 on 9357f12971 refused the FO-98c check's usage line (`--ttl 30`, `trap`, `npx tsx --tsconfig`: not in run-suites' form, LR-110), so no copy started for it. Fixed in 1fc5ad45371b14e1d35889aa62d8c183aa3a7382 (the comment line only); `run-suites.sh --only check_fo98c_company_case_browser.ts` PASS 38/38. A fresh reviewer, round 3, approved it (`screens/fo-4-sales/review-fo98c.md`). The commit on top of it is records only.

## Line 3 (post as is; replaces Line 1's head)
Reviewer: Approve 1fc5ad45371b14e1d35889aa62d8c183aa3a7382

Part 9's `check_pf120_templates_browser.ts` failure is PF120-K-FLAKE, fixed on main by #5586, which the tested merge ref lacked; the new push's run uses a fresh merge ref.

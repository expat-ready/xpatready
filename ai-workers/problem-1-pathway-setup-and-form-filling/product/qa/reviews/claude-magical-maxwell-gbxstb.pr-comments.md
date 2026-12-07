# PR comments to stage — claude/magical-maxwell-gbxstb (qa capability R1.3)

Fresh reviewer (Opus, own context), round 1 on f54dbf0019: Approve, 0 Important, 7 Nits. Round 2 on the nit fixes (nits 1-4, 6, 7 fixed; nit 5 left, the leak test guards it): Approve. Review: `qa/reviews/claude-magical-maxwell-gbxstb.review.md`.

Reviewer: Approve 2c1fad65379e37591763af49fd0a24353b530c38

The commit after 2c1fad65 adds only this file and the reviewer's round-2 section (records, no code).

**qa capability R1.3 (cloud qa, Lead 52 brief Q-3), main 38064eb3a2: Partial, unchanged status.** Clause 2 is confirmed: batch 47810519406, which merged #5534, ran check_csw4_walls 43/43 and check_pf12_walls 111/111. Clause 1 is not: QA-897, 10 case tables unforced, and `runtime_case` reads across firms. QA-896 and QA-898 are closed. No new bug. Open for R1.3: 0 Blocker · 0 Critical · 1 Major (QA-897) · 0 Minor. Parts missing: CS-W4 part 3 (#5606, #5721).

Question for the tech lead 1: R1.3 has no `tests/journeys/j_3.ts`, so the walks on #5534's merge (47817507200) walked nothing, and no GitHub run can carry R1.3's Works run id (P-339). **Recommendation:** a small qa or runtime row turns `studio/tests/qa/check_qa_r13_two_firm_walk.ts` (W1, W2, W4) into `j_3.ts` before CS-W4 part 3 merges, so that merge walks R1.3 on GitHub. Alternative: score Works later from a batch's suite lines only.

Question for the tech lead 2: clause 2 is confirmed while check_pf12_walls `FIRM_ID_ELSEWHERE` still exempts 11 case entries, each with a reason: 5 still read by an ALLOW file, 5 on csw4's NEXT list, and the counter. **Recommendation:** accept. The gate exists, runs real walls in every batch, and fails a table that loses its last ALLOW reader; the remaining gap is clause 1's (QA-897) and closes with CS-W4 part 3.

Fresh reviewer, round 3 on j_3 (0e25d826): Approve, 0 Important; nits R3-N1 (local walk verdict now committed: `qa/reports/2026-12-07-capability-R1.3/j3-local-walk.json`, 33 PASS, 1 FAIL) and R3-N2 (not-found regex leniency, covered by the leak test).

Reviewer: Approve 0e25d826aa11200fdf8ecb374ddc17bd3fff8a57

j_3 pushed on claude/magical-maxwell-gbxstb, dispatch walks j_3

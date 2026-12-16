# PR #7364 (QA1321-INVOICE-CASE): lines and steps for the tech lead (P-911); a money path, so the tech lead reads the whole diff before the label

1. Review rounds (fresh screen-reviewer agent, Opus; file `claude-runtime-qa1321-invoice-case.review.md`). Round 1 on 6a56564fa1a07909b8dfeefdb80146ee7523d180: Changes, 2 Important (another row's 11 screenshots committed; BACKLOG.md edited), 2 Nit; all answered. Round 2, diff only, on 2769d4602e70c19ad8b586513d9eac0c7166ef4d: Approve, 0 Important, 0 Nit, 0 Pre-existing; it ran both new checks again (API 27/27, browser 15/15). The commit after it adds only the review file and this file (records only).

Reviewer: Changes 6a56564fa1a07909b8dfeefdb80146ee7523d180

Reviewer: Approve 2769d4602e70c19ad8b586513d9eac0c7166ef4d

2. Breaker (fresh screen-breaker agent, Opus; money, permissions) on 6a56564fa1: no Blocker, no Major, 4 Minor; F1 and F3 fixed in 2769d4602e, F2 and F4 resolved with a reason (rules already on main; Question 4 in the PR body). No open finding. Report: `product/screens/QA1321-INVOICE-CASE/break-report.md`.

3. Replace the PR body: the opener does not update an open PR, and the live body is the first push's (it still says "In progress"). From the committed file (everything after its Title line and one blank line):
   `tail -n +3 ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-runtime-qa1321-invoice-case.pr-body.md > /tmp/b.md && gh api -X PATCH repos/expat-ready/xpatready/pulls/7364 -F body=@/tmp/b.md`

4. BACKLOG.md (the tech lead's file, P-314): the row asks for a "Case" line in FO-7s1's builder bullet list (BACKLOG.md:881). Proposed words, after "totals per currency;": `◦ a "Case" line: the client's own cases, sent as caseId on the draft (QA1321-INVOICE-CASE: reuse invoices/case-picker.tsx CaseSelect, never a second picker);`

5. One suite is red on the lane's cloud machine and on origin/main's own code there (c2fc3bdf17): `check_fo7r_statement.ts` line "FO-7r S8" (a 300 ms speed line; 399 and 422 ms here). Not this PR's (no statement code touched); the PR's GitHub check decides it on its runner.

6. Then, by the tech lead after reading the whole diff: ready, and the label `review: approved`.

7. After the first full GitHub run (part 16 red on cc4fd0b6bc, `check_csw4_walls.ts` list pass): one more commit changes only `tests/check_csw3_firm_scope.ts` (PROVEN names `client-money/case-of-client` in place of `client-money/trust/service`; a comment) and the records. It is a walls check's list, so the tech lead reads this diff too. The review round 3 (diff only) verdict and its gate line follow below once the reviewer has run; the PR body needs step 3 again.

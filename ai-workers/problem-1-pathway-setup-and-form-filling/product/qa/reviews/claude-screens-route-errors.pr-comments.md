<!-- ROUTE-ERROR-RESIDUALS (branch claude/screens-route-errors, PR #7031): lines for the Lead or the Founder desk to post, each as its own PR comment, in this order. Hook P-911 refuses a lane's gate lines, ready and label. -->

1. Review round 1 (on 68a6bc696c6250cda78ff3f170af37929542b796): the fresh reviewer returned Approve (1 Nit, 2 Pre-existing) and the breaker returned 0 Blocker, 0 Major, 2 Minor, 1 Nit (m1: focus stayed on BODY for 3 s on a page with no h1; m2: the check crashed when the /tasks setup did not fail). The worse of the two is Changes. Fixes: 6b326b701e (review Nit 1) and 0cc8072be3 (breaker m1, m2). Records: product/screens/ROUTE-ERROR-RESIDUALS/review.md (round 1) and break-report.md. Post:

Reviewer: Changes 68a6bc696c6250cda78ff3f170af37929542b796

2. Review round 2 (diff only, `git diff 68a6bc696c..0cc8072be3`): Approve, 0 Important, 1 Nit (focus may be taken back after a click inside main in the first 3 s on a page whose h1 comes late; preventScroll, edge race), 0 new Pre-existing. The reviewer re-checked both breaker fixes, so the worse of the two verdicts is Approve. Record: product/screens/ROUTE-ERROR-RESIDUALS/review.md ("Round 2", its last line `Reviewer: Approve 0cc8072be3fa60d23c3c2e6de7670c9be29ff94d`).
   The reviewer's own runs on its copy :4471: `check_route_error_residuals_browser.ts` 42/42; `check_adopt03_error_boundary_browser.ts` 88/88. Its mutation (round 1's focusPage swapped into the served bundle): focus at 1 s is BODY with the old code, MAIN with the head code.
   Every commit after 0cc8072be3 is records only (product/screens/ROUTE-ERROR-RESIDUALS/review.md and this file). Check that `git diff 0cc8072be3fa60d23c3c2e6de7670c9be29ff94d..<PR head> --stat` shows only those two files, then post this line with the PR's full head SHA (513220549aa5047b3be0113af5d7ea7d601b28c5 if posted before this file's commit; that head is records-only since 0cc8072be3, and this file's commit is then a records tail, P-973 / READY-RECORDS-TAIL):

Reviewer: Approve <the PR's full head SHA>

3. The PR is a draft authored by a person's login (user.type User), not the qa PR opener App: ready-opener only warns on the Approve line, so the desk marks it Ready for review in the browser. Then Mergify queues on green `ci`, `pr-rules`, `pr-suites`, `gates` and Claude Approvals.

4. Owed rows (reviewer Questions, unchanged from round 1): focus on BODY after a failed retry (Pre-existing 3), and the raw server message with no h1 on /c/%E0%A4%A (Pre-existing 4). Round 2 Nit (stop the 3 s focus loop on a pointerdown or keydown) can ride with the first of them.

# PR comments for the tech lead to post (branch claude/screens-corp-filters, #7383)

The lane's hook (rule P-911) leaves gate lines, ready and labels to the tech lead. Lines to post on #7383, in order.

## 1. Round 1 verdict

Reviewer: Changes 01babc33550ed29bc660abc26519a84d4500159b

Reviewer agent Approve (0 Important, 3 Nit); breaker 2 Major, 2 Minor (`product/screens/CORP-FILTERS/review.md`, `break-report.md`). All fixed in 9d4d027c0c.

## 2. Round 2 verdict

Reviewer: Approve 9d4d027c0c877ed622d10b822a7051942f54b4d7

Reviewer agent Approve (0 Important, 1 Nit; 46/46 on its own copy); breaker: the four round 1 findings fixed, no Blocker or Major, 3 Minor (`claude-screens-corp-filters.review.md`, `.break-report.md`).

## 3. Round 3 verdict (needs the tech lead's `Lead allows round 3:` line first; the question is on the PR)

Reviewer: Approve b37a246cc1ead057c536812b3c04288b9d9571c5

Diff `9d4d027c0c..b37a246cc1` only. Why a third round: the suite runner refused the filter test's usage line, which would have failed `pr-suites`; the three round 2 Minors and one wording nit went in with that fix. Reviewer agent Approve (0 Important, 1 Nit, a PR body line, corrected); filter test 46/46, exit 0, through `run-suites.sh --only` and on its own copy. Breaker: m3, m4, m5 fixed; no Blocker or Major (`claude-screens-corp-filters.review-r3.md`, `.break-report-r3.md`). Every commit after b37a246cc1 changes only `product/qa/reviews/claude-screens-corp-filters.*` (records tail).

## 4. Open after round 3: two Minors, listed, not fixed (a fix would move the head a fourth time)

* m6 (Minor): on `/cases?filter=at-risk&kind=corporate`, if the plan stops offering corporate while the page is open and page 1 of the list answers slowly, the At-risk list can read "N at-risk corporate cases shown" for every kind for a few seconds (seen only with a 3 s delay added; not in 3 plain runs). Cause: the at-risk reads do not look at `corporate_offered` (`web/src/runtime/cases.tsx`).
* m7 (Minor): when the at-risk read fails under a kind with no search, the notice says "The search could not be run" and offers no Try again (the wording is from before this row; this row made it reachable without a search).
Recommendation: one small follow-up row for both (screens, `web/src/runtime/cases.tsx` only), so this PR is not held for a fourth round.

## 5. Then

Mark the PR ready (the ready opener does it on the Approve naming the head).

## 6. After ready: the CI fix's verdict (posted lines 1 to 3 are done; this one is new)

Fresh reviewer: Approve 29772a3a8866cd8415eb0cd73cbce83934d5f568

Diff `3e00c6fced..29772a3a88` only: the case filter moved from `case-kind.ts` into `runtime.ts` after `pr-suites` part 14 (`check_csw4_walls.ts`) went red. The fresh reviewer agent: the rule is byte-for-byte the same, the move answers the wall census at its root (runtime.ts is on CS-W3's PROVEN list, the census lists are not edited), nothing dangles; 0 Important, 1 Nit (the filter's parameter type is written out instead of `ListKind`; not fixed, it would move the head again). Its checks on that head: `check_csw4_walls.ts` 65 passed, 0 failed; `check_corp_filters_browser.ts` 46/46 through the runner, exit 0 (`claude-screens-corp-filters.review-r4.md`). Every commit after 29772a3a88 changes only this branch's review records.

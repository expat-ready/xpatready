# CORP-FILTERS review, round 3 (PR #7383)

Round 1: `product/screens/CORP-FILTERS/review.md`. Round 2: `claude-screens-corp-filters.review.md` (Approve 9d4d027c0c).

**Diff only (P-277, REVIEW.md §6):** `git diff 9d4d027c0c877ed622d10b822a7051942f54b4d7..b37a246cc1ead057c536812b3c04288b9d9571c5 -- …/prototype`
(`clients.ts`, `runtime.ts`: comments only; `cases.tsx`, `clients.tsx`; the check). Nothing outside that diff is raised.
**Round 3 needs the tech lead's `Lead allows round 3:` line.** I found none in this branch's records (the PR body asks for it as
question 3), and I could not read the PR's comments from here. This review counts only with that line, or as a `Fresh reviewer:` verdict.

**0 Important, 1 Nit, 0 Pre-existing.** Not a risky PR (REVIEW.md §5): no money, permission, schema, migration or CI change in this diff.

## The row's test
* `bash P/product/tools/run-suites.sh --only "check_corp_filters_browser.ts"` from the repository root, on b37a246cc1:
  **PASS, 46/46 passed, exit 0** (140 s). The runner accepted the new usage line.
* On my own copy as well (screens_corpr, :4447, PLATFORM_IDENTITY=local): 46/46, exit 0. I probed it with Playwright (below), then
  stopped it. Database and files were removed. The demo was not touched.

## Each change: right? (root cause or symptom)
1. **Usage line** (`check_corp_filters_browser.ts:18`): right. It is the runner's form now, and the runner ran the test.
2. **R2-1, "in one read"** (`clients.ts:114`, `runtime.ts:1222-1223`): fixed. The comments now say what the answer holds and no
   longer count the browser's reads.
3. **Breaker m3** (`cases.tsx:198-200`, `clients.tsx:155-157`): fixed at the root. When a later page says `corporate_offered: false`
   under an asked kind, the kept pages are dropped and page 1 is read again. Page 1 says not offered, so `useListKind` drops
   `?kind=` and the list is All, the same as a fresh load. The server sends `corporate_offered` on a later page whenever a kind is
   asked (`runtime.ts:1224`, `q.kind || !q.after`), and on every client page (`clients.ts:123`), so the check always has
   something to read. `loading` stays true until the refetch ends, so Load more cannot run twice. `refetch` does not throw, and a
   failed refetch shows the list's own error state. The PR body says this has no test step, and it does not.
4. **Breaker m4** (`cases.tsx:252`): fixed. The count's span is `minWidth = digits(total at-risk) + 2 ch`, with `tabular-nums`. A kind's
   count is never larger than the total, so the room is always enough. Probe: I delayed the `ids` reads by 1.5 s and clicked
   Individuals. The Corporate button's x was 1235.6 before, during and after the load, and the At-risk button was 109.7 px wide
   under both kinds. **Accessible name:** `"At risk (0)"`, `"At risk (2)"` [pressed]; while the count loads, `"At risk"` (the empty span
   adds nothing). The test's `\s+` normalisation (`:240`) is sound.
5. **Breaker m5** (`cases.tsx:226-231`): fixed. `searched` runs only with a search. With a kind alone, `matched = ofKind`, which
   has the same filter (`kind=${kind}&`) and the same `riskIds` that the old `matched` read under `query`. `kind` is `useListKind`'s,
   so on a plan without the filter it is null, and `riskRows` keeps every row, as before. Probe: `/cases?filter=at-risk&kind=corporate`
   and `&kind=individual` each made **1** `ids` request (round 2 made 2).
   **The At-risk list's states with `matched = ofKind`.** Loading: with the `ids` reads delayed 2 s, the skeleton showed, then
   the rows. Error: with the `ids` reads answering 500, the danger notice showed in words and the page had no error. Empty: "No
   corporate case is at risk" with its explanation line. `ofKind` is enabled whenever `filterOffered && kind`, which is always
   true under At risk with a kind, so `matched` never stays pending while disabled. The skeleton cannot hang.

## Finding (inside the diff)
R3-1. **Nit** (test proves nothing for its claim). The PR body says "m5 … DW7 counts the reads". The test still allows
`idReads.length <= 2` (`check_corp_filters_browser.ts:248`), so round 2's duplicate reads would still pass it. Fix: use
`=== 1`. The fixture has fewer than 100 at-risk cases, so this list makes one read. Or reword the PR line to "checked by
hand". m3 and m4 have no test step either, as the PR body says for m3 and as "by eye" says for m4. I accept both for Minors.

Not raised (outside this diff, unchanged since 9d4d027c0c): under At risk with a kind and no search, the error notice's title
says "The search could not be run" (`cases.tsx:257`).

## Journey score (reviewer role): 9/10, pass (unchanged from round 2)
The one journey score for this check. Round 3 changes no journey step. It removes a layout shift on a kind click (it helps
visual quality and accessibility) and a duplicate read (speed). Neither criterion moves a half point. Evidence: the runner's
46/46 and the probes above. I did not change the journey report (my brief: this file only).

## What I could not check
* m3 end to end: it needs more than 50 corporate cases and a plan change partway through a list. I checked the code path and the
  server's field only.
* A real screen reader. An unaided walk by an intended user (D17 and D20 stay with the founder).
* The PR's comments: I looked for the tech lead's round-3 line and could not read them.

Reviewer: Approve b37a246cc1ead057c536812b3c04288b9d9571c5

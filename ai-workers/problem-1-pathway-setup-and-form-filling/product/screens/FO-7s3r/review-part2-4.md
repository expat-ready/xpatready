0 Important, 0 Nit, 0 Pre-existing

# FO-7s3r part 2: fresh reviewer, round 2 (REVIEW.md §6, diff only), PR #4837 at e855d871b077ac74f0cf8ce1c6615c361b91745f

This round reads only `git diff 5671d86df..e855d871b`: prepared-actions.tsx, the browser check and the PR body. The
review-part2-3.md in that diff is my own round-1 report. Round 1 is in `review-part2-3.md` (1 Important, 2 Nit, 2
Pre-existing).

## Runs (isolated copy rev7s3g on :4572, AI_LIVE=off, PLATFORM_IDENTITY=local; stopped afterwards; US$0)
* `check_fo7s3r_trust_request_list_browser.ts 4572 xr_studio_rev7s3g`: **20/20**. Line S: "Sent as DR-0002: CAD 1,356.00"
  after the amount was changed underneath, while the page still showed CAD 1,230.00.
* `journeys/j_60.ts rev7s3g 4572`: **23/23**.

## Earlier findings
1. **Important 1 (round 1): fixed, at the root cause.** In `prepared-actions.tsx:44-46` the send answer is now typed
   `{ number; email; totalMinor; currency }`, and the message says `money(a.totalMinor, a.currency)`, the figure the server
   sent (`service.ts:212` returns both). The page's earlier `total` is now used only for the Send button's aria-label, which
   describes what is on screen before the click. Check line S
   (`check_fo7s3r_trust_request_list_browser.ts:250-259`) changes the amount by SQL after the request page has loaded, then
   expects the answer to say CAD 1,356.00 and not CAD 1,230.00, with the database at 120000:15600. On the old code
   `total` was the page's read, so S would fail: the builder measured 18/20 on 5671d86df, and the code agrees. It passes now.
2. **Nit 2 (round 1): fixed.** The body's Contract bullet no longer lists `GETTING_PAID_PATH`.
3. Nit 3 and Pre-existing 4 and 5 (round 1): not changed by this diff, as expected. The body now puts Pre-existing 4 (Send
   carries no expected total) to the tech lead with a recommended runtime row, and keeps Nit 3 as the open table question.
   Nothing more to raise.

## New findings in this diff
None. The diff changes one call and one message and adds one check line. The A line's expected figure moved to the
server's total, consistent with S. The body's counts (20/20, 18/20 before the fix) match my run.

## Journey score (reviewer role)
9/10, a pass: correct data is now 1 (the Sent answer matches the email and the audit line). Accessibility and screen sizes
stay at ½ (400 px table scroll, open question to the tech lead).

## Questions for the tech lead (carried, not new)
* A runtime row for Send carrying `expectedTotalMinor` (round 1 Pre-existing 4).
* The house `Table` at 400 px (round 1 Nit 3).

**Verdict: Approve** (no open Important; this is a risky money PR, and its one Important is fixed with a check line that
fails without the fix).

Fresh reviewer: Approve e855d871b077ac74f0cf8ce1c6615c361b91745f

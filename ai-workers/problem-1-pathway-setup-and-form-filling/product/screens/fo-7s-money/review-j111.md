# Review: PR #4575, j_111 (R1.111, client statement and period exports for the accountant), round 1

Head reviewed: `9d9351a9079b82f7d75efc39134ace3d499c169c` (branch `claude/nifty-planck-gtknzt`). Scope: tests only, one new file
`prototype/studio/tests/journeys/j_111.ts` (197 lines). Not risky under REVIEW.md §5: no app code, schema, money logic, permissions or CI changes.

**0 Important, 2 Nit, 0 Pre-existing**

## What I ran (my own copy, port 4614, name j111r; never :4400)
* `zsh studio/tools/isolated.sh j111r 4614 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local`, then the header's `tsx … j_111.ts j111r 4614`
  **twice on the same copy**: exit 0, 18/18 PASS each time (11 s and 10 s). The copy was then stopped and its database removed.
* walk.mjs's own header regex (`copyOf`, walk.mjs:22-26) on j_111's header gives `j111 4613 --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local`,
  so `node studio/tests/journeys/walk.mjs 111` can start the copy. No other journey uses port 4613.
* **Mutation runs** (copies of j_111 in the scratchpad with one change each, same copy):
  (a) payments counted as `TRUST` instead of `OPERATING`: W3 CAD pass and W3 fail turn red (130000 vs 120000), 16/18;
  (b) amount read from the wrong CSV column: both W3 currency lines and W3 fail turn red, 15/18;
  (c) the screen's first running balance off by 0.01: all three W1 clause-1 lines turn red, 15/18.
  So the assertions do real work.

## Answers to the Lead's questions
**(a) Is each assertion real?** Yes. W1 loops over the API's accounts, but line 124 pins the exact set `INVOICES CAD, INVOICES USD, TRUST CAD`
and the closings 1,200.00 / 400.00 / 200.00, which come from the setup inputs, not from the same query. So an empty loop or a missing block
fails. A missing screen block gives `uiRun = []`, and a missing closing gives `fig("") = 0`: both fail (line 117). W3 keeps `exported !== 0`
(line 169), so an empty export or wrong columns cannot pass by 0 = 0 (mutation b). The row-count line compares the screen's numbers with the
files' numbers, so a missing attribute (-1) fails.

**(b) Do W1 and W3 prove the two clauses?**
* Clause 1 ("the statement's running balance equals the ledger"): W1 proves it. The screen's running balances equal the API's line by
  line. Each balance is the one before plus that line's amount. The closing equals the ledger built from the setup data.
* Clause 2 ("a period export sums to the same totals"): W3 proves it on a **non-empty** export started from the Exports screen and
  downloaded with the screen's buttons. Per currency: invoices − payments into operating (+ refunds) = the statement's closing − opening
  for the same day. The trust deposit equals the TRUST change.
* Fail cases: W1's fail (line 121) and W3's fail (line 171) test the walk's own check against planted data. That is the only way here,
  because the app cannot be made to give a wrong statement. Each case shows its check is not always true, which meets "a passing and a
  failing case" for a journey.
* Limit (see Questions): the client is new, so opening = 0. W3 therefore does not show that rows outside the period are left out.

**(c) W4 ending at Money › Invoices.** I checked it, and it is acceptable for now:
* `concept-payments.md:29` sends the walk on to Getting paid, `concept-settings.md:30` step 1, `/money/settings/getting-paid`.
* No web route for it exists on this head (`grep getting-paid web/src`: none). BACKLOG.md:864 puts the Getting paid section in FO-7s1.
* The PR states the deviation in its header (lines 14-16) and under Questions, with a recommendation (REVIEW.md §1, P-582).
* W4 does use the export's output: the invoices listed for the day match the Invoices file's 3 rows for this client.

**(d) House rules.**
* The header line parses (above). No `.catch(() => undefined)` follows a `waitFor`. Every `waitFor` (lines 101, 104, 132, 141, 142, 148,
  183, 186) throws into the outer catch, which counts the stop and exits 1 (lines 192-197).
* The one `.catch(() => null)` (line 156) is Nit 1.
* The explicit `any` (line 42) sits outside count-any's areas (`api/src, web/src, engine, contracts`; `count-any.mjs` exits 0).
* The labels follow the `J-<n> W<k>` form the other journeys use.

**(e) UTC day and re-runs.**
* The UTC day is right. Exports (`page.tsx:80`, "days are cut in UTC"), the statement (`reports/statement.ts:205`) and the invoice filter
  (`reads/invoices.ts:126`) all cut days at `at time zone 'UTC'`. A browser in IST does not change the result.
* Re-runs work (shown above): each run makes its own client (`run` suffix). Line 143 counts audits relative to the start. All CSV sums
  filter by client name. Exports opens one export by id, so an earlier run's READY cannot match (`page.tsx:60`, one `data-export` section).
  The role PATCH and the payment-settings insert are idempotent.

## Findings
1. **Nit**: the wait is softened. `j_111.ts:156`, bug class "swallowed wait timeout".
   `getAttribute` waits up to Playwright's default timeout, then `.catch(() => null)` turns a timeout into -1. Line 177 then fails
   loudly, so no false pass is possible. Still, this is the pattern WAY-OF-WORKING.md:39 names, copied from qa's walk line 146.
   `page.tsx:74` always sets `data-export-rows` once the count is known (`0` for an empty file).
   Fix: drop the `.catch` and pass `{ timeout: 10_000 }`, so a missing count stops the walk with its own message.
2. **Nit**: the run can cross midnight UTC. `j_111.ts:138`, bug class "clock edge flake".
   `today` is read after setup. A run that crosses 00:00 UTC between issuing the invoices (line 79) and line 138 exports a day with none
   of this client's invoices, and W3/W4 fail with no clear cause. The odds are low (the run takes about 10 s).
   Fix: read `today` before setup, and at line 138 stop with "crossed midnight UTC, run again" if the date has changed.

## Questions (left-out work, REVIEW.md §1)
* **Period boundary not exercised:** every fact falls inside the exported day (opening 0). A test where items before `from` must be
  left out (for example a payment recorded with an earlier day, `statement.ts:106`) would prove the "period" half of clause 2.
  Recommendation: an X-row for it, not this PR.
* **Moving W4:** when FO-7s1's Getting paid section lands, W4 should move to `concept-settings.md` step 1. Recommendation: the Lead adds
  that to the FO-7s1 row.
* qa's W4 (wrong input on Exports) is not carried over. The brief asked for W1-W3 only, and `check_fo7s5_statements_browser.ts` covers it.

## Journey score (reviewer, the one score for this check): 8.5 / 10, pass
Report: `journey-test-reviewer-j111-2026-12-01.md` beside this file.

## Could not check
A visible, headed walk by hand (I read the run's screenshots w1-w4 instead). `walk.mjs 111` with its recording: it starts on the header's
port 4613, which the brief keeps for the builder. A real screen reader.

Verdict: Approve (no open Important).

Reviewer: Approve 9d9351a9079b82f7d75efc39134ace3d499c169c

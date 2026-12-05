# qa capability R1.111 — client statement and period exports for the accountant (1 Dec 2026, ~23:55 IST)

**Run:** `/qa capability R1.111` (cloud qa lane, Opus 5.5 medium; Lead 16's brief, A554 overnight push). Main **8341072f5** (#3860 merged during the round; walk also run on 854fe38c7). Live AI off, US$0, no model call. Isolated copies only (ports 4471-4473), never :4400.

## Verdict: **Partial**: both clauses work; the recorded journey is missing
Every part of the row has merged: FO-7r parts 1-3 (#3634, #3753, #3887) and FO-7s5 (#4403). Both clauses hold through the screens and underneath. **Missing: `tests/journeys/j_111.ts`**. #4403 says "its journey j_111 is not on main yet; the Completes line moves to the PR that lands j_111, Lead 6, 30 Nov". Without it there is no gate A recorded walk on GitHub (P-700, walks.yml), and item-proof would read the journey as missing, which counts as FAIL (P-405). So the row cannot be Works yet. It is not Broken: no step failed.

## Pack on GitHub's runners, main's head app tree
CI run **46706894244** (merge queue, "checking #3860 on main (208c969)", success; job `shard (21)` 142858035621 and the other shards). Its head's `prototype/studio` tree is **identical** to main 8341072f5's (`git diff --stat <run head> 8341072f5 -- prototype/studio` is empty). It is a merge-queue run with the same app tree, not a run on main's head itself; the Works proof also names its scoring data (P-322):
| Suite | Result (job) | Clause / rule |
|---|---|---|
| `check_fo7r_statement.ts` | PASS 46/46 (142858035551) | S1: each running balance is the line before plus the line's amount; closing equals the ledger (clause 1) |
| `check_fo7r3_exports.ts` | PASS 49/49 (142858035601) | E1: a period export's sums equal the statement's closing − opening, two periods and two currencies; trust ledger equals TRUST (clause 2) |
| `check_fo7r_statement_send.ts` | PASS 43/43 (142858035632) | the statement PDF and Send |
| `check_fo7s5_statements_browser.ts` | PASS 30/30 (142858035621) | the screens: trust blocks, no schedule control, empty period, key, link expiry, walls, keyboard, axe, widths |

The same four ran locally on 854fe38c7: 46/46, 49/49, 43/43, and FO-7s5 30/30 twice.

## Independent walk (qa's own; `prototype/studio/tests/qa/qa_r111_walk.ts`)
The builder's browser check exports an **empty** period only. This walk takes a **non-empty** period through the screens as the Billing person (user-T given BILLING_FINANCE by the Owner). Data: three issued invoices (CAD 1,000, CAD 500, USD 400), a CAD 300 cash payment, trust Yes, a CAD 200 deposit (API fixtures, plus the client row and payment settings by SQL, as the builder's check; the invoice and trust screens are other rows).
**24/24 on 854fe38c7 (twice) and 24/24 on 8341072f5.**
* **W1 clause 1:** Money view › Send statement. In each block (INVOICES CAD, INVOICES USD, TRUST CAD) the running balances on screen match the API's, line by line (CAD 1,000.00 → 1,500.00 → 1,200.00). Each is the line before plus the line's amount, and each closing equals the ledger. Two currencies are never added. Axe: 0 serious.
* **W2:** Send statement says "Statement sent to <client>", emailed with the PDF attached.
* **W3 clause 2:** Money › Exports for today, started from the screen: READY with 7 files. Invoices, Payments, Trust ledger and Refunds were downloaded with the screen's own buttons. CAD: invoices − payments into operating = 1,200.00 = the statement's closing − opening. USD: 400.00 = 400.00. Trust ledger: deposit 200.00 = the TRUST change. The screen's row counts (3, 2, 1, "No records in this period") equal the files. One `money_export.created` audit line underneath.
* **W4 wrong input:** To before From gives "The last day is before the first day." on the form, and no export starts (no audit line). With no file ticked: "Choose at least one file.", and nothing starts.
* **W5 walls:** a Case Officer at `/money/exports` by URL is refused in words, and Exports is not in their menu. A person from another firm (sample-solo) at this export's address sees "Export not found" and no file.
* **W6:** reloading the export's address shows the same READY export. 400/1024/1440 px: no sideways page scroll. Exports axe: 0 serious. No page error.

Screenshots (git-ignored, P-188 clean-up rule): the walk writes them to the folder given as its third argument; this round's are in the session scratchpad only.

## Bugs
0 Blocker · 0 Critical · 0 Major · **1 Minor (new QA-813, UX)**:
* **QA-813 · UX · Minor:** at 400 px the Send statement panel cuts off the running balance, the column the statement exists for ("CAD 1,00…"). It can only be read by scrolling inside the table, while the Entry column breaks inside words ("Invo/ice INV-/000/1"). The same screen shows dates two ways: "1 Dec 2026" in the panel, "Dec 1, 2026" in the trust ledger behind it (`trust/party.tsx` uses en-CA short dates). Does not hold R1.111.

## Coverage
c8 was not run this round (one capability, cloud copy). The two clauses' rules each have a failing case in the suites: S1, S3 (FO-7r1) and E1 (FO-7r3).

## Could not test
* Headed walk: no display in the cloud copy. Headless only, at three widths.
* The gate A recorded walk (walks.yml) needs `j_111.ts`, which is not on main.
* The read-only walk on the shared demo (:4400) is not reachable from a cloud copy.
* Real email delivery: the copy's email port is local.

## Questions for the Lead
1. **Who lands `j_111.ts`, and when?** It is the one missing part of R1.111. qa's walk (`tests/qa/qa_r111_walk.ts`) covers what j_111 would record, including the non-empty-period sums, and could seed it.

## Suggestions
* *Needed for the proof · Capability:* land `j_111` (Completes: R1.111). It should export a non-empty period, as W3 does, not only an empty one, and end at the next capability's first step (gate A).
* *Later · Capability:* QA-813 (narrow-width statement table, one date format).

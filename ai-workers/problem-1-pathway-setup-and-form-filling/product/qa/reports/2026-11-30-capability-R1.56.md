# qa capability R1.56: client invoices, tax by province, government-fee line (30 Nov 2026)

Cloud qa lane, Opus 5.5 medium, for the current tech lead. Main tested: **d9a950621** (the merge of #4372, main's head at 14:5x IST). GitHub's runners, live AI off, US$0, no Stripe call. Sample data; tax readings Unconfirmed: no counsel.

## Verdict: **Works**
j_56 **17/17 on main's head d9a950621**: walks run [46381719067](https://github.com/expat-ready/xpatready/actions/runs/46381719067) (the walk on merge, ENF-733), job 141722308610. Every part R1.56 counts on is merged: FO-7a, FO-7b parts 1a/1b, FO-7g parts 1, 1w, 3, FO-7w1 (#3654, #3737), FO-7q, FO-7s1 part 1 (#3305).

Each clause in the Done when, and the steps that score it:
1. "An invoice from a signed retainer adds the client's province's tax from a cited table": W1 (draft from the signed retainer carries its 1,500.00 fee row), W2 (cited CRA table: canada.ca URL, quote, read date on every row; a rate in the request refused 422), W3 (Bill-to Nova Scotia → 14 % HST, source PARTY_PROVINCE, P-797; a bad code refused 422), W4 (a fee line with no rate takes the default; a line's own rate refused). **Confirmed.**
2. "the government fee is its own untaxed line": W5 (GOVERNMENT_FEE at 0 tax; asking to tax it refused in words, 422, nothing saved). **Confirmed.**
3. "totals in integer cents": W6 (tax 42000, total 357500 = the sum of lines; the columns are integers), W7 (issued INV-0001, tax frozen by the database, PDF opens). **Confirmed.**
Roles: W8 (no session 401; another firm 404 on the invoice and on its client's tax default). By screens: W9 (Money › Invoices lists INV-0001; its page, opened from the list, shows Totals › Tax CAD 420.00 and each line's tax with its rate, and "Government fees are never taxed").

## Gate A: where the walk ends
The tech lead's ruling (Lead 2, P-294, 30 Nov) moves the card payment link (FO-7c, FO-7s2) to R1.57, whose first step it is. The walk now ends on the issued invoice's page, which is where R1.57 starts. What R1.57 needs from R1.56 is an issued invoice with a frozen total, and W7 and W9 prove it. The card link itself is scored by j_57 (draft #3692).

## How we got here (today)
* Re-walk on main beba25aa4: walks [46347268908](https://github.com/expat-ready/xpatready/actions/runs/46347268908): 17/18. W1 now passes (FO-7w1); the only FAIL was the card-link step.
* Journey PR #4372 (merged by Lead 4 at 08:26Z, d9a950621):
  * removes the card-link step and records it against R1.57 in the header;
  * **W4 made able to fail again**: since FO-7w1, W1's draft already holds a `FEE:150000` row, and the old `startsWith` check matched that row instead of the line W4 adds; W4 now checks the added (last) line;
  * stale "part missing" labels tidied.
  * Its own walk: [46347746542](https://github.com/expat-ready/xpatready/actions/runs/46347746542) PASS. One fresh Opus reviewer round: Approve, no Blocker or Major; two wording Minors fixed.

## Bugs
* **QA-800** (new, Bug · Major, runtime / case side): `check_csd6_reads_keep.ts` DW6 fails every Monday 00:00 to 09:17 UTC (fake clock started at the real time, advanced exactly 14 days, lands before that week's 09:17 UTC cron). It took #4372 out of the queue (batch #4378, run 46350895510, shard 9), and it fails every merge batch that runs shard 9 in that window. Major, not Minor, because it blocks the whole product queue for about 9 h each week.
* Nothing new on R1.56 itself.

## Not tested here
* Headed and headless re-walks at 400/1024 px, keyboard and 200 % zoom for the invoice screens: not done in this round (the walk is at 1440 px). FO-7s1's own checks cover the screens; a short explore of R1.56's screens at 400/1024 px is a *Later* suggestion.
* Coverage (c8): not run (a capability round; the row's verdict rests on its journey).

## Questions for the Lead
* None blocking. Who fixes QA-800 before next Monday (runtime lane, case side)? Recommendation: pin `FakeClock` to a fixed instant in DW6. It is one line.

## Suggestions
* *Later · Capability:* assert in j_56 that W1's retainer line is re-rated to 14 % when the Bill-to becomes NS. Today W6 and W9 cover it only through the totals.
* *Needed for the proof · Scaffolding:* the queue-gate needs a `Reviewer: Approve <sha>` comment, not just the label. qa's own journey PRs should post that line with the reviewer round. Noting it for the skill.

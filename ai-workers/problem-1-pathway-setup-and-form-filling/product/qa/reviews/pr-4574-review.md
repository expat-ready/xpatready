# PR #4574 (qa after-merge, lane B: #3860 and #3840): reviews
Committed on branch `review/4574`, cut from the PR's head, per A552 (Lead 16, 2 Dec): the review lives off the verdict PR so its reviewed head does not move. The same verdicts are also posted as PR comments (issuecomment-7321128819, issuecomment-7324721984).

Reviewer: a fresh Opus reviewer that did not write the PR (P-303). Records only (report, `qa/CAPABILITIES.md` R1.95 note, `qa/BUGS.md` QA-814, one qa check under `studio/tests/qa/`); no app code, so no breaker.

## Round 1, whole head 73c7b4bd1: Approve, with four Minors
* Two probe labels claimed more than they test (the non-Latin key label; the 403 "plain words" not checked).
* The report said 409 for a duplicate label; the service answers 422.
* The report claimed DB-exact storage that the probe did not show.

## Round 2, diff 73c7b4bd1..90dad092f: Approve 90dad092f1ab7d9e4d84597276873874691340ba
All four Minors fixed in text: labels say what the probe checks, 422 not 409, the DB read named as one manual psql read.

## Round 3, diff 90dad092f..5e6ba1316: Request changes 5e6ba1316
* Important: QA-814 claimed "a firm created in the app is seeded by `onFirmCreated`" and "as the demo reset does". The code does not bear this out: FO-1a's `onFirmCreated` (`api/src/front-office/firm-seed.ts:151`) runs only from the seed command and tests (`case-clients/prospect-won.ts:7`, "no general dispatcher"); booking (`sales/arrival-port.ts:138`), assignment, import and the person port seed on first use; the manual leads path (`sales/arrival.ts:73`) does not; the demo reset does not seed (`arrival-port.ts:133`; FO-1a migration line 4).
* Minor: the report's Question 2 carried the same premise.
* Fine: the row's 7 columns, QA-814 unique, no personal names; the probe's 401 check unchanged (only the optional `detail` dropped, for CodeQL).

## Round 4, diff 5e6ba1316..67591f29e: Approve
* QA-814 reworded to the code, each claim cited; proposed Major, "read from the code, not yet run", for the tech lead (Lead 16 re-ruled it Major, 2 Dec 02:2x IST).
* Report verdict counts, note and Question 2 consistent with the row.
* Nit (not blocking): report line 85 says "(see the test-copy note)"; the note at line 81 is now titled "Unseeded front office (QA-814 …)".

Reviewer: Approve 67591f29e0c14a18c3843805dc12d17607eafb55

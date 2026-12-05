# Section C refresh: ready for the first real firm (qa, 5 Dec 2026)

For the founder. Asked by your decision 5 Dec ~13:3x IST, "qa refresh, then I date mine (Recommended)". Read on main f73840e38 against `qa/CAPABILITIES.md` (Release 1: 82 Works, 15 Partial, 13 Not built of 110), merged PRs, today's AWS proofs and the repository's GitHub settings. Records only; no app code; live AI off; US$0. The full table, with evidence for each item, is `MVP-CHECKLIST.md` section C.

## Where the 33 items stand
* **Done: 4.** Our staff's separate sign-in with their access logged (C4), jobs that never run twice (C14), logs and alarms (C16), consent before every message (C27).
* **In progress: 20.** Most are product rows that are Partial in qa's list (firm walls, two-step sign-in, secrets, virus scan, hosting in Canada, data export, keep periods, audit archive) or cloud steps waiting on one AWS run.
* **Not started: 9.** Five are yours to book (below). The other four need a row from the Lead: the ASVS self-check (C6), a load test (C15), a cost sheet with a budget alarm (C22), and the statement of what data leaves Canada (C26).

## What changed since the old table (statuses were from ~16 Nov)
* Moved to **Done**: C4, C14, C16, C27 (their rows are Works in qa's list).
* Moved to **In progress**: from Not started C2, C8, C9, C10, C12, C13, C18, C20, C21, C28, C32, C33; from "Decided, not built" C1, C24, C29, C30. Already In progress and still so: C3, C7, C11, C19 (C19 was "Decided, not built").
* Close to done: **C30** (audit archive). Today's AWS proof refused all three delete or change attempts, and the job that writes into the archive merged today (#5054). qa only has to re-score R1.97.
* Watch: **C8**. 20 open library alerts (1 critical, 8 high), all in the app. The critical one is a development tool. Three of the highs are in running code (engine.io, ws, react-router). A bump PR is open (#5134).
* Still public: **C11**. The repository is public. It must turn private before any real firm's data goes in.

## Your bookings (only you can do these; you set the dates)
| # | Booking | What it needs from you | Best time |
|---|---|---|---|
| C5 | Outside security test | Pick a testing firm, agree the scope (the web app, sign-in, the walls between firms, file upload, our console) and approve the budget | After the firm walls (C1, C2), two-step sign-in (C3) and the virus scan (C10) are closed, on staging |
| C17 | On-call people | Name who answers an alarm, first and backup, their hours and how they are reached | Now: the alarms already exist (C16) |
| C23 | Counsel read | Engage a Canadian lawyer for the retainer, trust handling, terms, privacy policy, data agreement, data-location statement and the College's rules | Once the Lead has drafted the data-location statement (C26) |
| C25 | Privacy officer | Name one accountable person (you, at first, is fine) and a contact address for the privacy policy | Now |
| C31 | Trust-account review | Book an accountant who knows regulated trust accounts to read the trust ledger and the monthly trust check | After the monthly trust check (#4888) merges |

Your part in other items: approve the production deploy (C12, C20), run the one AWS step for secrets (C9) and the cloud restore drill (C13) with the desk, approve the switch to private (C11), name a support person and inbox (C19), confirm the outside accounts (SES production access, Google, Stripe test key, BoldSign sandbox: C21), set the budget amount (C22), approve the first-firm scope page (C33).

## Next by others
* **qa:** re-score R1.97 now that #5054 has merged (closes C30 if it passes).
* **runtime lane:** CS-W2 to CS-W4 (C1, C2), PF-4br and the real-pool lines (C3), the GuardDuty tag reader #5053 (C10), the cloud restore drill (C13), a rehearsed roll-back (C20).
* **the Lead:** rows for C6, C15, C22 and C26; SEC-1 (C8); a reply on #5094 (C2); confirm the GitHub "no bypass" setting (C7), which qa could not read from this session.

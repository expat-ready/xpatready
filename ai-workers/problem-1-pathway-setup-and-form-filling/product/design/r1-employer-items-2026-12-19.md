# The employer and LMIA items of Release 1 (R1.98): sized and sorted, 19 Dec 2026

Written by Lead 21, 19 Dec 06:49 IST, for row R1.98-REOPEN. Status of each item: `qa/lmia-verify-2026-12-16.md`, with its file list compared again on main 24a94e2083 (still 21 missing, 2 partly built). **Sizes are the rows' own estimates in lane-days (one lane, one day); rows marked L count as 2, M as 1.5, S as 1.** They are estimates, not measured.

## The answer
* **Work left: about 39 lane-days:** 30 for the 23 items and 9 for the 7 base rows they stand on (screens and designs that were outside the 23).
* **The longest chain is 11.5 lane-days** (CS-98d, CS-98e, CS-98s2, CS-98s3a, CS-98s3b, AG17-6, AG17-12), then about 2 days of testing. More lanes cannot shorten it.
* **All of it, with 4 lanes from Mon 21 Dec: Sun 3 Jan at the earliest. Date to plan on: Mon 11 Jan 2027.** The extra 8 days cover review rounds, the one-at-a-time database changes, and the holiday fortnight.
* **Film 2's part only** (CS-98d, CS-98e, rest of CS-98s1, CS-98s2): a chain of about 5.5 to 6.5 lane-days, then the GJ7 walk. With a start on Sun 20 or Mon 21 Dec it is ready to test about Sun 27 Dec. That fits Film 2's planned Mon 4 Jan, and makes Tue 29 Dec tight.

## The 23 items
| Item | What | Lane-days | Waits on | Bucket | Why |
|---|---|---|---|---|---|
| CS-98d | Submit, decision, withdraw, validity, re-apply | 2 | nothing | Must | Film 2 and GJ7 |
| CS-98e | Positions linked to workers; create the work permit case | 2 | CS-98d | Must | Film 2 and GJ7 |
| AG17-1 | Tables for changes after approval | 1 | nothing | Must | base of the next three |
| AG17-2a | Record a change request after approval | 1.5 | AG17-1, CS-98d, CS-98e | Must | permission rules on two cases |
| AG17-2b | Apply an approved change | 1.5 | AG17-2a | Must | second half of 2a |
| AG17-4 | After approval tab on screen | 1.5 | AG17-C, AG17-2b, CS-98s2 | Must | the screen for 2a and 2b |
| AG17-5 | Filing summary PDF | 1 | nothing | Must | used at every filing |
| AG17-6 | Inspection pack | 1.5 | CS-98d, CS-98e, CS-98s3b, AG17-2b | Must | what an employer hands an inspector |
| AG17-9 | Request outstanding items | 1 | CS-98s3a | Must | daily work with the employer |
| AG17-12 | The file's actions on screen | 1.5 | AG17-C, AG17-5, -6, -9 | Must | the buttons for the rows above |
| CP9-4 | The employer's portal pages | 1.5 | CP9-C | Must | the employer's own view |
| CP9-5 | Staff panel for portal access | 1 | CP9-C, CS-98s2 | Must | without it nobody can be invited on screen |
| AG17-3 | Saved filters on the LMIA board | 1 | CS-98s1, AG17-2a | Should | the plain board works without them |
| AG17-7 | Import candidates from a CSV file | 1 | nothing | Should | candidates can be typed in |
| AG17-8 | Advertising cost as a client cost | 1 | AG17-1 | Should | can be added by hand; money code |
| AG17-10 | Quick LMIA check on a prospect | 1.5 | AG17-C, founder question 2 | Should | a sales aid |
| AG17-11 | Corporate dashboard | 1.5 | CS-98d, CS-98e, AG17-3 | Should | reporting only |
| AG17-PACK | Content read only through named slots | 1 | nothing | Should (17 Dec) | sorted under P-1076 |
| AG17-QNR | Two employer questionnaires | 1.5 | AG17-1, CS-98s3a | Should (17 Dec) | sorted under P-1076 |
| AG17-RETAINER | Warning when no signed retainer | 1.5 | AG17-1, AG17-QNR, CS-98s3b | Should (17 Dec) | sorted under P-1076 |
| AG17-LINK | Link badge on the worker's case | 1 | CS-98e, CS-98s2 | Should (17 Dec) | sorted under P-1076 |
| CP9-6 | Proof that a worker sees only their own case | 0.5 | CS-98e | Must (partly built) | the rule is built; its last test is missing |
| AG17-PLAN | Corporate pause per firm | 1.5 | CS-98d, CS-98s2 | Should (17 Dec; partly built) | the plan limit is built |

## The 7 base rows
| Row | What | Lane-days |
|---|---|---|
| CS-98s1 (rest) | LMIA board, set-up warnings | 1 |
| CS-98s2 | Decision, positions and workers screens | 1.5 |
| CS-98s3a | Onboarding items | 1.5 |
| CS-98s3b | Readiness and sign-off | 1.5 |
| CS-98s3c | Their screens | 1.5 |
| AG17-C | Design of the after-approval screens | 1 |
| CP9-C | Design of the portal screens | 1 |

## What the founder decides
P-992 (10 Dec) says all the LMIA rows stay Must. So the five rows marked plain "Should" above are **my recommendation, not a ruling**: AG17-3, AG17-7, AG17-8, AG17-10 and AG17-11 (6 lane-days) move to after Release 1's date, kept and not dropped. It frees lanes but does not shorten the longest chain. AG17-4 and AG17-12 then ship without those three buttons and filters.

## Order
1. **Sun 20 or Mon 21 Dec, nothing to wait for:** CS-98d (brief `night/briefs/2026-12-19-2.md`), rest of CS-98s1, AG17-1, AG17-C with CP9-C.
2. **Then:** CS-98e, AG17-PACK, AG17-5, CP9-4.
3. **Then:** CS-98s2, CS-98s3a, AG17-2a. After them the rest, in the order of "Waits on".
Database changes (AG17-1, AG17-QNR, AG17-RETAINER, CS-98s3b) go one at a time.

## With retail first (P-1121, added 07:17 IST)
Two or three corporate lanes until about 29 Dec, then four: the last item lands about Sun 3 Jan, so **the plan stays Mon 11 Jan 2027**. A date to promise needs more than two days behind that: **Sat 16 Jan**.

# Journey test (reviewer): LANE-D-BULK-MINOR, PR #7449 at 4a98239d1d51551631983e870eac3833e4197af7

Copy: `isolated.sh rvw_laned 4446` (PLATFORM_IDENTITY=local, PLATFORM_SYSTEM_IDENTITY=local, AI off), started and stopped by the reviewer, never :4400. Browser: Playwright Chromium (the project's `launch-options.cjs`), browser zone **Asia/Kolkata** and locale en-US, so any date written in the browser's zone or locale would show. The walk script lived in the reviewer's scratchpad, not in the repo. Screenshots are git-ignored and stayed in the scratchpad.

## Journeys
1. **Owner, main path:** "When did my team last sign in?" Team at 1440 and 1024 px. Expected: words in the firm's zone, the zone named once. **Held:** "16 Dec 2026, 12:35", "Never", "Times in Toronto time."; axe 0; no sideways scroll; Tab reaches the table.
2. **Owner, alternate:** "When does my invitation run out?" Team › Invited, then open the invitation. **Failed:** the table reads "19 Dec 2026, 12:35" but the panel reads "Sent 12/16/2026, 11:05:26 PM · works until 12/19/2026, 11:05:26 PM" (`person-panel.tsx:134`). One person, one page, two forms and two clock times. This is review finding 1.
3. **Owner:** "Who accepted the terms, and when?" Settings › Terms. **Held:** "16 Dec 2026, 12:34" per row and "Times in Toronto time." under the list; axe 0.
4. **Case officer, wrong role:** `GET /api/platform/staff` answers 403, as before the change. **Held.**
5. **Officer and Owner, Home:** "What needs me today?" **Held for the empty state:** "Nothing needs you right now." with no caption. I could not see the caption with items (the Sample firm has none).
6. **Platform Owner, cancel a scheduled banner:** publish one 4 days ahead, End it, open History (1440 and 1024). **Held:** "Cancelled before it started: firms never saw it. Was to start 20 Dec, 17:35 UTC" (and the browser's local time); Ended reads "Cancelled by Platform Owner (Sample), 16 Dec, 17:35 UTC"; axe 0; no sideways scroll.
7. **Platform Owner, a banner that ran:** publish one starting in 5 s, End it 7 s later. **Held:** its window "16 Dec, 17:35 UTC → 16 Dec, 17:35 UTC", not called cancelled.
8. **Data underneath:** both answers carry `zone: "America/Toronto"` (keys `staff, seats, zone`; acceptances 6 rows); the invitation was made once (201). **Held.**

## Break it (short)
* The ms boundary of the banner rule: `<=` against the server's `>` (review Nit 3). Cannot be reached by hand.
* A firm in `Etc/UTC` would read "UTC time" (review Nit 2). Seen in code only.
* No page errors or console errors on any page walked.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J3, J6, J7 done unaided |
| Next step obvious | 1 | no new step; History says firms never saw it |
| Plain words | ½ | J2: the panel's "12/19/2026, 11:05:26 PM" beside "19 Dec 2026, 12:35" |
| Feedback and state | 1 | empty Terms list has no zone line; cancelled rows marked |
| Correct data | ½ | J2: the same expiry shows two clock times on one page |
| Error recovery | ½ | the 403 is held at the API; reload and two-tab not re-walked (unchanged code) |
| Accessibility and screen sizes | 1 | axe 0 on Team (1440, 1024), Terms, History (1440, 1024); no sideways scroll; keyboard reaches the table |
| Speed | ½ | not timed against STANDARDS §9 budgets; no visible waits |
| Visual quality | 1 | captions in muted small text, matching the Tasks card |
| Trust and sources | 1 | the zone is named; Sample labels kept |

**8/10: pass, no criterion at 0.** To raise it: fix J2 (finding 1), which lifts plain words and correct data to 1 each.

## Not tested
The open-cases import Preview by hand (covered by the contract and `check_bulk_minor_d_dates.ts` QA-1251) · Home's caption with items · a real screen reader · an intended user's unaided walk (D17 and D20 stay with the founder).

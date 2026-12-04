# Journey test (reviewer): FO-12b + FO-12c, R1.36 (simple automation and message many with consent), 4 Dec 2026

Head `ed59961d3e94fe10090c73ef7a0e616b383dc38a`. The change is API only and has no screen, so the journeys were walked through the services: both checks plus a throwaway probe on a scratch database. No browser was used, no server was started, and nothing ran on :4400. The probe's numbers are in `review.md`.

## Journeys (persona · goal · result)
1. Case Manager (Message many). "Send our November news to my October leads." Preview, then Send, then results. **Held**: the preview line reads "Will send to N, skipped M: no consent …", only consented people get it, skips are named with a reason, and each person has a timeline line.
2. Same, but they double-click Send. **Failed**: two sends were made, and at a firm limit of 2 per week the person got the same message twice (review finding 4).
3. Two staff send at the same moment, with the limit at 1 per week. **Failed**: the person got 2 (finding 3).
4. A firm whose 5,000 leads mostly have no marketing consent sends. **Failed**: a 500 after a 5 s transaction timeout, and nothing was recorded (finding 5).
5. A trial firm previews. **Held**: 403 with the words "not available during the trial".
6. Owner (Automatic messages) turns the going-cold follow-up on. **Held** on clean data: runs start once per mark. **Failed** when one lead has `müller@…` or `x@localhost`: no run starts for anyone in the firm (finding 1).
7. A host marks No-show, then the lead is closed "Not interested". **Failed**: the marketing follow-up still went out (finding 2).
8. Case Officer: Add to follow-up on a prospect. **Held** (409 in words for already in it, switched off, closed, or no email). With a non-ASCII email: 500 (finding 1).
9. Wrong role or wrong firm: another firm's send, lead or prospect gives 404, and a bad uuid gives 404. **Held**. Read-only holds neither key (checked through the guard metadata, not over HTTP).
10. Recovery: a batch run again sends nothing more (**held**). A failed event in the poller is lost for good (finding 6, from reading the code).

## Data underneath
Each recipient row is written once, `UNIQUE (firm, send, person)`. Counts match the outbox. Audit lines exist for send, skip, cancel and complete. The firm wall policy and trigger are on both new tables. FO-12b's run ends and skips are not on the lead's timeline (finding 7).

## Score (0, ½ or 1; N/A where no screen exists)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Journeys 1, 5, 8 and 9 hold. Journeys 4, 6 and 7 fail |
| Next step obvious | N/A | no screen |
| Plain words | 1 | every refusal is in words (TRIAL, PREVIEW_AGAIN, NOT_OPEN, NO_USABLE_CHANNEL) |
| Feedback and state | 1 | preview line, 202 with batches, results totals and per-person state |
| Correct data | ½ | the limit is broken under concurrency and by a double send. A closed lead's person is still messaged |
| Error recovery | ½ | batch repeat holds. The scan is blocked, Add to follow-up gives a 500, and a failed poller event is lost |
| Accessibility and screen sizes | N/A | no screen |
| Speed | ½ | 2,000 sent in 20 background batches. A 5,000-person send with many skipped times out |
| Visual quality | N/A | no screen |
| Trust and sources | 1 | wordings labelled Sample. Timings key and quiet switch marked Unconfirmed |

**5 of 7 applicable = 7.1 of 10. Fail (below 8).** Fixes ranked by value: findings 3 and 4 (correct data), 1 and 6 (recovery), 5 (speed), 2 and 7.

## Not tested
A browser, screens, axe and screen widths (there is no screen). A real pg-boss with 2 tasks: the race was reproduced by calling two batches at the same time directly. A real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).

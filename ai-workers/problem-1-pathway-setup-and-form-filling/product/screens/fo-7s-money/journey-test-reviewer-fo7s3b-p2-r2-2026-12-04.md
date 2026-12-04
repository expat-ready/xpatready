# Journey test (reviewer, round 2): FO-7s3b part 2, the To move page (R1.58, `/money/to-move`)

Reviewer role, 4 Dec 2026. Commit `6a47354e7921c1bd2be075c555b4eb6426a1df43` on `claude/runtime-fo7s3b-tomove`.
* **Copy:** isolated copy rv7s3b on :4765, never :4400.
* **Settings:** `AI_LIVE=off`, `PLATFORM_IDENTITY=local`, the Sample firm and Sample figures only. US$0.
* **Round 1:** 8/10 on b4da769 (`journey-test-reviewer-fo7s3b-p2-2026-12-04.md`).

## Journeys
The round-1 journeys: main path, alternate (two currencies), empty, error, the cheque question, wrong role, recovery, and across the boundary. Round 2 adds five:
* **Evening in Toronto:** the default date is the person's day (T9).
* **A reversal's question:** it gets a neutral heading (T10).
* **One entry listed both ways:** one tick sends one batch (T12).
* **A line that left and came back:** it is not ticked (T13).
* **A line part-moved elsewhere:** the page refuses in words, with no override (T14).

## How it was walked
* **The builder's check:** `check_fo7s3b_tomove_browser.ts` gave **30/30**, exit 0, on :4765.
* **Not walked:** no visible-browser walk by a person in this sandbox, and no scratch probe this round.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Main path, two currencies, Undo, and the cheque question with "Move anyway" (T3-T6) |
| Next step obvious | ½ | A line no longer says whose money it is ("— INV-…, Client …" waits for the list read, Lead question 2) |
| Plain words | ½ | The database's refusal words show cents (round-1 P2, Lead question 4); the "tick again" words (review Nit N1) |
| Feedback and state | 1 | Each batch is named; focus goes to the refusal or the question (m6); "N lines ticked" |
| Correct data | 1 | The person's day is the default (T9); only ticked lines are sent, at the listed amount (T12, T13) |
| Error recovery | 1 | A changed line is refused in words (T14); a stale question sends only lines still listed; already undone shows Undone |
| Accessibility and screen sizes | 1 | axe 0 serious; the keyboard path (K); no long-name overflow (names removed) |
| Speed | 1 | One list read per view; no detail reads (T2) |
| Visual quality | 1 | The check's widths pass; layout unchanged apart from the shorter lines |
| Trust and sources | 1 | Server figures only; the question headed from the server's own words |

**9/10, a pass with no 0.**
What would raise the score: the names on the list (Lead question 2), and the server's refusal words in money terms (Lead question 4).

Could not test: a real screen reader, or an intended user's unaided walk.

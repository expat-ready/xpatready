# MINOR-BATCH-S3: journey test, reviewer role, 13 Dec 2026

* Commit: 5c04b3e0c806f2c11e0faddfb9802881d401063f.
* Copy: isolated rv3 on :4443 (configured checkpoint, live AI off, US$0).
* Walks: Playwright through `acceptance/lib/browser.ts` walker, headless. I did not use a visible pane, so this is a scripted walk read like a person.

## Journeys
1. **Main (case officer):** on a study-then-work route case, open Start next stage, read what comes along, type "Study permit valid until", read the Deadline, start.
2. **Alternate (case officer):** type a date that is past, one on a weekend, and one out of range.
3. **Data underneath (case officer):** the client's UCI is known, then the stage is started. What does the ended stage record?
4. **Add a form (case officer):** on a Visitor visa case with two people, pick each form that fills and read "N of M". Then make a copy and compare the count it writes.
5. **How each form is filed:** read the added form's line.
6. **Opened at the later stage:** the current stage's panel shows the UCI.
7. **Keyboard:** open the dialog with Enter, close it with Escape, and see where focus goes.
8. **Sizes:** 1440, 1024 and 400 px.

## What held
* Journey 4: the panel count equals the copy's written count for IMM 0008 (43), IMM 1295 (50) and IMM 5707 (26), for both people.
* Journey 5: the line reads "Added by the case officer on 13 Dec 2026, as PDF upload (chosen when it was added). Not part of the combination."
* Journey 6: the panel reads "12345678 · the client's answer now".
* No sideways scroll at any width.
* LCP was 284 to 608 ms on every page.

## Findings (numbers as in review.md)
* **Important 1:** the dialog says "1 form: IMM 5710; 4 more if the answers call for them". The new stage then lists IMM 5476 and IMM 5710.
* **Important 2:** the UCI is pre-filled from the client's answer. After the start, the ended stage records it "entered by the case officer".
* **Important 3:** the deadlines read in journey 2 are wrong:

  | Typed | Dialog reads | Problem |
  |---|---|---|
  | 2026-11-01 | "by 1 Nov 2026" | No Missed, though the date is past |
  | 2027-05-30 | "by 30 May 2027" | No "Sun" and no "(weekend)" |
  | 1800-01-01 | "by 1 Jan 1800" | Shown as a deadline, but the server refuses it on start |

* **Pre-existing:**
  * On first load at 400 px, CLS is 0.183, so `JOURNEY_STRICT=1` fails.
  * After Escape, focus lands on the page body.
  * Two 403 console errors on each case page load.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Every journey ends; the stage starts; forms are added |
| Next step obvious | 1 | The dialog lists what comes along and has one primary button |
| Plain words | ½ | The forms count and the "pre-filled only from it" line are untrue (Important 1 and 2) |
| Feedback and state | ½ | No Missed, weekday or mark on the typed deadline (Important 3) |
| Correct data | ½ | The ended stage's UCI provenance is wrong (Important 2) |
| Error recovery | ½ | 1800 is shown as fine and refused only on start |
| Accessibility and screen sizes | ½ | No sideways scroll; CLS at 400 px and focus after Escape (pre-existing) |
| Speed | 1 | LCP of 608 ms or less |
| Visual quality | 1 | Screenshot at 1024 px: clean layout |
| Trust and sources | 1 | Sample pill on the deadline, and the provenance line on the UCI |

**Total: 7.5/10, so it fails** (the pass line is 8, with no criterion at 0). Fixes that would raise the score, most valuable first:
1. Important 2: correct data and plain words.
2. Important 1: plain words.
3. Important 3: feedback, and error recovery.

## Could not test
* A real screen reader.
* An intended user's unaided walk: D17 and D20 stay with the founder.
* axe on the representative review page.
* Two tabs starting the same stage. The stale-version guard is unchanged by this diff.

## Round 2 re-score (head 077946cfc, scripted browser lines of `check_minor_batch_s3.ts` on rv3 :4443, 22/22)
* Journeys 1-3 again:
  * The dialog now says "2 forms: IMM 5476, IMM 5710; 3 more …", which is what the new stage lists.
  * The UCI field opens empty.
  * Each typed date reads as the case will show it: "Mon 31 May 2027", "Sun 1 Nov 2026 (weekend) Missed", "Sun 30 May 2027 (weekend)", and for 1800 "Can't set from the date typed below: … between 1950 and 2100".
* Representative review page: "Ticked, but 0 of 3 …" and "Round 1, sent back · Round 2, under review".
* Score changes:
  * Plain words, feedback and state, correct data, and error recovery each rise to 1.
  * Accessibility and screen sizes stays ½ (pre-existing CLS at 400 px and focus after Escape).
* **Total: 9.5/10, a pass.** No criterion is at 0.

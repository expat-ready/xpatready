# Journey test (reviewer, round 2): FO-7s3b part 1b, Pay from trust on an issued invoice (R1.58)

Reviewer role, 2 Dec 2026. Commit `a973549bb552401b5907ea223ef3e45009f546bc` on `claude/laughing-fermat-hydim0`.
* **Copy:** isolated copy rv7s3b on :4763, never :4400 or :4754.
* **Settings:** AI_LIVE=off, PLATFORM_IDENTITY=local, the Sample firm and Sample figures only. US$0.
* **Round 1:** 7/10 on 40784b0fe (`journey-test-reviewer-fo7s3b-p1b-2026-12-02.md`).

## Journeys
The eight from round 1 (main path, alternate, empty, error, asks, wrong role, recovery, across the boundary). Two are added:
* **9. Changed mind.** A confirm is lost, then the person types a bigger amount. Expected: asked again (breaker m1).
* **10. Long name.** A 100-letter payer name with no space at 375 px. Expected: it wraps (breaker m2).

## How it was walked
* **The builder's check:** `check_fo7s3b_pay_browser.ts` gave **35/35, three runs in a row**. Its lines:
  * P1-P8 and K: journeys 1-4, 6 (button side), 8, plus keyboard, axe and widths;
  * P9: the invoice's own case;
  * P10: both asks together;
  * P11: the lost answer;
  * P12: journey 9;
  * P13: journey 10.
* **A scratch probe** (Playwright, headless): **14/14**. It covered focus on repeated refusals, repeated unknown outcomes and repeated asks, "Change the amount", Escape with a question open, reopening the panel, and the request bodies after an amount change.
* **Screenshots:** I looked at the refused state at 1440 px and the panel at 375 px.
* **Not walked:** no visible-browser walk by a person in this sandbox.

## What held
* **Asks:** the repeat of uncleared money asks twice and then pays once (P10). The loop from round 1 is gone.
* **Lost answer:** it reads "No answer yet / We could not confirm whether this was paid from trust…", never "Nothing was paid", and the database holds the withdrawal (P11).
* **Invoice's own case:** the case invoice offers only that case's CAD 300.00. The invoice with no case offers only the CAD 500.00 held before a case (P9).
* **Changed amount:** after an amount change, no earlier answer is sent (probe G). The cheque is asked about again (P12).
* **Focus:** it lands on the question or the refusal every time, including the same one twice. It goes to the amount box after "Change the amount", and back to the button after Escape.
* **Long name and layout:** the long name wraps. No sideways scroll, axe 0 serious, no page errors.

## Findings
* **Nit:** the PR body's first line is out of date (review N3). This is not a user-facing finding.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-10 complete; both asks together pay once (P10) |
| Next step obvious | 1 | Prefilled amount, one primary, one confirm per ask |
| Plain words | 1 | "Not paid from trust" / "No answer yet" / "A cheque has not cleared yet", with the API's words |
| Feedback and state | 1 | Refused, unknown, ask and busy states drawn; success toast with both figures |
| Correct data | 1 | One withdrawal under a race (P2); ledger matches (P3); nothing written before a confirm (P5, P6, P10, P12) |
| Error recovery | 1 | Unknown outcome says check and re-reads (P11); "Change the amount" returns to the box |
| Accessibility and screen sizes | 1 | Keyboard, focus managed in every state (probe A-F), axe 0 serious, 375/1024/1440 px, long name wraps |
| Speed | 1 | Answers well under 1 s on Sample data |
| Visual quality | ½ | Team panel and controls. In the refused state the box still shows the refused 1000.00 under "Up to CAD 130.00" with no field error (screenshot `build/fo7s3b-p1b-refused-1440.png`). Clear enough, but the person must change the amount unprompted. Code outside this diff, so not a review finding |
| Trust and sources | 1 | The figure names the payer and the case; "Unconfirmed: no counsel" shown; the unknown outcome is no longer stated as certain |
| **Total** | **9.5/10** | |

**Verdict: pass (8 or more, no criterion at 0).**

## Fix that would raise it
After a NOT_AVAILABLE refusal, offer or prefill the new limit in the amount box. This is outside this diff, so it is for a later row if the Lead wants it.

## What I could not test
A real screen reader, an intended user's unaided walk (D17 and D20 stay with the founder), and 200 % zoom by hand (the breaker covered 200 % in Playwright).

# AS-2c journey test (reviewer role), 2026-12-05

Head reviewed: `169ec64e8d482000c6087a8395d65742c694268d`.

Setup:
* An isolated copy `as2crev` on port :4436, built from this head with `PLATFORM_IDENTITY=local`. Never :4400.
* Live AI off. Cost US$0.

This row has **no screen**. "Share with client" is an API route; the Share dialog is AS-2cs. So each journey was walked as the route a person's click will call: j_107 W5, plus calls by hand. The browser steps, axe and the screen widths wait for AS-2cs.

**Score: 8/10, a pass** (8 or more, no criterion at 0).

## Journeys
| # | Who | Goal | Steps | Expected | Result |
|---|---|---|---|---|---|
| 1 | The firm's Owner (the consultant) | "Give this prospect a copy of their result" | Add a lead, Engage, enter answers, run a stream, Mark reviewed, Share | 201. A PDF naming the verdict, each rule with its source, the disclaimer and the footer | Held for all 5 streams × 2 profiles (j_107 W5, 23/23) |
| 2 | Owner | Share a lead's result before Engage | Share without Engage | 409 "Engage first", nothing stored | Held (check DW1) |
| 3 | Owner | Share before review | Share an unreviewed run | 409 "Review first". Allowed once the setting is off | Held (DW2) |
| 4 | Case Officer (wrong role) | Share | Call the route | 403 | Held (DW3) |
| 5 | Another firm's Owner | Share firm A's run by URL | Call the route | 404, nothing stored | Held (DW8) |
| 6 | Owner, double click | Share twice at once | Two concurrent calls | One copy, or two clearly separate copies | Two 201s and two copies, each with its own audit line. Nothing sent. Minor |
| 7 | Owner | Send extra data | Body `{"note":"x"}` | 422 in words | Held: "note: This field is not allowed here. Nothing was saved." |
| 8 | Client (reads the PDF) | Understand the outcome and its sources | Read the copy | Plain words, readable sources | Mostly held. Section names show "?" in place of "·" and "–". Long URLs are cut mid-word |
| 9 | Owner, a client created on the case side (no prospect) | Share | Call the route | 201 | Not walked. By reading the code it returns 409 "Engage first" (review finding 1) |

## Data underneath
* After each share there is one `fo_assessment_share` row, the file exists under `assessment/<run>/`, and the sha256 on the row matches the file.
* There is one `assessment.shared` audit line per row, with no note, no reason and no fact.
* `msg_outbox` did not change.
* I parsed all 10 PDFs by script and every byte offset was exact.

## Findings
These are the same findings as in `review.md`; none is new here.
* **Major** (review finding 1): a case-side client is refused.
* **Major** (review finding 2): the first-10 slice can hide the rule a run failed. Latent today.
* **Minor** (review finding 3): the "?" characters and the cut URLs in the text PDF.
* **Minor**: a double click makes two copies. Left as a question for AS-2cs.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W5 shared 10 of 10 copies |
| Next step obvious | ½ | The refusals tell the person what to do ("Engage the lead first", "Review first"), but a case-side client gets the wrong instruction |
| Plain words | 1 | Outcome words, "Not met", "Not answered yet", and the 409 and 422 texts |
| Feedback and state | 1 | 201 returns the key, hash and outcome shown; a refusal stores nothing |
| Correct data | ½ | The overridden outcome and note are right and nothing leaks, but the failed rule can be hidden past 10 rules |
| Error recovery | 1 | A failed PDF falls back to the Word file; a body field gets 422; an erased run gets 409 |
| Accessibility and screen sizes | ½ | No screen to test. The PDF is text but has no tags. Left to AS-2cs |
| Speed | 1 | 10 shares inside a 33 s journey run, each well under 1 s |
| Visual quality | ½ | A plain Helvetica text PDF with "?" in place of some characters and cut URLs |
| Trust and sources | 1 | Each rule has its URL and read date or "Sample"; disclaimer and provenance footer present; no AI |

Total: 8/10.

## Fixes that would raise the low scores, most valuable first
1. Accept a client with no prospect (raises "next step obvious" and "correct data").
2. Put the failed and unanswered rules first, before the 10-line limit.
3. Use WinAnsi encoding in the text PDF.
4. Walk the copy at AS-2cs with axe and a person.

## What I could not test
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* The Gotenberg PDF path.
* A case-side client, walked live.

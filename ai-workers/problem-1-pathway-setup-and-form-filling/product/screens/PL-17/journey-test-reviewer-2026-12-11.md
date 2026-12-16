# PL-17 journey test, reviewer, 11 Dec 2026 (round 1)

Head `0c0db6b725a5c89ce5da9ee27738f38f1f797a59`. Copy: isolated :4430 (finished story; never :4400). Family case
`9a74eedb…`; client user-P (Client A), officer user-O. Headless Chromium (`acceptance/lib/launch-options.cjs`) with
axe-core WCAG 2.2 A/AA; the scripts are in the reviewer's scratchpad. Live AI off, US$0.

## Journeys (client unless named)
1. **Main path, phone (375 px):** open the questionnaire, open part 3, use the keyboard only to reach Save and continue, press Enter.
2. **Long section:** Client A's "Personal details" now reads "(1 of 6)" to "(6 of 6)", at most 5 boxes each.
3. **A relative:** "Priya Raman's mother" is one part with 7 boxes.
4. **A repeating list:** "Brothers and sisters" (the last part) and a person's "Personal details" entries part (None apply set).
5. **Recovery:** reload on `?part=40` keeps the part.
6. **Last part:** Save and continue on Part 95 of 95 goes to the overview (every part done).
7. **Answer that changes what applies:** Client A's marital status Married → Common-law (made through the API as the client), parts compared, then set back to Married.
8. **Wrong role:** the officer opens the client page and gets the "This is the Client questionnaire" hand-off notice. The Agent view shows no "(n of m)" parts.
9. **Screen sizes:** part 3 at 1024 and 1440 px.

## What held
* 95 parts. Every part that is not a list or a relative has ≤ 5 boxes, and each relative is one part. 467 questions and
  312 answers, the same as the builder's before-and-after count. Each part's missing list equals its required, shown,
  unanswered questions (script over all 95 parts). No label repeats inside a part.
* axe clean on the overview and on parts 3, 9, 24, 33 and 35 at 375 px, and on part 3 at 1024 and 1440 px. No sideways scroll at any width.
* Keyboard: Tab reaches Save and continue and Enter moves on. Reload keeps the part. The last part's Save and continue opens the overview.
* Timing: a part opens in about 0.4 s. The overview reached network-idle in 2.2 s on a cold load (LCP and CLS not measured).
* J7 set back: after Married was restored, the 95 parts and their sizes matched the first read exactly.

## Findings (all in `review.md`)
* **J7, Important (review I1):** after one answer that makes a form apply, Client A's part "Your parent 1 (mother or father)"
  and Arjun Nair's part "Military service" (1 box) disappear. Their questions move into other parts, and the total goes
  from 95 to 96. Before PL-17, sections were only ever added.
* **J4, Nit (review N1):** a person's own list part is titled just "Personal details", right after "Personal details (6 of 6)".
  The page under it says only "Entries". A client cannot tell from the title that it asks about previous countries of residence.
* Pre-existing, not counted: `GET /api/demo/status` returns 403 for user-P and user-O on every page (5 to 12 console
  errors in a walk). It comes from the demo frame, not from this diff.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J6: every part opens, saves and moves on; the overview is reached |
| Next step obvious | 1 | One primary button, Save and continue; the last part goes to the overview |
| Plain words | ½ | N1: a list part titled "Personal details" with "Entries"; two neighbouring parts can carry the same title |
| Feedback and state | ½ | I1: after an answer, parts disappear and "Part n of N" moves for the parts after them |
| Correct data | 1 | The same 467 questions and 312 answers; J7 set back to identical parts |
| Error recovery | 1 | Reload keeps the part; Back and Save and continue work; the officer gets a clear hand-off |
| Accessibility and screen sizes | 1 | axe clean at 375, 1024 and 1440 px; keyboard path; no sideways scroll |
| Speed | ½ | A part opens in 0.4 s; the cold overview took 2.2 s to network-idle; not run under `JOURNEY_STRICT=1` |
| Visual quality | 1 | Screenshots at 375 px (part 3, 33, 35) are clean, with one heading and one primary button |
| Trust and sources | 1 | No AI on this screen; "Confirmed" and "Why we ask" are unchanged |

**8.5 / 10, pass (8 or more and no 0).** To raise it: fix I1 (feedback and state), give list parts a title that names
the list (plain words), and run the walk under `JOURNEY_STRICT=1` (speed).

## Not tested
A real screen reader. 200 % zoom (375 px stands in for it). An intended user's unaided walk (D17 and D20 stay with the
founder). Two tabs saving one part. The `JOURNEY_STRICT=1` LCP and CLS gate.

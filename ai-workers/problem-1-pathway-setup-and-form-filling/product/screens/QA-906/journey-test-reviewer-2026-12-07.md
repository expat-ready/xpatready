# QA-906 journey test (reviewer), 7 Dec 2026, head f61d40870a

Isolated copy rv906 on :4540 (never :4400), headless Chromium, the Sample firm's Owner (user-R), Client A (Sample). Live AI off, US$0.

## Journeys
1. **Main path** (case officer: "score Client A's Express Entry answers"): Assess → FSW → age 29, marital status (list in words), CLB 9 ×4 → Run.
   qa's walk: 13/13. The age lines earn 110 (CRS) and 12 (FSW), and the total reads "234 so far" / "36 so far".
2. **Error, letters as age:** the number box keeps "abc" out. The sheet stays open and nothing is stored (fo_assessment 1 → 1).
3. **Error, out of range:** 130 and 29.5 → "Enter a whole number from 0 to 120, or leave it empty." at the field, focused, aria-invalid=true, nothing sent.
4. **Error, server refusal** (PUT rewritten to "single"): the words are at the marital status field, focus moves there, nothing is run or stored, and axe finds 0 on the dialog (1440 and 1024 px).
5. **Recovery, answers stored before the change** (age "abc", marital "single"): the card names both as missing, **but the sheet says "Answered."**
   and the age box is empty (review item 1).
6. **Data underneath:** fo_assessment_fact holds 29 (number) and "never_married". A PUT of "29" (text), true, 121 or "refugee" (spouse status) → 400; 29 → 200.
7. **Break it:** 99 as a CLB reading → 200 (stored, untyped; pre-existing). Person "abc" plus a case copy → the case copy is scored (review item 5).

## Score (QUALITY.md journey score)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journey 1, walk 13/13 |
| Next step obvious | 1 | the missing-answer link opens the sheet on the field (A2) |
| Plain words | 1 | errors in words, codes shown as "Never married" |
| Feedback and state | ½ | "Answered." on an answer the score treats as missing (journey 5) |
| Correct data | ½ | wrong kinds refused; second marital code list against the library's (review item 2) |
| Error recovery | 1 | journeys 3-4: field error, focus, nothing stored or run |
| Accessibility and screen sizes | ½ | axe 0, no sideways scroll at 1024/1440; selects lack aria-invalid; 400 px and 200 % zoom not walked |
| Speed | 1 | PUT 25-62 ms |
| Visual quality | 1 | screenshot r-400-1024: team look, error under its field |
| Trust and sources | 1 | Sample pill on wording, sources fold-out with page/quote/date (A1) |
| **Total** | **8.5 / 10** | pass (8+, no 0) |

Fixes that raise the low ones, most valuable first: flag stored answers that cannot be read (feedback); one marital code list (data); aria-invalid on selects.
Not tested: a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder), 400 px and 200 % zoom.
Screenshots (reviewer's copy, git-ignored): /tmp/claude-0/s/496127694391/scratchpad/shots/.

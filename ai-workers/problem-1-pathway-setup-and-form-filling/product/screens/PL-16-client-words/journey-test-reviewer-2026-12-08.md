# Journey test: PL-16 CLIENT-WORDS, reviewer role, 8 Dec 2026

Head `e91b06dff27c67c19b57ce122f3342fa79f7a6a0`, isolated copy :4461 (`xr_studio_pl16`), live AI off, US$0.
Walked in headless Chromium through Playwright (the project's `chromiumOptions()`). I acted as Client A (user-P) and
used only what is on the page. Scripts and screenshots are in the session scratchpad (not committed).

## Journeys
1. **Main path:** Client A opens the Visitor visa case's questionnaire, part 7 "Personal details", reads the questions as
   "you", opens "Why we ask", picks Brazil for both country of birth and citizenship, and saves. Expected: saved as the
   names. Result: both are stored as `"Brazil"` (current rows in `client_canonical_answer`), and the summary keeps the
   other gaps as "leave it for now". Held.
2. **Keyboard:** focus "Why we ask", then Enter opens it ("Form IMM 5257 asks for it." plus the form's own words). Typing
   "Ind" on the focused select chooses India. Held.
3. **Answering for someone else:** the spouse's and child's parts read "they" with matching verbs. This failed in object
   position: "custody arrangement for they", "held by they", "contact they later" (review I1).
4. **Meaning check:** the client's words beside the form's own words on every question. 4 drafted wordings change the
   answer (review I2–I5).
5. **Staff side:** the Agent view on the same cases keeps the official words (0 mismatches), with no "Why we ask" fold-out.
   Held.
6. **Sizes:** 1440, 1024, 1024 at 200 % and 400 px: 0 axe violations, 0 px sideways scroll. No console or page errors.
7. **Break it:** the API stores "Atlantis", HTML and whitespace for a country (pre-existing, review P1). The "(as saved)"
   option was not reached on a clean value (review N1).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | picked and saved, stored as names |
| Next step obvious | 1 | Save and continue; the summary says what is left |
| Plain words | ½ | "you" questions of 20 words or fewer; "for they", "by they" on others' parts (I1) |
| Feedback and state | 1 | the save summary; "Your other answers are saved" |
| Correct data | ½ | the values are right; 4 client wordings change the official answer (I2–I5) |
| Error recovery | 1 | gaps are kept as "leave it for now", input kept |
| Accessibility and screen sizes | 1 | axe 0 and no sideways scroll at 4 sizes; keyboard opens "Why we ask" and picks |
| Speed | 1 | the part and the save under 1 s on the copy |
| Visual quality | 1 | the fold-out sits under the note, muted, link-coloured summary |
| Trust and sources | 1 | the form's own words one tap away; the lists are cited to IMM 5257 (09-2023) with its sha256 |

**8/10, no 0: pass.** To raise it: fix I1 (plain words), then I2–I5 (correct data).
Not tested: a real screen reader; an intended client's own walk (D17/D20 stay with the founder).

# Journey test: PL-16-RELAND (client words, country pick lists), reviewer, fresh, head 1f60321689

Isolated copy `rv2_pl16` on :4447 (screens range; never :4400), configured checkpoint loaded by `tests/check_pl16_client_words.ts` (58/58), live AI off, US$0. Stopped afterwards. Walked headless with Playwright (no visible browser pane in this cloud session); script in the reviewer's scratchpad, not committed.

## Journeys
1. **Main (Client A, principal, Visitor visa `pl16-vv.single`):** open the questionnaire, reach Personal details (part 7), pick India for citizenship, Kenya for birth, India for the passport's issuer, Save and continue, reload. Expected: India / Kenya / IND kept, shown by name.
2. **Alternate:** the same at 1440, 1024 and 400 px.
3. **Empty/off-list:** a citizenship saved before the list ("Atlantis") shows "Atlantis (not on the list)".
4. **Error/race:** two saves with the same `expectedId` (Pakistan, Kenya).
5. **Wrong role:** Client B reads and writes Client A's case by URL.
6. **Recovery:** reload after save; "Why we ask" opened with the keyboard (Enter on its summary).
7. **Across the boundary:** the Agent view (case officer) of the same case.

## What held
* J1/J2: after reload, citizenship `India` (shown "India"), birth `Kenya`, passport `IND` at all three widths. Database: one live row per fact (`client_canonical_answer`, superseded rows kept as history).
* J3: "Atlantis (not on the list)" was the selected option before the pick.
* J4: one 200, one 409 "Someone changed this answer after you opened it; the newer answer is shown" with the current value.
* J5: Client B gets 404 "No such case." on GET and PUT.
* J6: "Why we ask" opens by keyboard: "Form IMM 5257 asks for it. | The form's own words: …".
* J7: Agent view shows India / Kenya / IND under IRCC's labels, no `official` field (staff words unchanged).
* Scan of the client view: 393 questions, all with `official`, none over 20 words; criminal history reads "Have you ever committed, been arrested for, …" (principal) and "Have they …" (spouse, child).
* axe WCAG 2.2 A/AA: 0 serious or critical at 1440, 1024, 400. Sideways scroll 0. No console or page errors.
* Timings: part load 715–768 ms; save 52–67 ms.

## Findings
* **Important (helper, not the screen):** the shared Sample helper `m3.sample()` now answers a one-entry country list with an answer that is not on it. Review I1 covers it (`review-reland-2.md`). The client screen itself showed no fault.
* Not checked: 200 % zoom, a real screen reader, a visible-browser walk by a person (D17/D20 stay with the founder).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1: India picked, saved, read back after reload |
| Next step obvious | ½ | "Save and continue" kept the part open (other required answers empty); I did not read the summary it showed |
| Plain words | 1 | questions to "you"/"they", ≤ 20 words (scan), "Why we ask" |
| Feedback and state | 1 | off-list answer named; 409 says what changed |
| Correct data | 1 | one live row per fact, Agent view agrees |
| Error recovery | 1 | reload keeps answers; race recovers with the newer value |
| Accessibility and screen sizes | 1 | axe 0 at three widths, no sideways scroll, keyboard opens "Why we ask" |
| Speed | 1 | < 0.8 s load, < 0.1 s save |
| Visual quality | 1 | screenshot at 400 px: team look, labels and pick list clear |
| Trust and sources | ½ | the form's own words are shown; the drafted wordings are Sample but the client page does not say so (stays with PL-16c, as answered on #5900) |

**9/10, no 0: pass.** To raise it: show the "Check these answers" summary on a partial save in a scripted step; mark drafted wordings once PL-16c lands.

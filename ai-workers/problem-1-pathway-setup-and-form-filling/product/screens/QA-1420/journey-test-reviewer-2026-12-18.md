# QA-1420 journey test (reviewer role, fresh reviewer), 18 Dec 2026

Head `3c58b1b0dc68d194d0c907142466b574243fd6d6`. An isolated copy `fresh_qa1420` on :4435 (PLATFORM_IDENTITY=local), stopped afterwards. Persona: a staff member (the Sample owner; fresh case officers in the scripted check).

## Journeys
1. **Main.** "I want a new password." Sign in (password and code), then My account › Profile › Change password. Enter the current and new password, then Save. The result is "Your password was changed…", the form closes and this session stays signed in.
2. **Error: empty.** Save with nothing typed. "Enter your current password." and "Enter a new password." appear on their fields, and focus goes to the first.
3. **Error: wrong current password.** "That isn't your current password." appears on the field, which is cleared and focused. One refused line is written and nothing else changes.
4. **Error: the rule.** A short new password gets the rule's words on the New password field before anything is sent.
5. **Recovery.** A double-click on Save gives one change and one line. After a reload, this device is still signed in.
6. **Alternate: Cancel.** The form closes, nothing is sent, and focus returns.
7. **Error: unknown outcome (scripted, 390 px).** "Not confirmed", the form closed and nothing typed kept. Sign in again opens the sign-in card.
8. **Next screen.** The new password passes the sign-in password step, and a wrong one is refused (scripted).
9. **Too many tries.** The sixth try in 15 minutes gets 429 "Too many tries. Wait 15 minutes and try again." (API check).

## What I saw (my walk, 1440 px, keyboard for the form)
- The Profile rows are Name, Email, Roles, Licence, **Password**, Two-step sign-in, Passkeys. Under Password: "Change the password you sign in with." and a Change password button.
- Enter opens the form. Focus is on Current password (`autocomplete=current-password`).
- The Tab order is: Show password › New password › Show password › Save new password › Cancel › (next row). It is logical.
- The rule comes first, bold "Your new password:", and again as the hint under New password. The same words appear twice on screen (screenshot `shots/3-wrong.png`), which is B5, kept with a reason.
- Wrong current password: 110 ms; the field has a red border and the message under it; axe 0.
- Success: 120 ms; the message is in the live region; focus is on Change password.
- Data: one `platform.staff.password_change_refused` line and one `platform.staff.password_changed` line (via local). One `password-changed` revocation 1 ms before this session's sign-in time. No secret on any line.
- No page or console error.
- Worth knowing: in this product, a new sign-in already ends the person's earlier session ("another-device"), so my second browser had been signed out before the change. The API check proves the change's own ending of an older session.

## Automated (the builder's checks, run by me)
- API check: 38/0.
- Browser check: 22/22, twice. axe 0 (serious or critical) at 1440 with the form and an error, at 1440 after the change, at 390 with an error, and at 390 "Not confirmed". No sideways scroll at 390. Show is 36 px tall.
- Not run with `JOURNEY_STRICT=1` LCP/CLS timing: the check has no LCP budget step.

## Break it (15 min, reading the code with what I ran)
- Wrong role or another person: no target in the body, and the guard's bearer is the only source.
- Parallel wrong tries: synchronous `take`, so at most 5.
- A race with a sign-in elsewhere: row lock (API check B1).
- A long password or a space at either end: refused before Cognito.
- Findings: Nit 1 and Nit 2 in `fresh-review.md` (Minor).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Changed; the new password passes sign-in |
| Next step obvious | 1 | The rule first; Save and Cancel; Sign in again on the unknown outcome |
| Plain words | 1 | Every refusal in plain words, with no codes shown |
| Feedback and state | 1 | Live region; field errors; "Not confirmed" warning |
| Correct data | 1 | One line and one revocation; rollback on refusal |
| Error recovery | 1 | Field cleared and focused; reload keeps the session; double-click is safe |
| Accessibility and screen sizes | 1 | axe 0 at 1440 and 390; keyboard path; 36 px toggles |
| Speed | 1 | 110 to 120 ms |
| Visual quality | ½ | Team look; the rule's 25 words twice within one block (`3-wrong.png`) |
| Trust and sources | 1 | Sample banner; no AI on this row |

**9.5 / 10: pass** (8 or more, no 0). To raise visual quality: show the rule once, either as the paragraph or as the hint, not both (Lead's choice; B5).

## Could not test
- A real screen reader.
- A live Cognito pool.
- An intended user's unaided walk (D17 and D20 stay with the founder).
- 1024 px at 200 % zoom by hand.

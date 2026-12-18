# Journey test: UI-8b panels (reviewer, 18 Dec 2026)

Commit 86a262c9bf4f5926af835c0186671b80b023c891, isolated copy at :4461 (`rev_ui8b`), the Owner of the sample firm (Sample data).
This was a scripted headless walk (Playwright). I used only what a person sees: labels, buttons, Tab and Enter. I then ran the builder's `check_ui8b_panels_browser.ts`: 67/67 (axe at 1440 and 390 px, no sideways scroll).

## Journeys
1. **J1 Add a lead, keyboard, 1024 px (main path and errors)**
   * Open: focus is on First name.
   * Save with nothing typed: focus goes to the summary, which lists "Enter a first name." / "Add an email or a phone number." / "Pick a source.".
   * Tab, then Enter: focus is on First name. Typing removes that line. Save again: focus goes back to the summary.
   * Filling the rest and saving gives exactly one person row in the database, and the page moves to the lead. No console error.
2. **J2 Add a lead, same email as J1 (alternate: a known person)**
   * The 409 box "This person may already be on file" appears, with focus on it. No problem summary appears. This held.
3. **J3 Business address at 512 px (200 % zoom of 1024), server 422 (error)**
   * Three blank required fields and postal code "12345". Focus goes to the summary.
   * The summary reads "This is required." ×3 and "This is not in the expected format.", and no line names its field (review finding 1).
   * Saving again moves focus to the summary again. No sideways scroll.
4. **J4 Invite people (error: flagged rows)**
   * Rows: 1 already on the staff, 2 the same email as row 1, 3 a new email with no seat left. Focus goes to the summary, which has 3 lines and the form's sentence.
   * Row 2's summary line says "…also on an earlier row of this form…", but its field says "This email is already on another row." (review finding 2).
5. **J5 Change plan, declined card (error; stubbed 402 in the builder's check)**
   * Focus goes to the summary, which says nothing was changed and offers "Update card or pay". At 1440 and 390 px.

Not walked: wrong role by URL (the panels and server rules are unchanged by this PR), two tabs saving the same record, a hostile file (no upload here).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 saves one lead. Each panel's refusal can be recovered from. |
| Next step obvious | ½ | J3: the summary does not say which field to fix. |
| Plain words | ½ | "This is required." alone, three times (BIC-13). |
| Feedback and state | 1 | Focus goes to the summary on every refusal, and lines clear as fields are fixed. |
| Correct data | 1 | J1: one row in the database. Invite rows map to the right person. |
| Error recovery | ½ | J4: the summary and field words differ for a duplicate row. |
| Accessibility and screen sizes | ½ | axe is clean at 1440 and 390, with no sideways scroll at 390 or 512. The three identical link texts fail link purpose. |
| Speed | 1 | No wait over 1 s outside the server round trips. |
| Visual quality | 1 | Matches the mockup's shape: groups, a 16/600 legend, the danger summary, Cancel left. |
| Trust and sources | ½ | Sample data is marked. The address words are the server's own, not the panel's. |

**Score: 7/10. Fail** (below 8; no criterion at 0).
Fixes, most valuable first:
1. Give each address field its own words, used on the field and in the summary.
2. Use one source of words for the invite field and its summary line.

Could not test: a real screen reader, an intended user's unaided walk (D17 and D20 stay with the founder), and a real Stripe decline.

## Round 2 (18 Dec 2026, commit 6627a28c11, isolated copy :4462 `rev2_ui8b`)
I re-walked only the two journeys this diff touches, using the builder's check (73/73, exit 0), which now runs exactly these cases at 1440 and 390 px.
* **J3 Business address:** street number and city left blank, postal code "12345".
  * The summary reads "Enter the street number." / "Enter the city." / "Postal code is not in the expected format.".
  * Each line names its field, matches that field's note and focuses the field. axe finds nothing serious or critical.
* **J4 Invite people:** row 1 is already on the staff and row 2 has the same email.
  * Row 2's summary line and its field both say "This email is also on an earlier row of this form, which counts for this person, so this row was not sent."

| Criterion | Score | Change |
|---|---|---|
| Next step obvious | 1 | J3 names each field |
| Plain words | ½ | Postal code says the value is wrong but does not show "A1A 1A1" (review Nit 5) |
| Error recovery | 1 | J4 summary and field agree |
| Accessibility and screen sizes | 1 | No more identical link texts |
| Trust and sources | 1 | The address words are now the panel's own |
| Others | unchanged | Task completed 1, Feedback and state 1, Correct data 1, Speed 1, Visual quality 1 |

**Score: 9.5/10. Pass.**

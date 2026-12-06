# Journey test (reviewer role): FO-4c, the Corporate sales screens, 6 Dec 2026

Head `8fb1a69c9cc759a16c4c7ad1d9347d684cbd01fe`. Copy: isolated `rev_fo4c` on :4546 (`PLATFORM_IDENTITY=local`, never :4400), stopped afterwards. Persona: the firm's Owner, working sales. Sample rows only; live AI off; US$0. Walked in Chrome (Playwright, the same browser as `launch-options.cjs`) using only what a person sees (labels, roles, keys), at 1440, 1024 and 1024 at 200 % (512 CSS px). Then I read the database.

## Journeys
| # | Goal (in the person's words) | Result |
|---|---|---|
| J1 main | "An employer wrote in: start a Corporate prospect for them." Lead › Engage › Corporate › name › Engage as Corporate | Held. The prospect opens, the toast says "Prospect P-… started in Engaged.", and the enquirer is the Primary contact (j_98 W1, C1, my walk) |
| J2 alternate | "That company is already ours: add this enquirer to it." Same name in another case (`walk co …` vs `Walk Co …`) | Held. The match box takes focus, Tab reaches Use this company, the database has one company and the enquirer is added as Other |
| J3 empty | "I forgot the name." Engage as Corporate with the name empty (click, then Enter) | Held. "Enter the company's name." shows at the field and no prospect is made. Focus does not move to the field (review Nit 2) |
| J4 contacts | "Add their HR and billing people." Add contact by keyboard, first with no role | Held. "Choose a role." shows and focus goes to Role. Adding with a role puts the new contact in the list with its pill |
| J5 duplicate person | "Add someone who is already on file." | Held. KNOWN_PERSON shows Use this person and Add as new, and nothing is saved before the choice (C4, my walk) |
| J6 board | "Show me the employers." Pipeline › Corporate, reload, List | Held. `?type=CORPORATE` survives a reload, the cards show company names, and the Individual board does not list them |
| J7 recovery | "Save my Corporate filter as a view and come back to it." | **Failed.** Saving or applying the view drops `type=CORPORATE` and lands on the Individual board with "That saved view is not available" (review Important 1) |
| J8 wrong type | "An individual's page should not show company contacts." | Held (C3 fail case) |
| J9 boundary | "Won: make them a client." Convert, then FO-8 | Held (j_98 W4 and W5: COMPANY client with the contact by id) |
| J10 back | "Back to the employers." Back from a Corporate prospect | Opens the Individual board (review Nit 3) |

## Automated replay
* j_98: 9/9.
* `check_fo4c_corporate_browser.ts`: 16/16. axe WCAG 2.2 AA is clean on both panels, there is no sideways scroll at 375 px, and no page errors.
* My walk scripts (in the scratchpad) found no sideways scroll at 1024 or at 512 CSS px.
* The only console errors are the browser's own "Failed to load resource: 409" on the expected match answers. Every 409 flow in the app does the same, so this is not new here.

## Data underneath
* Each Engage makes exactly one CORPORATE prospect whose subject is the company.
* A pick makes no second company.
* The enquirer's role is PRIMARY when the company has none, otherwise OTHER.
* Contacts read back with exactly the role chosen.
* Authorisation is enforced on the server: the routes carry `agent/prospect:show` and `:edit`, and Add contact is hidden without `edit`.

## Break it (short)
* Double Enter or double click is blocked by the lock and the sending ref.
* The name is capped at 200 characters.
* Accented names keep their marks in matching.
* Editing the name after a match clears the match.
* Not tried: two tabs on the same company. The server locks the company row (`service.ts` `for update`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2, J4, J6, J9 |
| Next step obvious | 1 | One filled button per panel, and the match box says what to choose |
| Plain words | 1 | The addendum's words, word for word, and role pills in plain words |
| Feedback and state | 1 | Toasts, the disabled button with its reason, and the match box |
| Correct data | 1 | Database reads above |
| Error recovery | ½ | J7: a saved view loses the pipeline. J3: focus is not moved |
| Accessibility and screen sizes | 1 | axe clean, keyboard path, no sideways scroll at 375, 512 and 1024 |
| Speed | ½ | No wait over 1 s seen, but LCP and CLS were not measured under `JOURNEY_STRICT=1` |
| Visual quality | 1 | Team components, and calm at 1440, 1024 and 200 % |
| Trust and sources | 1 | No AI. The match says why ("Same name") and hides what the person may not see |

**9/10, pass (8 or more, no 0).** To raise it: fix J7 (keep `type` in saved-view addresses on the Board), move focus to the invalid Company name field, and run the replay with `JOURNEY_STRICT=1`.

Not tested: a real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).

## Round 2 (head 8bf9b3d12, diff since 8fb1a69c9 only)
Isolated copy `rev2_fo4c` on :4552 (`PLATFORM_IDENTITY=local`), started and stopped twice, live AI off, US$0. Replays: `check_fo4c_corporate_browser.ts` 24/24 and `j_98.ts` 9/9 on the first copy; a reviewer spot-check script (scratch, not committed) 9/9 on the second.

| # | Round 1 | Round 2 |
|---|---|---|
| J3 empty | Focus stayed on the button | Held. Focus lands in Company name (C1 fail now asserts it) |
| J7 recovery | Failed: a saved view dropped `type=CORPORATE` | Held. Saving and applying on the Corporate board keep `type=CORPORATE` and the company; the Individual board does not list the view (C5b) |
| J10 back | Opened the Individual board | Held. Back opens `?type=CORPORATE`, also after a cold reload on the prospect page (spot check) |
| Break M1 | Focus lost after Add contact closed | Held after save, Cancel (C4) and Escape (spot check) |
| Break m3, m6, m8 | Fragment wording; New company out of view, 5 matches dropped silently; 969 px sideways scroll | Held (spot check): "Enter the company's name, with at least one letter or number."; with 25 same-name companies at 1024x768, New company is in view, the "first 20" line shows, axe clean; a 200-character unbroken name gives no sideways scroll at 1440 |

Score changes: Error recovery ½ → 1. Speed stays ½ (no `JOURNEY_STRICT=1` LCP/CLS run). **9.5/10, pass (8 or more, no 0).**
Not tested: a real screen reader, an intended user's unaided walk (D17 and D20 stay with the founder).

# Journey test (reviewer), PF-26s part 2: export a client's personal data from the client record (R1.34)

Head `0b101a941d5655ae2cf938c26a6ffaa5d7b86d90`. Isolated copy pf26srv :4571 (never :4400), live AI off, US$0, stopped after.
I wrote the journeys from `concept-addendum.md` §2-§5 and shape.md "Journey j_34". I walked them with j_34 (its real routes, no stubs, screenshots taken)
and with my own Playwright probe, then read the database. A visible browser is not available in this cloud container.

## Journeys
1. **Main.** The Owner (Representative (Sample)) signs in on the staff card and opens Clients › the client › More › Export personal data. Blank Why → "This is required.", nothing stored. A Persian Why → "Preparing export…" → "Download (expires Dec 12, 2026, …)" → `person-data-2026-12-05.json`. **Held.**
2. **Data underneath.** The file has six module parts. The client record is in case-side's `clients`, and the identity, lead, prospects and issued invoice are there; another person's lead made the same minute is not. The row keeps the Owner and the Why byte for byte. The audit lines are requested and downloaded by the Owner and ready by `system:person-export`. **Held.**
3. **Across the boundary.** The Activity log screen shows the lines with the Owner's name. Back on the client record, the ready line remains, and the lead carries the same More. **Held.**
4. **Wrong role (screen).** The Billing person opens the same client record: the full page, with no More and no line (screenshot). The Case Officer: no More, `exports/allowed` 403. **Held.**
5. **Wrong role (API).** Billing gets 403 in words on allowed, request, list and download, and nothing is stored. A second key holder gets 404 on the Owner's download. **Held.**
6. **Keyboard only.** 8 Tabs reach More; Enter, ArrowDown and Enter open the dialog; Esc returns focus to More. **Held.**
7. **Screen sizes.** At 400, 1024 and 1440 px there is no sideways scroll, and axe-core (WCAG 2.2 A/AA) finds 0 serious with the line showing. At 400 px More wraps under the name. **Held.**
8. **Empty (company client).** No `fo_person_id`, so there is no menu. I read this in the code (`export-menu.tsx:30`) but could not walk it, because the seed has no company client.

## Break it (short; qa's walk covered the API probes: double request, 301-character Why, unknown person)
* Reload the record mid-export, or come back later: the line shows the latest state (W6). No page errors in any run.
* Minor test findings only: see review-part2.md Nits 1-2 (the Clients-list fallback in j_34, and fail paths that do not wait for the page).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journey 1, real file |
| Next step obvious | 1 | More in the header; the line under it carries Download |
| Plain words | 1 | the dialog's words are reused; the 403 key name shows only in the API (qa's "Later") |
| Feedback and state | 1 | Preparing → Download, `role=status` |
| Correct data | 1 | journey 2, checked in SQL |
| Error recovery | 1 | blank Why kept the dialog open with the error on the field; the ready line is back after navigation |
| Accessibility and screen sizes | 1 | journeys 6-7 |
| Speed | 1 | ready within one poll; More shows on load |
| Visual quality | ½ | the Download link is indented by the link button's padding against the header text (screenshots 1440 and 400); the component is unchanged from #5039 |
| Trust and sources | 1 | who and why logged and shown on the Activity log; no AI |

**9.5/10, pass** (8 or more, no 0). To raise visual quality, align the line's Download link with the header text (the link button's left padding), a small change.

Not tested: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a company client in the browser.

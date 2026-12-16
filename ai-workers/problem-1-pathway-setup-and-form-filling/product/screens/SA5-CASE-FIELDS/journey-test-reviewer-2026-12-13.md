# Journey test: SA5-CASE-FIELDS (reviewer, 13 Dec 2026)

Commit `57e28ae8833c921d8fe5c4897b836b2c88b74875`. Isolated copy `rv_sa5` on :4795 (`AI_LIVE=off PLATFORM_IDENTITY=local`), stopped after the run. Configured checkpoint loaded, giving one real case: C-2026-00001 (Sample firm). Cost US$0.

## Journeys (persona · goal · result)
1. **Owner (main path).** "Check what our documents-needed email says to a client." My account → Templates shows "Lead messages" and "Case messages" ("Documents needed · Library · Client · ExpatReady's wording"). Open it: the preview shows the Sample case, "As of 13 December 2026" (the date in words), two documents on two lines, and the line "Sent from a case, the subject ends with ' – C-2026-00042'". **Held.**
2. **Owner (alternate path, real case).** Type "00001" in "Preview with a real case" and pick "Priya Raman (C-2026-00001)". The preview fills with the case's own values and the case-number line says C-2026-00001. **Held.**
3. **Empty.** That case has no line requested yet: "[missing: Outstanding documents]", plus the notice "A message with a missing value is not sent". **Held.** Whether this is the intended meaning is a review Question.
4. **Data underneath.** I set 2 lines to requested and 1 to sent back in the database. The preview then lists exactly those 3, each with the person's name (the family case). **Held.**
5. **Error.** In the editor, type `{{ lead_first_name }}` into the case message and Publish: refused, with the field named ("… is not a field of this message"). Nothing is stored. **Held.**
6. **Wrong role or firm.** A firm-B user (`user-S`) gets an empty list from `records/cases`, and preview with the firm-A case is 404. No token gets 401. A bad case id gets 404. A `caseId` on a lead message gets 422 "Pick a lead." **Held.**
7. **Keyboard only.** Tab to "Preview with a real case", type, Tab to the result, Enter: the real case is shown. **Held** (50 Tabs from the top of the page, through the left menu).
8. **Screen boundary.** The case-number line tells staff what the send adds. No case sender passes the number yet, so the send side of this hand-over is not live (review Question).

## Automated replay
* My Playwright script (headless) covered journeys 1, 2, 5 and 7. axe (WCAG 2.2 A/AA) found **no violation** at 1440, 1024 and 400 px, with **no sideways scroll**. The only console errors were the two expected 422 responses from journey 5. Screenshots are in the scratchpad (not committed).
* `check_pf19s_templates_browser.ts` on the same copy: 30/30, so the lead journeys are unchanged.
* `JOURNEY_STRICT=1` (LCP and CLS) was not run. Timings: the list was visible in 610 ms, and preview averaged 82 ms over 5 calls.

## Break-it pass
* A long subject cut down to fit with the number (in the unit test). A subject that already has the number is not given it twice. A `caseNumber` that is not a case number is refused. **No new defect.**
* A case from another firm, by id: 404. A lead id on a case message: 422 on its field. **No new defect.**
* Two tabs saving: unchanged (the publish rule is PF-19s's, covered by its T4).

## Findings
* Minor: the case number wraps in the middle at 1024 px (review Nit 2).
* Pre-existing: the configured sample's client first name holds the full name ("Dear Priya Raman", review Pre-existing 4).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 and 2 |
| Next step obvious | 1 | Group headings, "Preview with a real case" |
| Plain words | 1 | "Sent from a case, the subject ends with …" |
| Feedback and state | 1 | Missing value marked; publish refusal names the field |
| Correct data | 1 | Journey 4 matches the database's open lines |
| Error recovery | 1 | Journey 5; "Use the Sample case" goes back |
| Accessibility and screen sizes | 1 | axe clean at 3 widths, keyboard path |
| Speed | 1 | 610 ms list, about 82 ms preview |
| Visual quality | ½ | Case number wraps in the middle at 1024 px |
| Trust and sources | 1 | Sample marked, "made-up details" |
| **Total** | **9.5 / 10** | Pass (8 or more, no 0) |

To raise visual quality: keep the case number on one line (`whitespace-nowrap`).

## Not tested
A real screen reader. A visible-browser walk by an intended user (D17 and D20 are the founder's). A real email delivery.

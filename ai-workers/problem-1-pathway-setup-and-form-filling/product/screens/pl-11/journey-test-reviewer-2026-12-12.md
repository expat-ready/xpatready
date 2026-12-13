# PL-11 journey test, reviewer role, 12 Dec 2026

Row PL-11 (WCAG 2.2 AA pass and the accessibility statement; CR-355). Head `657947e0e024e7741211e24337347169e5c22ef7`. Isolated copy `review_pl11` on :4458, AI_LIVE=off, US$0. Bars: `EXPERIENCE.md`, `STANDARDS.md`, `QUALITY.md` "Journey score".

## Journeys (persona · goal · expected)
1. Main path. A visitor using only a keyboard, on `/pricing`, wants to know how accessible the product is. Tab to the footer, open "Accessibility", read the date, what was checked, how, the exceptions and how to report a barrier. Expected: same tab, h1 "Accessibility statement", "As of 12 December 2026", 2 exceptions.
2. Alternate. A client on a phone (375 px) opens their link from the email, asks for a code, pastes it, and answers their questions. Expected: axe clean, the code accepts a paste, every stop visible.
3. Alternate. A client signs a retainer from the emailed link: asks for a code, types it, agrees, opens the document. Expected: every step accessible.
4. Portal. A client sets up their portal, signs in (pasting the password), sees Home and a case, opens a wrong address and gets "page not found", then opens Forgot password.
5. Firm path. The firm's owner, keyboard only, at 1440 and 375 px: Home → Pipeline → Prospect → Retainer → Client record → Case → Combination → My account › Trust. Expected: focus never fully under the sticky header or the toaster.
6. Error / break-it. A label is removed from a field. Expected: the pass fails (A6).
7. Wrong role. Not applicable: the statement is public by design. The firm pages are opened as the person who uses each one.

## What held (from the check run, `check_pl11_a11y.ts 4458 xr_studio_review_pl11`: 154/154, exit 0)
- J1: the footer link opens `/accessibility` in the same tab. GET answers 200. The h1, the date and 2 exceptions are present. The page has 8 tab stops, all visible.
- J2: all three `/link` states pass axe at both widths. The code field is `one-time-code` and no handler cancels a paste.
- J4: every portal route passes axe at both widths. Both password fields accept a paste (`new-password`, `current-password`).
- J5: no serious or critical axe violation on any page (and no minor or moderate note printed). No focused control is entirely hidden.
- J6: removing the email label in the page gives `critical label (1)`.

## Findings (details and fixes in `review.md`)
- J3 not covered: only the signing page's first step is checked. The code-entry and consent steps get no axe, walk or paste check (review Important 1, `check_pl11_a11y.ts:265`).
- Two silent skip branches could drop a Done-when check with no failure recorded (review Important 2, `:290,317`).
- The statement says nothing asks a client to copy a code by hand, but the link and signing pages do ask for a typed code (review Nit 3, `statement.ts:20`).
- A toast can cover a focused control at 375 px for 4.5 to 9 s. This was there before the PR. It is disclosed on the statement (review Pre-existing P1).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 works end to end: footer → statement, with every section present |
| Next step obvious | 1 | "Accessibility" is in the public footer. The statement links to Trust and Status |
| Plain words | 1 | Plain sentences. "Sample wording", "Unconfirmed: no counsel" |
| Feedback and state | 1 | A static page. The "As of" date is shown |
| Correct data | ½ | Two statement claims go further than the tests: the signing page "checked" covers its first step only (I1), and the "copy a code by hand" sentence (Nit 3) |
| Error recovery | ½ | Reporting a barrier goes through the firm or "Ask for help". No public contact address yet (named in the PR) |
| Accessibility and screen sizes | 1 | 46 page-widths with 0 serious or critical issues. 2.4.11 is checked on every page. Paste is checked on 3 fields |
| Speed | ½ | Not measured against `STANDARDS.md` §9. My run took about 6 min, most of it the case set-up |
| Visual quality | ½ | I took no screenshot of my own (headless run). The page uses the team's Frame and type tokens (`statement-page.tsx`) |
| Trust and sources | 1 | Marked Sample, "Unconfirmed: no counsel", no immigration values, no names, no conformance claim |
| **Total** | **8/10** | Pass (8 or more, no criterion at 0) |

What would raise it: fix I1, which also lifts "correct data"; publish an accessibility contact (error recovery); add a timing budget line for the statement page (speed).

## Not tested
No visible-browser walk by a person. No real screen reader. No 200% zoom by hand. Not run twice for flakiness (one run, the same result as the builder's). No intended user's unaided walk (D17/D20 stay with the founder).

## Round 2 (head `404b01ecc141cc1a28ef2dcef15722e110d30246`)
Rerun on :4458 (AI_LIVE=off, US$0): **249/249, exit 0**.
- J3 is now covered. Each of the signing page's three steps (send a code, type the code, agree to sign electronically) passes axe in light and dark at both widths, and the walk at both widths. The code field accepts a paste.
- Dark theme: 50 axe passes, 0 serious or critical. The case index's current link was fixed (breaker M1).
- J1: from the footer at 375 px the statement opens at its top (scrollY 0, h1 at 170 px). `#a11y-known` opens at Known exceptions.
- Correct data: ½ → 1. The statement's claims now match what is tested (I1, Nit 3 fixed).
- The other scores are unchanged. Speed is still not measured against `STANDARDS.md` §9 (½). Error recovery is still ½: no public accessibility contact yet. Visual quality: ½ → 1, because the dark pass now shows the one unreadable chip is gone.
**Total 9/10, pass.**

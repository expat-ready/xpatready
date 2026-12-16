# IR-13 journey test (reviewer role): 7 Dec 2026

Commit `08280c263cbe7a55f8d9822df69d1562950cfa1f` · copy http://localhost:4613 · headless Chromium, using the repository's launch options · US$0.

## Journeys (written from the IR-13 row before walking)
1. **Main.** A firm Owner (prospect) wants to read what they agree to before starting a trial. Steps: Pricing → Start free trial → Sign up → each terms link → read → close the tab. Expected: each page opens and shows the version sign-up names. **Held**: three of three; the versions matched, including one published while the copy was running.
2. **Alternate.** A visitor types `/terms` or `/privacy`. Expected: lands on the recorded page. **Held**: redirects to `/legal/terms` and `/legal/privacy`.
3. **Footer.** Go from a legal page to Pricing and to the other legal pages. **Held**: all four links land; the footer is on Pricing, Sign up and the legal pages.
4. **Error.** The plans API is down. Expected: the page stays readable and says the version is unknown. **Held**: "The current version could not be read just now." The text is still shown. There is no retry button (½).
5. **Wrong address.** `/legal/nothing-here` shows no legal page (from the test's L3 fail case). **Held.**
6. **Boundary.** The sign-in terms gate (`terms-gate.tsx`) links to the same urls, so it now lands too (read in the code, not walked).
7. **Keyboard and sizes.** Tab order runs through the footer links with a visible focus ring. 400, 720, 1024 and 1440 px have no sideways scroll; axe is clean (from the test, 39/39).

## Data underneath
`platform_terms_version` is read only. The test inserts one Sample version and both sign-up and `/legal/terms` show it (L1 fail case). The pages make no writes.

## Break it
* A new version is published while the site runs: handled.
* The API returns 500: handled.
* A bad path: handled.
* Two tabs and double clicks: nothing here saves, so they do not apply.
* What it did not handle: the page's wording asserts an acceptance step the product does not have (review I1), and a staff confidentiality undertaking and provider agreements nothing records (review I2). Both are Major in this skill's terms.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–3 held |
| Next step obvious | 1 | A new tab from sign-up; the footer moves between pages |
| Plain words | ½ | Raw "sample-2026-11-15"; "sign-in link" (review N1) |
| Feedback and state | 1 | Loading and error lines present |
| Correct data | ½ | Version correct; the text claims invitees accept the terms (I1) |
| Error recovery | ½ | The error is stated but there is no retry |
| Accessibility and sizes | 1 | axe clean; 400–1440 px; keyboard |
| Speed | 1 | 268 ms to Pricing with the footer |
| Visual quality | 1 | Screenshot at 1440 px: clean, readable |
| Trust and sources | 1 | Sample and "Unconfirmed: no counsel" on every section and in the footer |
| **Total** | **8.5 / 10** | **Pass** (8 or more, no 0) |

Fixes that would raise the score, most valuable first:
1. I1 and I2 wording.
2. Show the version as a date ("15 Nov 2026"), as another IR row asks.
3. A Retry on the error line.

## Not tested
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a signed-in view of the legal pages.

# Journey test (reviewer role): SA1-COUNTRY, 11 Dec 2026

Head: `660c2a1969304afc587a6d08e67941d2ad7e30c6`. Isolated copy `sa1r` on :4439 (never :4400), live AI off, US$0. Headless
Playwright script in the reviewer's scratch folder, plus the builder's `check_sa1_country_browser.ts` (14/14) rerun on a fresh copy.

## Journeys
1. **Main (Platform Owner):** Console › Platform › Country → Canada Draft, "A pack release is published" → Activate Canada →
   confirm → "Canada is active. Firms can now sign up there." Held: one ALLOWED audit line, before DRAFT / after ACTIVE.
2. **Error (no release):** Activate → the server's reason in the dialog ("no pack release is published … Nothing changed"),
   still Draft (builder B2, rerun).
3. **Wrong role (Auditor, Support):** settings read-only, "Only the Platform Owner can activate a country.", no button;
   direct POST → 403, Canada unchanged.
4. **Recovery:** Esc closes the dialog, focus back on Activate; double-click confirm → one ALLOWED line; reload → Active.
5. **Screen boundary (sign-up):** Canada Draft → the sign-up page shows "Please check the form · This country is not open
   for sign-up." (no next step offered). Canada Active → sign-up 202 "check your email" (check C5).
6. **Sizes:** 400, 1024 and 1024 at 200 % zoom: no sideways scroll, axe-core 0; dialog at 400 fits.
7. **Break it:** firm-session database write to `plat_country` succeeds (review I1); a code that is no country → 404; US at
   sign-up → 422; the code change and delete are refused by the database.

## Findings (numbers as in `review.md`)
I1 the database wall is missing; I2 Canada is seeded Active (Question 1), so GJ1 "Launch Canada" can't be walked on the
demo and a copy with no release is open for sign-up; I3 the invited and verify refusals are untested, and the verify page
would say "expired" (code read); N2 sign-up refusal has no next step.

## Score (0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1: activated via the menu, data correct |
| Next step obvious | 1 | one Activate button; release state said on the card |
| Plain words | ½ | "Country" vs "Country settings"; sign-up refusal gives no next step |
| Feedback and state | 1 | pill, done message, reason in dialog |
| Correct data | ½ | audit before/after right; the firm-session write hole (I1) |
| Error recovery | ½ | Esc, double-click and reload hold; verify-time refusal says "expired" (I3) |
| Accessibility and sizes | 1 | axe 0 at 400/1024/200 %, keyboard B3, focus returns |
| Speed | 1 | page in about 170 ms, menu in about 380 ms |
| Visual quality | 1 | team components (screenshot j1-draft-1440) |
| Trust and sources | ½ | values from ISO/IANA lists; who activated is not shown on the page |

**8/10, no 0: pass.** Fixes that raise it: I1 (correct data), I3 (error recovery), a next step in the sign-up refusal and
one menu word (plain words), "activated by" on the page (trust).

Not tested: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); the verify step end to end.

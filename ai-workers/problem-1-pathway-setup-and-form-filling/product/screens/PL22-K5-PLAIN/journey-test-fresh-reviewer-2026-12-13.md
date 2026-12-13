# PL22-K5-PLAIN journey test (fresh reviewer, 13 Dec 2026): case home, no codes and a tooltip on every icon

**Build:** PR #6833 head 801f53202399386de24287f694da0affa4f2fddf. Copy `fr_k5p` on port 4595 (AI_LIVE=off, PLATFORM_IDENTITY=local, configured checkpoint, SAMPLE-VV-FAMILY-1), headless Chromium through `acceptance/lib/launch-options.cjs`, stopped afterwards. US$0.

## Journeys (Case officer, user-O)
1. **Main path: read what is missing.** Open the case and read Ready to file and Submission to IRCC. Expected: plain sentences with no "P-nnn" or "(FQ-7)". Held: the missing-facts lines end "An answer fills the form as soon as it is given; each is confirmed before filing."; the fee basis ends "Sample until the immigration expert confirms." and "age as at today.". A wide code scan (text, `title`, `aria-label`) found 0.
2. **Keyboard: find a person's actions.** Tab from the top. Expected: each icon names itself on focus. Held: 30 Tabs reach "Actions for Priya Raman" and its tip shows on focus. Enter opens the menu, Escape returns focus to the button.
3. **Mouse: what is the ⓘ?** Hover the Role, Principal applicant, Details and release ⓘ and the help "?". Held: each shows its own tip (24 of 24 controls, check lines 8–9).
4. **Menu open, mouse wanders.** Open Priya's menu and hover Meera's "⋯". Expected: the menu stays readable. Held: the tip draws under the menu (0 of 9 points; with the menu forced to z-50 it is 9 of 9).
5. **Small screens and zoom.** 375, 400, 720 and 1024 px at 200 %. Held: every icon is at least 24×24, there is no sideways scroll, and axe finds 0 at 375, 1024 and 1440 px.
6. **Help elsewhere (step across the boundary).** The "?" on the other demo screens. Held: `check_pl9_help.ts` 164/164.
Wrong role, bad input and failed AI: not in scope (words and tooltips only; no data, endpoint or role change).

## Data underneath
Nothing is written by this row, so there is nothing to compare. The readiness and fee words come from the engine (`readiness.ts:195`, `filings.ts:234,371`). The check reads them on the page.

## Findings
None new. Open from earlier rounds (`review.md`): R2-N1 (Nit), PE-2 and break B-4 (left for the Lead).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–3 |
| Next step obvious | 1 | Each "⋯" names its person on hover and focus |
| Plain words | 1 | 0 codes in text and titles |
| Feedback and state | 1 | The tip closes when the menu opens; Escape returns focus |
| Correct data | 1 | The sentences keep their meaning; no data change |
| Error recovery | ½ | Only Escape and back-out were exercised (no error path in scope) |
| Accessibility and screen sizes | 1 | axe 0 at 3 widths; 24×24 at 5 widths; Tab walk |
| Speed | ½ | Not timed under `JOURNEY_STRICT` by me; no console errors (check line 20) |
| Visual quality | 1 | Inline ⓘ with no line shift; the menu sits above the tip |
| Trust and sources | 1 | "Sample until the immigration expert confirms" kept |
| **Total** | **9/10** | Pass (8+, no 0) |

To raise it: time the page under `JOURNEY_STRICT=1` (LCP, CLS).
Not tested: a real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).

# PL-11b part 1 journey test, reviewer role, 17 Dec 2026

Row PL-11b (accessibility fixes after the visual sweep; R1.80, CR-355). Head `d732e0152145df296c0c5628c5db4b93699b34a5`. Isolated copy `rev_pl11b` on :4461 (never :4400), AI_LIVE=off, PLATFORM_IDENTITY=local, US$0. Bars: `EXPERIENCE.md`, `STANDARDS.md`, `QUALITY.md` "Journey score". Findings and fixes: `review.md`, section "PL-11b part 1, round 1".

## Journeys (persona · goal · expected)
1. Main path. A visitor on a phone or desktop wants to know how accessible the product is. From `/pricing`, they open the footer's "Accessibility" link. Expected: the statement opens at its top, dated "As of 17 December 2026", with true known exceptions.
2. Alternate. The same visitor at 1024 px and 200 % zoom. Expected: no sideways scroll, every section readable.
3. Error. The firm's owner types `blue` as the brand colour on Settings › Branding. Expected: the field is marked invalid, and its words say how to fix it, with the neutral colour as the example.
4. Error, server side. The same wrong colour (and a wrong accent colour) is sent to `PUT /api/platform/branding`. Expected: 422 in the same words as the page, and nothing stored.
5. Keyboard-only, dark theme. A firm user reads a case in dark theme and tabs through it. Expected: what the statement says about faint focus rings matches what they meet.
6. Whole demo path. The 25 pages of `check_pl11_a11y.ts` at 1440 and 375 px, light and dark. Expected: axe clean, every tab stop visible, A6 still bites.
7. Wrong role. Not applicable: the statement is public. Branding is the owner's page, and the server's refusal is checked by the suite.

## What held
- J1: footer → `/accessibility` in about 1.0 s at each width (pricing load included). "As of 17 December 2026", 3 exceptions, axe `[]` at 1440, 1024 and 400 px, no sideways scroll, no console or page error. Screenshots in the reviewer's scratch folder (git-ignored): `a11y-1440.png`, `a11y-1024.png`, `a11y-400.png`.
- J2: 200 % zoom at 1024 px: no sideways scroll (`a11y-1024-zoom.png`).
- J3: the field shows "Brand colour: a colour as #rrggbb, for example #1f4e79." with `aria-invalid="true"` (`branding-blue-1440.png`). The preview keeps the neutral colour.
- J4: `422`, with `detail` "Brand colour: a colour as #rrggbb, for example #1f4e79." and "Accent colour: … #1f4e79." for the accent. These are the same words as before the change. The suite checks the stored colour is unchanged (41/41). A mutation of the server's example makes it fail.
- J6: 250/250, exit 0, no minor or moderate note. A temporary dark-theme probe also found 0 minor or moderate findings. A6: `critical label (1)`.

## Findings
- J5 (Important 1 in `review.md`): the statement's `dark-focus` exception names "the section links at the top of a case, two links on the case page, and Back links". The case page's Details fold-out (`runtime/case-overview.tsx:114`) has the same faint ring: box-shadow alpha 0.088, identical to the Back link, in my dark-theme focus probe (`dark-details.png`, `dark-back.png`). So does the case's Client portal switch (`portal-switch.tsx:30`). The re-dated statement leaves them out.
- The record's "light and dark, 0 of any impact" is true but not shown by the journey's own lines (Nit 2). The dark pass prints no minor or moderate findings (Pre-existing 3).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 and J3 work end to end |
| Next step obvious | 1 | The footer link is on every public page; the field error says what to type |
| Plain words | 1 | The statement and the refusal read plainly; the words are unchanged apart from the date |
| Feedback and state | 1 | `aria-invalid` and the words appear on the field; the preview is not changed by a bad value |
| Correct data | 1 | 422 and the stored colour unchanged (suite); the server and the page say the same words |
| Error recovery | 1 | The wrong value is refused in place; the neutral colour stays one click away ("Use the neutral colour") |
| Accessibility and screen sizes | 1 | Journey 250/250 at 1440 and 375, light and dark; statement axe clean at 400, 1024 and 1440; 200 % zoom OK |
| Speed | 1 | About 1.0 s from opening Pricing to the statement's h1 |
| Visual quality | 1 | Unchanged look; the statement reads cleanly at 400 px |
| Trust and sources | ½ | The public statement under-states where the dark focus ring is faint (J5) |

**9.5/10: pass** (8 or more, no 0). To raise trust: widen the `dark-focus` text to name the Details fold-out and the Client portal switch (`statement.ts:26`).

## Not tested
No real screen reader. No intended user's unaided walk (D17/D20 stay with the founder). No golden journeys (the builder runs them). The Client portal switch was not drawn for the sample owner on my copy, so its dark ring is judged from its class. These are scripted browser walks (headless Playwright), not a visible-browser walk by a person.

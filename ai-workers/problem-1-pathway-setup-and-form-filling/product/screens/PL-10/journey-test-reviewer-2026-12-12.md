# PL-10 journey test, reviewer role, 12 Dec 2026

Commit `50b76d9afa5e47d90c949dc66b1be3ca0e5e321d`, running as an isolated copy at http://localhost:4440 (database `xr_studio_screens_pl10`, never :4400). Live AI off, US$0.
PL-10 changes no screen. These journeys check that nothing a person sees has changed, and that the token workflow promised in "On the demo" works.

## Journeys
1. **Case officer opens the case list** (`user-O`, `/cases`). Light and dark theme, 1024 and 1440 px.
   - Expected: the same colours and font as main.
   - Result: body `rgb(247,247,247)` on `rgb(45,45,45)` in light, `rgb(20,32,44)` on `rgb(238,238,238)` in dark.
   - Inter loads (`document.fonts.check`). No sideways scroll. axe WCAG 2.2 A/AA finds 0 problems. Ready in 0.7–0.8 s.
2. **Case officer follows "Content (as Configuration author)"** (`/content`). Same 4 combinations.
   - Result: the same styling, axe 0, 0.8–0.85 s.
   - The authoring APIs return 403 for this role. That is role-based and not caused by this PR.
3. **Keyboard only on `/content`.** Pressing Tab three times reaches the configuration select. It shows a solid focus ring in `rgb(8,98,197)` (primary-600, unchanged).
4. **A firm email is sent.** I rendered the layout from main and from head: with a footer; HTML and not replyable with the default logo; with a custom logo. The bytes are identical.
5. **A developer changes a colour** (the "On the demo" steps): edit the token file, run `node tools/tokens.mjs`, and both generated files follow. The build is deterministic (test "PL-10 1").
6. **Break it: a hand edit.** One digit changed in `tokens.css`, then in `email-tokens.ts`: `--check` exits 1 and names the file. A hex value that disagrees with its components: the build refuses it (test "PL-10 2").
7. **Break it: a new raw hex colour on a page.** `count-hex` goes to 77 > 76 and fails. On a PR it runs only when the suite is picked, so for a page change it runs only in the merge-queue batch (`review.md`, Questions).

Screenshots are in the scratchpad (not committed). The builder's 9 before/after PNGs in `studio/var/pl10/`: 8 are byte-identical, and `cases-375` differs only in its data.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Screens and emails are unchanged (journeys 1, 2, 4) |
| Next step obvious | 1 | Navigation unchanged ("Content (as Configuration author) →", "Open a case") |
| Plain words | 1 | No wording changed. The tool messages say what to run |
| Feedback and state | 1 | `--check` FAIL names the file and the command to fix it |
| Correct data | 1 | 83 of 83 properties keep their values; the email bytes are identical |
| Error recovery | ½ | Hand edits are caught. A page hex is caught only at the merge-queue batch, not on the PR |
| Accessibility and screen sizes | 1 | axe 0 on 8 states; no sideways scroll at 1024 and 1440; focus ring visible |
| Speed | 1 | Under 1 s to network idle on every state |
| Visual quality | 1 | Screenshots byte-identical (builder's 8 of 9); dark and light correct |
| Trust and sources | 1 | The generated files say where they come from and point to the token file. No AI involved |

**Score: 9.5 / 10, pass (8 or more, no criterion at 0).** To raise error recovery: run `count-hex.mjs --against` and `tokens.mjs --check` in the PR's fast CI step.

## What I could not test
- A real screen reader.
- Safari and Firefox.
- An intended user's unaided walk: D17 and D20 stay with the founder.
- 375 px myself (the builder's shots cover it).

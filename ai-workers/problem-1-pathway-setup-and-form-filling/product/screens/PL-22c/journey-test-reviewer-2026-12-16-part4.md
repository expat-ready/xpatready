# Journey test: PL-22c part 4 (reviewer, 16 Dec 2026)

Head `09b2bd7ff2fc42b5a4f220dcb2a296737f42217a`. Isolated copy `rv22c4` on :4447 (the screens lane's range; never :4400), AI_LIVE=off,
PLATFORM_IDENTITY=local, US$0. The copy was started fresh before each suite and stopped afterwards. The journey script and shots are in the
reviewer's scratchpad (not committed). The script drives the browser through what a person sees, plus API reads for the data checks.

## Journeys
1. **Owner sets a brand colour (main path, 1440, light).** Branding opens in 1.45 s. I typed `blue` and got "a colour as #rrggbb, for
   example #1f4e79." Then I typed `#0b6e4f`: the preview's Continue button took the colour and has 8 px corners. Save stored exactly
   `#0b6e4f` (API read), and a reload kept it. axe found 0 serious, 0 critical and 0 contrast issues.
2. **Same page in the dark theme.** All three previews (Client page, Email, PDF document) stay light: card `rgb(255,255,255)`, text
   `rgb(31,41,51)`. The three image boxes stay white. axe in dark: 0 serious, 0 critical, 0 contrast. No page or console error.
3. **Keyboard only, 1024 px at 200 % zoom.** No sideways scroll. Tab reaches Brand colour, which shows a visible 3 px ring. Typing and
   then Enter saved `#1f4e78` (API read). After the save, focus falls to `<body>`; see Pre-existing 1 in the review.
4. **Wrong role.** As the Case Officer there is no Branding form, and a PUT from the server's side is refused with 403.
5. **Other platform pages.** Activity log, Tasks and Notifications at 375, 1024 and 1440 px: no sideways scroll, no element in
   `main` with a 6 px corner, no errors.
6. **Level colours and Pathway stripes (light and dark).** I compared computed colours with main's `levels.css` values. 36 of 40
   match. The 4 that differ are the unused `lv2-t`, `lv3-t`, `lv2-b` and `lv3-b` in light: they are not emitted (review Nit 1). The
   stripes draw on Immigration programs (own shot and `S-A-after.png`).
7. **The screen boundary:** Program structure and Immigration programs, through their suites (below).

The two FAIL lines in my first run were errors in my own script: it expected 2 previews where there are 3, and it measured focus
after the save rather than on the field. I re-measured both, and both held.

Suites on fresh copies: `check_w1_visual_system.cjs` 24/24 · `check_w1_structure_browser.cjs` 154/154 (it fails if run after
another suite on the same database; on a fresh copy it passes) · `check_qa1313_configurator_first_look_browser.cjs` 21/21 (the PR
says 22/22) · `check_pf13_branding_browser.ts` 41/41.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J3: saved and reloaded |
| Next step obvious | 1 | Unchanged layout; Save and Discard are clear |
| Plain words | 1 | The refusal's words are unchanged (J1) |
| Feedback and state | 1 | The preview follows the typed colour |
| Correct data | 1 | The API holds exactly what was typed; the Case Officer gets 403 |
| Error recovery | 1 | A bad colour is refused, and a good one then saves |
| Accessibility and screen sizes | ½ | axe is clean in both themes at 3 widths, but focus is lost after a keyboard save (pre-existing) |
| Speed | 1 | Branding opens in 1.45 s |
| Visual quality | 1 | Previews stay light in dark; level colours match main |
| Trust and sources | 1 | The Sample ribbon is shown; no AI on these pages |

**9.5 / 10, pass** (8 or more, no 0).

Not tested: a real screen reader, and an intended user's own walk (D17 and D20 stay with the founder). I did not run a breaker pass
past the guard's planted cases.

# PL-22c part 2 (runtime/ sweep): journey test (reviewer), 16 Dec 2026

Head `1e9cf37adc16ebb0e235380888c0d25e44c26828` (code as at `f7ae17ffa4`, plus one test line). Isolated copies `rvpl22c2` :4471 and
`rvpl22c2b/c` :4472, live AI off, US$0. This PR is a token sweep of `web/src/runtime/` (corners and colours), so the journeys
check that the case-side screens still read and work the same. The walks used a scripted browser (headless Chrome through
`acceptance/lib/launch-options.cjs`). No intended user walked them.

## Journeys
1. **Case officer (user-O) opens a Visitor visa case and views a filled IMM 5257, read-only** (keyboard only, 1440 and 1024).
   `check_b170d1_view_form_browser.ts` 64/0: the panel opens, Page 1 of 5, Next/Previous, Close returns the focus, and an
   engine-refused form says why. Held.
2. **Same, dark theme:** the drawn page sits on a #a9b7c4 backdrop (light: #595959). The white page edge is plain in both
   (my shots `formview-{light,dark}-{1440,1024}.png`, scratchpad). Held. Wording of the PR's light value: review.md finding 2.
3. **Case officer reads the Overview's readiness ring** (`check_ir6_case_overview_browser.ts` 46/46): the ready, attention and warn
   strokes still resolve with the fallbacks gone. Held.
4. **Case officer follows the stages** (`check_c617_stages_browser.ts` 42/42): the current stage keeps its inset primary bar. Held.
5. **Screen sizes:** `axe-part2.json` shows S-A to S-E at 375/1024/1440 with 0 serious/critical/contrast and no sideways scroll.
   Held.
6. **Break it:** a planted `rounded-md` and a planted `#123456` in `runtime/` each fail the guard. A protocol-relative
   `url(//…)` or a `"a//b"` string in a `.scss` file hides a colour after it on that line (review.md finding 1; no `.scss` exists
   today). Minor.

## Data underneath
The diff changes no API, schema or data. The view-form suite checks that the copy's file is byte-identical before and after.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–5 held |
| Next step obvious | 1 | Case page Next step unchanged (S-D-part2 1440) |
| Plain words | 1 | No word changed |
| Feedback and state | 1 | Ring strokes and current-stage bar render (ir6, c617) |
| Correct data | 1 | View form draws the case's facts; the file is unchanged |
| Error recovery | 1 | Refused form explains itself (b170d1) |
| Accessibility and screen sizes | 1 | axe 0 ×15, keyboard walk, no sideways scroll |
| Speed | ½ | Not measured against the STANDARDS §9 LCP budget (same as part 1) |
| Visual quality | 1 | Corners on the tokens. The dark backdrop is lighter but the page edge is plain |
| Trust and sources | 1 | Sample banner and source links unchanged; no page error on the walked pages |

**9.5/10, pass (8+, no 0).** To raise it, measure LCP on S-D against the STANDARDS §9 budget.

Not tested: a real screen reader, dark-theme axe on S-C to S-E, and an intended user's unaided walk (D17/D20 stay with the founder).

## Round 2 (6bb599fe6a, diff only)
Walked again: case officer opens a case, then Forms → View on IMM 5257, in light and dark at 1440 and 1024 (isolated :4476, live AI
off). The backdrop is #595959 in light (7.00:1 against the white page) and #46586c in dark (7.31:1). The page edge is clear in both,
and b170d1 is 64/0. No other journey step changed in this diff. Score unchanged: **9.5/10, pass** (Visual quality stays 1, now
with a clear dark edge; Speed is still ½ for the same reason).

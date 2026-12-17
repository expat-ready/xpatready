# Journey test: PL-22c part 4, round 2 (reviewer, 16 Dec 2026)

Head `dee92a232fb51cc0a680ce787f7af3e16f2377b6`, diff-only against round 1's `09b2bd7ff2` (P-277). AI_LIVE=off, US$0, no app
started (never :4400): the only runtime change in this diff is `web/src/styles/index.css:8` (`@source inline`), so I checked it by
building both commits to scratch outDirs and loading the built CSS in Chromium. Everything else in the diff is test code.

## Journeys
1. **Built CSS, base vs head.** `vite build` of `09b2bd7ff2` and of the head, each into a scratch outDir. The sorted CSS differs only by
   the four light values (`--color-lv2-t #ebf3f4`, `--color-lv3-t #f0f3f7`, `--color-lv2-b #e7f0f1`, `--color-lv3-b #ebeff4`) and the
   four utilities `.bg-lv2-t`, `.bg-lv3-t`, `.border-lv2-b`, `.border-lv3-b`. The base had only the dark values. No other rule moved,
   so no page that round 1 walked can look different.
2. **Computed colours, light and dark.** A page with the head's CSS: `bg-lv2-t border-lv2-b` computes to `rgb(235,243,244)` /
   `rgb(231,240,241)` in light and `rgb(31,55,69)` / `rgb(33,58,72)` in dark; `lv3` the same, matching `tokens.css`. An inline
   `style="background:var(--color-lv2-t)"` (round 1 Nit 1's trap) now draws `rgb(235,243,244)` in light, not the inherited colour.

## Score
Round 1's journeys (`journey-test-reviewer-2026-12-16-part4.md`) stand: the diff changes no page that they walked (J1). Round 1's
visual criterion was 1 with Nit 1 noted; that Nit is fixed (J2).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Round 1 J1, J3; unchanged |
| Next step obvious | 1 | Unchanged |
| Plain words | 1 | Unchanged |
| Feedback and state | 1 | Unchanged |
| Correct data | 1 | Unchanged |
| Error recovery | 1 | Unchanged |
| Accessibility and screen sizes | ½ | Focus lost after a keyboard save on Branding (pre-existing, PL-11b) |
| Speed | 1 | Unchanged |
| Visual quality | 1 | J2: the four level tints and borders now exist in both themes |
| Trust and sources | 1 | Unchanged |

**9.5 / 10, pass** (8 or more, no 0).

Not tested: a real screen reader, an intended user's own walk (D17 and D20 stay with the founder). No app copy was started this
round; the break pass on the guard is in `review.md` "Part 4, round 2".

# PL-22b journey test (reviewer role, 15 Dec)

Commit `1bb3cecfa91110929ce38b1881842b3a417f3fb5`. Isolated copy `rv22b` on :4461 (AI_LIVE=off, PLATFORM_IDENTITY=local),
started and stopped in the same command; never :4400. US$0. The row changes shared components only (colours and corners),
so the journeys check that people see the same AI marking and the new corners, with nothing else moved.

## Journeys
1. **Content author, main path:** open the Studio's Content page at 1440, 1024 and 375 px, light theme; read the pills.
   Expected: page loads, pills at 8 px corners, no sideways scroll. Held: yes (load 1.0–1.3 s to settled, LCP 476 ms,
   CLS 0.025; component pills 8 px).
2. **Same, dark theme:** as 1 with `xr-theme=dark`. Held: `data-theme=dark` applied; AI words #c4b5fd, as before.
3. **AI marking:** the AI pill and notice look as before. A Pill-classed probe in the live page read light #6d28d9 on a
   12% #7c3aed tint, dark #c4b5fd on the same tint; the Notice bar #7c3aed. Held.
4. **Owner, Activity log (AUD-4s, the browser check this PR edited):** full walk incl. keyboard-only steps, Support session
   lines, axe at 375/1024/1440. Held: 63/63.
5. **Accessibility:** axe WCAG 2.2 A/AA on /content, 6 states (2 themes × 3 widths). Held: 0 violations.
6. **Break it:** hostile class forms fed to the new radius check (10 forms). Caught 6; corner longhands, run-time-built
   class names and `rounded-[--er-radius-md]` are missed (review Nit 1); none exist in `components/ui/` today.

Not walked: /cases/<id> (needs the pack's case set-up; the builder's axe walk covers it); error and recovery journeys,
since the row adds no state, action or request.

## Data underneath
No data path changed. `tokens.tokens.json` → `tokens.css` byte for byte (`tokens.mjs --check`); built CSS reads the new
roles by variable (`.text-text-ai{color:var(--color-text-ai)}`), so the dark sheet's value applies.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J4 completed |
| Next step obvious | 1 | No flow changed; AUD-4s walk passes |
| Plain words | 1 | No words changed |
| Feedback and state | 1 | Pills, notices, skeleton keep their states; same colours |
| Correct data | 1 | Colours exact to the hex the components drew (J3) |
| Error recovery | ½ | Not exercised: the row adds no error path |
| Accessibility and screen sizes | 1 | axe 0 in 6 states; no sideways scroll at 375 |
| Speed | 1 | LCP 476 ms, CLS 0.025 |
| Visual quality | 1 | One radius set (8 px), team tokens |
| Trust and sources (AI marked) | 1 | AI pill and bar still violet in both themes |

**9.5 / 10. Pass** (8 or more, no 0). To raise error recovery: nothing in this row's scope.

Could not test: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder).

# Journey test: CONFLICT-PLAIN-WORDS, reviewer, 16 Dec 2026

Commit 10fcfefd5b. Copy: isolated `rv_cpw` on :4446 (screens ports), `PLATFORM_IDENTITY=local`, Sample firm. It was stopped after the run.
Method: scripted only. I replayed `tests/check_fo13s_conflict_browser.ts` (Playwright, real routes, axe), ran the two API checks, and read its screenshots. There was no headed, unaided human walk.

## Journeys
1. **Main (Owner):** open a prospect, read Conflict check, Run a check, read the dialog, choose No conflict, Save. Held: the dialog's scope line reads "Other parties on cases are not searched.", the page then shows "Cleared: no conflict found" with the same line under it, and the toast says "Conflict check recorded."
2. **Alternate (Corporate prospect):** the company is searched by its name and the line says so. Held.
3. **Hidden match:** counted, never named; the result is off; record for confirmation; a manager confirms. Held.
4. **Error:** no result chosen gives a plain error on Result with focus on it; a stale or newer check is refused in plain words. Held.
5. **Wrong role:** a read-only user sees the status and no Run a check, with one line saying why. The checker's own Confirm gives 403. Held.
6. **Recovery:** two tabs confirm the same check; the first result is kept. Held.
7. **Data:** each check writes one audit line and one `conflict.checked` event, and no payload carries a name, email or phone (FO-13c 46/46). Held.

## Score (QUALITY.md journey score)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Suite 41/41; check saved and shown Cleared |
| Next step obvious | 1 | Run a check / Save check / Record for confirmation |
| Plain words | ½ | The scope line is now plain; the gate line still carries "(our rule on Code SOR/2022-128 s. 5, 15; Unconfirmed: no counsel)" (`gate.ts:18`, pre-existing) |
| Feedback and state | 1 | Toast, Cleared status with name and time |
| Correct data | 1 | FO-13c: audit and event counts, no PII in payloads |
| Error recovery | 1 | Result-needed, stale-check and second-tab paths |
| Accessibility and screen sizes | 1 | axe WCAG 2.2 AA clean; 375/1024/1440 px with no sideways scroll; keyboard open/Escape/focus back |
| Speed | ½ | Not timed against STANDARDS §9; no JOURNEY_STRICT LCP/CLS run |
| Visual quality | 1 | `run-check-1440.png`, `cleared-1440.png`: the line is muted and under the matches |
| Trust and sources | ½ | Internal legal tag on the main path (same cause as Plain words) |
| **Total** | **8.5 / 10** | **Pass** (8 or more, no 0) |

## Raise the low scores
1. Move `gate.ts:18`'s legal tag out of the user's sentence (its own row; QA-1363's other half).
2. Run the main path under `JOURNEY_STRICT=1` for LCP/CLS.

Not tested: a real screen reader, 200 % zoom, an intended user's unaided walk (D17/D20 stay with the founder).

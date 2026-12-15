# Journey test (reviewer): PL-6 silent fallback film and live-demo how-to, PR #7076 at a1dd4c94f7, 14 Dec 2026

The deliverable is a Playwright film of the demo script plus a one-page how-to for the founder, so the "journeys" are the
script's 12 scenes as the viewer sees them, and the founder running the live demo from the how-to. Isolated copy pl6rev
on :4493 after `demo-golden.sh`, recording mode on, live AI off, US$0. I did not use :4400.

## Journeys
1. Viewer, main path: scenes 1-12 in order (front door, sign-up, pipeline, retainer, signing link, case, questionnaire,
   forms, Submission's Prepared/Reviewed, readiness then submission, Trust, concept card). My run: **12 of 12 PASS, exit 0**
   (`studio/var/demo-capture/2026-12-14T10-35-40`). The builder's run on :4486: the same.
2. Error, chrome showing: `--recording-off` (the builder's mutation, `mut.log`). Exit 1, and scenes 6-10 name the chrome
   strings. The check catches what it must.
3. Founder, recovery: a scene fails on the day. The how-to gives a fallback for each of the 12 rows, the script's
   re-run-and-restart rule, and the "never film" list.
4. Across the boundary: scene 5 → 6. The film goes from the client's signing link (step 2) to the family case. The
   script's "won prospect, Signed" cannot be shown on main: open PR #6799, QA-1082.

## Data underneath
`capture.json`: 12 scenes in script order, no chrome, no page errors. Scene 4 made one retainer (version 2, sent). Scene 9's
text is "Case officer · Representative". The provenance fields `head`/`main` do not show the dirty tree or the app's base
(review finding 4).

## Score (0 / ½ / 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | 12/12 PASS twice; scene 5 shows the disclosed fallback, not the script's "Signed" status |
| Next step obvious | 1 | How-to: reset, template, recording mode, sign-in, then the scene table with URLs |
| Plain words | 1 | How-to explains recording mode and the scene-5 gap in words; codes come with their meaning |
| Feedback and state | 1 | Per-scene PASS/FAIL with url, chrome, errors and notes in `capture.json` and on the console |
| Correct data | ½ | Scenes are right; `capture.json` head 7061a7fb39 and main 71280c0cf4 do not match the stated a1dd4c94f7 / 2a770bec5d |
| Error recovery | 1 | A fallback per scene; the mutation proves the chrome check |
| Accessibility and screen sizes | ½ | 1440 × 900 only, by the row's design; no axe pass on a film |
| Speed | 1 | Film about 3 min; the run takes about 6 min, including reset |
| Visual quality | ½ | Shot 04 ends with a mostly empty left half and a toast over the buttons; shots 09 and 10 are almost the same frame; "Retai…" is clipped on the case page |
| Trust and sources | 1 | Sample banner shows; no AI is called; scene 12 is labelled "Concept: not built" |
| **Total** | **8 / 10** | **Pass** (8 or more, no 0) |

Fixes that would raise the low scores, most valuable first: re-film scene 5 once #6799 merges; record a dirty flag and the
merge-base in `capture.json`; end scene 4 on the retainer's top (its status and 26 items) after the toast has gone.

## Not tested
A real screen reader. The founder's own unaided walk (DEMO-RECORD). The whole video frame by frame (I looked at 4 of the 12 shots).

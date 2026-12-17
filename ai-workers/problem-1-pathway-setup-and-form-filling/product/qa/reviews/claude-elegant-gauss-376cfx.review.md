# Review: claude/elegant-gauss-376cfx, FILM-SCENE10-READINESS-ASSERT (R1.80)

Round 1, full review of head `4c937898dec3c96378f925bbe4b87570fa69585c` (code commit 27e66fd62d plus its PR body), against root `REVIEW.md`.
This is a test-only change to the Film 1 recorder, not a screen. The screen-review and journey-test skills do not apply, so there is no journey score (the caller agreed).
Not a risky PR (REVIEW.md §5): no money, permissions, schema, migration, CI or merge-rule file.

**0 Important, 1 Nit, 0 Pre-existing**

## What I checked
* Diff (`git diff origin/main...4c937898de`): 4 files. They are `tests/demo/scene-screens.ts` (READINESS, readinessMissing, readinessFrame), `tests/demo/capture-demo.ts` (scene 10 is now `readinessFrame(p, hold)`), the new `tests/check_film_scene10.ts`, and the PR body. `tools/demo-smoke.mjs` (gate file) is not touched. Every file belongs to the row (rule 12, stage paths by name).
* Pattern `READINESS` (`scene-screens.ts:74`): it names no figure, accepts 0 to 100, and needs "Not ready" before the percentage, with an optional "·" or "Readiness" between them. It matches FigureRow's text (`web/src/runtime/readiness-figure.tsx:30-33`: the state words, then a hidden "Readiness ", then `{g.score}%`). It refuses another state and a missing number. The script's scene 10 (`product/design/demo-script-2026-12.md:39`, "Show the readiness figure and the filing waiting for the representative") is a filing figure, which is what `[data-figure]` selects.
* Failure path: `readinessFrame` throws the worded line from `readinessMissing`. The recorder's existing step-failed path (`sceneVerdict`) turns that throw into a FAIL. Scene 10's expected screen (`SCREENS[10]`) has not changed, so the Submission check still applies after the new figure frame.
* Done-when lines are proved by named checks, each of which would fail without the change:
  * "fails with a worded line": S3a (state changed to Attention), S3b (number removed) and S4 (figure out of the window). The builder's mutation (throw removed, S3a and S3b fail) shows they depend on the throw.
  * "passes with the figure changed in the Sample data": S5 moves the golden copy's figure from 77% to 88% through the app's own review-line pass, and S2 runs on the unchanged golden copy.
  * "demo-smoke.mjs not touched": the diff stat confirms it.
* My own run on an isolated copy (rv10 :4433, `isolated.sh … start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off`, checkout at the reviewed head; copy stopped afterwards, never :4400): `npx tsx studio/tests/check_film_scene10.ts 4433` gave S1, S2, S4, S3a, S3b and S5 PASS, then "PASS check_film_scene10", exit 0. The worded lines read as follows. S3a: `scene 10: the case's readiness "Not ready" with a percentage is not in the window (readiness figures on the page: "Attention Readiness 77%"; at …/cases/…)`. S5: `Sample figure 77% → not_ready 88% (pass: 200): readiness shown: Not ready Readiness 88%`.
* House rules: Sample data only, no immigration values; no personal names; live AI off, US$0; no new technology. Usage line and port guard refuse 4400 (`check_film_scene10.ts:172`).

## Findings
1. **Nit**: `tests/demo/scene-screens.ts:79`. Bug class: inconsistent visibility check. `readinessMissing` decides "in the window" from the top and bottom edges only. The same file's `inView` (`scene-screens.ts:37`) also checks left and right, after review r1 I2 on scene 7. At 1440 × 900 this cannot go wrong today. Fix: use the same four-edge test, or a shared helper that takes a locator, so the two checks cannot drift.

## Questions (left-out work, P-582)
* None. The full recorder (`capture-demo.ts`) was not run end to end because this image has no Playwright ffmpeg-1013, and the PR body says so. Running the check on the recorder's own scene 10 code is the same method #7462 used for scene 7 (`check_film_scene7.ts`). The next Film 1 recording on the Mac is the end-to-end proof.

Reviewer: Approve 4c937898dec3c96378f925bbe4b87570fa69585c

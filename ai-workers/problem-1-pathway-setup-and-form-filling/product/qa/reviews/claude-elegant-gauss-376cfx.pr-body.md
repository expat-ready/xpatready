Title: runtime: R1.80 FILM-SCENE10-READINESS-ASSERT — scene 10 shows "Not ready" and a percentage, matched as a pattern

No app code changed, no migration, no schema, no money or permission change, no shared contract. Live AI off, US$0.

## For the founder (three lines)
1. Film 1's scene 10 now really shows the case's readiness ("Not ready" and its percentage) before it scrolls to the submission. Until now neither of its two frames had the figure on screen.
2. The recorder checks the words "Not ready" followed by any percentage, never today's 77%, so a change to the Sample data does not break the film.
3. If the figure is missing, in another state or has no percentage, the scene fails with one plain line saying what the frame showed instead.

## Explainer
What changed: scene 10's step moved from `tests/demo/capture-demo.ts` into `tests/demo/scene-screens.ts` as `readinessFrame`, next to scene 7's `askedOnce`. That way the recorder and its check run the same code. The step first scrolls the readiness figure of the filing still open (Ready to file, `[data-figure]`) to the middle of the window. It checks it with `readinessMissing`, holds, then goes on to Review and the Submission section as before. `readinessMissing` passes only when a figure whose text matches `READINESS` (`/\bNot ready\s*(?:·\s*)?(?:Readiness\s*)?(?:100|\d{1,2})%/`) is visible and inside the window. Otherwise it returns a worded line: `scene 10: the case's readiness "Not ready" with a percentage is not in the window (readiness figures on the page: "Attention Readiness 77%"; at …)`. The step throws that line, so the recorder reports the scene as FAIL with `step failed: …` (the existing `sceneVerdict` path). The scene's note records the figure filmed (`readiness shown: Not ready Readiness 77%`).
Why: Lead 4's answer to the scene 7 lane (17 Dec 05:5x IST, after #7462). The script's scene 10 is "Not ready · 77%" then the submission. Before this PR, the recorder's frames for scene 10 were Review (`#review`) and Submission, and the figure sat above both, out of the window (screenshots on my copy at 1440 × 900). The film showed no readiness, and nothing checked it.
What could break: only the recorder's scene 10 and the new check. If the golden story ever has no open Not ready filing, scene 10 now fails by design and names what it found. The script says the scene shows Not ready.

## What and why
* `prototype/studio/tests/demo/scene-screens.ts`: adds `READINESS`, `readinessMissing` and `readinessFrame`, plus a header note.
* `prototype/studio/tests/demo/capture-demo.ts`: scene 10 is now `readinessFrame(p, hold)`, and the header names the check.
* `prototype/studio/tests/check_film_scene10.ts` (new; the row's test) runs on an isolated golden copy as the signed-in Owner at 1440 × 900 with recording on:
  * S1: the pattern matches 0%, 77%, 88%, 100% and the header's "Not ready · 77%". It does not match "Attention 77%", "Ready 100%" or "Not ready" without a percentage. The recorder's scene 10 is `readinessFrame`, and the pattern names no figure;
  * S2: golden copy, scene 10's step runs; "Not ready Readiness 77%" is in the window, and the verdict is PASS;
  * S3a: the `/prepare` answer is changed in the browser to Attention; the step fails with the worded line and the verdict is FAIL;
  * S3b: the figure's number is taken out of the frame ("Not ready" with no percentage); the step fails with the worded line and the verdict is FAIL;
  * S4: at the top of the case page the figure is not in the window; `readinessMissing` names it;
  * S5: the Sample data is changed through the API (the representative's review line on the not-yet-submitted filing is passed with a reason). The API figure moves 77% → 88% (still Not ready), and scene 10's step passes, filming "Not ready Readiness 88%".
* `tools/demo-smoke.mjs` is not touched (gate file).

## Done when
* The recorder fails with a worded line when scene 10 lacks "Not ready" plus a percentage, shown by a test that feeds it a screen without it: `check_film_scene10.ts` S3a, S3b and S4 PASS.
* It passes on current origin/main with the readiness figure changed in the Sample data: S5 PASS (77% → 88%), and S2 PASS on the unchanged golden copy.
* `tools/demo-smoke.mjs` is not touched: `git diff --stat origin/main` lists only the three files above and this body.
* Stop after 3 tries: 0 used (the first run was green).

## Mutation
In `readinessFrame`, the throw was taken out (`if (off) throw new Error(off)` → nothing). `check_film_scene10.ts` on a fresh isolated copy (mut10 :4434) gave **S3a FAIL and S3b FAIL** (the step no longer stops at the missing figure and times out on it instead of naming it), S1, S2, S4 and S5 PASS, **exit 1**. Restored: 7 checks pass, exit 0 (run-suites above).

## Checks
* `check_film_scene10.ts`: 7/7 PASS, exit 0 on a fresh isolated copy (sc10 :4431) at 27e66fd62d.
* `check_film_scene7.ts` (shares scene-screens.ts): 7/7 PASS, exit 0 on the same copy.
* `run-suites.sh --only "check_film_scene10.ts check_film_scene7.ts check_demo_script.ts check_launch_options.ts"`: exit 0 at 4c937898de (4 PASS, 0 FAIL: scene 10 7/7 in 416 s, scene 7 7/7, demo script 7/0, launch options 30/0).
* `run-suites.sh --changed` selects 491 suites (both recorder files are imported through `cp1-family.ts`), so only the touched files' suites ran (above); the PR's check runs the rest.
* `typecheck.mjs`: PASS (15 known, 0 new). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main` 413, the same as the base. eslint on the three files: exit 0.
* The full recorder (`capture-demo.ts`) could not run here: this cloud image has no Playwright ffmpeg-1013, and the recorder stops with exit 2 ("no video"), as it is built to. The check runs the recorder's own scene 10 code instead, as `check_film_scene7.ts` does for scene 7.

Touches: `prototype/studio/tests/demo/capture-demo.ts`, `prototype/studio/tests/demo/scene-screens.ts`, `prototype/studio/tests/check_film_scene10.ts`. `touch-overlap.py` exit 0, run with TOUCH_PRS over all 47 open PRs (462 files, read through REST because this cloud session cannot use GraphQL).

Duplicate check: searched the open PRs (47, by title and files: none names FILM-SCENE10-READINESS-ASSERT; #7464 and #7473 touch neither recorder file), the origin `claude/` branches (no branch names the row), BACKLOG.md (no row of this name; it sits under R1.80) and main's code (`git grep readinessMissing` finds nothing before this); none. Read origin/main 7f7b7946ff at 06:05 IST 17 Dec; branched from 492972bc0c (one workflow-only merge later).

On the demo: no change on :4400 (recorder and check only). Film 1's next recording shows the readiness figure in scene 10.

Docs read: none (no new library API; `locator.filter({ hasText })`, `route.fulfill({ response, json })` and `allInnerTexts` are already used in `tests/`).

Context share: about 20%.

## Review
Round 1 on 4c937898de: **Approve**, 0 Important, 1 Nit, 0 Pre-existing (`qa/reviews/claude-elegant-gauss-376cfx.review.md`; the reviewer ran the check on its own copy, 7/7, exit 0).
* Nit (left, listed here): `readinessMissing` tests "in the window" by the top and bottom edges only, where `inView` in the same file also tests left and right. Nothing differs at 1440 × 900 (the case page does not scroll sideways); a later edit to this file can share one helper.

Questions: none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsQyA7UdESgBzSTM8q

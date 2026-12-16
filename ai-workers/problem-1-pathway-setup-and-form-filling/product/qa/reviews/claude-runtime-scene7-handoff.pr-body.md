Title: runtime: R1.80 FILM-SCENE7-HANDOFF — scene 7 films the client's questions; a scene whose screen is missing fails (QA-1361)

No app code changed, no migration, no schema, no money or permission change, no shared contract. Live AI off, US$0.

## For the founder (three lines)
1. Film 1's scene 7 ("Asked once") now shows the family's questions: the signed-in officer sends a family member their own link from the case page, and the film opens that link. Before, it showed a staff notice and still said PASS.
2. The recorder now checks that every scene shows its expected screen. A missing screen fails the scene.
3. The QA-1302 fix stays. A signed-in staff member still gets no button that switches them to the client.

## Explainer
What changed: the Film 1 recorder (`tests/demo/capture-demo.ts`, PL-6) runs scene 7 the way a signed-in officer works. On the family's case it checks that the client's hand-off shows as words only (QA-1302). It then opens **Own links and privacy › Send…** for the first adult with a Send button (the spouse, a Sample person, on the golden copy), types a Sample address and sends. It opens the emailed `/link#t=…`, presses **Send me a code** and enters the code from the demo inbox (SI-20). After "Continue to my questions" it opens one part of **Your questions**, with "Why we ask" open beside its question. Nothing is answered, so the golden copy's answers stay as they are.
Every scene now has an expected screen in `tests/demo/scene-screens.ts`. After each step the recorder calls `missingScreen()` and `sceneVerdict()`, and a scene whose screen is missing is FAIL with the reason.
Why: QA-1361 (Major). Signed in, `web/src/runtime/hand-off.tsx:52` draws the hand-off as words only (the QA-1302 fix in #7272), so the recorder found no button. It then set the simulated client and opened `/cases/<family>/questionnaire`, where a signed-in Owner stays themselves and sees only "As the case officer, review and change answers on the case page". The step swallowed its own wait (`.catch(() => undefined)`), so the scene read PASS.
What could break: only the recorder and its new check. Scene 7 now sends one own link (the officer's real act, as qa filmed it by hand in the QA-1361 report) and opens one part without saving. In the full run below, scenes 8 to 12 pass after it.

## What and why
* `prototype/studio/tests/demo/scene-screens.ts` (new) holds:
  * `scenesOf`, moved unchanged from capture-demo.ts so the check reads the same scenes;
  * `SCREENS`, one expected screen for each of the 12 scenes;
  * `missingScreen`;
  * `sceneVerdict`: PASS only with no failed step, no demo chrome, no page error and the screen shown;
  * `askedOnce`, scene 7's step.
* `prototype/studio/tests/demo/capture-demo.ts`: scene 7 calls `askedOnce` and reads the case-side demo inbox (`/api/demo/inbox`). Each scene's verdict now includes `missingScreen`, and its note says what is missing. The header says so.
* `prototype/studio/tests/check_film_scene7.ts` (new; the row's test) runs on an isolated golden copy as the signed-in Owner at 1440 × 900 with recording on:
  * S1: the client hand-off is words only (QA-1302 kept);
  * S2: scene 7's frame shows the client's questions (verdict PASS, no staff notice; screenshot `var/check-film-scene7/07-asked-once.png`);
  * S3: the QA-1361 frame (the staff notice) gives `missingScreen(7)` and the verdict FAIL. So does a scene with no expected screen, and so does a failed step;
  * S4: every scene in the script has an expected screen, and the recorder uses them;
  * S5: expected screens are specific to their scene.
* `product/design/demo-script-2026-12.md` scene 7: "URL" and "What to click" now say what is filmed. "Backed by" and "Journey" are unchanged (`check_demo_script.ts` 7/0).

Deviation, stated here rather than made silently: **`web/src/runtime/hand-off.tsx` is not changed**, although the row's touch list names it. QA-1302's rule (no staff-facing button where the client acts) is already what the recorder needs. The staff member's own path to the client's questions already exists (Own links › Send…), so no app change was needed. S1 pins the words-only hand-off.

Question for the tech lead (no change made): the filmed person is the principal's spouse on their own link, not the principal. The principal's family link has no Send on the case page (QA-1361's note: "screens if the family link needs a Send"). The script's words ("Open the family's link", "The family answers once") still read true. If the film must show the principal, that needs a screens row.

## Done when
* Scene 7's frame shows the client's questions: `check_film_scene7.ts` S2 PASS. In the full recorder run on this head's tree (`capture-demo.ts name=pl6cap port=4486`, golden reset), **12 of 12 scenes PASS**, each with its expected screen, and scene 7 is at `/link?part=1` with the note "Own links and privacy › Send… to <the spouse> … Your questions".
* The recorder fails a scene whose expected screen is missing (a test proves it): `check_film_scene7.ts` S3 PASS.
* `run-suites.sh --only "check_film_scene7.ts check_demo_script.ts check_launch_options.ts"` **exit 0** (3 PASS, 0 FAIL) at f7c167399e.
* The reviewer agent says Approve on the head (below).
* Stop after 3 tries: 2 used on the scene 7 step (the table loads after its panel; the code field's id comes from its label), both fixed before the first commit.

## Mutation
`missingScreen` for scene 7 was made to always pass (`true || …` in its `seen`), then taken out. `check_film_scene7.ts` gave **S3 FAIL ("scene 7 FAIL (no reason)"), exit 1**. S1, S2 and S5 still passed. Restored: 6 checks pass, exit 0.

## Checks
* `check_film_scene7.ts` 6/6, exit 0, run 4 times on the cloud copy, plus once in run-suites (229 s).
* `check_demo_script.ts` 7/0. `check_launch_options.ts` 30/0.
* `graph.mjs --check` exit 0. `count-any.mjs --against origin/main` 413, the same as the base. eslint on the three files: 0 problems.
* `run-suites.sh --changed` selects ALL (a shared contract), so only the touched files' suites ran (`--only`, above). The PR's check runs the rest.
* Full recorder run, 12/12 scenes PASS. This cloud image has no Playwright ffmpeg-1013, so the run used the image's ffmpeg-1011 as a stand-in outside the repository. The video save then failed (`video.saveAs` ENOENT), which is an environment cause, not a code cause. The Mac or CI has the real build.
* Module cards: 0 modules touched. `module-cards.py pr` names `MODULE.cases.md` at 41 lines; that file is not in this PR and was already over on main. Card unchanged: no module's files are touched (tests and a script only).

Touches (touch-overlap.py could not run here: it reads open PRs through GraphQL, which this cloud session cannot use; the same check was done through REST over all 48 open PRs, 510 files, and none of them touches these):
`prototype/studio/tests/demo/capture-demo.ts`, `prototype/studio/tests/demo/scene-screens.ts`, `prototype/studio/tests/check_film_scene7.ts`, `product/design/demo-script-2026-12.md`.

Duplicate check: searched BACKLOG.md (only FILM-SCENE7-HANDOFF names QA-1361), the open PRs (48, by title and files: none is FILM-SCENE7-HANDOFF, none touches hand-off.tsx or the recorder), main's code (`git grep missingScreen` finds nothing before this) and qa/BUGS.md (QA-1361 is open with no fix PR); none. Read origin/main 236fd5dd13 at 22:58 IST.

Docs read: none (no new library API; `locator.waitFor`, `getByLabel`, `filter({ has })` are already used in `tests/demo/capture-demo.ts` and `tests/journeys/`).

Cost: US$0.

## Review findings, each answered once
(reviewer rounds follow)

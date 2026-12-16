Title: runtime: R1.80 FILM-RECORDER-RETAINER — the film recorder gets past scene 4 (QA-1360): it uses the golden copy's "Standard retainer" and picks it by name

No migration, no schema, no money or permission change. No shared contract changed. No app code changed: one file, the film recorder `prototype/studio/tests/demo/capture-demo.ts` (not in any suite).

## For the founder (three lines)
1. The film recorder now runs all 12 scenes of the investor film and saves its video; before, it stopped at scene 4 (Retainer out) and scene 5 then had no signing link.
2. Cause: the recorder's own set-up uploaded a second retainer template, so the Prepare retainer dialog no longer chose one by itself. The recorder now adds none and picks the golden copy's "Standard retainer" by name, as a person would.
3. Nothing a user sees changes; nothing on the demo changes.

## Explainer
What changed: the recorder's set-up no longer uploads "Standard retainer (Sample)". It reads the firm's active retainer templates from the golden copy and writes their names in `capture.json`. In scene 4 it picks the option "Standard retainer (version N)" in the dialog's Template field before it presses Prepare retainer, and the scene's note names the template used.
Why: bug QA-1360 (Blocker, qa's sweep of the film's 12 scenes, 16 Dec); row FILM-RECORDER-RETAINER, item R1.80; the tech lead's brief of 16 Dec.
What could break: only the recorder. If the golden copy's template is renamed, scene 4 fails at the Template field and says so (a 30 s wait that fails loudly), instead of timing out later on the retainer page. The unused set-up helper `staffInit` is removed with the upload.

## What and why
* `capture-demo.ts`, set-up: the upload by screens is removed (21 lines); in its place one read of `/api/front-office/retainer-templates` as the Owner, noted in `capture.json` ("off the film: the golden copy's active retainer templates: "Standard retainer"; scene 4 uses "Standard retainer"").
* `capture-demo.ts`, scene 4: after the representative, the Template option whose text is `Standard retainer (version N)` is chosen by its label. The dialog chooses by itself only when the firm has exactly one template (`web/src/modules/front-office/retainers/retainer-card.tsx:25`); choosing by name works with one or several.
* The header comment says the same.

Plan: (1) remove the second template; (2) pick by name in scene 4 and name it in the note; (3) run the recorder on an isolated copy; (4) typecheck, lint, the changed-suites run.

## Done when
`capture-demo.ts` on an isolated copy passes scenes 1 to 12, and the scene 4 step names the template it used: **met** on the isolated copy `rt_filmret` :4487 (never :4400), a fresh copy reset with `demo-golden.sh`, started and stopped by the recorder itself: **PASS 12 of 12 scenes, exit 0**, `video.webm` 11 MB written. Scene 4's note: `retainer … prepared from the template "Standard retainer (version 1)", a Sample fee saved as version 2, sent`.
The affected tests and typecheck exit 0: see Checks.
Stop after 3 tries: 1 try used on the build (2 more runs were this cloud machine's video recorder, below, not the row).

## Mutation
The unchanged recorder of `origin/main` (74206f3a34), run the same way on a second isolated copy `rt_filmmut` :4488: result in the PR comment "Before proof" (qa's own replay, QA-1360: it stops at scene 4, Template stays on "Choose a template", scene 5 finds no signing link). With this change: 12 of 12, exit 0.

## Checks
* The recorder: exit 0, 12 of 12 (above). Run from `prototype/`: `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/demo/capture-demo.ts name=rt_filmret port=4487`.
* Limit, said plainly: this cloud image has no Playwright ffmpeg for 1.64 (`videoGap()`: ffmpeg-1013 missing; nothing was downloaded and no network change was asked). The runs used a stand-in outside the repository: `PLAYWRIGHT_BROWSERS_PATH` pointed at a scratch folder whose `ffmpeg-1013/ffmpeg-linux` links to the image's system ffmpeg 6.1.1 (it has VP9). The image's older Playwright ffmpeg (1011) has no VP9: with it all 12 scenes passed but the video was not saved (exit 1, `video.saveAs: ENOENT`). On the Mac or in CI the real ffmpeg is used.
* `npm run typecheck` (in `studio/`): **PASS, exit 0** (no new type errors; the 15 known ones unchanged).
* `eslint tests/demo/capture-demo.ts`: 0 problems, exit 0.
* `run-suites.sh --changed origin/main..HEAD`, `graph.mjs --check`, `count-any.mjs --against origin/main`: in the hand-over comment, on the head.
* Walk: the recorder is the walk (one Chromium page at 1440 x 900 through the 12 scenes, a screenshot per scene; screenshots and video are git-ignored and stay on this copy).

Duplicate check: read origin/main dd66744810176a59645aa75f8d6546945475ea02 at 16:29 IST 16 Dec (the brief): the row FILM-RECORDER-RETAINER is on main, unbuilt; the tech lead found no open PR on this file. Searched again at 9ffecf842b: `BACKLOG.md` (the row, once), `qa/BUGS.md` (QA-1360, Open), open PRs with film, capture or recorder in the title (only 7384, the staging-walk workflow input: another file); none.

Task spec: `task-spec.py FILM-RECORDER-RETAINER` says "no Release 1 row" (the row sits outside the Release 1 table), so this PR is built from the BACKLOG row, word for word in "Done when" above.

Docs read: none (no new library API; `selectOption({ label })`, `locator.filter({ hasText })` and `textContent` are already used in `tests/`).

Cost: US$0. Context share: about 25%.

## On the demo
Nothing on :4400. The recorder is run by hand on an isolated copy (command above).

## Questions
* Question for the tech lead: none open. Note for the scene 7 lane that follows on this file: the change is 13 lines in, 22 out, in the set-up block and scene 4 only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoBMyuXv3PE4hoSzXG

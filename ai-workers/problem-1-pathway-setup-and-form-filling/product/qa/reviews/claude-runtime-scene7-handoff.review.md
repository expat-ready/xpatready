# Review, round 1: FILM-SCENE7-HANDOFF (R1.80; QA-1361, Major)

Branch `claude/runtime-scene7-handoff`, head `68f517be347fdef907d63f6ac52a345cd398be33`, against origin/main (`git diff origin/main...HEAD`, 5 files). Reviewed against the BACKLOG row, not a screen concept (no app code changed), under the root `REVIEW.md`.

**2 Important, 1 Nit, 0 Pre-existing**

## What I ran
* `check_film_scene7.ts 4589` on an isolated golden copy (`rev7`, port 4589, `PLATFORM_IDENTITY=local AI_LIVE=off`): S4, S1, S5, S2, S3 PASS, `PASS check_film_scene7`, exit 0. The builder's 6/6 reproduces.
* I looked at the scene 7 frame (`studio/var/check-film-scene7/07-asked-once.png`). It shows "Your questions", "Part 1 of 58 · Personal details (1 of 11)", "These are your own questions…", "Why we ask" open under "Current marital status", and "✓ Saved". It has no staff notice and no demo chrome. This is the client's questions, honestly filmed.
* Probe (a throw-away script on the same copy, deleted afterwards): signed in as the Owner, at the top of `/cases/<family>` (scene 6's frame, `scrollY 0`, nothing scrolled), `missingScreen(p, 8)`, `missingScreen(p, 9)` and `missingScreen(p, 10)` all return `null`. All three would be PASS (see Important 2).
* The copy is stopped. US$0, live AI off.
* Journey test: not run. This PR changes no screen (tests and the script only), so there is no journey to score. The caller scoped this as a row review, not a screen build.

## Findings

**1. Important: `prototype/studio/tests/demo/scene-screens.ts:297,302,305`.** Bug class: unawaited promise in a boolean chain (test proves less than it claims).
`shows()` returns a `Promise<boolean>`. In `path(p, re) && shows(a) && shows(b)`, a Promise is always truthy, so the chain evaluates to the **last** `shows()` promise only. The earlier results are created and thrown away.
* Scene 7 (`:302`): only the path `/link` and `/^✓ Saved$/` decide. "These are your own questions", `[data-why-we-ask]` and "Part n of m ·" are never checked.
* Scene 3 (`:297`): `[data-conflict-panel]` is dropped.
* Scene 10 (`:305`): `#review` is dropped.

So the row's "the frame shows the client's questions" and the PR's "a missing screen fails the scene" are proven only for the path and the saved mark. S3 passes only because the QA-1361 frame is on the wrong path. The mutation (`true || …`) could not catch this. eslint did not flag it (the PR reports 0 problems), so the lint config has no `no-misused-promises` rule for this.
**Fix:** `await` each `shows()` (`path(p, re) && (await shows(a, ms)) && (await shows(b, ms))`). Add a test that would have failed: in S3, on the S2 frame, remove one marker from the DOM (e.g. `p.evaluate(() => document.querySelectorAll("[data-why-we-ask]").forEach((e) => e.remove()))`) and assert `missingScreen(p, 7)` is not null. Do the same for the "These are your own questions" line.

**2. Important: `prototype/studio/tests/demo/scene-screens.ts:303-305` (scenes 8, 9, 10).** Bug class: wrong frame passes (QA-1361's own class), a claim the tests do not prove.
Playwright's `visible` means "has a box", not "in the frame". `#forms` is always on the case page (`web/src/runtime/cases.tsx:567`, with a `LazySection` placeholder), and scenes 9 and 10 have no path check at all. My probe shows that scenes 8, 9 and 10 are all `null` (shown) on the top of the case page, which is scene 6's frame with nothing scrolled. A scene 8, 9 or 10 that films the wrong part of the page still reads PASS. The PR body says each scene now has its expected screen and "S5: expected screens are specific to their scene". S5 only tests scene 1 against the case page.
**Fix:** For 8, 9 and 10, require the element to be in the viewport (e.g. `locator.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })`) and add the `/cases/:id` path check to 9 and 10. Extend S5 so that `missingScreen(p, 8)` is not null on scene 6's frame, which fails today. Or, if the Lead accepts weaker checks for scenes 8 to 10, narrow the PR body's claim to say they check presence on the case page, not the frame.

**3. Nit: `prototype/studio/tests/demo/scene-screens.ts:302`.** Bug class: data-dependent check.
`/^✓ Saved$/` shows only when the part already has answers (`web/src/runtime/questionnaire.tsx:710`, `part.answered`). A correct frame of an unanswered part would FAIL. This holds on the golden copy (the spouse's Part 1 is answered). Say so in the comment beside `askedOnce` so a golden-data change is not read as a recorder bug.

## Checked, no finding
* **QA-1302 kept:** `hand-off.tsx` is unchanged. `askedOnce` throws if a signed-in person gets `[data-handoff-button]` (`scene-screens.ts:329`), and S1 pins words-only. The scene uses the officer's own act (Own links and privacy › Send…) and never switches the signed-in person.
* **Step failure still reported:** `capture-demo.ts:229-243`. A thrown step gives `failed`, then `missingScreen` with a 1 s wait, then the verdict FAIL. The note carries both `step failed:` and the missing screen.
* **Root cause or symptom (fix PR):** this fixes the root cause. The verdict now requires the screen, and scene 7's swallowed wait (`.catch(() => undefined)` on "parts done") is gone. Findings 1 and 2 are gaps in the new check, not in the approach.
* **Script wording** (`demo-script-2026-12.md:36`): it says what is filmed. "The family answers once" stays true for the spouse's own link.
* **Deviation** (hand-off.tsx not touched): it is stated in the PR body, and I agree with it. No app change is needed.
* **Scope:** every file belongs to the row (judgement rule 12, stage paths by name). No account, key or paid service (rule 80).

## Questions (left out, for the Lead)
* The builder's question stands: scene 7 films the principal's spouse on their own link, not the principal, because the principal's family link has no Send on the case page. If the film must show the principal, that is a screens row.
* Scene 10's figure "Not ready · 77%" (script) is not checked by its expected screen. Scene 7 now issues an own link and records the spouse's consent on the golden copy before scenes 8 to 12. The builder's full run says 12/12, but no check pins that those scenes' figures are unchanged. This is for a later row if the Lead wants it.

## Note for the caller
While this review ran, `prototype/studio/tests/demo/scene-screens.ts` was changed in this clone's working tree at 18:09:54 UTC. I did not make that change: someone else did, outside my tools. The change adds `await` to the `shows()` chains, which is Finding 1's fix. It is not in the reviewed commit. I left it untouched and did not stage it. My `check_film_scene7.ts` run had finished reading the module before 18:09. The probe for Finding 2 holds under either version.

Verdict: Changes 68f517be347fdef907d63f6ac52a345cd398be33

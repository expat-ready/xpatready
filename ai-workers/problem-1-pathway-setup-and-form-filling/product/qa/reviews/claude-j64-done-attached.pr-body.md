Title: runtime: J64-DONE-ATTACHED (QA-1396) — j_64 and j_66 wait on the upload's done phase attached, not visible (QA-847)

Test-only; no app code, no migration, no contract changed.

## Explainer
What changed: five waits in `tests/journeys/j_64.ts` and `j_66.ts` on `[data-upload-words='done']` now pass `{ state: "attached" }`, as `tests/check_cp1_upload_state_browser.ts` already does (lines 102 and 195).
Why: bug **QA-1396** (qa after-merge on #7620). Nightly 49950822396 (main 509a198a8c), walks batch 3: j_64 exited 1 with 23 PASS and 0 FAIL, timing out at `j_64.ts:269` (cutOnScreen, W8 Pixel 7 link page) on a "hidden <span role=\"status\" data-upload-words=\"done\">". Commit 3751048607 (BULK-MINOR-E QA-847) makes `uploadStatusWords` (web/src/runtime/minor-batch-e.ts) return "" for phase done once the file's own line says it, so the link page's done status line is empty and Playwright counts it hidden. The upload had finished; the app is right and the journeys were stale. Keeps FILM-1-READY line 6 red.
What could break: nothing in the app. On staff pages (checklist.tsx, other-documents.tsx) the done words stay visible; "attached" is still exact there, because every waited element (`data-upload-words='done'`, `data-upload-refused`, `data-line-error`) is rendered only in its phase.

## Each changed line (no assertion removed or weakened)
* `j_64.ts:115` (walk(), W1/W5 Other documents panel, staff): `waitFor({ timeout: 120_000 })` → `waitFor({ state: "attached", timeout: 120_000 })`.
* `j_64.ts:221` (W6 keyboard upload, staff): `waitFor({ timeout: 60_000 })` → `waitFor({ state: "attached", timeout: 60_000 })`.
* `j_64.ts:269` (cutOnScreen, W7 checklist line and W8 link page): `waitFor({ timeout: 120_000 })` → `waitFor({ state: "attached", timeout: 120_000 })`. The crash site.
* `j_64.ts:323` (W7 Copilot 401 resume, staff; feeds `done7c`): `waitFor({ timeout: 120_000 })` → `waitFor({ state: "attached", timeout: 120_000 })`.
* `j_66.ts:88` (uploadOn(), staff checklist line; feeds `done`): `waitFor({ timeout: 60_000 })` → `waitFor({ state: "attached", timeout: 60_000 })`.

Every `ok(...)` after these waits is unchanged. No step asserts on the link page's status words being shown (W8 asserts paused, Resumed N%, no refusal, the stored file and sha256, Received, fit), so no assertion needed rewording for QA-847; `walk()`'s returned `words` is read by no step. W4's "the status line is empty" check (line 164) is unchanged.

## Done when
`j_64.ts` and `j_66.ts` each exit 0 locally on a fresh copy of main (5cf88b49d0 plus this branch), run as the nightly does (`cloud-setup.sh`, then `node studio/tests/journeys/walk.mjs studio/tests/journeys/<j>.ts <out>`, each on its own isolated copy).

## Checks
j_64 tail:
```
PASS  R1.64 W7: the line on screen reads Received after the upload
PASS  R1.64 W8 fail: the partner's own link asking for the principal's checklist line → 404, nothing staged — {"session":true,"status":404,"text":"No such c
PASS  R1.64 W8: on a Pixel 7, on the partner's own link page, offline mid-upload "Upload paused: reconnecting" and nothing stored yet; back online "Resumed, N%"
PASS  R1.64 W8: the file is on the partner's line once with the original's sha256, uploaded by the person, the line Received (the page says so); a repeated fini
PASS  R1.64 W8: the link page fits the phone (no sideways scroll) — 0
PASS  J-64: no page error in any walk — []
27/27 passed
journey j_64: exit 0
walk j_64: 27 PASS, 0 FAIL; 0 video, 6 trace, 20 step screenshots → <out>/walk-j_64
```
j_66 tail:
```
PASS  J-66 W5: at 400 px the line shows its file and words, no sideways scroll, no serious axe violation — {"held5":1,"fits":true,"bad":[]}
PASS  J-66 W5: at 1024 px the line shows its file and words, no sideways scroll, no serious axe violation — {"held5":1,"fits":true,"bad":[]}
PASS  J-66 W6: no page error during the walk — []
16/16 passed
journey j_66: exit 0
walk j_66: 16 PASS, 0 FAIL; 0 video, 1 trace, 13 step screenshots → <out>/walk-j_66
```
Before (nightly 49950822396): j_64 exit 1, 23 PASS, 0 FAIL, timeout at :269. After: j_64 27 PASS 0 FAIL exit 0; j_66 16 PASS 0 FAIL exit 0.

## Proof
The next nightly's walks batch 3 shows "PASS j_64" and j_66 PASS; Desk 5 links that run for FILM-1-READY line 6.

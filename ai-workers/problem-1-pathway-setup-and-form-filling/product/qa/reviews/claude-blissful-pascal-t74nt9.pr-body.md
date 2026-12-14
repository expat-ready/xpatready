Title: evidence: R1.80 — PL-6: the silent demo film and the live-demo how-to on the re-worded script (12 of 12 scenes), in the private home

Test only: one file under `studio/tests/demo/` (not in any suite) and this body file. No app code, schema or contract. The film and the how-to page are in the private home (AGENTS rule 10), as the row's touch list says. US$0, live AI off.

## Explainer
What changed: the silent fallback film of the 3-minute demo script and the one-page "how to run the live demo" are re-made for the script as it stands on main 2a770bec5d (Lead 9 re-worded scenes 5 and 8–11 after the rehearsal). Both are in `expat-ready/private` branch `claude/blissful-pascal-t74nt9`, `demo/2026-12-14-pl6/` (commit 925af3c): `video.webm` (1440 × 900, no sound), 12 screenshots, `capture.json`, `HOW-TO-RUN-THE-LIVE-DEMO.md`. The capture script films scene 9 as the script now says: Submission's "Prepared by · Reviewed by: Case officer · Representative". Step 4 picks the representative once the list has loaded.
Why: PL-6's film and how-to of 12 Dec (private branch `claude/beautiful-noether-2gtdb3`) were made before the re-wording. The cloud copy could not record video until the Founder desk allowed Playwright's download hosts (14 Dec ~15:35 IST, after Lead 2's agreement on this PR).
What could break: nothing in the app; the capture runs only by hand, on an isolated copy.

## Plan
1. Make the capture record in the cloud copy with the pinned Playwright 1.64.1 and its own ffmpeg-1013: try 1 refused by the network (below); hosts allowed by the desk; then `PLAYWRIGHT_BROWSERS_PATH=$HOME/pw-ffmpeg npx playwright install ffmpeg` downloaded ffmpeg-1013 (the image's Chromium linked into that folder). **Done.**
2. Bring the capture's steps to the re-worded scenes, film, put the film next to the how-to page in the private home. **Done.**
3. Review, label.

## Done when; stop after 3 tries
* The row's: `capture-demo.ts` exits 0 on an isolated copy after `demo-golden.sh`: every scene of DEMO-SCRIPT PASS in order, no IR-1 chrome string in the page text at any scene, no page error (`capture.json` verdict PASS); the how-to page names each scene's URL and its fallback; both in the private home with the main commit they were made on.

## Checks and results
* `videoGap()` before: `no video: Playwright's ffmpeg-1013 is not installed (/opt/pw-browsers/ffmpeg-1013/ffmpeg-linux)` (the image has ffmpeg-1011). Try 1 of `npx playwright install ffmpeg` was refused: `request blocked: no rule or allowlist entry allows host "playwright.download.prss.microsoft.com"` (and `cdn.playwright.dev`). After the desk allowed both: `FFmpeg (playwright ffmpeg v1013) downloaded to /root/pw-ffmpeg/ffmpeg-1013`; `videoGap()` → null.
* Run 1 (main's capture steps, copy `pl6cap` :4486): **12/12, exit 0** (it also showed the database was not started; started with the cloud wrapper `pg_ctl`).
* Run 2 with step 9 re-worded: 10/12, exit 1: scene 4 `page.waitForURL: Timeout 15000ms` (the screenshot: Prepare retainer says "Choose the representative." while the select shows a name; the click came before the list loaded), so scene 5 had no signing link. Step 4 now waits for the list and selects the representative.
* Run 3 (a1dd4c94f7's script, fresh copy `pl6cap` :4486, `studio/var/demo-capture/2026-12-14T10-13-57`): **12 of 12 PASS, exit 0**; every scene 0 chrome strings, 0 page errors; scene 9 note `Prepared by · Reviewed by: Case officer · Representative`; `video.webm` 9.8 MB. `capture.json`: head 7061a7fb39 plus the uncommitted edit committed unchanged as a1dd4c94f7; app = main 2a770bec5d; origin/main as fetched 71280c0cf4.
* Mutation run (`--recording-off`, copy `pl6mut` :4487): **7 of 12, exit 1**; scenes 6–10 FAIL naming `Acting as, Simulated, (simulated), Stand-in chip, (as …) suffix`.
* `run-suites.sh --changed origin/main..HEAD` chose the whole shared set (capture-demo.ts is reached through cp1-family.ts, as in #7002) and was stopped at this lane's 15-minute limit (exit 124). So, per `/next` §4, only the touched file ran here (the capture, above), and the PR's GitHub check runs the rest. `graph.mjs --check` **exit 0**; `count-any.mjs --against origin/main` **exit 0** (413 = 413).
* **Review round 1** (a1dd4c94f7, `Reviewer: Approve`, 0 Important, 3 Nit, 4 Pre-existing; the reviewer re-ran the capture on its own copy `pl6rev` :4493: **12 of 12, exit 0**). Answers:
  * Nit 1 (step 4 waits for the Representative list, not the Template list): not fixed here; a code change means a re-film and a new round. Carried to the follow-up row below.
  * Nit 2 (how-to line 36 "the prospect the reset marks won"): fixed in the private home, 5314aea ("once #6799 has merged").
  * Nit 3 (scene 9's "Prepared by · Reviewed by" text recorded, not checked): not fixed here; carried to the follow-up row.
  * Pre-existing 4 (`capture.json` head/main provenance): the true provenance is in this body (film on 7061a7fb39 plus the edit committed unchanged as a1dd4c94f7; app main 2a770bec5d). Carried to the follow-up row (record a dirty tree and `git merge-base`).
  * Pre-existing 5 (Prepare retainer's stale "Choose the representative." and no wait state, `retainer-card.tsx`): Question 2 below, for qa.
  * Pre-existing 6 (the script's scene 9 fallback, `demo-script-2026-12.md:49-50`, still names the replayed AI review): for the Lead (the script's owner).
  * Pre-existing 7 (a clipped "Retai…" left of the case page's sticky bar in shots 09–10): for qa as a visual Minor.
* The how-to page checked by hand against the script's Scenes table and "If a scene fails on the day": 12 scenes, each with its URL and a fallback.

Mutation: capture-demo.ts --recording-off on a fresh isolated copy -> exit 1, scenes 6-10 FAIL naming the demo chrome (Acting as, Simulated, Stand-in chip)
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (PL-6, DEMO-RECORD, DEMO-REHEARSAL), the open PRs (none for PL-6 or a demo capture, 14 Dec; #6799 seeds a won prospect, QA-1082, not touched here), git log origin/main --grep PL-6 (#6536 the capture script, #7002 its arguments), qa/BUGS.md (QA-1117, fixed by #7002) and the private home's branches (found `claude/beautiful-noether-2gtdb3`: the 12 Dec film, made before the script's re-wording; this film replaces it); none duplicates this.
Docs read: none (no new library API; `npx playwright install ffmpeg` is the pinned release's own command; `selectOption` and `waitFor` are used as elsewhere in these checks)

On the demo: nothing changes on :4400.
Cost: US$0. Context share: low.

## Questions
1. **Scene 5 is filmed as the signing link, not the "Signed" status.** Main's golden copy has no won prospect (all 5 prospects active), so the script's "Signed" status cannot be shown until #6799 (QA-1082) merges. The film stops at the signing link's step 2, as the 12 Dec film did, and the how-to says so. Recommendation: accept for PL-6; after #6799 merges, change step 5 and re-film (one run, about 6 minutes).
2. **For qa:** Prepare retainer can say "Choose the representative." while its select shows a name, if Prepare is clicked before the list has loaded (run 2's screenshot). Recommendation: qa checks it as a possible Minor in `retainer-card.tsx` (the select shows a name its state does not hold).
3. **Follow-up row (recommendation):** PL-6b, after #6799 merges: step 5 films the won prospect's "Signed" status; step 4 also waits for the Template list (Nit 1); step 9 fails unless a reviewer is named (Nit 3); `capture.json` records a dirty tree and the merge-base (Pre-existing 4); re-film once (about 6 minutes).
4. **The 12 Dec private branch.** Recommendation: leave `claude/beautiful-noether-2gtdb3` unmerged; the Lead merges `claude/blissful-pascal-t74nt9` into the private main.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJvwmj7p8gUi1kUXb6

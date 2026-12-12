**What and why.** PL-6 (CR-830, BACKLOG row PL-6; R1.80 "Demo cut"; P-944, P-989, P-990). Demo video support on the golden copy, without repeating DEMO-RECORD (the founder's voiced video). This adds the one public part, a capture script under `tests/demo/` (not in any suite). The silent fallback film it made and the one-page "how to run the live demo" are in the private home (AGENTS rule 10): expat-ready/private, branch `claude/beautiful-noether-2gtdb3`, folder `demo/2026-12-12-pl6/` (commit ca79b49).

evidence lane: no app code changes.

**Plan.**
* `prototype/studio/tests/demo/capture-demo.ts` does the whole capture in one run:
  * starts a fresh isolated copy (never :4400) and runs PL-2's reset (`tools/demo-golden.sh`);
  * turns on IR-1's recording mode before the first page;
  * walks each scene of `design/demo-script-2026-12.md` (DEMO-SCRIPT, #6510) in order, on one Chromium page at 1440 × 900, with Playwright's own video recording (silent by nature; no new tool).
* It reads the scenes from the script itself and fails if a scene has no step, so PL-6 adds no scene.
* At each scene it takes a screenshot and checks the page text against IR-1's demo strings. Those are read from `check_ir1_recording_browser.ts`'s CHROME list, so the two cannot drift. It also checks for page errors.
* The golden copy has no retainer template, so the capture uploads the starter template by screens before filming (off the video), as J-53 does. Nothing is written by SQL.
* Scene 1 is filmed signed out, because IR-12 sends a signed-in firm member from `/` to Home. The Owner signs in at scene 2.
* `--recording-off` is the mutation switch.
* Output (git-ignored): `studio/var/demo-capture/<stamp>/`, holding `video.webm`, one PNG per scene and `capture.json` (per scene: verdict, URL, chrome found, errors, notes, and the commit).

**Checks and results** (each command and its exit code):
* **The check:** `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/demo/capture-demo.ts pl6cap 4486` (from `prototype/`, branch head 06e96910da after review round 1; the app as on main 7343284484, origin/main 2e3f756857 then; run 2026-12-12T04-31-47). **Exit 0, 12 of 12 scenes PASS.** None of IR-1's demo strings shows at any scene and there are no page errors. Scene 7 is reached by the officer's hand-off button. `video.webm` is 10.8 MB. Review round 1 (Changes on 00c219d6): I1 hand-off count read after the click, fixed (read before); N1 scene 5 reason, fixed (a local copy has a test signing page); N2 `capture.json` now records head and main; N3 every chrome entry must parse, else exit 2. Reset PASS (pipeline values in 4 stages; 3 of 4 filings submitted).
* **Mutation:** `… capture-demo.ts pl6mut 4487 --recording-off` (recording mode stays off): **exit 1, 7 of 12 scenes**. Scenes 6–10 (the case side) FAIL, each naming the strings: "Acting as", "Simulated", "(simulated)", the "Stand-in" chip and the "(as …)" suffix (scene 7 names the first three). Scenes 1–5 and 11 show no demo chrome even with recording off, as IR-1 expects.
* **Tries: 3** (the brief allows 3).
  * Try 1: 9/12. Scene 1 failed because `/` sends staff to Home, so scene 1 is now filmed before sign-in. Scene 4 failed for a missing fee, and scene 5 depended on it. Video was missing: this cloud image has Playwright's ffmpeg-1011, but this Playwright needs ffmpeg-1013.
  * Try 2: 11/12. Scene 5's button is named "Confirm code".
  * Try 3: 12/12.
* **Video in this cloud session:** the run pointed `PLAYWRIGHT_BROWSERS_PATH` at a scratch folder of links to `/opt/pw-browsers`, with the system's `/usr/bin/ffmpeg` as `ffmpeg-1013`. No system file and no Playwright install changed. Without video the script stops with exit 2 and says why (`videoGap()`, as `record.ts` uses). On the Mac it records with Playwright's own ffmpeg.
* `eslint` on the script: clean. `count-any`: no rise.

**What the capture found (for the rehearsal and DEMO-RECORD).** These are in the how-to's "If it fails" column:
* **Scene 5:** the film stops at step 2 of the branded signing door, "Agree to sign electronically". On a local copy, step 3 opens the test signing page ("Test signing page (no real signature)"), which must not be filmed, and paying needs a connected payment account, which a local copy has not. The script's fallback (the "Signed" status, R1.55) applies.
* **Scene 9:** after the reset, the family case has no replayed AI review. Review shows "No findings", which answers #6510's question with "not there". The fallback (Rules line, "a person decides") applies.
* **Scene 7:** the officer's hand-off button takes the film to the client's questionnaire (`/cases/<id>/questionnaire`), not `/link`. Round 1's note "no hand-off button showed" was wrong: the capture read the button after the click had left the page (fixed).
* **Scene 4:** the golden reset has no retainer template. The how-to has the founder upload the starter template once before the call.

**Before and after:** nothing visible in the app (a test script)

**On the demo:** nothing (no run on :4400)

**Cost:** US$0 (live AI off, no keys, no vendor call: stripe.com and the fake signing hosts are blocked in the browser)

**Context share:** about 60% of this session.

**Risk:** low. One new test script, run by hand and not in any suite. No app, pipeline or record file changes.

**How to revert:** revert this PR.

**Questions** (each with your recommendation):
* Question for the tech lead: the capture and how-to are on a branch of expat-ready/private (`claude/beautiful-noether-2gtdb3`, `demo/2026-12-12-pl6/`), because lanes push only to their own branch. **Recommendation:** merge it into private main, or tell me the folder you want.
* Question for the tech lead: should the golden reset (PL-2) seed one retainer template? It would make the live run shorter; today the how-to covers it by hand. **Recommendation:** a small runtime row after the video, not before Sun 13 Dec.

Docs read: playwright@1.64.1 Video.saveAs, Video.delete, Video.path (the package's own docs, `node_modules/playwright-core/types/types.d.ts`, interface Video; playwright.dev is not reachable from this session). `recordVideo` as `tests/journeys/record.ts` already uses it.

**Done when:** the capture shows every scene of DEMO-SCRIPT in order with none of IR-1's demo strings in the page text at each scene and no page error, exit 0 ✔ · the mutation (recording off) fails it ✔ · the how-to names each scene's URL and its fallback ✔ · both are in the private home (expat-ready/private b328b92) with the commit they were made on (head 06e96910da, app as on main 7343284484) ✔. Stop after 3 tries.

Mutation: `--recording-off` keeps IR-1's recording mode off, and the capture exits 1, naming the demo chrome it finds at each scene.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs, git log origin/main and qa/BUGS.md for PL-6, DEMO-VIDEO, DEMO-RECORD, DEMO-REHEARSAL, "tests/demo" and "capture"; none. DEMO-SCRIPT (#6510) wrote the scenes; this PR adds no scene.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRZURAHHBrgY41keZf

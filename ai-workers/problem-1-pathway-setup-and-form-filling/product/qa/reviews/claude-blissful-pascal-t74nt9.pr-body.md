Title: evidence: R1.80 — PL-6: the live-demo how-to on the re-worded script; the silent film is blocked on ffmpeg-1013 in the cloud (records only)

Records only: this body file. No app code, no test, no schema. The how-to page is in the private home (AGENTS rule 10), as the row's touch list says. US$0, live AI off.

## Explainer
What changed: the one-page "how to run the live demo" is re-written for the demo script as it stands on main 2a770bec5d (Lead 9 re-worded scenes 5 and 8–11 after the rehearsal). It names each scene's URL and its fallback. It is in the private home, `expat-ready/private` branch `claude/blissful-pascal-t74nt9`, `demo/2026-12-14-pl6/HOW-TO-RUN-THE-LIVE-DEMO.md` (commit 83aeb8c).
Why: PL-6's how-to and film of 12 Dec (private branch `claude/beautiful-noether-2gtdb3`, never merged into the private main) were made before the re-wording; their scenes 5 and 9 show what the script no longer says.
What could break: nothing in the app. The silent film is **not** re-made: the cloud copy cannot record video (below).

## Plan
1. Make the capture record in the cloud copy with the repository's pinned Playwright (1.64.1) and its own ffmpeg (1013). **Blocked: refused by the network (quoted below); the exact change is a PR comment for the tech lead.**
2. The how-to page on the current script, in the private home. **Done.**
3. When ffmpeg-1013 is there: bring `capture-demo.ts` steps 5 and 9 to the re-worded scenes (5: the won prospect's "Signed" status, not the signing link; 9: Submission's "Prepared by · Reviewed by", not Review), run it on an isolated copy, put `video.webm`, the 12 screenshots and `capture.json` next to the how-to page, review, label.

## Done when; stop after 3 tries
* The row's: `capture-demo.ts` exits 0 on an isolated copy after `demo-golden.sh`: every scene of DEMO-SCRIPT PASS in order, no IR-1 chrome string in the page text at any scene, no page error (`capture.json` verdict PASS); the how-to page names each scene's URL and its fallback; both in the private home with the main commit they were made on.
* Now: how-to page done; the film is not (step 1 blocked). Stop after 3 tries on the same failure; a refused step at most two tries, never another route.

## Checks and results
* `node -e 'require("./acceptance/lib/launch-options.cjs").videoGap()'` in `studio/` → `no video: Playwright's ffmpeg-1013 is not installed (/opt/pw-browsers/ffmpeg-1013/ffmpeg-linux)`; the image has `/opt/pw-browsers/ffmpeg-1011` only. `capture-demo.ts` stops with exit 2 on this line before it starts a copy.
* Try 1, `PLAYWRIGHT_BROWSERS_PATH=<scratch> npx playwright install ffmpeg` (Playwright 1.64.1's own installer, ffmpeg only, outside the image) → refused, exit 1: `Error: Download failed: server returned code 403 body 'request blocked: no rule or allowlist entry allows host "playwright.download.prss.microsoft.com"'` and the proxy: `cdn.playwright.dev:443 — connect_rejected, HTTP 403 (this session's network settings don't allow this host)`. Not retried: the same command would meet the same rule.
* The how-to page was checked by hand against the script's Scenes table and its "If a scene fails on the day" list on 2a770bec5d: 12 scenes, each with its URL and a fallback.

Mutation: not applicable yet (no code changed); the capture's own mutation is `capture-demo.ts --recording-off`, which must exit 1 naming the chrome, run with step 3.
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (PL-6, DEMO-RECORD, DEMO-REHEARSAL), the open PRs (none for PL-6 or a demo capture, 14 Dec), git log origin/main --grep PL-6 (#6536 the capture script, #7002 its arguments), qa/BUGS.md (QA-1117, fixed by #7002) and the private home's branches (found `claude/beautiful-noether-2gtdb3`: the 12 Dec film and how-to, made before the script's re-wording); none duplicates this.
Docs read: none (no new library API; `npx playwright install ffmpeg` is the pinned release's own command)

On the demo: nothing changes on :4400.
Cost: US$0. Context share: low.

## Questions
1. **Question for the tech lead: the network change ffmpeg-1013 needs** (exact change in the PR comment). Recommendation: allow `cdn.playwright.dev` and `playwright.download.prss.microsoft.com` in this cloud environment; then the lane runs `npx playwright install ffmpeg` from `studio/` and films. Or run the capture on the Mac, where `playwright install` already works.
2. **The 12 Dec private branch.** Recommendation: leave `claude/beautiful-noether-2gtdb3` unmerged in the private home; the new film replaces it next to this how-to page.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJvwmj7p8gUi1kUXb6

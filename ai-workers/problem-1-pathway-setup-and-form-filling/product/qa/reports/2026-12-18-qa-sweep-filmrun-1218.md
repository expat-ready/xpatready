# qa explore: a full film run (QA-SWEEP-FILMRUN, R1.80), 18 Dec 2026

Cloud qa lane, brief `night/briefs/2026-12-18-12.md` on branch lead/2026-12-18-l21b (Lead 21). Live AI off, US$0. Rehearsal on today's main, not the final take.

* **main:** 05a5c7bc13ea34c554395139410cc1d8c83840b5 (the copy ran this tree; capture.json `head` = `main` = this sha)
* **Duplicate check (14:37 UTC / 20:07 IST):** no branch `claude/qa-sweep-filmrun*` on GitHub; no open PR for this sweep (open film-path PRs seen: #7749 bug batch B, #7522 staging people; neither touches the recorder).
* **Recorder:** `studio/tests/demo/capture-demo.ts`, one fresh isolated copy per run (reset by `tools/demo-golden.sh` inside the recorder), 1440 × 900, recording mode on.

## Verdict
**Run 1: 12 of 12 scenes PASS; the run still exits 1 because the video could not be saved. Cause: the cloud machine, not the product or the recorder.** Run 2: see below.

## Commands and exit codes
| # | Command (from `prototype/`) | Exit | Result |
|---|---|---|---|
| 0 | `bash product/tools/cloud-setup.sh` (repo root) | 0 | studio built; apt.postgresql.org refused by the proxy (403), not needed |
| 1 | `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/demo/capture-demo.ts name=qafilm1 port=4471` | 2 | refused before any scene: "usage: no video: Playwright's ffmpeg-1013 is not installed (/opt/pw-browsers/ffmpeg-1013/ffmpeg-linux)" |
| 2 | same, with `PLAYWRIGHT_BROWSERS_PATH=<scratch folder>` (links to /opt/pw-browsers, plus ffmpeg-1013 → the image's ffmpeg-1011; the remedy the recorder's own message names) | 1 | **12/12 scenes PASS**; then "video.saveAs: ENOENT … page@….webm"; 6 min 23 s |
| 3 | minimal repro: Playwright 1.64.1, one blank page, `recordVideo`, same folder | 0 | no .webm written, same ENOENT on saveAs (no app, no recorder) |
| 4 | run 2: as #2, `name=qafilm2 port=4472` | see Run 2 | |

## Run 1 scenes (capture.json, 14:44–14:46 UTC)
| Scene | Verdict | URL | Notes from the recorder |
|---|---|---|---|
| 1 The problem, the front door | PASS | /pricing | |
| 2 A firm signs up and gets ready | PASS | /home | sign-up shown, not submitted (script's fallback) |
| 3 A lead becomes a prospect | PASS | /front-office/prospects/… | conflict check "No conflict" saved |
| 4 Retainer out | PASS | /front-office/retainers/… | from "Standard retainer (version 1)", Sample fee as version 2, sent |
| 5 The client signs | PASS | /sign/… | stops at step 2 by design (test signing page and payment not filmed locally) |
| 6 The case opens itself | PASS | /cases/… | |
| 7 Asked once | PASS | /link?part=1 | hand-off read as words (QA-1302); family member agreed |
| 8 Forms fill themselves | PASS | /cases/…#forms | |
| 9 A person decides | PASS | /cases/…#forms | Prepared by · Reviewed by: Case officer · Representative |
| 10 Readiness, then submitted | PASS | /cases/…#forms | readiness "Not ready Readiness 77%" |
| 11 Trust | PASS | /platform/trust | |
| 12 Next: AI workers | PASS | /platform/trust | title card "Concept: not built" |

No demo chrome string found on any scene; no page error on any scene. Shots looked at by eye: 10 (Submission to IRCC, three people Submitted, receipts, UCI) and 12 (title card) read as the script says.

## Causes, with proof
1. **Video not saved: the cloud machine.** The image ships `/opt/pw-browsers/ffmpeg-1011`; the studio pins Playwright 1.64.1, whose `browsers.json` names ffmpeg revision 1013 (and chromium 1248; the image has 1243, which `launch-options.cjs` already falls back to). Without 1013 the recorder refuses (exit 2, by design: "the capture IS the video"). With 1011 linked in as 1013, every scene passes but Playwright writes no .webm; the same happens with a 10-line script on a blank page (command #3), so neither the product nor the recorder is the cause. Not a product bug: not logged in `qa/BUGS.md`. Fix belongs to the machine: `playwright install ffmpeg` of the pinned release (CI does this), or a cloud image with ffmpeg-1013. Shots and capture.json are unaffected.
2. **Recorder wording (Minor, recorder, not logged as a row):** after 12 PASS lines and the video error, the last line reads "FAIL  12 of 12 scenes", which reads as if scenes failed. Better: "FAIL  12 of 12 scenes passed; the video was not saved". Suggestion, *Later* · *Scaffolding*.

## Observations (not logged)
* Scene 10 shot: the workspace tab strip shows "C-2026-00" cut at the tab's edge next to "Retainer ×". Case-name wording is QA-1305's area; the tab width is the shell look the brief says is still changing.

## Bugs
0 new Blocker, 0 new Major, 0 new Minor rows (run 1). Number block reserved if needed: QA-1900 to QA-1909 (clear of main's highest, QA-1460, and the open PRs).

## Questions for the tech lead
* Video on a cloud lane needs Playwright's ffmpeg-1013. Recommendation: the final take films on the Mac or on GitHub's runners (both install it), and the cloud image question goes to the founder's environment settings; nothing to change in the app.

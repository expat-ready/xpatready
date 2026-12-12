# qa milestone DEMO-REHEARSAL — timed rehearsal of the 3-minute demo script, 12 Dec 2026

Row DEMO-REHEARSAL (CR-838). Started by Founder desk 25 on the founder's go ("Go both", 12 Dec 15:0x IST). Script: `design/demo-script-2026-12.md`. qa lane, cloud, US$0, live AI off, no app code changed.

**Copy.** L-PIPE11 (staging Sample reset) is **not merged** (`git log origin/main --grep L-PIPE11`: only its shaping commit 874096ce7a), so per the row this ran on **isolated golden copies**: a fresh `tools/isolated.sh` copy each run (`qa_reh1` :4474, `qa_reh2` :4475, `qa_probe` :4476, `AI_LIVE=off`), reset with `bash studio/tools/demo-golden.sh <port>` (PASS each time: "values in 4 stages (CONSULT, ENGAGED, PROPOSAL, QUALIFIED) · 3 of 4 filings submitted · residue names left: none"), IR-1's recording mode on, 1440 × 900. **Main commit 944383147c** (the copy ran exactly that commit).

**How.** `tests/qa/check_demo_rehearsal_20261212.ts` is PL-6's capture (`tests/demo/capture-demo.ts`) copied with two changes only: it times each scene and the whole walk, and it does without a video when Playwright's ffmpeg is missing (it is, in this cloud copy). It walks each scene of the script in order, screenshots it, and fails a scene on a failed step, a page error or one of IR-1's chrome strings. Then I read every screenshot as a viewer against the script's "What the viewer sees" column, and probed scenes 8 to 11 by screens on the third copy. Stop rule: 2 tries per failing step (the walk, then the probe).

## Verdict: **not ready to film as written.** 7 of 12 scenes pass; 5 fail against the script (scenes 5, 8, 9, 10, 11). There are 0 page errors and 0 demo-chrome strings in all 3 runs. The timing fits easily.

Mechanically the walk is green: 12 of 12 PASS in all three runs (exit 0). That counts steps, page errors and chrome strings only. It does not check that the screen shows what the words say, and that is where the 5 failures are.

## Scenes

Time = the walk's seconds on screen (runs 1 / 2 / 3), including PL-6's viewer holds. Voice = the script's words at 150 words a minute. A scene takes the longer of the two.

| # | Scene (slot) | Walk s (r1/r2/r3) | Voice s | Verdict | Screenshot | What the viewer sees |
|---|---|---|---|---|---|---|
| 1 | Front door (15 s) | 4.2 / 4.2 / 4.2 | 12.4 | **Pass** | 01-the-problem-the-front-door.png | Pricing: Solo, Team, Firm, "No card needed … prices are Sample", "Start free trial" |
| 2 | Sign up, get ready (15 s) | 8.8 / 8.8 / 8.3 | 7.2 | **Pass (on the script's fallback)** | 02-a-firm-signs-up-and-gets-ready.png | Sign-up form shown but not submitted; Home on the Sample firm: "Get your firm ready · 3 of 6 done". The submit is not tested here |
| 3 | Lead → prospect (20 s) | 11.1 / 11.0 / 11.1 | 9.2 | **Pass** | 03-a-lead-becomes-a-prospect.png | Pipeline with 4 valued stages; prospect: "Cleared: no conflict found · Elena Marchetti"; identity check present below |
| 4 | Retainer out (15 s) | 13.8 / 13.2 / 13.3 | 10.4 | **Pass** | 04-retainer-out.png | Retainer from the uploaded template, items (a)-(z) ticked, "Version 2 sent." (the last frame leaves the left two thirds blank: scroll before filming) |
| 5 | Client signs and pays (15 s) | 9.9 / 8.3 / 9.9 | 7.6 | **Fail — QA-1082** | 05-the-client-signs-and-pays.png | Branded signing page, code accepted, stops at step 2. No signature or payment on a local copy |
| 6 | Case opens itself (15 s) | 5.3 / 5.3 / 5.4 | 8.4 | **Pass (with a warning)** | 06-the-case-opens-itself.png | "Priya Raman family · Visitor visa", Partner + 2 children, representative, "Release 7". The readiness card in shot reads "Not ready · 77%" (QA-1081) |
| 7 | Asked once (15 s) | 7.0 / 7.0 / 7.5 | 6.4 | **Pass (with a Minor)** | 07-asked-once.png | Client questionnaire "107 of 107 parts done". There is no group left to answer (QA-1084) |
| 8 | Forms fill themselves (15 s) | 6.3 / 6.3 / 6.4 | 7.6 | **Fail — QA-1081** | 08-forms-fill-themselves.png | Opens on "Moved to Release 7 … Filed another way now (3) … No longer required (3)"; the copy is "Out of date: Facts changed since this copy was made" |
| 9 | A person decides (20 s) | 6.1 / 6.1 / 6.1 | 10.0 | **Fail — QA-1080** | 09-a-person-decides-the-guardrail.png | No "Confirm & use", no "Replayed"; Review "0 open … No findings"; the Review page has no saved AI review for these values. The fallback is empty too |
| 10 | Ready to file, submitted (15 s) | 5.6 / 5.6 / 5.6 | 6.0 | **Fail — QA-1081** | 10-ready-to-file-submitted.png | Submission part passes (3 recorded read-only, numbers, receipts, "Reviewed by: Representative"); but "Ready to file" shows "Blocks: fix it" and "Must fix: The representative of record has not reviewed this filing" |
| 11 | Trust (12 s) | 10.2 / 10.4 / 10.2 | 9.2 | **Fail — QA-1083** | 11-trust.png | Screens say "In progress" for walls and the audit chain and "Still to wall: 1 table (case files)", while the words say "enforced … here is the proof" |
| 12 | Concept card (8 s) | 5.0 / 5.0 / 5.0 | 7.6 | **Pass** | 12-next-ai-workers-concept-not-built.png | "Concept: not built · Next: AI workers" |

**Total time.** Walk: **94.1 s / 91.9 s / 93.9 s**. Each scene at the longer of walk and voice: about **113 s (1:53)** against the 3:00 script and the row's 4-minute limit. No scene runs past its slot. Scene 4 (13.8 s of 15) and scene 12 (7.6 s of voice for 8) are the tightest.

**Screenshots.** These are run 1's (`studio/var/demo-rehearsal/2026-12-12T09-34-26/`). The repository git-ignores `product/qa/**/*.png` (.gitignore:79), so they are not committed. Run the check (about 6 min) to make them again: `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_demo_rehearsal_20261212.ts qa_reh 4474` from `prototype/`. Runs 2 and 3 are in `…T09-40-41/` and `…T09-46-42/` (`capture.json` holds each scene's ms, URL and notes).

## Bugs: 0 Blocker · 0 Critical · 4 Major · 1 Minor (new QA-1080 to QA-1084, in `qa/BUGS.md`)
* **QA-1080** Gap, Major: scene 9 has nothing to show on the golden copy (no Confirm & use, no saved AI review, 0 findings).
* **QA-1081** Conflict, Major: scenes 6, 8 and 10. The reset leaves the family case moved to Release 7, its forms out of date, "Not ready · 77%", and the 4th filing blocked waiting for the representative.
* **QA-1082** Gap, Major: scene 5. You cannot sign or pay on a local copy. Staging (L-PIPE11) or the "Signed" fallback is needed, and that fallback was not walked.
* **QA-1083** Conflict, Major: scene 11's words claim more than its "In progress" badges show.
* **QA-1084** Conflict, Minor: scene 7 has no group left to answer.

## Cut-or-fix, for the Lead (DEMO-DATE: a demo row still open at 20:00 IST is cut)
* Scene 9: fix the seed (a saved AI read awaiting Confirm & use, plus a saved review for the family's IMM 5257 on its edition) or **cut**. As it stands the guardrail story, the demo's AI message, is not on screen.
* Scenes 8 and 10: keep the family case on the release the story filed it on and leave the 4th filing ready to file, **or** re-word them: scene 8 becomes "every form for every person, from the same answers" over the Submission tab, and scene 10 drops "Ready to file" and keeps the recorded submissions, which do pass.
* Scene 5: film the "Signed" fallback (walk it first), or film it on staging once L-PIPE11 merges.
* Scene 11: re-word it to match the badges (a script change only).

## Not tested
Sign-up submit (scene 2); the scene 5 fallback (the prospect's "Signed" status); keyboard, zoom and the other widths (out of scope for a rehearsal); staging (L-PIPE11 not merged); the shared demo on :4400 (not present in this cloud copy). The 150-words-a-minute voice timing is an estimate, not a voiced read.

## Questions for the tech lead
1. Scenes 8 to 10: should the runtime lane fix the finished story (the family case left moved to Release 7, the 4th filing blocked), or should the script be re-worded to what the screen shows? I recommend re-wording tonight, because 20:00 IST leaves no time for a seed PR plus a qa retest.
2. Scene 9: cut, or film the Submission tab's "Reviewed by: Representative" as the person-decides moment? I recommend that re-word and keeping "no model is called in this demo".
3. The screenshots are git-ignored: should a copy go to the private home (AGENTS rule 10), or is the check that makes them again enough?

## Suggestions
* *Needed for the proof · Scaffolding:* PL-6's capture should also check each scene's key words (for example "Ready to file", "Confirm & use"), not just its steps, so a green capture means the scene is right.
* *Later · Scaffolding:* install Playwright's ffmpeg in the cloud setup, so the capture can make its video there too.

## Re-walk after #6603 (12 Dec 15:4x-15:5x IST, main ffba4b8b4, fresh golden copy `qa_rewalk` :4477)
The Lead took all four recommendations and re-worded scenes 5 and 8 to 11 in #6603 (no seed change). I re-ran the check (12 of 12 steps PASS, walk **93.1 s**, 0 page errors, 0 chrome) and read the five scenes against the new words, probing by screens. Screenshots: `studio/var/demo-rehearsal/2026-12-12T10-14-51/` (git-ignored; run the check again to make them).

| # | New words (short) | Walk s | Verdict | Evidence |
|---|---|---|---|---|
| 5 | Open the won prospect; show its "Signed" status | 9.3 | **Fail — QA-1082 (widened)** | No won or signed prospect on the golden copy: pipeline "Retainer sent 0 · Won – client 0"; the List's Won – client filter is empty; none of P-00001 to P-00005 shows "Signed". Try 2 of 2, stopped |
| 8 | Forms from the same answers; fee lines with their cited source; forms marked out of date after the move | 6.4 | **Pass** | Forms: "Moved to Release 7 … Out of date"; fees: "Visitor visa fee CAD 100 … Biometrics fee CAD 85 …" with "Sources: IRCC fee list (read 2026-11-02)" |
| 9 | "Prepared by · Reviewed by: Case officer · Representative" | 6.1 | **Pass** | The Submission section shows the line on each of the 3 filings |
| 10 | "Not ready · 77%", the filing waiting for the representative, then a recorded submission | 5.6 | **Pass** | Overview "Not ready · 77% … 3 submitted · 1 not ready"; Ready to file "The representative of record has not reviewed this filing"; 3 submissions "Recorded · read-only" with receipts |
| 11 | Trust cards with badges as shown; "the audit chain verified" | 10.3 | **Fail, Minor — QA-1083 (narrowed)** | The badges now match the words. Verify now answers "Sample firm: its changes are on the demo's own chain, which restarts at each reset", with no "verified". Fix: drop "verified" from the script line |

**Now:** 10 of 12 scenes pass. Scene 5 has nothing to film on the golden copy, so **cut it** (or a seed adds one signed, won prospect). Scene 11 needs one word changed in the script. The total time stays about 1:53 (walk 93.1 s); cutting scene 5 frees 15 s. Result posted on #6602 (issuecomment-7649880015).

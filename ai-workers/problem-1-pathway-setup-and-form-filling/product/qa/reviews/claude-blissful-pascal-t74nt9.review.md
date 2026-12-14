# Review: PR #7076, PL-6 (R1.80 "Demo cut"): the demo capture's steps 4 and 9; round 1

**0 Important, 3 Nit, 4 Pre-existing.** Journey score (reviewer, the one score for this check): **8 / 10, pass**
(report: `qa/reviews/claude-blissful-pascal-t74nt9.journey-test-reviewer-2026-12-14.md`).

Reviewed: head a1dd4c94f7 against origin/main 2a770bec5d (`git diff 2a770bec5d..a1dd4c94f7`: the PR body file and
`prototype/studio/tests/demo/capture-demo.ts`, +9 −7). Test-only capture script, not in any suite; no screen, so the
screen skill's concept, BIC and D1–D20 parts do not apply (no `screens/NN`). Not risky (REVIEW.md §5: no money,
permissions, schema, CI). The builder pushed 9ceecc9f76 and dabb636197 while I reviewed; both touch only the PR body
file (`git diff --stat a1dd4c94f7 dabb636197`), so I did not review them. They count as the next diff-only round.

## Evidence I ran
* My own capture on a clean checkout of a1dd4c94f7's script, isolated copy pl6rev on :4493 (not :4400), live AI off, US$0:
  `capture-demo.ts name=pl6rev port=4493` → **12 of 12 PASS, exit 0** (`studio/var/demo-capture/2026-12-14T10-35-40`,
  log at `/tmp/claude-0/s/874965976397/scratchpad/review-run.log`). Scene 4 note: "prepared from the template, a Sample
  fee saved as version 2, sent". Scene 9 note: "Prepared by · Reviewed by: Case officer · Representative" (the
  script's exact words). With the builder's run that makes two passes.
* The builder's mutation (`--recording-off`, `mut.log`) → exit 1. Scenes 6–10 FAIL and name "Acting as", "Simulated",
  "(simulated)", "Stand-in chip" and "(as …) suffix", so the chrome check has teeth.
* Private home `demo/2026-12-14-pl6/` (branch claude/blissful-pascal-t74nt9, commit 925af3c): the how-to, `capture.json`
  (verdict PASS, 12 scenes in script order, no chrome, no errors), 12 PNGs and `video.webm`. I looked at shots 04, 05,
  09 and 10.

## The change against what it claims
* **Step 9** (`capture-demo.ts:220-224`) now scrolls to `[data-prepared-reviewed]`. That is `web/src/runtime/submission.tsx:147`,
  inside `[data-submission]`, the script's scene 9 as re-worded on 12 Dec ("Scroll to Submission; show Prepared by ·
  Reviewed by"). Shot 09 shows "Submission to IRCC · Recorded · read-only" with "Case officer · Representative". **Met.**
* **Step 4** (`:174-178`) waits until a real Representative option is attached, then picks one. This matches
  `retainer-card.tsx:44` (the "Choose the representative." guard when `repId` is empty) and `:84` (the placeholder at
  option index 0, so `index: 1` is the first real person). Two runs passed. It fixes the root cause for the
  representative list, but not for the template list (N1).
* **Scene 5, known and deliberate.** My judgement: **not Important for this PR.** The script's scene 5 needs a won
  prospect. The golden copy on 2a770bec5d has none, and the seed that wins one is the open PR #6799 (QA-1082, still open,
  REST API, 14 Dec). This diff does not touch step 5. Its film follows the script's own boundary ("a local copy cannot
  sign or pay"; do not film the test signing page). Both the how-to (lines 14-17, 44) and `capture.json` state the
  deviation, so it is not silent. But the row's done-when, "every scene of DEMO-SCRIPT", is **not fully met** for scene 5
  until #6799 merges. So PL-6 should not be recorded as fully done on this PR alone (see Questions).
* **How-to against the script.** All 12 scenes are there in order, each with its URL and a fallback. The fallbacks for 2,
  5 and 7 match the script's "If a scene fails" list, and section 3 repeats its "any other scene: re-run demo-golden.sh and
  restart" rule and its "Do not film" list. The main commit 2a770bec5d is named. **Met**, apart from N2.

## Findings
1. **Nit: half-fixed race** (symptom for templates). `capture-demo.ts:176-178`: the step waits only for the Representative
   list. The Template list loads at the same time (`retainer-card.tsx:23`), and `templateId` is set only by the effect at
   `:25`. A slow template load would still hit "Choose the template." and fail scene 4, with the 800 ms hold as the only
   guard. Fix: also wait for the Template select's value to be non-empty, e.g.
   `await prep.getByLabel("Template").locator("option:not([value=''])").first().waitFor({ state: "attached" })`.
2. **Nit: wording contradicts itself** (private how-to). `HOW-TO-RUN-THE-LIVE-DEMO.md:36` says "`<won prospect>` is the
   prospect the reset marks won", but on 2a770bec5d the reset marks none (line 14 says so). Fix: "… the prospect the
   reset marks won once #6799 has merged".
3. **Nit: the note proves nothing about the content** (scene check). `capture-demo.ts:223` records the
   Prepared/Reviewed text but does not check it. "Self-reviewed" or "Not reviewed (…)" (`submission.tsx:147`) would still
   PASS while the voice-over says "who reviewed". Fix: fail the scene unless the text matches
   `/· (?!Self-reviewed|Not reviewed)/`.
4. **Pre-existing: provenance not recorded** (`capture-demo.ts:43`). `head` is `git rev-parse HEAD`, with no
   dirty-tree flag, and `main` is the fetched origin/main, not the app's base. The private `capture.json` says head
   7061a7fb39 and main 71280c0cf4. The film ran 10:13-10:18 UTC, on an uncommitted tree, before a1dd4c94f7 was committed
   at 10:19:12. The how-to's "script commit a1dd4c94f7, app main 2a770bec5d" is right (my clean run confirms the
   script), but the file cannot show it. Fix (later row): record `git status --porcelain` non-empty as `dirty` and
   `git merge-base HEAD origin/main` as `base`.
5. **Pre-existing: stale field error and no wait state** (app, `retainer-card.tsx:44,71,84`). Clicking "Prepare retainer"
   while the lists are still loading shows "Choose the representative.". The effect at `:26` then pre-selects the
   preparer, and the error stays under a select that now shows a name. This is the 14 Dec failure, and a person would hit
   it too. Fix: disable the button while `reps.isPending || templates.isPending`, and clear the field error when the
   effect sets `repId`/`templateId`.
6. **Pre-existing: fallback text out of date** (records, `product/design/demo-script-2026-12.md:49-50`). The "Scene 9
   (replayed review)" fallback still describes the replayed AI review that the 12 Dec re-wording took out of scene 9.
   The how-to's own fallback for row 9 is correct. Fix: the Lead re-words that line for Submission's Prepared/Reviewed.
7. **Pre-existing: clipped label** (visual, case page). Shots 09 and 10 show a cut-off "Retai…" left of the sticky
   "On this page" index (`web/src/runtime/case-index.tsx:82`, `-mx-4` with a translucent background) at 1440 px. I did
   not trace the cause. Fix: find the element behind it and give the index an opaque background, or remove the overlap.

## Questions (left-out work, P-582: name it so the Lead adds a row)
* **Scene 5's "Signed" status.** Re-film scene 5, and change step 5 to open the won prospect's "Signed" status, once #6799
  (QA-1082) merges. Until then PL-6's done-when is met for 11 of 12 scenes as written, with scene 5 on the disclosed
  fallback. Recommendation: a follow-up row "PL-6b: re-film scene 5 after QA-1082", not a hold on this PR.
* The PR body in a1dd4c94f7 still described the blocked, records-only state ("No app code, no test", "Mutation: not
  applicable"). The builder's later body commits (9ceecc9f76, dabb636197) are meant to fix this, and the next diff-only
  round checks them.

## What I could not check
The full video's length and every frame (I looked at 4 of the 12 shots). The capture ran headless, so I did not watch it
live. Nobody walked it unaided, which stays with the founder (DEMO-RECORD).

Verdict: Approve a1dd4c94f7b4ab97f808743483e1f39538c31934

## Round 2 (diff only: `git diff a1dd4c94f7..5db1710a6d`, 3 commits)

**0 Important, 1 Nit, 0 Pre-existing.** The diff is records only: the PR body file, plus this review and the journey-test
file, committed word for word (`git diff 5db1710a6d` on both is empty). There was no Important in round 1 to check.

**The PR body against the evidence.** Run 3 (12/12, exit 0, `2026-12-14T10-13-57`), the mutation (7 of 12, exit 1,
scenes 6–10 naming the chrome) and my round 1 (Approve, 0/3/4, my run on :4493 12/12) match the logs and this file. The
provenance line "film on 7061a7fb39 plus the edit committed unchanged as a1dd4c94f7; app main 2a770bec5d" agrees with
finding 4. Commit times can't prove "unchanged", but my clean run on a1dd4c94f7 independently gives the same 12/12.
Scene 5 is disclosed as Question 1. Runs 1 and 2 are the builder's own and I did not see their logs; they claim nothing
the PR needs.

**Each finding answered once.** Nit 2 is fixed in the private home at 5314aea; line 36 now reads "… once #6799 has merged
(on 2a770bec5d it marks none)". Nits 1 and 3 and Pre-existing 4 are carried to the proposed PL-6b row (Question 3),
which also covers re-filming scene 5. Pre-existing 5 goes to qa (Question 2), 6 to the Lead, and 7 to qa as a visual Minor.
All seven are answered, once each.

8. **Nit: describes a different symptom** (the PR body's Pre-existing 5 answer and its Question 2). The body says "the
   select shows a name its state does not hold". The code says otherwise: `retainer-card.tsx:26` sets `repId`, so the
   state does hold the name. The bug is the stale field error from `:44`, which nothing clears when the effect fills the
   select, plus a button that stays enabled while the lists load (`:71`). Fix: word Question 2 as in finding 5, so qa
   checks the right thing.

Verdict: Approve 5db1710a6d0359a91ec38807abdee35a8dc96631

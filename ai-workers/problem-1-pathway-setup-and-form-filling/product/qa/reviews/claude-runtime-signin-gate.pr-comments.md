# PR #7491 (STRAY-SIGNIN-GATE, R1.80, QA-1340, QA-1341; Film 1 path): lines and steps for the Lead (P-911)

1. Rounds (all in `claude-runtime-signin-gate.review.md` and the PR comments):
   * Round 1 on ea0ce8c3bf: Changes (I1 a 5xx on the demo status opened the demo frame off local; I2 G4 used an ended session).
   * Round 2 on be8f115d80: Changes: the reviewer approved, but the breaker found M1 and M2, both on a session ending while a case page is open.
   * Round 3, a fresh reviewer on the whole head 0cd001a5bf: Approve, 0 Important.
   * Lead 7's ask (the test's waits fail loudly): 882132d255. Diff-only re-review on 422fe532bf: Approve, 0 Important, 0 Nit.
2. The lane posted the round lines as PR comments. It could not add the label: the P-911 hook refused `gh api .../labels` from the lane. The commits after 422fe532bf add only records: this file and the review file's "Re-review after Lead 7" section (`git diff --stat 422fe532bf..HEAD`). The Lead, after reading that diff, posts `Reviewer: Approve <head>` if the label guard needs the line on the new head, then adds `review: approved`.
3. The PR body's last line still reads ROUND4. Its verdict is the comment `Reviewer: Approve 422fe532bf…`. Filling the placeholder would have moved the approved head again.
4. Checks: `run-suites.sh --only` for 8 touched suites gave exit 0 at d3b4e60ae4; the gate test alone gave 91/91 at 882132d255. Two mutations were caught: the gate passing everything through (G1), and round 2's sign-in rule (G6, G7).
5. Questions for the Lead:
   (a) Off a local copy, our own content staff meet the firm's sign-in at Content. This is the web half of IJ-4: Content did not work for them there before either.
   (b) The decision row narrowing P-484 (3) to the local copy is yours to record.
   (c) If the demo status never answers, Cases and Content stay on "Loading the page". This fails safe; a timeout would be a later row.
   (d) N1: the place line reads "My account › Content", from the frame's shared rule (QA-1164's area).
   (e) The next row, STRAY-PICKER-SESSION (QA-1342), is in the same files. It also covers the breaker's m3 (`/sign-in` offers simulated people off local) and Nits N4 and N5.
6. Overlap: the draft #7355 (screens, QA-1303) changes two other lines of `App.tsx`; no line in common.
7. CI `fast` on 7ebef0ae8e was red: `check_bk3_frame.ts` failed with this change and passed on main 43eeac77e8. Its check reads App.tsx's `/cases/*` route with a regular expression that allowed only `<KnownPerson>` around `<RuntimeApp />`. The pattern now also allows `<SignInGate goal="Cases">`, whose card is PlatformFrame, the one Frame. The check still requires `RuntimeApp`. Before: 155/156. After: 156/156; `run-suites.sh --only "check_bk3_frame.ts"` exit 0. The fix commit is the test line plus this note; a diff-only re-review follows on the PR.

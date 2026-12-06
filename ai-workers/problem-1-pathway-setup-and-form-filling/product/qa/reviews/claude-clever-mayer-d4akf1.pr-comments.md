# PR comments for expat-ready/xpatready#5316 (runtime FO-6jb, R1.54, branch claude/clever-mayer-d4akf1, 6 Dec)

## Line 1 (round 1, post as is)
Reviewer: Changes 27909beb606de1efbe243fc8e7f234e51c601e30

## Line 2 (round 2, post as is)
Reviewer: Approve 60763f2933fcfd77a84929c0edb36eab3f80fed7

Records only since 60763f2933fcfd77a84929c0edb36eab3f80fed7: ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-clever-mayer-d4akf1.pr-body.md, ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-clever-mayer-d4akf1.pr-comments.md, ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/FO-6jb/review.md

## Comment 3: review round 2's Nits, answered (no code change, so no round 3)
* N3 (every Finish or Yes click resets the 10 s read timer; a button that stays visible could delay the read until the 180 s deadline): not changed. The wait is bounded and fails in words ("finished on BoldSign's page, not recorded on the copy within 3 min"). If the first dispatch shows it, the follow-up of question 3 sets the timer on the first click only.
* N4 (wording): the clean-up's reads and revokes sit outside the relay's 20-read budget, at most 2 calls for each open envelope, and at most two envelopes. The workflow header's "at most 20 relay reads" counts the walk's reads, not the clean-up. The PR body is current at this head.

## Comment 4: suites (`run-suites.sh --changed origin/main..HEAD`, 36 chosen, on this copy)
33 PASS, 1 quarantined (check_screen01_api.ts, P-205), 3 FAIL on the first run, none from this change:
* check_launch_options.ts S4: names `tests/qa/qa_r118_part2_walk.ts` (a qa script on main, 04f5ebdc0a), not a file of this PR.
* check_pf4_identity.ts: "database xr_studio_pf4 does not exist" while other copies ran beside it. Re-run alone: 120/120, exit 0.
* check_runtime_r1c.cjs: the case page's speed budget (1098 ms; alone 1032 ms against 1 s); 140/141 otherwise. This PR changes no app code (tests and a workflow only).
Plus: `check_boldsign_relay.ts` 14/14; `check-walks-boldsign.sh` 28/28; j_54 on the stand-in 21/21 four times on fresh copies (twice at 27909beb, twice at 60763f29; the reviewer twice more); typecheck: no new errors (15 known); `graph.mjs --check` exit 0; `count-any.mjs` 413 = 413; `write-token.py` 0 findings; `check-workflow-security.sh` 24/24.

## Comment 5: Question for the tech lead (Lead 34)
1. **The FO-6jb row is not in main's BACKLOG.md.** I built it from Lead 33's brief and QA-879. Recommendation: add the row with this PR's Done when.
2. **W6's card button (FO-5s) is now HELD with P-916's reason, not FAIL.** Recommendation: keep it HELD until FO-5s is built; it turns PASS by itself then.
3. **The clicks on BoldSign's page were written with no live page to read.** If the first dispatch stops there, may the runtime lane fix the clicks from the recording in one small follow-up PR (tests only)? Recommendation: yes.
4. **This runtime copy's stop check (P-314) flags edits to `.github/` and `product/tools/`.** Lead 33's brief asked for `walks-boldsign.yml` and `check-walks-boldsign.sh`, so they stay. The founder merges this PR. Recommendation: name this exception in the records.

## Line 7 (fresh reviewer, whole head, post as is)
Fresh reviewer: Approve 01b0d03696b869250637c76461a1a1c1c77c4fa6

Records only since 01b0d03696b869250637c76461a1a1c1c77c4fa6: ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-clever-mayer-d4akf1.pr-body.md, ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-clever-mayer-d4akf1.pr-comments.md, ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/FO-6jb/review-fresh.md

## Comment 8: Copilot's two findings (ede9557c), fixed in 01b0d036; posted as issuecomment-7449955862 (lanes cannot reply on review threads, P-911: the Lead resolves the two threads)

## Comment 9: the fresh reviewer's Nits, answered (no code change: a change would need another review)
* N1 (a cancelled Actions run does not get the signal clean-up: Actions kills the step's process tree after about 10 s): agreed, the wording overstates it. The clean-up runs at the end of a walk and at walk.mjs's 40-minute TERM; a cancelled run can leave an envelope open, which expires in the sandbox (US$0). Corrected with the first follow-up PR (Lead 34's answer 3).
* N2 (the signal clean-up's 60 s plus record.ts's save of up to 90 s can pass walk.mjs's 120 s before KILL): agreed; in the worst case the recording is lost, never a key. The follow-up bounds the clean-up at 25 s.
* N3 ("one run waits for the other" only orders runs; two dispatches inside an hour can pass the sandbox's ~50 calls an hour): agreed. The desk dispatches at most once an hour; the follow-up says so in the header.

## Comment 10: Question for the tech lead (Lead 34), from the fresh reviewer
1. On the BoldSign rail, W3's detail prints the start of the firm signer's BoldSign signing link (up to 160 characters) into the run's public log. It is a Sample sandbox document and the link lasts 10 minutes. Recommendation: mask it in the same follow-up PR (print only the host).

## Comment 6: for the founder, after the merge
Create the GitHub environment `boldsign-test`, with deployment branches set to main only, and add the secret `PLATFORM_BOLDSIGN_API_KEY` (the BoldSign sandbox key). Then the desk dispatches `walks-boldsign.yml` on main. The walk's summary names the rail and the step counts, and its recording is uploaded as `walk-j_54-boldsign-<sha>`.

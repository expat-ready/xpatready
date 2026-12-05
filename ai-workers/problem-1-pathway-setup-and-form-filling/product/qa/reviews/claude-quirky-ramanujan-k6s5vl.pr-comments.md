# PR comments for expat-ready/xpatready#5040 (PF-8s part 2, R1.15, branch claude/quirky-ramanujan-k6s5vl) — for Lead 23

Comment 1 (the review line, round 2 of 2; posted on the PR by the lane too):

Reviewer: Approve 316513aaa477d145dc2761d3f4d8832b448a9bfc

(Reviewer (Opus) round 2, diff since fdc8485: Approve, 0 Important, 2 Nit. Breaker (Opus) round 2: Approve, no Blocker or
Major, 5 Minor. Round 1 on fdc8485 was Changes from both, answered once in PR comment 7429952839. The head after
316513aaa adds only this file: records, no code.)

Comment 2 (checks on 316513aaa): deploy/cdk `npm test` 227/227 exit 0 (14 new in `test/secrets-proof.test.ts`);
`run-suites.sh --changed origin/main..HEAD` exit 0 and `graph.mjs --check` exit 0 (run on fdc8485; later commits touch
only deploy/cdk). `ci` and `pr-suites` are skipped on a draft (P-371): they run when the PR is marked ready.

Comment 3 (for the Lead: the PR body). Lanes may not edit a PR body (P-911): the body's question 2 and the "Review round 1"
block are in PR comment 7429952839; copy them into the body if wanted.

Comment 4 (Questions for the tech lead: round-2 Nits and Minors, left unfixed because a push would need a third round;
my recommendation: one small follow-up PR in the runtime lane after part 3's run, none blocks the founder's run):
1. S3 counts a grant on the bare partial ARN, or a full ARN with another six-character suffix, as "readable"; IAM
   grants nothing for either (a false pass on reliability, not on safety). Fix: with `grant`, require `-??????` or the
   described secret's exact suffix.
2. A sidecar container given a stage secret under a loader name (e.g. DATABASE_URL) passes S1 and S3: only names are
   checked on sidecars. Fix: S1 fails any secret on a container other than `studio`.
3. The one-off task's log is read once events appear; lines arriving later are not read. If `describe-tasks` throws
   mid-wait, the task is not stopped. Fix: read the stream until two reads agree; stop the task in a finally.
4. S7 prints the error code found in parentheses in the report's log line (untrusted text). Fix: print only a SQLSTATE or
   AWS-code shape.
5. The evidence file name is precise to the minute (two runs in one minute share it); wrapped base64 separated by
   `" \n"` or a JSON-escaped `\n` is not unwrapped (same family as the accepted m4).

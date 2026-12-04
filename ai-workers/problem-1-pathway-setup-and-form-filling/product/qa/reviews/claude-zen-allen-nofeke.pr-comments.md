# PR comments for expat-ready/xpatready#4882 (AUD-2c, branch claude/zen-allen-nofeke) — Lead 17 posts these

Comment 1 (the review line; REVIEW.md §6, a fresh reviewer with no earlier round on this PR, whole head):

Fresh reviewer: Approve e51ebabf71ee70a71dfbe8965e2e0499849789a8

(0 Important, 3 Nit, 0 Pre-existing; section "Fresh reviewer — whole head e51ebabf71…" in `product/screens/AUD-2c/review.md`.
The head after it adds only this file and that review section — records, no code; `git diff e51ebabf71..HEAD --stat` shows
only `product/qa/reviews/` and `product/screens/AUD-2c/review.md`.)

Comment 2 (checks on e51ebabf71, a merge of origin/main 8bfbfcf94 with no conflict and none of the PR's files touched):
deploy/cdk `npm test` 198/198 exit 0 (also on a fresh isolated worktree of the head, exit 0);
`tests/check_aud2c_retention_parity.ts` 7/7 exit 0; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` exit 0
(413 = base). `run-suites.sh --changed` selects ALL (deploy/cdk/package.json is shared), so per /next §4 only the touched
files' suites ran here; the PR's full check runs the rest. Nothing failed, nothing fixed.

Comment 3 (Questions for the tech lead, from the fresh reviewer, P-582):
1. The live refusal in the founder's account (`proof/prove-object-lock.sh`, run on the founder's Mac) needs a tracked row
   or STATE line so it is not lost when the PR merges.
2. Staging's archive bucket has no who-may-write deny; the row that wires staging should add it.
3. Untested: whether a later CloudFormation update of the bucket re-applies the lock setting (the lock-change deny would
   then fail the update). One lifecycle edit on the proof stack before clean-up settles it.
4. Named, not built: PF-23c's alarm on the archive key disabled or deleted; the archive's entry in the platform contract.
Nits (not blocking): drop the unused `kms:Encrypt` (audit-archive.ts:43, checks.ts:443); one put-encryption deny with
Null + StringNotEquals would answer the PR's question 2; README clean-up order differs from cleanup-proof.sh.

Hand-over (AUD-2c, runtime lane, 4 Dec): state — main merged (e51ebabf71), all touched suites green, fresh reviewer
Approve on e51ebabf71; head = that + this records commit. Not done by this lane (refused to cloud lanes, left for the
founder or Lead 17, not retried): `gh pr ready 4882`, the `review: approved` label, posting these comments (GraphQL 403).
If the label guard wants the Approve line on the exact branch head, the records-only commit after e51ebabf71 needs the
Lead's ruling (REVIEW.md §6). Next step: Lead 17 posts comments 1–3, marks ready, labels. Head sha: see the commit that
adds this file.

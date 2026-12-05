# PR #4470 (R1.75 part 2b, PF-29c): the GitHub steps this lane could not do

This cloud session's GitHub writes to the PR were refused (PATCH of the title and body, and a PR comment), so the steps the
`next` skill (§5.4) leaves to the lane are written here for the tech lead. Code is final at a49040a72; later commits are
records only (review and break reports, this file).

**Reviews of the code head a49040a72222c5f04220bef42ee1a7059cdf6665:**
* Review round 1 (b333057ee): Changes, `review-p2b-r1.md`; round 2 (08efbe5ec): Approve, `review-p2b-r2.md`.
* Break round 1: Changes, `break-report-p2b-r1.md`; round 2: Changes, `break-report-p2b-r2.md`; round 3 (a49040a72): Approve, `break-report-p2b-r3.md`.
* Fresh reviewer, whole head (REVIEW.md §6, the third round): Approve a49040a72, `review-p2b-fresh.md`. Its nit (bulk reschedule
  uses a host's zone without asking PostgreSQL; no host returns a zone today) goes to part 2c.

**Steps, in order:**
1. Paste the title and body from `pr-4470-body-p2b.md` into the PR.
2. Post the review lines on the PR (each alone on a line; the head is the branch's newest commit, records only after a49040a72):
   * `Reviewer: Changes b333057ee1a6db606a2388677771efa142b12013`
   * `Reviewer: Changes 08efbe5ec4213a0bc052f4eb2a4e8acb2320665a` (the reviewer approved; the breaker's Changes is the worse)
   * `Fresh reviewer: Approve a49040a72222c5f04220bef42ee1a7059cdf6665`
   * `Reviewer: Approve <the branch's head SHA>` (records-only commits since a49040a72), if you accept the reviews above for it.
3. Mark it ready (`ready_for_review`), then add the label `review: approved`.

Open questions are in the body (Unassigned's gate as view.all or :assign; part 2c; "assigned by me" as "made by me").

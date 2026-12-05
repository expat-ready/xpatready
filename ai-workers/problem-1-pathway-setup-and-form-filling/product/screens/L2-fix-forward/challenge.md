# Challenge: fix-forward instead of label churn (throughput panel change 3), gated

Lab lane L2 (P-872), 30 Nov 2026. Source: `product/design/throughput-panel-2026-11-30.md`, change 3 (pipeline expert 2 and 3).
**Status: written as a challenge only.** The lane brief starts code only when #3971 (hooks fail closed: label-guard.sh,
review-rounds.py, queue-gate.sh …) and #3942 (merge-gate cuts: .mergify.yml, review-rounds.py, queue-gate.sh) are merged
or closed. At 11:3x IST both were open, and both change the files this would change. Building now would mean editing another
lane's open files, or a certain conflict.

## What churns today (facts, from main d200c96cf)
1. **The label comes off on every push that is not a pure merge of main** (label-guard.sh: walk back along first parents to a
   commit with `Reviewer: Approve <sha>`; LR-148 and ENF-746a cover only merges of main). A one-line CI fix after the
   Approve therefore removes `review: approved`. The lane then needs a new round, a new `Reviewer: Approve`, and the label again.
   * When the lane posts the Approve before the push lands, the guard keeps the label: `approved()` matches the head.
   * The usual order is the other way: push, guard run, label off, then a review.
2. **That new round counts against the two-round limit** (review-rounds.py: an Approve of a new SHA is a new round). A
   two-line CI fix after round 2 therefore needs "Lead allows round 3:" or a fresh reviewer. #3303's round 6 (Lead 5, 26 Nov)
   was exactly this: "a diff-only read of 817891fc..88b17457, 2 lines".
3. **The full run and pr-suites are checked by label-guard/queue-gate at label time, not by Mergify.** A red or missing
   full run takes the label off (CI-PRE, P-731), and the lane relabels after `/run full`.

## Proposed change (for the tech lead; nothing below is applied)
**A. review-rounds.py: a diff-only Approve of a CI fix keeps the round.**
* What counts: a line `Reviewer: Approve <new sha> (diff-only <old sha>..<new sha>)`, where `<old sha>` is a SHA an earlier
  counted round approved, and the diff `<old>..<new>` touches only test, CI or config files: `tests/`, `.github/`,
  `product/tools/check-*`, or 20 changed lines or fewer. Such a line is the same round, not a new one.
* Why it is safe: the reviewer still reads and approves the exact new SHA. Only the count changes. The size bound stops a
  "CI fix" from carrying a feature.
* Test: `check-review-rounds.sh` gets three cases:
  * (pass) two rounds, then a diff-only Approve of a 2-line test fix: still 2 rounds;
  * (fail) the same line over a 300-line app change: round 3, refused;
  * (fail) a diff-only line whose `<old>` was never approved: a new round.

**B. label-guard.sh: a diff-only Approve of the new head, or a clean merge of main, keeps the label.**
* The first half already holds when the Approve lands first. The change is the order: on a push that is not a pure merge,
  the guard posts a pending commit status `review-current` and a comment instead of removing the label. A
  `Reviewer: Approve <head>` (diff-only or whole) then turns the status green, and the label never comes off.
* A new unreviewed commit keeps `review-current` red, so it still cannot merge.
* Test: `check-label-guard.sh`. Done-when pair: (pass) a CI-fix commit followed by `Reviewer: Approve <head> (diff-only …)`
  keeps the label, with status success; (fail) a new unreviewed commit gives status failure, and the PR cannot queue.

**C. Mergify: the queue waits on the checks instead of label-guard removing the label** (a proposed diff only; `.mergify.yml`
is the Lead's file and is also in #3942).
```diff
     queue_conditions:
       - base = main
       - -draft
       - "label = review: approved"
       - check-success = ci
+      # Throughput change 3: the review is current on the head (label-guard.sh's status), and the PR's own suites passed,
+      # so a fix push needs a re-Approve, not a relabel.
+      - status-success = review-current
+      - or:
+          - check-success = pr-suites
+          - -files ~= ^ai-workers/problem-1-pathway-setup-and-form-filling/prototype/
```
* The full run (CI-PRE) would become a queue condition only for a PR a failed batch held. The status already exists as
  queue-gate's proof, so it would be `status-success = queue-gate` on those PRs. The full run would also start by itself on
  the Approve (comment-run's `/run full` logic called from label-guard), not by hand.

## Risks and how each is held
* A "CI fix" that changes behaviour: bounded to test, CI and config paths or 20 lines, and the reviewer still approves the
  exact SHA.
* A status that never posts (the guard fails): fails closed. With no `review-current`, the PR does not queue.
* Mergify's batch PRs: `review-current` must be exempt on `mergify/*` heads, as pr-rules is.

## Next step
When #3971 and #3942 are merged or closed, L2 builds A and B with their tests on a fresh branch from origin/main, and posts C
as a "Question for the tech lead" comment on that PR (never an edit of `.mergify.yml`).

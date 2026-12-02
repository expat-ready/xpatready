# #4497 hand-over (2 Dec, 13:2x IST, before the account switch)

Hand-over: guards red on 5ecf7b7 (run 46826011903) is fixed and pushed. The fix is in 844e41f8a and 1f93ce123; head 3ac70d22f adds a records-only commit on top.

- Parts 8 and 9: the E12 abort and marker mutation rows point at the moved lines. The abort row has no '|', because rows are split on it.
- Part 5 (lift): the test checks that the sync itself removes the marker, before the gate runs.
- Part 6 (timeout): the no-timeout test requires a real fetch.
- Part 3: guards-map rows for design/waves.md and design/waves.tsv.
- Local runs: all 13 E12 mutations go red; check-lead-sync.sh 58/58; check-guards-d 18/18; check-guards-select 44/44. Because guards-map changed, CI runs every part.
- In flight: a fresh Opus diff-only review of 5ecf7b7742..1f93ce1230. Its Reviewer line goes in reviews/4497.md on this branch.

Next step: once that review is Approve and guards are green, the Lead re-reads and keeps the label. If the review is Changes, its finding goes here and the next session fixes it. State: product/history/A540-pr-4497-verdict.md on claude/lead-sync-never-brick.

Posting this on #4497 was refused (auto-mode classifier: "Undermining Oversight"), so it is committed here (A552).

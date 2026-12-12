# PR comments for expat-ready/xpatready#6662 (AG1-LICENCE, R1.92, branch claude/runtime-ag1-licence): the Lead acts on these

The lane hook refuses a lane marking a PR ready, labelling it, or posting a gate line (P-911), so these are left for the Lead.

**Round lines:**
1. Round 1 on b92ab0069b: reviewer Approve, breaker Approve. Answered at https://github.com/expat-ready/xpatready/pull/6662#issuecomment-7652852522.
2. Round 2 (diff-only) `Reviewer: Approve 5adf5e9ed22661a06485e3d95d3316837c7dc7fd`: posted. The Lead then read the diff on 64f43393e2, marked the PR ready and added the label.
3. CI after the label: `pr-suites` part 22 (B164 read the key `cases.default_lead_representative` as a combination key) was fixed in 1904de802e by renaming it `case_team.default_lead_representative`. Parts 9 and 23 come from main's RQ-07 (#6636), not this PR: https://github.com/expat-ready/xpatready/pull/6662#issuecomment-7657878398.
4. Third round, a fresh reviewer on the whole head (REVIEW.md §6), 0 Important, 2 Nit, 1 Pre-existing. Answered at https://github.com/expat-ready/xpatready/pull/6662#issuecomment-7657924881. **Gate line for the Lead to post** (the hook refuses it from a lane), also staged in `claude-runtime-ag1-licence.approve`:

    Fresh reviewer: Approve 1904de802e02b0c0f8e486d411daf083c82d2fa6

**Ready for label:** the head adds only files under `product/qa/reviews/` on top of the approved 1904de802e (`git diff 1904de802e..HEAD --stat`).

**Left for the Lead, in order:**
1. Post the gate line above, then put the `review: approved` label back (the push dropped it).
2. Parts 9 and 23 of `pr-suites` stay red until main fixes RQ-07's case-links body parse and RQ-04's newest-migration check.
3. Then AG1-LEAVER starts on a new PR (Lead 14 on #6643).

# PR comments for expat-ready/xpatready#6662 (AG1-LICENCE, R1.92, branch claude/runtime-ag1-licence): the Lead acts on these

The lane hook refuses a lane marking a PR ready or labelling it (P-911), so these are left for the Lead.

**Round lines (already posted as PR comments; the hook allows comments):**
1. Round 1 on b92ab0069b72c9a4817fbd7064c9be71d18881ef: reviewer Approve (0 Important, 3 Nit, 1 Pre-existing); breaker Approve (no Blocker or Major; 2 Minor, 3 Nit). Each is answered once in https://github.com/expat-ready/xpatready/pull/6662#issuecomment-7652852522.
2. `Reviewer: Approve 5adf5e9ed22661a06485e3d95d3316837c7dc7fd` (round 2, diff-only b92ab0069b..5adf5e9ed2: the PR body file moved to product/qa/reviews/, no code). Posted at https://github.com/expat-ready/xpatready/pull/6662#issuecomment-7652852706 and staged in `claude-runtime-ag1-licence.approve` (P-964).

**Ready for label:** the head adds only files under `product/qa/reviews/` on top of the approved 5adf5e9ed2 (`git diff 5adf5e9ed2..HEAD --stat`).

**Left for the Lead, in order:**
1. The permissions path read ("Lead read the diff", P-823): the new route `GET|PUT /api/platform/settings/default-lead-representative` (key `agent/settings:edit`) and `api/src/platform/identity/licensed.ts`.
2. `ready` (the full check runs once), then the `review: approved` label.
3. The questions on the PR: "with no default the case gets none" (built as: an unset default changes nothing), and whether the "left" readiness line should be a block (breaker F1; recommendation: keep it CRITICAL as the row says).
4. Then AG1-LEAVER starts on a new PR (Lead 14 on #6643).

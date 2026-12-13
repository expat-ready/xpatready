# PR #6880 (QA1112-DEAD-LINK, a signing link that no longer works says why and what to do next): lines for the Lead to post (P-911)

Reviewer: Changes 03509b8dc15bfd83a8657a2ec915ddbd567124c6

## For the Lead
* Please refresh the PR body from `qa/reviews/claude-screens-qa1112-dead-link.pr-body.md` (a lane cannot PATCH it; P-911). The body on GitHub is round 1's.
* Round 1 (03509b8dc1): reviewer Changes (I1, a race in the check's live-link step, 1 run in 4), breaker Changes (M1, an expired Pay-step link told a signed client to ask for a new link). Both fixed in 46587be7d0 with fail-first steps; check 38/38 three runs; round 1's wording 32/38. Nits 1-3 and breaker m1 fixed; pre-existing 1 (DECLINED says the reply line twice, as on main) left for a later row.
* Round 2 (diff 03509b8dc1..fff845e059): running.

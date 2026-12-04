Comments to post on the PR once the Lead opens it (in order):

1. Reviewer: Approve abd32a4567b049d7fd0d5951c4df38276181136c

2. Hand-over (4 Dec, new account, runtime lane): PF-114 part 1 is on branch claude/gallant-carson-q2coc0, head of code abd32a4567b049d7fd0d5951c4df38276181136c (reviewer round 2 Approve, 0 Important; breaker round 2 no Blocker or Major, 1 Minor in Questions). No PR yet: `gh pr create --draft` was refused in this session (GitHub GraphQL is not available from Claude Code sessions, HTTP 403), and the brief forbids `gh api`. Body: product/qa/reviews/claude-gallant-carson-q2coc0.pr-body.md (pr-body-check PASS, exit 0). Next step (the Lead): open the draft PR from that file, post comment 1, run the isolated-copy pack, then `gh pr ready` and the label `review: approved`; decide on round 3 for the Minor. Not started: PF-114 part 2, PF-116 p1+p2, PF-115 p2 (each stacks on this PR's number, P-905/P-906, so they wait for it).

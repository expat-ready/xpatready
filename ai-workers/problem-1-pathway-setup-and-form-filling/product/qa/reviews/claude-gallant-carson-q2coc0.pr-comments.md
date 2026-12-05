Comments to post on the PR once the Lead opens it (in order):

1. Reviewer: Approve abd32a4567b049d7fd0d5951c4df38276181136c

2. Hand-over (4 Dec, new account, runtime lane): PF-114 part 1 is on branch claude/gallant-carson-q2coc0, head of code abd32a4567b049d7fd0d5951c4df38276181136c (reviewer round 2 Approve, 0 Important; breaker round 2 no Blocker or Major, 1 Minor in Questions). No PR yet: `gh pr create --draft` was refused in this session (GitHub GraphQL is not available from Claude Code sessions, HTTP 403), and the brief forbids `gh api`. Body: product/qa/reviews/claude-gallant-carson-q2coc0.pr-body.md (pr-body-check PASS, exit 0). Next step (the Lead): open the draft PR from that file, post comment 1, run the isolated-copy pack, then `gh pr ready` and the label `review: approved`; decide on round 3 for the Minor. Not started: PF-114 part 2, PF-116 p1+p2, PF-115 p2 (each stacks on this PR's number, P-905/P-906, so they wait for it).

--- 4 Dec, round 3 (Lead 17 on #4929 allowed it: fix the zero-width Minor) ---

3. Round 3: fixed in eb58a2b8ba7226d9c0662d112fece07eff47477c: a banner message needs at least one visible letter, digit, punctuation mark or symbol (`VISIBLE` in `banner/contract.ts`); a message of only zero-width joiners or soft hyphens is a 422 naming the field ("Write the English message."), with a fail step in `tests/check_pf114_banner.ts`. Test: 32 passed, 0 failed (exit 0). Mutation: the rule disabled → the new step fails (31 passed, 1 failed). Reviewer round 3 (diff abd32a4..eb58a2b): Approve, 0 Important, 1 Nit (Hangul fillers U+3164, U+115F, U+1160, U+FFA0 and the blank braille pattern U+2800 count as letters or symbols, so one of them alone still passes; owner-only, a deliberately odd character: goes first in part 2, which touches the same contract). Review: product/screens/PF-114/review-round3.md.

4. Reviewer: Approve eb58a2b8ba7226d9c0662d112fece07eff47477c

(The commits after eb58a2b on this branch add only records: this file and review-round3.md, no code.)

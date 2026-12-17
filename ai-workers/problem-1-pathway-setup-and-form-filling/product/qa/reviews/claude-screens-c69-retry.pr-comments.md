# Gate lines for #6798 (claude/screens-c69-retry), for the Lead (P-911: a lane cannot post gate lines, label, mark ready or edit the body)

1. Post on #6798: `Reviewer: Approve <full head SHA>`. Name the head as it is when you post. Round 1 (screen-reviewer, Opus) approved f3de249f14303bf7d0c630d022bcf7675513ef29 with 0 Important; every commit after it adds only files under qa/reviews/ (`git diff --stat f3de249f14 HEAD`), so the head's code is the reviewed code.
2. Copy `qa/reviews/claude-screens-c69-retry.pr-body.md` into the PR body (the lane's PATCH was refused, quoted on the PR).
3. Mark #6798 ready for review, then add the label `review: approved`.
4. Done when (2), still open: CI on #6798 shows `check_c69_page_browser.cjs | PASS` first try (not "passed on retry"); then qa closes QA-1091.

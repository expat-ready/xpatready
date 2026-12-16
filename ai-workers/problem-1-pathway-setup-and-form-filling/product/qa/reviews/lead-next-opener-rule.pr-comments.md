# PR #6910 (P-1018): lines and steps for the Lead or the Founder desk (P-911); a .claude/ file, the founder merges

1. Replace the PR body. pr-rules fails AGENTS-5 on it: the live body quotes the founder's GitHub login (line 2). The opener does not update an open PR, and this is a lead/ branch, so the body must be replaced by hand from the committed file (everything after its Title line and one blank line):
   `tail -n +3 ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/lead-next-opener-rule.pr-body.md > /tmp/b.md && gh api -X PATCH repos/expat-ready/xpatready/pulls/6910 -F body=@/tmp/b.md`
   pr-rules runs again on the edit.

2. Fresh reviewer, round 1 on 719ef1a9 Changes (the skill no longer told lanes to put a `Title:` line in the body file; fixed in d5d90a60), round 2 on d5d90a60: 0 Important, 1 Nit (the body says 10,239 bytes; the file is 10,238). Later rows for the Lead: lane-rest-guard.py and .claude/settings.json still let a lane open a draft under the founder's login (P-911 REST call, `gh pr create --draft*`); cloud lanes cannot `gh pr edit --body-file`; qa/SKILL.md:49 still says `gh pr create` (qa PRs open ready, so #6878's problem does not hit them).

Reviewer: Approve d5d90a60fc13de99b9c3e0cca6a6d62d6c437cef

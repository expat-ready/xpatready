Title: pipeline: /next lanes leave the PR to the opener App, so drafts turn ready on the reviewer's Approve (P-1018)

**Why drafts waited on the founder overnight:** a lane that runs `gh pr create --draft` itself opens the PR under the founder's login. The ready-opener App can mark only its own drafts ready; run 49136373858 on #6878 says the PR "is authored by" the founder's login, "not the qa PR opener App". So #6878 and #6883 stayed drafts until the founder clicked.

**The change (one line of .claude/skills/next/SKILL.md):** lanes commit their body file at `qa/reviews/<branch>.pr-body.md` and push. The qa PR opener App already opens a builder draft from that file (qa-pr-opener.sh builder rule, P-917), and the ready-opener marks it ready once the reviewer's Approve names its exact head. Lanes never `gh pr create` themselves.

**Size (PIPE-THREE-PRS, 14 Dec):** the skill must stay at or under 10 KB (`check-docs.sh`, ci was red at 10,469 bytes). The same line is worded shorter and the Loops-article quote after "LR-126, P-502" is dropped (the source stays in P-502), so the file is 10,239 bytes. Review round 1 (Changes): the line now also says the body file's first line is `Title: <title>` (the opener takes the PR title only from it), and the opener path reads `P/qa/`. No rule changed.

**Unchanged:** the gate. A draft still turns ready only on the reviewer's Approve on its head (and the Lead's read on Lead-read paths). Gate files still stay drafts for the founder. Merging still needs ci, pr-suites and Claude Approvals. No agent marks anything ready.

**Founder merge** (it's a .claude/ file). It takes effect for new lane sessions after the merge (skills load at session start). The decision row P-1018 lands in the Lead's records PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

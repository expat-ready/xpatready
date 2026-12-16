/next runtime CP1-PASSWORD
Row CP1-PASSWORD (BACKLOG.md, the CP1-PASSWORD row; read it word for word first): client forgot password, change password, sign out of all devices (GJ10 client portal; CR-644). The tech lead reads the diff before the label (identity). It is a missing part of GJ10 with CP1-PORTAL-TODO.
Item: R1.3
Duplicate check: the row's own dup check, plus open PRs and git log origin/main for "CP1-PASSWORD".
Done when: the row's Done when in BACKLOG.md, word for word, on a fresh isolated copy (exit 0), with its mutation shown. Breaker required (identity and permissions). Stop after 3 tries.

Model: Opus 5.5, effort: medium (P-608, P-788).
Rules (every lane): one row = one PR; branch from origin/main; lanes never open a PR themselves: push the branch with qa/reviews/<branch>.pr-body.md and the qa PR opener App opens it (Lead 26 rule). Opus reviewer approves the current commit (P-303); breaker only for money, schema, permissions or new screens; diff-only re-review; claude[bot]'s APPROVED review on the exact head passes the gate (PIPE-GATE-BOT, #6533), no staged Approve; label after Approve (P-277); merge main only on conflict (P-270); live AI off, US$0. Questions go as "Question for the tech lead" PR comments (the Lead reads PR comments each 10-minute check). The session ends when its PR is labelled. Immigration values only from official sources (AGENTS.md rule 4); no personal names (rule 5).
Do it yourself: git, the repo's tools/ scripts, the suites named in Done when on a fresh isolated copy, curl + jq to the GitHub API for PR comments; never ask the founder for a step a script can do.
Tech lead: Lead 6 (local_97fd8a41), 12 Dec. Fast track for the founder's co-founder demo on 13 Dec (founder ~10:4x IST: "at least all UI should be merged so that I can show at least one journey ... More greens. I need more speed."), started by Founder desk 25 at the founder's next typed turn.

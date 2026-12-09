Title: qa: R1.3 follow-up — rate the PF-121 retry pass in batch #6193 (QA-1063, Major, test race likely)

**qa records only.** The merge-queue batch #6193, which merged qa's R1.3 PR #6192, passed only on retry. `check_pf121_switches_browser.ts` failed its first try at "W5 pass: under the At-risk filter, a search by the client's name finds the at-risk case". As B122 F5 asks, qa rates it and gives it a number: **QA-1063** (Bug, in the test likely · Major, lane screens). No app code and no test code changed.

## Explainer
What changed: one row in `qa/BUGS.md`.
Why: the CI bot's comment on #6192 asks qa to rate each retry pass. The suite's wait at line 129 also accepts the "No at-risk case matches" state. A list drawn while the name is still being typed can end the wait before the full search answers. This is qa's reading from the code and the first try's log; it is not confirmed.
What could break: nothing; records only.

## Questions for the tech lead
1. QA-1063 goes to the screens lane (PF-121's suite). If its first fix (wait for the full query, or for the row) still shows the empty state, it is an app bug in search under the filter. In that case it would become a Bug on R1 rather than on the test.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsK4wTZiK5DbfhC2Jj

Title: qa: golden-journeys 13 Dec follow-up — pr-suites green on the scored commit f49890085 (run 49019319926, 26/26); fills the scorecard's placeholder line

Records only (R1.GJ). One line in `product/qa/golden-journeys-2026-12-13.md`, and this body.

#6700 (the re-score: GJ 5/15 on main f49890085, QA-1066 closed, R1.91 hold lifted, new QA-1085) was opened by the qa PR opener from a work-in-progress push, and it merged at 21:21 UTC. That was before pr-suites finished on the scored commit, so its line 5 still reads `PR_SUITES_LINE`. This PR records the result.
* pr-suites on f49890085 is **green**: run [49019319926](https://github.com/expat-ready/xpatready/actions/runs/49019319926), 26/26 jobs success, completed 13 Dec 00:31 UTC, after about 4.5 hours queued behind the runner backlog.
* No verdict changes: 5 pass · 4 part · 2 fail · 4 parts missing.

Question for the tech lead: the opener opened a PR from a commit whose subject did not start with "qa:" (`wip(qa-records): …`), once the branch held a `qa/reviews/<branch>.pr-body.md`. Should lanes keep the body file off the branch until the final commit? That is what I will do next time.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQANppTmexrvrgcjP8

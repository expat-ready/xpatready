Title: qa: capability R1.3 — Works: party walled (#6158), QA-933 closed; j_3 gains W4b (party)

**qa capability R1.3 (Walls between firms), main 14719ed0ad, for Lead 90 (answers of 10 Dec 00:3x IST).** Records, plus one test-only change to the recorded walk `studio/tests/journeys/j_3.ts`. No app code, no schema, no route. Live AI off, US$0.

## Explainer
What changed: R1.3 moves from Partial to **Works**. Both clauses are confirmed in `qa/clauses.tsv`. QA-933 is closed (moved to `qa/BUGS-CLOSED.md`). j_3 gets a new step, W4b: when the app's role has firm B set, firm A's case principal's `party` row reads nothing, a delete of it deletes nothing (rolled back), and B's own row still reads.
Why: CS-W4-party (#6158) put the forced wall on `party`, the last case-side table that had none. Lead 90 asked for a party step in j_3, so the recorded walk now proves clause 1 for that table too.
What could break: if a later change removes the party wall, j_3 W4b fails on GitHub.

## Evidence
* walks [48380000798](https://github.com/expat-ready/xpatready/actions/runs/48380000798) on main 14719ed0ad: j_3 34/34 (j_3 as on main)
* merge batch ci [48371356510](https://github.com/expat-ready/xpatready/actions/runs/48371356510) (merged #6158): green; check_csw4_walls `NEXT` is empty
* Local on 14719ed0ad: j_3 with W4b 39/39 twice; check_qa933_party_wall 4/4; check_csw4_walls 65/65; check_pf12_walls 111/111; check_csw3_firm_scope 165/165; check_csw3r1_party_repair 18/18
* Report: `qa/reports/2026-12-10-capability-R1.3.md`
* Bugs: 0 Blocker · 0 Critical · 0 Major · 0 Minor new; QA-933 closed

## Questions for the tech lead
1. Works is scored on main's GitHub walk and merge batch, with W4b proven locally twice. If W4b must also be green on GitHub's runners, please run walks.yml with `journeys=j_3` on this branch (the qa lane cannot start a workflow), or hold R1.3 until this PR's merge walk is green.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsK4wTZiK5DbfhC2Jj

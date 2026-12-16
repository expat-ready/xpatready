# qa capability R1.106 (AS-1 Express Entry and FSW scores): Works, 7 Dec ~18:3x IST

Q-106, for Lead 52 through Founder desk 3. Cloud qa, Opus 5.5 medium. Live AI off, US$0. Records only.

## Verdict
**Works.** Both clauses are confirmed, by screens and underneath (`2026-12-07-capability-R1.106-qa906.md`, #5670, merged), and j_106 is green on main's head on GitHub's runners (P-339).

## P-339
| Run | Commit | Result |
|---|---|---|
| walks [47824650786](https://github.com/expat-ready/xpatready/actions/runs/47824650786), job 146648376995 (workflow_dispatch by Founder desk 3, journeys "j_106 j_5 j_22 j_98") | **38064eb3a**, main's head when the run ended (after #5758, #5683) | j_106 **11/11** PASS |
| walks-on-merge [47806295375](https://github.com/expat-ready/xpatready/actions/runs/47806295375) | 7ffdb3656 (#5670's merge) | j_106 11/11 PASS |

j_106 sets up its own data on a fresh copy: the release, a lead, the answers. So the scoring data is the journey's own data, not the six or a checkpoint.

## Clauses (`qa/clauses.tsv`)
1. Answers give the scores from cited official rules (page, quote, date, P-170), each score with its parts: **confirmed**.
2. A missing answer says what is needed: **confirmed**. QA-906 is fixed and closed.

The earlier evidence still holds: no assessment, eligibility, grid or j_106 file changed between aa8cca580 and 735c64b6d. On 735c64b6d, on fresh copies, j_106 passed 11/11 twice, the screens walk 34/34 and the answers walk 13/13.

## Bugs
None open for R1.106.

## Not tested
* A headed walk and the shared demo :4400: there is no display and no demo in a cloud container.
* c8 coverage: this was a records round.
* The case side (j_106 W5, CS-106c) is still a code-text check, as earlier reports said.

## Questions for the Lead
None.

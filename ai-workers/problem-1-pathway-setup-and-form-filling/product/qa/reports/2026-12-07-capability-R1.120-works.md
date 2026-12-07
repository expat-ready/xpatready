# qa capability R1.120 (works) — 7 Dec 2026 IST: reading main's proof after #5555

**Run.** Asked by Lead 43 after #5555 (qa's R1.120 records and `j_120`) merged at 05:51 IST 7 Dec. Lead 43 accepted the route and P-916's two-clause text. Cloud qa, Opus 5.5 medium. Live AI off, US$0. No workflow dispatched. Main: **d980a5a2a** (#5555's merge).

## Verdict
**R1.120 Partial → Works.** Both clauses are confirmed: on screen in the previous round (`2026-12-07-capability-R1.120.md`), and on GitHub's runners on main now.

**P-339: walks run [47721848650](https://github.com/expat-ready/xpatready/actions/runs/47721848650) on main d980a5a2a, job `walk j_120`: 19 PASS, 0 FAIL** (read from the job log; this container's proxy refuses the artifact host). That covers both clauses, the walls and the next step (a firm reads the ExpatReady email just published).

**Item-proof proved nothing, and why.** Item-proof run 47721848851 on d980a5a2a: `detect` read `items []`, so `prove` and `report` were skipped. #5555's body on GitHub is the branch's commit messages, not the body file this lane wrote:
* `product/tools/qa-pr-opener.sh` (l.115) reads a qa PR's body from `product/qa/pr-body/<branch minus claude/>.md`.
* `qa/reviews/<branch>.pr-body.md` (what the briefs name) is read only for a builder's draft PR (l.80).
* So `Completes: R1.120` never reached GitHub. The same happened to #5511 and #5533.

The walks run on main is P-339 evidence on its own ("a GitHub item-proof or walks run on main"). This lane now writes its body to `qa/pr-body/nice-galileo-bdojyc.md`.

## check_pf120_templates_browser's keyboard step (Lead's ask)
* **It did not run on main's GitHub proof:** item-proof skipped, and the walks run runs the journey only.
* **Here on d980a5a2a it passed 3 of 3:** 40/40 each (`R1.120-works-run/browser_run{1,2,3}.txt`). With the previous round's 2 runs on 00a09e699, that is 5 of 5.
* **In merge batch 47711202618 it failed twice (first try and retry):**
  * Every flag in its output was true (toLink, toTab, onWa, toBody, toSave, kSaved).
  * So the failing condition is the last one: the saved WhatsApp draft's text was not exactly what the keyboard typed.
  * The batch's log does not print the saved text, so the cause is unknown.
* **No bug row, as briefed** ("if it fails there"). It is asked below, because two failures in a row in one batch is more than a one-off.

## New: QA-907 (Bug · Minor, R1.43)
* **What it is:** `check_fo3s5_calendar_browser.ts`'s FO-3s6 step fails intermittently on main. After Dismiss on `?calendar=partial`, focus lands on the page body, not on Connect Google (WCAG 2.2 2.4.3).
* **Where it failed:**
  * 1 of 2 runs here on d980a5a2a (`fo3s5_run2.txt`: `focusAfter: "BODY"`).
  * Twice in merge batch 47717256755, the batch checking #5555. That batch failed on this step, not on R1.120.
* **R1.43 stays Works.** The step is FO-3s6's Done when 5, not one of R1.43's three clauses, and j_43 is green on main. The hold question is asked below.

## Evidence
| What | Result |
|---|---|
| walks 47721848650 on main d980a5a2a (GitHub), j_120 | 19/19 |
| item-proof 47721848851 on d980a5a2a | detect items [] → prove skipped (body file not read, above) |
| check_pf120_templates_browser here (d980a5a2a) | 40/40 ×3 |
| check_fo3s5_calendar_browser here (d980a5a2a) | 24/24, then 23/24 (QA-907) |
| `clauses.py check` | 0 problems |

## Bugs: 1 new · 0 Blocker · 0 Critical · 0 Major · 1 Minor (QA-907)

## Not tested
No new walk of j_120 here (the previous round's 3 walks plus main's GitHub walk). No shared demo. No c8 or full suites.

## Questions for the tech lead
1. **Body files.** The qa PR opener reads `qa/pr-body/<slug>.md`, but the briefs say `qa/reviews/<branch>.pr-body.md`. Please correct the brief text for qa lanes. Should item-proof also be run by hand on #5555, to record a `qa/verdicts/auto/` file for R1.120? Recommendation: not needed; the walks run is the proof.
2. **The pf120 keyboard step** failed twice in one batch, and its log does not print the saved draft's text. Do you want a row for its owner to print the saved body in the step's output, so the next failure shows the cause? Recommendation: yes, one line, the PF-120 lane.
3. **QA-907.** Hold R1.43 in `REGRESSION-HELD.md` until it is fixed, or leave it Works (the step is not one of its clauses)? Recommendation: leave it Works; fix QA-907 as a Minor.

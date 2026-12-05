# qa capability R1.121: firm capability switches, Escalation and at-risk marks (5 Dec 2026)

Run: cloud qa, Opus 5.5 medium, Lead 14's brief via the Founder desk (Lead 26 current). Main **00a36d721** (PF-121 part 2 #4928 merged 05:52Z; part 1 #4743 on 3 Dec). Isolated copy `j121` on :4474, `PLATFORM_IDENTITY=local`, live AI off, US$0, no priced button.

## Verdict
**Partial: all parts merged; clauses 1 and 3 confirmed; clause 2 confirmed for At-risk marks only. Escalation hides and refuses nothing yet (QA-848, the row's open Question 2), so no Works.** No journey existed, so qa wrote `tests/journeys/j_121.ts` (gate A by screens to the next capability's first step). **j_121 12/12 twice** by walk.mjs on 00a36d721 (`2026-12-05-capability-R1.121/j121_00a36d721_run1.txt`, `_run2.txt`), and **12/12 on GitHub's runners**: walks run [47501732818](https://github.com/expat-ready/xpatready/actions/runs/47501732818) (job 145617134785; 2 video, 2 trace, 17 step shots) on 15181e3fa = main 00a36d721 + j_121 only, from #5148 (opened by qa-pr-opener).

## Clauses (Done when: "A firm Owner or Admin turns Escalation and at-risk marks on or off; with a switch off the feature is hidden and refused by the API; other roles cannot change it")
1. **A firm Owner or Admin turns Escalation and at-risk marks on or off: confirmed (Owner).** Settings › Advanced shows both switches on and changeable; the Owner turns each off, then on, by its switch; no reason asked; each change is one `platform.setting.change` audit line with the actor and before and after; the API reads the new values. The Admin holds the same key (`agent/firm-capability:manage`, PF-3's grants); the builder's part 1 check covers the Admin through the API; not walked by screen here.
2. **With a switch off the feature is hidden and refused by the API: not (half).** At-risk marks off: the case list offers no At-risk filter and marks no row; `GET /api/runtime/at-risk` answers 409 FEATURE_OFF "At-risk marks is switched off for your firm. An Owner or Admin can turn it on in Settings › Advanced". Escalation off: stored and audited, but no feature reads it yet (AG-11's routing is not on main), so nothing is hidden or refused. **QA-848** (Ambiguity) asks the tech lead to rule (PF-121 Question 2).
3. **Other roles cannot change it: confirmed.** A Case Officer sees both switches read-only ("read-only" line each); a click changes nothing; the same PUT with that session is 403 and writes no audit line.
Next capability's first step: with At-risk marks on again the case list's At-risk filter is back and lists the case with its mark, and its case page opens with "At risk" in its header.

## Underneath
The builder's `check_pf121_switches.ts` (part 1) and `check_pf121_switches_browser.ts` (part 2: axe 0 at 1024/1440, keyboard only, search under the filter, other firm's 404, the sweep after a change) were green in #4928's queue ci; not re-run here (P-85).

## Bugs
1 new: **QA-848** Ambiguity · Minor (Escalation inert; the Works question). 0 Blocker · 0 Critical · 0 Major.

## Not tested
Headed walk by a person (cloud, no display). The Admin by screen. Shared demo :4400 read-only walk.

## Questions for the Lead
1. QA-848 / PF-121 Question 2: may R1.121 be Works with Escalation inert until AG-11 (clause 2 judged on At-risk marks)? If yes, the row moves to Works on run 47501732818 (or a fresher one) with no new walk.

## Suggestions
* *Later · Capability:* when AG-11 lands, add its Escalation-off step to j_121 (the routing hidden and refused).

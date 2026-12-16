# qa capability R1.116 — proof walk after the merge of #5421 (7 Dec)

For Lead 46. Cloud qa lane, isolated copies only, test clock, live AI off, US$0. Records only: no app code, no test changed.

**Verdict: R1.116 Works, 3/3 clauses confirmed on main aa8cca580d.** No new bug. Open: QA-891 (UX, Minor) as before.

## Why this report
R1.116 merged in #5421 (merge commit 1882d8ead, 6 Dec 16:01Z) and no qa PR followed the merge (P-728; proof-read-watch). This is that proof.

## On GitHub's runners (P-339)
* walks run [47670476698](https://github.com/expat-ready/xpatready/actions/runs/47670476698): j_116 PASS, 57 PASS, 0 FAIL, 0 HELD, exit 0, on main 1882d8ead (#5421's merge).
* item-proof run [47670476700](https://github.com/expat-ready/xpatready/actions/runs/47670476700): R1.116 PASS on main 1882d8ead (journey pass; no key or secret value in the recording).
* Both read from the bots' comments on #5421; the artifacts were not opened by this lane.

## Walk on origin/main aa8cca580d (this lane, 7 Dec)
* `node studio/tests/journeys/walk.mjs j_116`, twice, each on its own fresh isolated copy: 57 PASS, 0 FAIL, exit 0, both times (49 s and 72 s; 9 traces each; no video in this cloud copy).
* `run-suites.sh --only`, once, fresh copies: check_pf116_staff_timeout 34 passed, 0 failed; check_pf116_staff_timeout_browser 37/37; check_pf116_auto_logout_contract 27/27. All three rows PASS; the script's exit code was not captured by my wrapper.
* `clauses.py check`: 0 problems.

## Clauses
| # | Clause | Result | Seen in |
|---|---|---|---|
| 1 | Our staff are signed out after 60 minutes idle and after 12 hours | confirmed | j_116; check_pf116_staff_timeout, _browser |
| 2 | always on | confirmed | j_116; check_pf116_auto_logout_contract |
| 3 | the policy is versioned with its revisions | confirmed | j_116; check_pf116_staff_timeout |

## Not done (said plainly)
* No fresh headed walk, no 400 / 1024 / 200 % pass, no API probes beyond the suites, no coverage: the 6 Dec report (`2026-12-06-capability-R1.116.md`) holds those, on 4021e1d77 and ba0cc0e36. This round replays the recorded journey and the suites on main's head.
* The shared demo was not walked (no :4400 in this cloud copy).
* On 6 Dec the suites also passed once on main cf2845d62 (34/34, 37/37, 27/27); that note was never pushed and is recorded here only.

## Questions for the Lead
1. A bot comment on #5421 (merge-queue batch #5463, part 3) lists suites that passed only on retry and asks qa to rate each in `qa/BUGS.md`. Not rated in this round (outside R1.116); say which lane takes it.

## Suggestions
None.

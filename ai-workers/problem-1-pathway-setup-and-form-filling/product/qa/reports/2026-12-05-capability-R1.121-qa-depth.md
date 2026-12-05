# qa capability R1.121 in depth, then the re-score to Works (firm capability switches: Escalation, At-risk marks), 5 Dec 2026

A second qa round, run in parallel with the one in `2026-12-05-capability-R1.121.md` (main 00a36d721, which wrote j_121). That report stays as written. This one adds a depth walk (Admin by screen, two tabs, double click, bad input, concurrency, widths, zoom) and the re-score.

## Re-score, 5 Dec ~10:5x UTC (for Lead 28): **Works** (P-339)
* **j_121 on GitHub's runners: 12 PASS, 0 FAIL.**
  * Run: walks [47509957062](https://github.com/expat-ready/xpatready/actions/runs/47509957062), job `walk j_121` 145642823724, artifact `walk-j_121-da038ba40ddf383f357f639468f865265da127f2`.
  * Commit: da038ba40d, the merge of [#5148](https://github.com/expat-ready/xpatready/pull/5148) on main.
  * Data: the configured checkpoint (P-322).
  * The walk ends at the next capability's first step: the case list's At-risk filter lists the case, and its page shows "At risk" in the header.
* **Main's head** is 0728a9c1b. `git diff --stat da038ba40d 0728a9c1b` shows 14 files, all qa records under `product/qa`, so that run tested the same code that is on main's head.
  * The later push runs (47510117267, 47510392426, 47510731862) walked only the journeys their own merged PRs named.
  * A lane cannot dispatch `walks.yml` (P-911), so this round reads the run on #5148's merge commit.
* **Clauses: 3 of 3 confirmed.** Clause 2 is judged on At-risk marks alone: the founder's decision, 5 Dec ~13:3x IST ("Yes, split it (Recommended)"; records PR #5154, P-923 to P-927), moves Escalation's effect to AG-11's row.
* **Bugs:** QA-848 (the Escalation ambiguity) is closed by that decision. QA-869 and QA-870 (Minor) stay open; they were QA-852 and QA-853 on #5140, renumbered because main's QA-852 and QA-853 are R1.55's.

## Re-score (2), 5 Dec ~11:2x UTC: **Works** (unchanged), Escalation's effect held for AG-11 (P-925)
* **Why re-run:** main moved to **46024cb2f**, with code changes since da038ba40 (25 files under `prototype`):
  * FO-3s1's calendar schema and migration;
  * the client-money pay page and invoice reads;
  * the shared `workspace.tsx` and `platform.prisma`.

  None of PF-121's own files changed.
* **Result:** j_121 on main 46024cb2f's code (an isolated copy, live AI off): **12/12 twice**, exit 0 both times. Logs: `2026-12-05-capability-R1.121-qa-depth/j121_46024cb2f_run1.txt`, `j121_46024cb2f_run2.txt`.
* **GitHub run on main's head:** a lane cannot dispatch `walks.yml` (the P-911 hook refused it). When this qa PR merges, its push walk runs j_121 on main as it then stands: its title names R1.121 (LR-055), and walk-report posts the result on the PR. If that walk is red, the row goes to `REGRESSION-HELD.md` and is re-scored.
* **Escalation:** its effect is AG-11's (P-925). R1.121's clause 2 is judged on At-risk marks.

## The depth round (main 1921de594), as first written

Run: cloud qa lane, started by the desk for Lead 26. Main **1921de594** (tested); main's head **e9c9fd641** at record time changes no PF-121 file (`git diff --stat` over `case-deadlines/`, `features/case-at-risk.ts`, `web/src/runtime`, `web/src/modules/platform`, `platform/settings.ts`: empty). Live AI off, US$0. Isolated copy `qa121` on :4471 (fresh database each start, stopped in the same command). The shared demo :4400 does not run in this cloud copy: its read-only walk (QA-13) was not done.

## Verdict
**Partial: 2 of 3 clauses confirmed. Not ready for Works.** At-risk marks work end to end for a person and underneath. Escalation is stored, audited and readable, but nothing in the product uses it yet: AG-11's routing is not on main, which is the row's open Question 2. With Escalation off, nothing is hidden and nothing is refused, so clause 2 holds for At-risk marks only. Two Minor findings (QA-869, QA-870); no Blocker, Critical or Major.
Works also needs a recorded walk: there is no `tests/journeys/j_121.ts`, so there is no run id on GitHub's runners (P-339, P-700).

## What works (evidence: `studio/tests/qa/check_qa_r1_121_walk.ts`, 44/46 twice; the 2 fails are QA-869 and QA-870)
* **Reach:** My account › **Advanced**, a link in the account menu for every staff member (`account-sections.ts`, key null). Both switches read **On** for a new firm, each with one plain line. The note under them says a change applies only to deadlines missed after it.
* **Owner and Admin change, others cannot (clauses 1, 3):**
  * An Owner (user-R) and an Admin flip each switch. The Admin was made through the Team API (`PATCH /platform/staff/:id/roles`, ADMIN, with a reason).
  * Each change writes one audit line, with the actor and the before and after. No reason is asked.
  * Mouse, Enter (after a Tab-only reach) and Space all work. A toast says "At-risk marks turned off".
  * A Case Officer sees both switches read-only, with "Only an Owner or Admin can change this.". A click changes nothing.
  * The Case Officer's `PUT` by API gets 403 Problem Details in plain words, and no audit line is written.
  * With no session the answer is 401. Another firm's Owner reads only their own firm's switches (both on).
* **Double click:** one change and one line.
* **Two tabs:** the stale tab's click ends at the value it asked for (Off), adds no second line, and shows Off. After a reload, the stored value shows.
* **At-risk marks off (clause 2, the At-risk half):**
  * The case list offers no At-risk filter and marks no row.
  * `GET /runtime/at-risk` is refused with 409 `FEATURE_OFF`: "At-risk marks is switched off for your firm. An Owner or Admin can turn it on in Settings › Advanced."
  * `/cases?filter=at-risk` says "The At-risk filter is switched off" and shows all cases.
  * A deadline missed after the switch-off makes no mark (sweep on a clock two days on).
  * The case page keeps the old mark's history line, "Marked at risk on …". `GET /runtime/cases/:id/at-risk` still returns the mark with `marking: false`. The header mark is hidden while the switch is off (`markShown`, by design).
* **On again:** the filter and the old case's mark come back.
  * A deadline missed after the switch-on is marked, which is right (AG-16-37).
  * Back-marking a deadline missed during an off period cannot be staged with real audit times. Part 1's suite covers it with a fake clock (S rows, 37/37).
* **Marks without Escalation:** with Escalation off, the at-risk list still answers 200. Home shows nothing about escalation, which is expected while AG-11 is not built.
* **Bad input** (each 4xx Problem Details with plain words; nothing saved):
  * `on: "yes"`, `{}`, `on: null`, an extra `firmId`, a `reason`, malformed JSON.
  * Unknown switch names (`nope`, 500 characters, Chinese, `__proto__`, `constructor`) each get 404.
* **Screens:** Advanced has no sideways scroll at 400, 1024 and 1440 px and at 200% zoom. axe-core (WCAG 2.2 A/AA, on `main`) is clean at all three widths. No page error in any tab.

## Underneath
* `tests/check_pf121_switches.ts` (part 1): **37/37**.
* `tests/check_pf121_switches_browser.ts` (part 2): **35/35 twice, 34/35 once.** Run 1's W5 failed (a search under the filter found `[]`). The cause is in the test, not the product: its wait accepts an intermediate debounced search, `has("q")` plus "No at-risk case matches". My walk waits until `q` is the full name and passes 2/2. Suggestion S3.
* CI: `ci`, `pr-rules` and Claude Approvals are green on both merged PRs:
  * [#4743](https://github.com/expat-ready/xpatready/pull/4743): ci run 47121927864.
  * [#4928](https://github.com/expat-ready/xpatready/pull/4928): ci run 47470464502.
* **Concurrency (QA-869):** an Owner and an Admin each send "off" at the same moment, 5 of 5 times:
  * The stored value is right, and the audit trail stays truthful: one `true → false` "changed" line.
  * But both answers say `changed: true`, and a second line "saved unchanged" (`false → false`) is written. A repeat sent one after the other writes none.
* Not run this round, by scope (one capability, in depth):
  * the graph (`graph.mjs`);
  * c8 coverage;
  * `run-suites.sh` over all suites.
  * The CI runs above stand in for the suites (P-85).

## Bugs (0 Blocker · 0 Critical · 0 Major · 2 Minor)
* **QA-869** Bug · Minor: two simultaneous identical switch changes both answer `changed: true` and write an extra "saved unchanged" audit line (runtime).
* **QA-870** UX · Minor: the Activity log shows switch changes as raw keys, "Firm sample-firm: setting case.at_risk_marks changed / case.at_risk_marks: false → true", where it should say "At-risk marks turned off". The Advanced page promises "Every change is recorded in the Activity log with who made it" (screens; the render is shared by every PF-3 setting).

## Clauses (`qa/clauses.tsv`)
1 confirmed · 2 not (At-risk confirmed; Escalation has no feature to hide or refuse on main, Question 2) · 3 confirmed.

## Could not test
* The read-only walk on the shared demo :4400 (not running in the cloud copy).
* A headed walk: the cloud has no display. The headless walk follows what a person sees, with screenshots: `var/qa-r1-121/` in a local run, git-ignored.
* The gate A recorded walk: there is no j_121 journey.
* Escalation's effect: not built (AG-11).

## Questions for the Lead
**Answered 5 Dec, via the desk:** (1) the founder, ~13:3x IST, word for word: "Yes, split it (Recommended)". R1.121 counts as Works with the Escalation effect moved to AG-11's row, so clause 2 is confirmed on its At-risk half (3/3); R1.121 is marked Works once j_121 exists and is green on GitHub. (2) The j_121 walk is started as the next item, in its own lane ("Journey tests for R1.121").

1. **Question 2 (the BACKLOG row):** can R1.121 be Works with Escalation inert until AG-11's routing lands? Recommendation: yes, but split the row. R1.121 would be Works for "switches stored, audited, Owner/Admin only, At-risk marks on/off". Escalation's "hidden and refused when off" would move to AG-11's row as its acceptance line, so the clause is tested where the feature is.
2. A j_121 journey (Settings › Advanced → the case list's filter → the case page) is needed for a run id on GitHub (P-339). The screens lane's PR body already proposes it. Can it be the next screens item?

## Suggestions
* S1 *Needed for the proof* · *Capability*: a j_121 recorded walk (Question 2 above).
* S2 *Later* · *Capability*: a firm-setting line in the Activity log reads in the setting's own label and words, for every PF-3 setting (QA-870).
* S3 *Later* · *Scaffolding*: in `check_pf121_switches_browser.ts` W5, wait for `q` to equal the typed name before reading the rows.

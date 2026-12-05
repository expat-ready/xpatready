# qa capability R1.121 — firm capability switches (Escalation, At-risk marks), 5 Dec 2026

Run: cloud qa lane, started by the desk for Lead 26. Main **1921de594** (tested); main's head **e9c9fd641** at record time changes no PF-121 file (`git diff --stat` over `case-deadlines/`, `features/case-at-risk.ts`, `web/src/runtime`, `web/src/modules/platform`, `platform/settings.ts`: empty). Live AI off, US$0. Isolated copy `qa121` on :4471 (fresh database each start, stopped in the same command). The shared demo :4400 does not run in this cloud copy: its read-only walk (QA-13) was not done.

## Verdict
**Partial: 2 of 3 clauses confirmed. Not ready for Works.** At-risk marks work end to end for a person and underneath. Escalation is stored, audited and readable, but nothing in the product uses it yet: AG-11's routing is not on main, which is the row's open Question 2. With Escalation off, nothing is hidden and nothing is refused, so clause 2 holds for At-risk marks only. Two Minor findings (QA-852, QA-853); no Blocker, Critical or Major.
Works also needs a recorded walk: there is no `tests/journeys/j_121.ts`, so there is no run id on GitHub's runners (P-339, P-700).

## What works (evidence: `studio/tests/qa/check_qa_r1_121_walk.ts`, 44/46 twice; the 2 fails are QA-852 and QA-853)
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
* **Concurrency (QA-852):** an Owner and an Admin each send "off" at the same moment, 5 of 5 times:
  * The stored value is right, and the audit trail stays truthful: one `true → false` "changed" line.
  * But both answers say `changed: true`, and a second line "saved unchanged" (`false → false`) is written. A repeat sent one after the other writes none.
* Not run this round, by scope (one capability, in depth):
  * the graph (`graph.mjs`);
  * c8 coverage;
  * `run-suites.sh` over all suites.
  * The CI runs above stand in for the suites (P-85).

## Bugs (0 Blocker · 0 Critical · 0 Major · 2 Minor)
* **QA-852** Bug · Minor: two simultaneous identical switch changes both answer `changed: true` and write an extra "saved unchanged" audit line (runtime).
* **QA-853** UX · Minor: the Activity log shows switch changes as raw keys, "Firm sample-firm: setting case.at_risk_marks changed / case.at_risk_marks: false → true", where it should say "At-risk marks turned off". The Advanced page promises "Every change is recorded in the Activity log with who made it" (screens; the render is shared by every PF-3 setting).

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
* S2 *Later* · *Capability*: a firm-setting line in the Activity log reads in the setting's own label and words, for every PF-3 setting (QA-853).
* S3 *Later* · *Scaffolding*: in `check_pf121_switches_browser.ts` W5, wait for `q` to equal the typed name before reading the rows.

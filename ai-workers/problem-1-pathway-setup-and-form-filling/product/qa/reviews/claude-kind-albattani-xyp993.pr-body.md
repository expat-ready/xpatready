Title: runtime: R1.3 CS-W3 parts 2 + 3 — the case areas proven with the walls on; the form queue, Sample case and demo reset run per firm

**What and why.** R1.3 (walls between firms), row CS-W3, parts 2 and 3 in one PR (plan-even-108 lane 7; P-900, P-905, P-909). Contract v0.1 §8 steps 5, 5b and 6. Part 2 follows the tech lead's ruling on the spike's re-size ("DW5 cases + PROVEN list, no edit to the area files", `design/cs-w3-spike-2026-11-16.md` "What the spike decides"). Part 3 makes the code that runs outside a request use its case's firm.
* **Part 2 (tests only, no area file changed).** `tests/check_csw3_firm_scope.ts` gets a new section 5. **DW5** runs each area's reads with the walls on: cases, forms, review, evidence-links. Each answers for the firm's own case (200, or the handler's own 409), and each answers 404 for the other firm's case. The review plan and the undo are also covered. The census splits part 1's allow-list (67 files) into three lists:
  * **PROVEN** (33): request-only files, proven by a named journey. A file may stay on this list only if it has no start-up, timer or queue entry (`NO_ENTRY`, with its own fail case).
  * **SETS_FIRM** (3): files that set their own firm. Each must name `withFirm`.
  * **ALLOW** (31): the rest. **ALLOW goes from 67 to 31.**
* **Part 3 (code).**
  * `fill-case.ts`: each form-copy job runs in its own case's firm, read through `case_lookup.case_firm_of_case` (part 1's lookup). This covers the start-up recovery too. Before, a job ran in the scope of whichever request started the drain, or with no firm at start-up (spike cause 3). A copy whose case has no firm never starts and is marked failed with words (`NO_CASE_FIRM`). Test: **DW6**.
  * `sample-case.ts`: the Sample case opens as the case officer's firm, the Sample firm. This applies from the demo route and from the checkpoint load, which carry no firm.
  * `demo.ts`: the reset deletes the case side (cases, people, case counter, clients, client counter) once per Sample firm, in that firm's scope, with the firm named in every filter. Another firm's rows are never deleted. Before, under the walls, the reset deleted no case (spike cause 2). Test: **DW7**, with a fixture firm's case and person in the same workspace and a case in another workspace.
* `MODULE.cases.md` and `MODULE.demo.md`: one invariant line each. `MODULE.demo.rows/CS-W3-3.md` is new.

**Plan.** (1) DW5 per area plus the census split; (2) the queue, the Sample case and the reset per firm, with DW6 and DW7; (3) W1, the whole journey for both Sample firms side by side; (4) the suites of the touched files, then the reviewer and the breaker.

**Checks and results (code head 26beab4da, test head f54d72c35, isolated copy rt_csw3 :4496, started with `PLATFORM_IDENTITY=local`):**
* `tsx studio/tests/check_csw3_firm_scope.ts 4496 xr_studio_rt_csw3`: **69/70, exit 1.** Every DW5, DW6 and DW7 case passes, as do all 5 census cases and all 48 of part 1's cases.
  * **W1 fails** on one step: the linked person's answer. Every other step passes for both firms: open, add person, answer, link, session, readiness, sign-in, close (CLOSED|WITHDRAWN).
  * The cause is in the test: it picked a question asked once for the application (`engine/field-scope.ts` "filing"). Earlier runs picked an officer-only fact (403). This is the 3rd failed try on W1, so the lane stopped here (stop rule). Hand-over below.
* `tools/typecheck.mjs`: PASS (no new type errors, 15 known). `graph.mjs --check`: G1 0, G2 0. `count-any.mjs --against origin/main`: 413 (no rise).
* Suites of the touched files: `run-suites.sh --only` on f54d72c35, **exit 0**: check_bk12_sample_case 34/34, check_c10_1_configured 48/48, check_c72_imm5257_fill 57/57, check_csw1_firm_id 47/47, check_csw2_cases 21/21, check_d1_reset_to_six 25/25, check_pf12_walls 110/110. `--changed` selects ALL (demo.ts is shared); the PR's ci runs the rest.
* Reviewer and breaker: **not run yet** (the stop rule came first).

**Before and after:** nothing visible. On a walled copy the reset now empties the Sample cases instead of answering 500.

**On the demo:** nothing new to try at :4400 (the walls are not on in main until CS-W4). Reset, Load sample and Open Sample case behave as before.

**Cost:** US$0, live AI off. Context share: one session.

**Mutation:** the fail case of each rule was checked against the change it guards:
* DW7 fail: the old reset with no firm deletes 0 cases under the walls.
* DW6 fail: an unknown case's lookup gives no firm.
* census fail: a start-up entry added to a PROVEN file is caught, and so is a planted unscoped file.

**Explainer:** not needed (no new screen or term).

**Done when:**
* Part 2: `tsx studio/tests/check_csw3_firm_scope.ts` exits 0 with DW5 for each area. Passing and failing as named: met.
* Part 3: DW6, DW7 and W1 pass, and the allow-list is empty. DW6 and DW7 are met. **W1 is not met yet** (see the hand-over). **The allow-list is not empty:** 31 files remain (questions 1-2).
* For both parts: the case suites, `check_pf12_walls`, `check_csw1_firm_id`, the demo reset, C10.1 and `check_d1_reset_to_six` pass unchanged, and full `ci` is green.
* Stop after 3 tries.

**Questions (recommendation first)**
1. **Question for the tech lead: the 31 files left on ALLOW.** Recommend a ruling per group, then a follow-up part:
   * (a) 24 files scoped by their own rows (CS-T1, CS-NT1, FO-7, CS-D1/D6, PF-121, CS-DL…). They are already reviewed. Two of them are cross-firm jobs, `case-deadlines/reminders` and `case-deadlines/at-risk`, which today read across firms with "no declared bypass use: the case side is unwalled until CS-W4". Under the walls they read nothing. Recommend: each gets a declared bypass use in its own row before CS-W4, and the rest move to PROVEN by their own suites.
   * (b) The configuration counts of open cases (`where-used`, `studio`, `form-library`, `health`). This is the spike's open question 1. Recommend: a count port that sums across firms.
   * (c) `case-count`, `routes-data`, `sample-validated`: shared with platform or job code. To check one by one.
2. **Question for the tech lead: tools that call `new Db()`** (7 files in `tools/`). The brief asked for a firm argument. These tools run on PF-12's declared direct mode, which uses the bypass role and writes one log line. Recommend: leave them as they are, and name it in CS-W4.

**Hand-over:** state: parts 2 and 3 are built on `claude/kind-albattani-xyp993`, head f54d72c35d32f34e44d9659b79abec017d6c327d (code from 26beab4da). check_csw3_firm_scope passes 69/70; only W1's link-answer step fails (a test input). Next step: in `journeyW1`, pick the first `person.*` fact the link questionnaire offers (not a filing-scope one), re-run on a fresh copy with `PLATFORM_IDENTITY=local`, then the reviewer and breaker. No PR is open yet (cloud lanes cannot use GraphQL); the PR opener bot opens it from this file.

Duplicate check: searched BACKLOG*.md (CS-W3 and its parts), history/BACKLOG-done-*.md, main's code (`withFirm` in fill-case.ts, demo.ts, sample-case.ts: none), qa/BUGS.md and the census. Lead 17 did the duplicate check for this lane (plan-even-108 lane 7); open PRs were not listed (no gh api from this lane). No overlap with the CS-W2 lane: no schema, migration or CS-W2 file is touched.

Docs read: none (no new library API; PF-12's `withFirm` and part 1's `case_firm_of_case` are this repository's own).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQeqbPyPeyERbgpLgh

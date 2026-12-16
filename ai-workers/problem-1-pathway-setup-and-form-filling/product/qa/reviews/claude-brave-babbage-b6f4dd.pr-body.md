No migration, no shared contract changed (three new files; `api/src/runtime.ts` untouched: RQ-04 and RQ-06 call the rule later).

## What and why
RQ-02 (Lead 60, P-952 "Same basket"; shape note `design/rq-rows-shape-2026-11-24.md` §3 as amended by P-952). One pure function `caseRule({ clientKind, existing, adding })` answers whether one more application may go into a case beside its open applications (`JOIN`) or gets its own linked case (`NEW_CASE`), with a reason code, the words to show, `advisory`, and `linkKind` when the data names one. Every value is read from `samples/case-rule.json` (Sample; cites P-492, P-493, P-814, P-952), so a later decision changes the data, not code (P-319).

Order of checks: the client's kind against the Pathway (`KIND_MISMATCH`, the only non-advisory answer: RQ-04 refuses it in the API and database, not this row); then against each open application: another Pathway; a related pair (`RELATED`, link kind RELATED, RQ-07); the Program's basket (Temporary residence / Permanent residence / Citizenship); any further level the data keeps apart (`sameCaseWhenSame`, shipped `["pathway","program"]`); one principal applicant per basket that says so (shipped: Permanent residence). Nothing found → `JOIN`. A pathway or program the data does not know → `NEW_CASE`, advisory (never a JOIN by guess). After review round 1: a related pair is found across ALL open applications before the per-application checks (the answer never depends on their order); a principal applicant not given in a one-principal basket → `NEW_CASE` `PRINCIPAL_NOT_KNOWN`, advisory; `ruleFrom` refuses broken data in words (a basket not a name, a one-principal basket no program uses, a pair without its keys or link kind, a reason without words).

Files: new `engine/runtime/case-rule.ts`, new `samples/case-rule.json`, new `tests/check_case_rq02_case_rule.ts`.

## Plan
One S PR, three new files, no edit to existing code. Pure engine function + data + a pure test (no database, no server).

## Done when
- `tsx prototype/studio/tests/check_case_rq02_case_rule.ts` exits 0 with: a pass and a fail per level (Pathway, Program basket, Category, Sub-category) and per client kind (PERSON, COMPANY); same basket → JOIN; another basket → NEW_CASE "Open a linked case", advisory; the spouse's open work permit beside a PR sponsorship case → NEW_CASE with link kind RELATED; two PR applications, different principal → NEW_CASE, same principal → JOIN; an edited copy of the data changes the answer with no code change.
- Mutation below fails the test.
- ci green; reviewer Approve on the exact head.
- stop after 3 tries on any failing step.

## Checks and results (this copy, exit codes)
- `npx tsx tests/check_case_rq02_case_rule.ts`: exit 0, 42/42 passed (32/32 at c421e38)
- run-suites.sh --changed selects ALL through a false link (select-suites names case-rule.json → provincial-streams-load.ts → start.sh; that loader reads only samples/provincial-streams/*.json), so per /next §4 only this file's suite ran here; CI runs the rest
- graph.mjs --check: exit 0
- count-any.mjs --against origin/main: exit 0 (413 = base)
- check-engine-hardcode.sh: exit 0 (24 passed); eslint on the two .ts files: exit 0; tsc: no error in the new files

## Mutation
Flip one basket in `samples/case-rule.json` (`"retail.permanent_residence": "PERMANENT_RESIDENCE"` → `"TEMPORARY_RESIDENCE"`): the test fails, exit 1, 33/42 passed. Data restored afterwards (exit 0). Review round 1's fixes, each shown failing on the round-1 engine (c421e38): 7 FAIL lines, 35/42.

## Explainer
When staff add an application to a client's case, the app needs to know whether it belongs in that case or in a new linked one. The founder's rule (P-952): applications in the same basket (Temporary residence, Permanent residence or Citizenship) share a case; anything else gets a linked case, as a warning, never a block. This PR writes that rule down as data and one small function that reads it, with tests for each level; screens use it in RQ-06.

## Duplicate check
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md ("case rule", "caseRule", "RQ-02"), open PRs (case-rule, caseRule, RQ-02), main's code (`grep -rn "caseRule(\|case-rule"` over prototype/studio: no match) and qa/BUGS.md; none.

## On the demo
Nothing changes on :4400 (an engine function no screen calls yet; RQ-06 shows it).

## Cost and context
US$0: no model call, live AI off. Context: about 35% of this lane's window.

## Review
- Round 2 (fresh Opus reviewer, diff-only c421e38..8cbedb0): Approve, 0 Important, 1 Nit (the comment at case-rule.ts:69 says the answer never depends on order; the verdict and the RELATED link do not, but the reason can differ between two advisory NEW_CASE reasons: left, a wording-only Nit; a code change would reopen review). 42/42 exit 0 at 8cbedb0; the round-1 engine with the new test 35/42 exit 1.
- Round 1 (fresh Opus reviewer, c421e38): Changes, 3 Important, 2 Nit (`product/screens/RQ-02/review.md`). I1 order-dependent RELATED: fixed in 8cbedb0; I2 ruleFrom accepted broken data: fixed in 8cbedb0; I3 missing principal / unknown program in an empty case joined: fixed in 8cbedb0; Nit 1 test comment names the made-up keys; Nit 2 the duplicate Category pass now tests another category with the same sub-category key. Each fix has a check that fails on c421e38.

## Questions
- Question for the tech lead (from the reviewer): related pairs match one way only (sponsorship in the case, open work permit added); the reverse answers OTHER_PROGRAM with no link kind. Recommendation: RQ-07 decides whether pairs are two-way; a data change then.
- Question for the tech lead: P-493 (1) says the basket is our **Program** level, but the sample tree (`samples/programs.json`, `samples/wave1.json`) still holds the basket on the nodes named `pathways` (keys `retail.temporary_residence` …, with `type` INDIVIDUAL/CORPORATE as the Pathway). The data therefore maps those node keys to their basket (`programBasket`); the function's `path.program` is that node key. Recommendation: accept; the callers (RQ-04/RQ-06) pass the basket node's key as `program`, and the tree's naming stays out of this row.
- Question for the tech lead: the related pair's adding key `owp.spousal_sponsorship_inside` is Sample: no in-Canada spousal open work permit combination is set up yet. Recommendation: keep it as a Sample key until that combination is set up; the pair is then edited in the data only.

Docs read: none (no new library API)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox5NGnFKoV1iyTgw1c

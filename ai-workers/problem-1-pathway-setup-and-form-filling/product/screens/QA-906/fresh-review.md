# QA-906 fresh review (REVIEW.md §6) of PR #5563, head 0e33a3aca69a6ba32f4edaf9b20aee63fdd2be8c

Fresh reviewer: no earlier round on this PR. I read the whole diff `00a09e6994..0e33a3aca6` before opening the earlier reviewer's records.
Risky PR (REVIEW.md §5): a migration and a changed shared contract (EligibilityPort `RequiredFact`).

**Summary: 0 Important, 3 Nit, 0 Pre-existing.**

## Verdict
Ship (Approve). Lead 43's ruling is met at the root cause, in three layers:
* **At input, on the server:** `putFacts` refuses a wrong-kind answer before the transaction (service.ts:224-234, `wrongKind` service.ts:49-57).
* **In the sheet:** number boxes carry step, min and max, lists show the grid's codes in words, and a server refusal is shown at its field (run-sheet.tsx:86-96, 103-111, 151-175).
* **In the database:** the `score_fact_types_ok` check (migration.sql:10-33). The column can be null, so existing rows pass and are unchanged; `rollback.sql` is present.

The safety net is in the engine. `readableKnown` sets aside an unreadable answer before scoring (engine/eligibility/scores.ts `readableBy`). It still works for a grid stored without `fact_types`: it falls back to how the grid's bands compare the fact. This fixes the root cause, not only the symptom.

## Checks I ran (my own fresh copy `frv906` on :4553; never :4400)
| Check | Result |
|---|---|
| qa's walk `tests/qa/r1106_answers_walk.ts frv906 4553 <scratchpad>/walk` | **13/13, exit 0**. A3: letters are kept out of the age number box, nothing is stored (before 1, after 1). Marital status options read: Single, Married, Common law, Legally separated, Divorced, Widowed, Annulled marriage |
| `tests/check_qa906_input_browser.ts frv906 4553` | **28/28, exit 0**. Covers: the 400 errors at `facts.N.value`, with nothing stored; the D1 database refusals; B1 (a stored "abc" is named at its field and its line is "—", never 0); B2 (29.5 is refused at the field, nothing sent); B3 (a server refusal is focused at its field; axe finds nothing) |
| `tests/check_qa906_fact_types.ts` (pure) | **55/55**, exit 0 (the PR body says 51; the test has grown since) |
| `tests/check_as1c_express_entry_cited.ts` (pure) | **22 passed, 0 failed** |
| `tools/express-entry-grids.py --check` | exit 0: the sample JSON files match what the generator writes |
| `product/tools/graph.mjs --check` | exit 0 |

* **Not reproduced:** "fails on main". I may not check out main in this copy, so I rely on the builder's 12/14 run (walkm0 :4520). The code agrees with it: main has no `fact_types` and no `wrongKind`, so "abc" is stored and FSW scores it as an earned 0.
* **Environment note:** the VM had just rebooted (`uptime` 1 min), so the cluster at :54329 was down. I started it with `start.sh`'s own `pg_ctl … start` line and left it running. I stopped only my copy.

## Code review (D5: correctness, migration, authorisation, tests that would fail without the rule)
* **The rule's tests fail without it.** Each rule has a pass case and a fail case (T1-T5, I1, D1, B1-B3). The as1c change (as1c.ts:242, profile PA `never_married` to `single`) is a data rename to the library's IMM code, not a weaker check. The same total (469) is still asserted.
* **Hash stability holds.** `gridOf` writes `fact_types` back only when it is set (score-grids.ts:37). The import's `factTypeProblems` refuses a type that would reject a value the grid's own bands or "with spouse" read, so a grid cannot be made unscorable.
* **Authorisation is unchanged.** `putFacts` keeps its firm scope and staff context. The new check only adds refusals.

## Findings (bug class · fix)
1. **Nit: a doc comment is in the wrong place.** In `api/src/configurator/eligibility.door.ts:47-49`, the AS-1x comment for `gridFacts` now sits above `gridsOf` (line 51). Two doc comments are stacked, and `gridFacts` (line 60) has none. Fix: move lines 47-49 to just above line 60.
2. **Nit: the first grid with a type wins (latent).** The door takes the first grid's type for a fact (`eligibility.door.ts:55`), and the server takes the first release's (`service.ts:229`, `!kinds.has(...)`). If two grids typed one fact differently, the check at input would depend on their order: it could refuse an answer another program reads, or accept one another grid sets aside. That grid's safety net still holds, so nothing is ever scored as an earned 0. Today AS-1c's grids all share one `FACT_TYPES`, so no one sees this yet. Fix: check an answer against every checked kind for that role and key (refuse when any kind refuses it), or refuse at import a fact type that differs from another stored grid's type for the same key.
3. **Nit: the PR body no longer matches the code.**
   * `product/qa/reviews/claude-kind-ritchie-godve9.pr-body.md:15` lists the options as "Never married … Separated … Annulled".
   * Its line 42 asks the tech lead to approve "uses `never_married`, not `single`".
   * On this head the list is `single … annulled_marriage`, and `never_married` is refused (input test I1). The example at `web/.../assessment/contract.ts:78` also still uses `never_married`.

   This is wording (rule 99/105b), so it stays a Nit, but the Question as written asks for a decision that no longer applies. Fix: rewrite both lines to match the library's IMM codes, with "unknown" refused.

## Journey test (reviewer role; one score for this check)
Persona: the representative (Owner) with Client A's lead.
* **Journeys:** main path; error (letters, 29.5, 200 as age; a code off the list); recovery (send again after a refusal); stored bad data ("abc" from before); data underneath. The walk and the input test are Playwright journeys, run once each on my copy.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | A4: the age lines earn 110 (CRS) and 12 (FSW) |
| Next step obvious | 1 | A2: a missing answer opens the sheet at its field |
| Plain words | 1 | "enter a whole number from 0 to 120"; list codes are shown in words |
| Feedback and state | 1 | Errors appear at the field (role=alert) and are focused (B3) |
| Correct data | 1 | Stored 0 on every refusal; one wrong answer refuses the whole request; A7: two runs |
| Error recovery | 1 | B3: the corrected answers are sent and run; B1: the stored-answer note |
| Accessibility and screen sizes | ½ | axe is clean on the sheet. I did no keyboard-only walk and no 200 % zoom walk of my own |
| Speed | ½ | No delay seen; I did not measure LCP or the budgets with `JOURNEY_STRICT=1` |
| Visual quality | 1 | Screenshots a2 and a3 (1440): the sheet's fields are consistent |
| Trust and sources | 1 | A1: all 36 lines quote their source, with the date read; Sample is labelled |

**Score 9/10. Pass (8 or more, no 0).**

## BIC / D1-D20
This is a bug fix inside FO-15s's Assess sheet, so no new screen elements need a concept check. Only the fields the bug changed are scored here (BIC-01 to BIC-20 for the sheet are unchanged).
* D17 and D20 are simulated only: no intended user has walked it.

## Questions (work this PR leaves out; for the Lead)
* **Releases published before the grids are re-imported:** their snapshots carry no `fact_types`, so they get no check at input until a new release. The engine's safety net still covers them. Is a re-release of the demo combinations intended?
* **Extra reads on every save:** each facts save now reads `listAssessable` plus one `requiredFacts` per release (service.ts:229). That is fine at six programs; a firm with many releases may want one batched read.

## Could not check
* "Fails on main": not re-run (no checkout allowed).
* A real screen reader.
* A walk in a visible browser by a person.
* 200 % zoom.

Verdict: Approve
Fresh reviewer: Approve 0e33a3aca69a6ba32f4edaf9b20aee63fdd2be8c

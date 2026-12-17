Title: forms: C6.2, C6.4 — MAJOR-BUGS-FORMS: QA-1140 an adult is not asked the "If under 18" questions

No migration. No shared contract changed (`contracts/` unchanged; `engine/eligibility/condition.ts` gains one exported function, `evalCondition` is unchanged). `api/src/studio.ts` unchanged.

**MAJOR-BUGS-FORMS (the Lead's brief): up to 8 open Major bugs in `qa/BUGS.md` whose area is forms, not already in an open PR, fixed in one PR.** Live AI off, US$0.

Fixes: QA-1140

## Which Majors, and why only one
Open Majors in `qa/BUGS.md` (main 3bc0a01d70) whose lane names forms: three.
* **QA-1140** (UX · Major, client link): fixed here.
* **QA-439** (deciders first): fixed by #6758, merged 13 Dec 23:28Z; waits for qa's retest, nothing left to build.
* **QA-497** (held list stable): qa's open records PR #6884 closes it after retest (4 of 4 runs 185/154, as the Records lane saw on 13 Dec); nothing to fix.
No other open Major names forms (QA-1127 is runtime + screens, in lane F3).

## What changed, in plain words
While a case's application date is not answered yet, nobody's age can be worked out (the release reckons ages on that date). So every condition guarded by "under 18" was "cannot tell" for everyone, and its other facts, "If under 18: who is this person travelling to Canada with?" and "…custody arrangement…", were asked of every applicant as required questions. A 40-year-old had to pick a false answer ("Both parents", "Alone" …) to clear "Still needed", and that answer drives the guardianship document lines.

Now (`engine/render.ts` `notYet`, `engine/eligibility/condition.ts` `falseAtAnyAge`): when a condition waits on that date, the engine asks whether the condition is false at every age the person can have from today on. An age in whole years takes each value once a year, so it reads the date as today and as each of the next 100 anniversaries; false every time means only the date is asked, never the condition's other facts. A child (10) and anyone who may still be under 18 on the date are asked as before; the date itself is still asked of the firm. Generic: it reads the release's worked-out fields, no program, form or fact name in the engine (P-319). Only age calculations are sampled (a day count can cross a window between two samples; it keeps today's behaviour). It assumes an application date of today or later, as `case-checklist.ts` already does ("else today").

Applied where a condition adds deciding questions: document lines, rules, a question's own condition, and a "who can be in this application" line. Form applicability and the answers kept (QA-149) are unchanged.

`acceptance/lib/setup_vv_m3.ts`: one comment only (it said every applicant may be asked until the date is in).

## Done when; stop after 3 tries
Done when: QA-1140's own check line (`tests/qa/check_qa_client_link_explore_1213.ts`, step QA-1140) passes, a new check that fails on main proves it with a pass and a fail-guard each (P-606), and the minor's own lines still work (R3, C6.4 pack). Stop after 3 tries. Tries used: 1 (a first version sampled only today and today + 100 years; replaced before any check failed, because an age window such as 18 to 21 would be skipped for a 15-year-old; its pure line is in the check).

| Done-when line | Test | On main (3bc0a01d70) | Here |
|---|---|---|---|
| QA-1140's own line | `tests/qa/check_qa_client_link_explore_1213.ts` step QA-1140 | FAIL (`["person.travels_with","person.custody"]`) | PASS |
| new check, server | `tests/check_forms_qa1140_minor_questions.ts` | 2/4 (both QA-1140 lines FAIL) | 4/4 |
| new check, pure | `tests/check_forms_qa1140_minor_questions_pure.ts` | fails (no `falseAtAnyAge`) | 12/12 |
| a minor principal still asked, an adult principal still not | `tests/qa/check_qa_r3_minor_principal.ts` | 4/4 | 4/4 |
| C6.4 document checklist pack | `acceptance/C6.4.test.ts` | — | 30/30, exit 0 |
| the deciding question still asked (QA-1102) | `tests/qa/check_qa_vv_1102_decider.ts` | — | 6/6 |
| Visitor visa checklist | `tests/check_vv_checklist.ts` | — | 76/76 |

All on one isolated copy (`isolated.sh forms_q1140 4451`, setup_visitor_visa then setup_vv_m3; the fail-on-main column with the engine change stashed and the copy restarted). Setup printed 44/46 on main too: S2w (IMM 5476 signer) and S7a (`PUT /api/library/fees`), neither reads a changed file. The QA-1142, QA-1143 and QA-1144 lines of the same qa check stay red: other rows, not forms Majors.

Mutation: taking `notYet` out (the stashed run) fails both QA-1140 lines; sampling only two endpoints fails the pure "age window for a 15-year-old" line.

Suites: `--changed` chose 907 suites (render.ts is shared by most), so per `/next` §4 the touched files' suites ran here (above) and `run-suites.sh --changed --direct` (the 7 smoke suites): 855 suites, again everything, so stopped; instead the 7 smoke suites' server and engine ones by their usage lines, each on a fresh copy: `check_engine.ts` 44/44, `check_screen01_api.ts` 135 passed 0 failed, `check_w1_structure.ts` 81/81 (73/81 when run after screen01 on the same copy: it needs its own copy, as its usage line says); browser smoke suites (`check_dv_backbone_browser.cjs`) and `check_ir12_claims.ts`, `check_w1_start_setup.ts` left to the PR's check. The PR's own check runs the rest. `graph.mjs --check` exit 0; `count-any` 413 (base 413); typecheck: no new type errors (15 known).

## Review
* **Round 1 (b59fcf4b7d): Approve**, 0 Important, 1 Nit (`qa/reviews/claude-serene-clarke-pi642s.review.md`).
  * N1 (from 29 February, adding a year lands on 1 March and can step over one age; sampling stopped at 100): fixed in the next commit. The start is 28 February from a 29 February, and ages are met up to 130. Two pure lines, each failing on b59fcf4b7d (10/12) and passing here (12/12). All checks in the table re-run after the fix on the restarted copy: unchanged.
  * The reviewer's question (an "Age in whole years" worked out from a case date in the past, `api/src/worked-out.ts:21`) is added to Question 1.
* **Round 2 (a9fdb00dd1, diff since b59fcf4b7d): Approve**, 0 Important, 0 Nit. N1 fixed at its cause; the two new lines fail on b59fcf4b7d and pass here; pure 12/12, server 4/4. Staged as `qa/reviews/claude-serene-clarke-pi642s.approve` (the reviewer's line, P-1018: nothing posted).

* **Round 3 (daa583a3f2, diff since eb023ea2c7): Approve**, 0 Important, 0 Nit. It fixes CI run 49257176389's two code findings and nothing else:
  * gates (eslint, LR-083): `_k` was unused in `falseAtAnyAge`. The function now copies the tree and deletes `subjectKind`, and behaviour is byte-identical.
  * fast (LR-138 UTC day): line `condition.ts:39` gets a `// utc-day:` reason. The sampled day is a constructed midnight-UTC day, the same UTC day `ageGate` reads.
  * The explicit-any count was not the cause: 413, the same as the base.
  * No new suppression, no new `any`.
  * Re-run locally: gates' eslint step PASS; fast's tools step PASS (`count-any` 413/413, `utc-day-check` ok, the rest exit 0). The only exception is one `check-lead-sync.sh` line, which fails the same way on origin/main in this container (a root-writable sandbox).
  * Pure check 12/12. No conflict with origin/main, so no merge.

* **Round 4 (4a207dfae5, diff since 1e2aa38096): Approve**, 0 Important, 2 Nit. This round fixes pr-suites part 3 (run 49278912899), where this PR's own `check_forms_qa1140_minor_questions.ts` stopped with "Database not reachable … Setup missing". The cause: its usage was split over three lines, so `run-suites.sh` ran it with no isolated copy. It now has one usage line and loads the configured checkpoint itself, as `check_b155_siblings.ts` does. `run-suites.sh --only` that suite: PASS 4/4.

## Explainer
What changed: which deciding questions a case asks while the application date is unanswered.
Why: QA-1140 (Major): an adult had no true answer to a required question.
What could break: a test that expects an adult to be asked a minor's fact before the application date is in. None found among the suites above.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no row names QA-1140, falseAtAnyAge or notYet), the 69 open PRs (bodies: none name QA-1140; #6938 and #6897 name QA-439 only to keep clear of it), main's code and qa/BUGS.md; none.
Docs read: none (no new library API)

On the demo: open a new Visitor visa case with an adult principal and a child of 10, leave the application date empty, open the client questionnaire as Client A: "Your visit" asks the child, not Client A, who they travel with.
Cost: US$0. Context share: about 30%.

## Questions
1. For the tech lead: the engine assumes the application date is today or later while it is unanswered (as `case-checklist.ts` does). A firm entering an earlier date later gets the minor's questions back if someone was under 18 then. The reviewer adds: a Configurator user may pick "Age in whole years" from any case date (`api/src/worked-out.ts:21`); one in the past would ask the other facts late, never lose them. Recommendation: keep; a past application date on an unfiled case is rare, and the date itself is always still asked.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovVfxPqdi6qr3AZtHe

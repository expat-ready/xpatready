# Review: bulk Minor lane L (PR #7487, round 1)

Head reviewed: `bfdd06c49392d6a2723bb45b82423fd983aa6bb2` against main `9787a65dd2` (branch `claude/epic-ritchie-pp4t3e`).
Reviewer: a fresh context, not the builder. Rules: root `REVIEW.md` (round 1, full review). Not a risky PR (no money,
permissions, schema, migration or CI change). Not a new screen, so the screen-review D1-D20 and BIC tables are N/A; the
two touched screens (Record the submission, Agent view address) were checked through the journey below.

**Summary: 1 Important, 2 Nit, 1 Pre-existing.**

## Per row: does the fix address the QA row
| Row | Fix | Verdict | Root cause or symptom |
|---|---|---|---|
| QA-243 (country lower case in the Agent view) | `countryWords` shared by `questionnaire.tsx:130` and `employer.tsx:31` | Fixed. Same output as the drawer's old rule, plus a trim | Root cause of the mismatch (two rules, now one); the stored value stays as typed |
| QA-429 (UCI boxes empty in Record the submission) | `uciBoxes` + `GET /runtime/cases/:id/filing-record` in `submission.tsx:203-206` | Fixed; walked in a browser (journey J1-J3) | Root cause |
| QA-625 (QA-621's writer sweep misses writers) | `tests/lib/writer-sweep.ts` + check_qa621 part 3 | **Not fully fixed: see Important 1** | Root cause attempted |
| QA-213 (Demo release labelled "Source-backed configuration") | `releaseBasisWords` (`engine/validate.ts:511`), stored by `studio.ts:1243` | Fixed | Root cause (label read from what the release froze) |
| QA-1086 (DW7 fails after ij2 on one copy) | DW7 compares the lookup with the owner's own count (`check_csw3_firm_scope.ts:928-932`) | Fixed; still a real test (see Nit 2) | Root cause (the test's fixed "1") |

## Findings

**1. Important: the new comment stripper hides real code, so the sweep misses writers (`tests/lib/writer-sweep.ts:13`).**
Bug class: comment strip over-match (test proves less than claimed). `withoutComments` removes `/* … */` first, over the
whole file, before line comments and without knowing strings. A `/*` inside a `//` comment or a string opens a "block"
that runs to the next `*/` anywhere, so whole stretches of live code become blank. In today's `api/src`, 25 files lose
real code this way. Examples: `checklist.ts:10` (`// … runs/*-requirements-live-*)` blanks lines 10-60, 264 tokens),
`core.ts:167` (`// … /api/link/* only`), `platform/billing/routes.ts:28` (the string `"*/*"`). Proof, in memory on the
current tree: a `await tx.caseClient.create({ data: {} })` inserted at `checklist.ts:31` or `platform/billing/routes.ts:30`
gives `writersIn(...) === []`. The same line in `core.ts:112` is found. Main's line regex would have caught both. So the
PR brings in a new way to miss a writer, which is the very class QA-625 closes. The current result is still right (the
TypeScript-scanner strip, the regex strip and no strip all give the same three client writers and `runtime.ts`).
The fixtures in `check_bulk_minor_l.ts:44-51` never put `/*` inside a comment or a string, so 20/20 does not show it.
*Fix:* strip in one left-to-right pass that skips strings and templates. One option is a single regex alternation
that keeps `"…"`, `'…'` and `` `…` `` (group 1) and drops `//…` and `/*…*/`. Another is TypeScript's own parser
(`typescript` is already in `node_modules`). Add a fixture: `// see runs/*-x\nawait tx.caseClient.create({})` and
`const t = "*/*"; await tx.caseClient.create({})` must both be found. Test it first: it fails on this head.

**2. Nit: the state's name and its setter disagree (`web/src/runtime/submission.tsx:204`).** Bug class: naming.
`const [typed, setUcis]` stores only what the officer typed, but the setter reads as if it sets the shown boxes.
*Fix:* `setTyped`.

**3. Nit: DW7 no longer pins its own fixture (`tests/check_csw3_firm_scope.ts:932`).** Bug class: weakened assertion.
It is not vacuous. The owner's count uses the function's own predicate (`firm_id <> ALL(firms)`, migration
`20261205060000…:23`) and must be at least 1, while `xr_app` sees no `KW`. So a lookup hidden by the walls (0) or a
broken lookup still fails. But with ij2's firms present, the line would pass even if the `DW7-same` insert had done
nothing (`on conflict do nothing`). *Fix:* add `sql(\`select count(*) from runtime_case where id = '${KW}'\`) === "1"`
(as owner) to the line.

**4. Pre-existing: the other two sweeps in QA-621 part 3 are still line by line
(`tests/check_qa621_persona_door_production.ts:101`, `where`).** Bug class: line-regex sweep. The `newClient(` and
`createCase` caller sweeps use the old `where`, so a call split across lines is missed. This is the class QA-625 names
for writers. Not part of the QA-625 row: log it for a later row.

## Checked and held
* **QA-429 prefill:** typed beats prefilled, and a cleared box stays empty (`p.subject in typed`). Cancel, then reopen,
  starts again from the answer. The dialog sends one `GET /api/runtime/cases/:id/filing-record` (`retry: false`), and a
  failed read leaves the boxes empty as on main. Who may read it: `FilingRecord.read` reaches "officer", the same as
  `Submission.record` (`submission.ts:108`). The client (user-P), the author (user-A) and the approver (user-B) each got
  403 on the review copy. A UCI answer the release refuses ("12AB", saved DECLARED with a problem) is prefilled and then
  refused on its own field ("UCI: Use digits only…"), and nothing is recorded. Only a box with a value is sent.
* **QA-625 migrations:** `sqlWritersOf` on the real `prisma/migrations` gives the CSK-1 backfill file and
  `fn:case_client_for_case`. That matches a raw grep (inserts at `20261118230000…:128,161` and `20261120100000…:42`;
  `case_client_counter` is excluded by `(?![\w])`). `runtime_case` has no insert in migrations.
* **QA-213 stored string:** nothing matches the basis words. A grep of `web/src`, `tests`, `api/src`, `engine` and
  `contracts` finds no reader that tests `Source-backed`, `Illustrative` or `prototype only`. `history.tsx:22` and
  `review.tsx:153` show it as text. `demo.ts:244` keeps its own words. Outside the demo workspace Sample content is
  refused before release (`sampleContentProblems`), so the Demo label cannot reach a firm's release.
* `check_bulk_minor_l.ts`: 20/20 here. `check_c82_record_browser.ts`: 41/41 on my copy (:4431).

## Journey test (reviewer, the one score for this check)
Copy `rv_bml` on :4431 (stopped, dropped). The case officer, on a two-adult Visitor visa case with the principal's UCI
answered, records the submission (`/cases/:id`, keyboard to open, clear and type). Scratch script, not committed.
J1 main: the box shows `1122334455` with "From this person's answers; change it if IRCC gave another" (shown in 112 ms),
and recording stores it once (`filing_person_record`). J2 alternate: clear the box, the plain hint returns, and a
typed value is kept. J3 recovery: Cancel, then reopen, goes back to the answer. J4 error: a bad answer is refused on
its field. J5 wrong role: 403 for three roles. axe (WCAG 2.2 A/AA) is clean on the dialog, with no sideways scroll at
1024 px and no page errors (12/12).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 recorded with the prefilled UCI |
| Next step obvious | 1 | Box filled, Record button unchanged |
| Plain words | 1 | Hint says where the value came from |
| Feedback and state | 1 | Hint switches when typed or cleared |
| Correct data | 1 | One row, exact value; spouse none |
| Error recovery | 1 | J3 and J4 |
| Accessibility and screen sizes | ½ | axe clean, 1024 px clean; 400 px, 200 % zoom and a full keyboard-only pass not run |
| Speed | 1 | Prefill visible in 112 ms (local copy) |
| Visual quality | ½ | Screenshots taken, not judged against the design system in depth |
| Trust and sources | 1 | Origin named in the hint |
| **Total** | **9/10** | Pass (8 or more, no 0) |

Not tested: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); the Agent view address
(QA-243) in a browser (no copied employer address on a fresh copy; code and unit check only).

## Questions (left-out work, P-582)
* QA-625's row also names a *renamed* handle. The fix covers the bracket form (`db["caseClient"]`), not an alias
  (`const m = tx.caseClient; m.create(…)`) or a nested write (`caseClient: { create: … }`). Is an X-row wanted?

## Verdict
Changes: Important 1 has a clear fix (a one-pass strip and two fixtures). The four other rows are fine as they are.

Reviewer: Changes bfdd06c49392d6a2723bb45b82423fd983aa6bb2

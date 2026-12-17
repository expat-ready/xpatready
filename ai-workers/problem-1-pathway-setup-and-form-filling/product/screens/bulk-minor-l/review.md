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

## Round 2 (diff only: `bfdd06c493..fde2764c14`)

Head reviewed: `fde2764c14b5aa331c2601feb0e6d48b43a83927`. Reviewer: a fresh context, not the builder. Rules: root
`REVIEW.md` round 2, the diff only (P-277, P-293). Not a risky PR.

**Summary: 1 Important, 0 Nit, 0 Pre-existing.**

### Round 1 findings
| # | Round 1 | Now | Evidence |
|---|---|---|---|
| 1 | Important: the regex comment strip hid live code after a `/*` inside a comment or a string | **Fixed for what it named** (root cause: the strip now parses); but see 5 | My planted `await tx.caseClient.create({ data: {} })` at `checklist.ts:31`, `platform/billing/routes.ts:30` and `core.ts:170` is found; so are a split call with `// c /* x` between its parts, a bracket writer and a `` $executeRaw`INSERT INTO "case_client"…` `` template. Today's lists over the 1045 `api/src` files are unchanged and equal to "no strip": client writers `case-clients/import-client.ts`, `case-clients/prospect-won.ts`, `clients.ts`; case writer `runtime.ts`. The three new fixtures pass, and the r1-strip line shows they fail on bfdd06c493's strip |
| 2 | Nit: `setUcis` | Fixed (`submission.tsx:204,265`; no `setUcis` left in `web/src`) | Rename only, no behaviour change |
| 3 | Nit: DW7 did not pin its fixture | Fixed (`check_csw3_firm_scope.ts:932` adds the owner's `count(*) … id = KW` === "1") | The line now fails if the `DW7-same` insert did nothing |
| 4 | Pre-existing: QA-621's caller sweeps line by line | Left, outside QA-625's row (agreed) | — |

### Other changes in the diff
* `check_bulk_minor_l.ts:92` `process.exitCode = summary() ? 1 : 0`: right. `summary()` (`tests/runtime/api.ts:31`)
  returns the number of FAIL lines, so a FAIL now fails the suite. Run here: 22/22, exit 0.
* PR body (`qa/reviews/claude-epic-ritchie-pp4t3e.pr-body.md`): the counts (22/22), the suite-exit note and the Review
  section match what I see. Its line "today's writers unchanged" holds.

### Findings
**5. Important: the printer rewrites string literals, so a raw SQL in a single-quoted string that names the table in
double quotes is no longer found (`tests/lib/writer-sweep.ts:17`).** Bug class: the strip changes the text it is meant
to keep (test proves less than claimed); new in this diff. `ts.createSourceFile(…, setParentNodes = false, …)` leaves the
literals without a link to their source file, so `printFile` re-prints each one from its value: `'…'` becomes `"…"` and
an inner `"` becomes `\"` (also `'é'` becomes `"\u00E9"`). `sqlInsert`'s `"?case_client"?` then meets `\"` and fails.
Proof, in memory: `await tx.$executeRawUnsafe('INSERT INTO "case_client" (id) VALUES ($1)', id);` gives
`writersIn(...) === []` on this head, but is found by bfdd06c493's strip and by no strip at all; the same text planted at
`checklist.ts:31`, `billing/routes.ts:30` and `core.ts:170` is missed too. The doc comment at lines 12-15 says strings are
"kept as they are"; they are not. This is the very form QA-625 lists ("raw SQL naming the table in quotes"). Today's
results are still right (no such writer in `api/src`). Root cause, not symptom.
*Fix:* pass `true` for `setParentNodes` (the 4th argument of `createSourceFile`): the printer then copies each literal's
source text. Checked: with `true` the line above is found and its text comes back byte for byte. Add a fixture,
`await tx.$executeRawUnsafe('INSERT INTO "case_client" (id) VALUES ($1)', id);` must be found; it fails on this head.

### Journey score
No new journey: the only screen change in this diff is the setter rename (finding 2), with no change in behaviour. Round
1's 9/10 (Record the submission, J1-J5) stands for this check.

### Verdict
Changes: finding 5 is open (a one-argument fix and one fixture). Findings 1-3 are fixed.

Reviewer: Changes fde2764c14b5aa331c2601feb0e6d48b43a83927

## Fresh reviewer (whole head)

Head reviewed: `a0c9708ac2b28a191a3424d8dd64c1462ee38c9c` against main `9787a65dd2`, the whole diff
(`git diff 9787a65dd2..a0c9708ac2`, 12 files), read before this file's earlier rounds. Reviewer: a fresh context with no
earlier round on this PR (root `REVIEW.md` §6). Not a risky PR: no money, permissions, schema, migration or CI change
(the migrations folder is only read by a test).

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

### Per row
| Row | Verdict | Evidence (mine, on this head) |
|---|---|---|
| QA-243, the country in the Agent view starts with a capital | Fixed, root cause (one rule `countryWords`, `web/src/runtime/minor-batch-l.ts:8`, used by `questionnaire.tsx:130` and `employer.tsx:31`) | A non-string gives `""`, which both joins drop as before. Stored values are free text (`"canada"`, `"Canada"`, `"India"` in the samples), so the capital-only rule is enough |
| QA-429, the UCI boxes in Record the submission start from each person's UCI answer | Fixed, root cause (`uciBoxes`, `minor-batch-l.ts:21`; `submission.tsx:203-206,264-265`) | `FilingRecord.read` (`api/src/filing-record.ts:27`) reaches "officer", the same as `Submission.record` (`submission.ts:108`), so the extra read opens nothing new. A failed read leaves the boxes empty, as on main. The browser walk is below |
| QA-625, the QA-621 writer sweep reads whole statements and the migrations' SQL | Fixed, root cause (`tests/lib/writer-sweep.ts`) | On the real tree: client writers `case-clients/import-client.ts`, `case-clients/prospect-won.ts`, `clients.ts`; case writer `runtime.ts`; migrations `fn:case_client_for_case` and the CSK-1 backfill file; no `runtime_case` insert. Over all 1045 `api/src` files the printer output holds every string and template literal byte for byte (0 differences), so round 2's Important 5 is fixed. `check_qa621_persona_door_production.ts fr621 4434`: 22 passed, 0 failed |
| QA-213, a release with Sample content is labelled a Demo release | Fixed, root cause (`releaseBasisWords`, `engine/validate.ts:511`, stored by `api/src/studio.ts:1243`) | It reads the frozen snapshot through `isDemoSnapshot`, the same rule as the release list. `demo.ts:244` is the only other `configRelease.create` and keeps its own words. No code matches on the stored words; `checklist.tsx`, `history.tsx` and `review.tsx` only show them |
| QA-1086, DW7 no longer depends on the suites run before it | Fixed, root cause (`tests/check_csw3_firm_scope.ts:926-932`) | The owner's count uses the function's own predicate (`firm_id <> ALL(firms)`, migration `20261205060000…:23`) as an independent query. It must be at least 1, and the fixture `KW` must exist as owner and be hidden from `xr_app`, so a broken lookup, a walled lookup or a no-op fixture each still fail. I did not run the 166-check suite; the PR body reports 166/166 |

Earlier rounds' Importants checked myself: 1 (the regex strip hid code after a `/*` inside a comment, string or regex) is
fixed by the TypeScript printer, and its three fixtures pass; 5 (literals re-quoted) is fixed by `setParentNodes` true,
as shown above. `check_bulk_minor_l.ts`: 23/23, exit 0.

### Finding
**F1. Nit: the "main" lines check a copy of main's expression, not main (`tests/check_bulk_minor_l.ts:19-21,31,47,64,86`).**
Bug class: test proves nothing (true by construction). For example, `mainAgentView("canada") !== "Canada"` is true
whatever this PR does. The real fail-first proof is each row's FIX line against main's code, and the PR body reports it.
*Fix (optional):* call these lines "main's expression, copied", or drop them.

### Journey test (reviewer, the one score for this check)
Copy `fr_bml` on :4433 (stopped and removed afterwards). Since round 1 the screen code changed only by a setter rename
(`git diff bfdd06c493..a0c9708ac2 -- web api engine`: `submission.tsx`, 2 lines), but I walked it again on this head.
1. `check_c82_record_browser.ts 4433`: 41/41, covering keyboard, axe, 1440 and 1024 px, and no page errors.
2. A scratch walk (not committed). The case officer is on a two-adult Visitor visa case and the principal's
   `person.uci` is answered as `1122334455`. The dialog is opened from the keyboard at 400 px.
   * J1 main: the principal's box shows `1122334455` 242 ms after opening, with the hint "From this person's answers…".
     The spouse's box is empty.
   * J2 alternate: a cleared box stays empty and the plain hint comes back. Typed text is kept.
   * J3 recovery: Cancel, then reopen, goes back to the answer.
   * Data: recording stores exactly one `filing_person_record`, with `1122334455` by the officer.
   * axe on the dialog at 400 px is clean, with no sideways scroll and no page errors.
   * Wrong role: not re-run. The server rule is unchanged since round 1's 403 for three roles (`filing-record.ts:27`).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 recorded with the prefilled UCI |
| Next step obvious | 1 | The box is filled; the Record button is unchanged |
| Plain words | 1 | The hint says where the value came from |
| Feedback and state | 1 | The hint switches when the officer types or clears |
| Correct data | 1 | One row with the exact value; the spouse has none |
| Error recovery | 1 | J3; a bad UCI is refused on its field (c82 "break M3") |
| Accessibility and screen sizes | 1 | axe clean at 400, 1024 and 1440 px; keyboard path (c82 and J1) |
| Speed | 1 | Prefill in 242 ms on a local copy |
| Visual quality | ½ | Not judged against the design system in depth |
| Trust and sources | 1 | The hint names the origin |
| **Total** | **9.5/10** | Pass (8 or more, no 0) |

Not tested: a real screen reader; an intended user's own walk without help (D17/D20, the founder's); the QA-243 address
in a browser (code and unit check only, as in round 1).

### Questions (left-out work, P-582)
None new. Round 1's question on aliases and nested writes (QA-625) stands.

### Verdict
No open Important. Earlier Importants 1 and 5 are fixed and verified. F1 is a Nit and does not block.

Fresh reviewer: Approve a0c9708ac2b28a191a3424d8dd64c1462ee38c9c

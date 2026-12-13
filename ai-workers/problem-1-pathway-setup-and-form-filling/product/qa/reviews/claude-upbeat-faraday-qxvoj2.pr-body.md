Title: forms: C6.2, C4.9 — QA-439 each person's deciding answers first, each gate before its details (QA439-DECIDERS-FIRST)

No migration. No shared contract changed (`contracts/workspace.ts` unchanged). `api/src/studio.ts` unchanged.

**Open Major bug QA-439 (client questionnaire order).** Row `QA439-DECIDERS-FIRST` (forms + runtime; Item C6.2 client questionnaire, C4.9 who fills). Live AI off, US$0.

Fixes: QA-439

## What changed, in plain words
In the client's questionnaire each person's list now starts with their Personal details (the date of birth and marital status the forms wait for), the application's own parts come right after the principal's, and each yes/no or choice question comes before the details it opens. Before: Client A's list began "National identity document, Signature" (Study permit: "National identity document, US PR card"); the Study permit child's began "Details of intended study in Canada"; a child born 2024 and Single kept "Statutory declaration of common-law union"; "The type of IRCC document" came before the request it belongs to, "Details of who pays" before "Who will pay"; the Study permit minor's "Custodianship declaration" came before Client A's date of birth.

1. **Test-only first commit** (ec8ad0321b): `tests/qa/check_qa439_deciders_first.cjs` matches split part names ("Personal details (1 of 8)", "Signature · US PR card", "…: list") and the client's own question words (PL-16: "Is this a request to change…", "Are you 17 or younger…"). Real failures stayed red: **10 PASS, 8 FAIL**. Its old exact match had hidden one: check 4 passed only because "Custodianship declaration" was inside a joined part name.
2. **Engine order** (`engine/runtime/case.ts` decidersFirst): a person's part that holds a screening question (an answer a form waits for) comes before the sections the author chose; those keep their own order after it (a chosen section that holds a screening question too keeps its place among them). Read from the release, nothing per program (P-319).
3. **Client order** (`web/src/runtime/questionnaire.tsx` byPerson, overview): the application's parts come right after the principal's, as the engine already orders them (Lead 26 "main applicant first"). The web put the application first, so the minor's custodianship came before Client A's date of birth. The Agent view and its tabs keep the application first (`staff`).
4. **Cited gates as data** (`samples/form-field-gates.json`, B107): IMM 1294 (06-2026) 6 b) "Other" is written only when 6 a) is Other (the form's own exit script); IRM 0002 (03-2021)'s document choice only when the request is ticked (its printed sentence; the form has no script for it, said in the cite). #1643's M2 rule reads these gates, so "Who will pay" and the request come before their details. Sample, Unconfirmed: expert.
5. **Two questions asked beside the person's own** (`samples/asked-beside.json`, new checkpoint step `098-asked-beside.ts` with its pure reader `_asked-beside.ts`, through Studio.placeField as the author): "full name" beside the given names (the library had put it in IMM 5409's section, so the 2024 child kept the common-law part for their name alone; QA-440's note), and the Study permit child's "studies six months or more" beside the date of birth (it decides most of the child's Personal details and sat alone in the chosen section). Still rule only, so only the people its rule decides are asked it (`engine/render.ts:342`). Only the section changes; who fills, words and conditions are kept.

## Done when; stop after 3 tries
The row's own Done-when, word for word: "The check's match accepts the split part names (a test-only first commit, which leaves the real failures red: about 7 of 16), then the fix turns `check_qa439_deciders_first.cjs` 16/16 on a fresh isolated copy twice, at 1024 and 375; gate-b C6.2 and C4.9 packs stay green; `check_qa427_client_card.cjs` 12/12."

The full check has 18 lines: the row's 16 came from a run that stopped at check 4's old question words. Tries used: 2 (the first fix left the Study permit child at 17/18).

| Done-when line | Test | Result |
|---|---|---|
| test-only first commit leaves the real failures red | `check_qa439_deciders_first.cjs` at 1024 on ec8ad0321b | 10 PASS, 8 FAIL, exit 1 |
| the fix turns it all green, fresh copy, 1024 | same on a fresh isolated copy (forms_q439d) | **18 PASS, 0 FAIL, exit 0** |
| the fix turns it all green, fresh copy, 375 | same on a second fresh copy (forms_q439e) | **18 PASS, 0 FAIL, exit 0** |
| gate-b C6.2 and C4.9 packs stay green | `GATE_B_PORT=4490 node tools/gate-b.mjs --kind code` | exit 0; C6.2-application-type 8/8; C4.9 has no pack (NOT TESTED, as on main) |
| `check_qa427_client_card.cjs` 12/12 | fresh copy forms_q427 | **12 PASS, 0 FAIL, exit 0** |

Also: walk at 1440 (the same check, fresh copy forms_walk): 18 PASS, 0 FAIL, exit 0. Pure checks: `check_qa439_deciders_first.ts` 16/16 (2 new), `check_b107_form_field_gates.ts` all passed (6 new, QA439-1..6), `check_qa439_asked_beside.ts` 8/8 (new). `graph.mjs --check` exit 0; `count-any` 413 (base 413); typecheck: no new type errors (15 known). Gate B's setup `setup_vv_m3.ts` printed 44/46 (S2w IMM 5476 signer, S7a fees route): neither reads a changed file.

Mutation: the test-only commit is the fail-before (8 FAIL on main 017dfa78b7); each new rule has a fail-before line (`fail-before: with no screening question the author's chosen sections come before Personal details`; QA439-2, -4).

## Explainer
What changed: the order of the client's parts and of questions inside a part; two Sample gates; two questions' sections in the Sample library.
Why: QA-439 (Major), the founder wants Major bugs at 0.
What could break: a test that expects the application's parts first in the client's walk, or "full name" or "studies six months or more" in their old sections. Suites run on fresh copies: listed below.

Suites of the touched files (`--changed` selected every suite, because a step folder changed): SUITES

Card unchanged: no module card names these files' entry points, tables or tests (`module-cards.py pr`: 0 modules touched; its one FAIL, `api/src/MODULE.cases.md` 41 lines, is on main).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs and branches (none name QA439 or DECIDERS), main's code and qa/BUGS.md; found PL-16-RELAND (#6041, the questions' words, not their order) and QA-388 (the jumping total), as the row says: none duplicate.
Docs read: none (no new library API)

On the demo: Demo › Load the configured checkpoint, open a Visitor visa family case as Client A (Client questionnaire): the list starts with Personal details for each person; "Request for a change of sex or gender identifier" asks the request before the document.
Cost: US$0.

## Seen, not changed here (for qa)
* IRM 0002's document choice shows as one option holding all five documents ("1 Certificate … / 2 Permanent Resident Card / …").
* The overview says "82 parts" while a part says "Part 30 of 76" (QA-388's total, Minor).

## Questions
1. **Question for the tech lead: two "asked beside" moves touch QA-440's ground.** Moving "full name" into Personal details also ends the principal's lone common-law part after Married for that question (QA-440 lists it with the life-insurance question, which stays). **My recommendation:** keep it here (the row's Done-when needs it) and leave QA-440 open for its other questions.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowsNxQd4BFmt7QysxV

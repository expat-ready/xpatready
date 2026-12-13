Title: forms: C6.2, C4.9 — QA-439 each person's deciding answers first, each gate before its details (QA439-DECIDERS-FIRST)

No migration. No shared contract changed (`contracts/workspace.ts` unchanged).

**Open Major bug QA-439 (client questionnaire order).** Row `QA439-DECIDERS-FIRST` (forms + runtime; Item C6.2 client questionnaire, C4.9 who fills). Live AI off, US$0. Work in progress: the first commit is test-only, as the row asks.

## Plan
1. **Test-only first commit** (this push): `tests/qa/check_qa439_deciders_first.cjs` matches split part names ("Personal details (1 of 8)", "Signature · US PR card", "Government positions: list") and the client's own question words (PL-16: "Is this a request to change the sex or gender identifier…", "Are you 17 or younger…"). The real failures stay red: 10 PASS, 8 FAIL on a fresh isolated copy at 1024 (the full run has 18 checks; the row's 16 came from a run that stopped at check 4's missing question words).
2. **Engine order (`engine/runtime/case.ts` decidersFirst):** a person's part that holds a screening question (an answer a form waits for: date of birth, marital status) comes before the sections the author chose, so Client A's list starts with Personal details, not "National identity document, Signature" (Visitor visa) or "National identity document, US PR card" (Study permit), and the Study permit child's starts with Personal details, not "Details of intended study in Canada". Read from the release (P-319): nothing named per program.
3. **Gates as data (`samples/form-field-gates.json`, B107's cited form-field gates):** IMM 1294's "b) Other" box is written only when "My expenses in Canada will be paid by" is Other (the form's own exit script); with that gate, #1643's M2 rule puts "Who will pay" before its details. IRM 0002's document choice is the object of the printed request sentence; the lane proposes the same kind of gate, cited, or asks.
4. **The child's common-law part:** the child born 2024 and Single keeps "Statutory declaration of common-law union" only for "Their full name" (IMM 5645 reads it for every child; the library places it in IMM 5409's section, QA-440's note). Plan: say in the PR what moves it, as data.

## Done when; stop after 3 tries
The row's own Done-when, word for word: "The check's match accepts the split part names (a test-only first commit, which leaves the real failures red: about 7 of 16), then the fix turns `check_qa439_deciders_first.cjs` 16/16 on a fresh isolated copy twice, at 1024 and 375; gate-b C6.2 and C4.9 packs stay green; `check_qa427_client_card.cjs` 12/12."

| Done-when line | Test | Result |
|---|---|---|
| test-only first commit leaves the real failures red | `node tests/qa/check_qa439_deciders_first.cjs 4481 xr_studio_forms_q439 <shots> 1024` | 10 PASS, 8 FAIL (exit 1) |
| the fix turns it all green, twice, at 1024 and 375 | same, fresh isolated copy | pending |
| gate-b C6.2 and C4.9 packs stay green | the packs | pending |
| `check_qa427_client_card.cjs` 12/12 | that check | pending |

Mutation: the test-only commit is itself the fail-before: 8 FAIL on main 017dfa78b7.

## Explainer
What changed: so far only the QA-439 check's name and word matching.
Why: the check failed for the spouse and child on part names alone, which hid the real failures (and passed check 4 by an exact-name miss).
What could break: nothing yet (test file only).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs and branches (none name QA439 or DECIDERS), main's code and qa/BUGS.md; found PL-16-RELAND (#6041, the questions' words, not their order) and QA-388 (the jumping total), as the row says: none duplicate.
Docs read: none (no new library API)

On the demo: not yet.
Cost: US$0.

## Questions
None yet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowsNxQd4BFmt7QysxV

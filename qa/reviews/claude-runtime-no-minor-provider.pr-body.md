Changes no shared contract and no schema (the providers rule's value `first_applicant` is renamed `principal`: it is worked out on each read, never stored).

## Explainer
What changed: when no one on the case can provide a shared document (one item for the couple or the application) by the document type's roles, the principal applicant now provides it. Before, the item's holder was named, so on a couple's item the spouse was named even at 17. Nobody under 18 is ever named: if the principal is known to be under 18 too, nobody is named and the words say the case officer chooses.
Why: QA-332 (F18 concept question 3), answered by the founder in P-1025: "when nobody else can provide, the principal applicant provides; nobody under 18 is ever named".
What could break: (1) on a couple's item with no roles on its type, the provider changes from the spouse to the principal (the C6.14 pack's lines C6.14-1 and C6.14-12 now expect the principal); (2) a principal of unknown age is named (the decision names the principal; an unknown age is not "under 18"), but the Who provides dialog still cannot tick them until their age shows 18 or older, as before; (3) a case with no principal, or a principal known to be under 18, now has a shared item with no provider (the words say so).

## What and why
Row QA332-NO-MINOR-PROVIDER (Item R1.80; P-1025, QA-332). Today the F18 fallback names the filing's first applicant (Sample Spouse C, 17) while the dialog says "Nobody under 18 provides a document".
* `engine/runtime/case-checklist.ts` `providersFor`: the fallback is the principal applicant (never the holder); a principal known to be under 18 is not named; the words name "<name>, the principal applicant, provides it". The `holder` argument is gone.
* `web/src/runtime/checklist.tsx`: the dialog says "Nobody under 18 provides a document; when no one else can, the principal applicant provides it."; the shared line's rule reads "The principal applicant, as no one else can provide it".
* `api/src/document-providers.ts`: the library help and the change summary say "the principal applicant provides it".
* Outside the row's Touch list, said here (never silently): the fallback itself lives in `engine/runtime/case-checklist.ts`, not in the two files the row names, so it changes there; the same old words ("the person the item is for provides it") in `web/src/pages/providers-panel.tsx`, `web/src/pages/review-items.tsx` and `engine/validate.ts` (the expert's change line) change too, so every screen and the API agree. The Prisma schema comment with the old words is left alone (a schema file is a risky path; a comment only).

## Plan
1. The engine's fallback (done). 2. Words in the dialog, the API and the library screens (done). 3. Tests: the row's test in `tests/check_c614_providers.ts`, the C6.14 pack's lines updated (done). 4. Mutation (done). 5. Reviewer on the head.

## Done when; stop after 3 tries
The row's Done when: "A test: on the C6.14 case where nobody can provide, the fallback names the principal, never the 17-year-old; the dialog's words and the API agree. A mutation (first applicant) FAILS it."
* `tests/check_c614_providers.ts` "QA-332 pass": principal of unknown age, spouse 17, the couple's item on the spouse's list → the principal is named, never the spouse; "QA-332 fail": a principal of 17 is not named either; "QA-332: the Who provides dialog, the library help and the API's words all say the principal applicant provides it". 31/31 pass.
* `acceptance/C6.14.test.ts` C6.14-17: the same case through the API (Sample Client C, unknown age; Sample Spouse C, 17) → "Sample Client C, the principal applicant, provides it", never Sample Spouse C.
* Green `ci`, `pr-suites`, and `Reviewer: Approve <head>`.

Mutation: case-checklist.ts the fallback names the item's holder (the spouse, the filing's first applicant on a couple's item) with no age guard -> "QA-332 pass", "QA-332 fail", "QA-332 pass: no roles", "BR-3 fail → BR-5", "BR-4 fail: turns 18 tomorrow", "BR-5 pass" fail (25/31, exit 1)

## Checks
* `tsx tests/check_c614_providers.ts`: 31/31, exit 0.
* `run-suites.sh --changed origin/main..HEAD`: see below.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (QA-332: only the records PR #6986 that adds this row), main's code, qa/BUGS.md; none.
Docs read: none (no new library API)

On the demo: Case workspace › a Visitor visa case with a principal of unknown age and a spouse of 17 › Documents: the marriage certificate (Shared) is provided by the principal applicant; Change providers shows the new words.
Cost: US$0 (live AI off). Context share: about 25%.

## Questions
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovP7Z2bMfShArmr5BF

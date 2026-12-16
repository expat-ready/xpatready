Title: runtime: R1.80 — QA-332 the principal applicant provides when nobody else can; nobody under 18 is named

Changes no schema. Changed contract: the checklist line's `providers_rule` value `first_applicant` is renamed `principal` (worked out on each read, never stored; its only reader, `web/src/runtime/checklist.tsx`, changes here; `product/screens/B136/concept.md:34` still names the old value, see Questions).

## Explainer
What changed: when no one on the case can provide a shared document (one item for the couple or the application) by the document type's roles, the principal applicant now provides it. Before, the item's holder was named, so on a couple's item the spouse was named even at 17. Nobody under 18 is ever named: if the principal is known to be under 18 too, nobody is named and the words say the case officer chooses.
Why: QA-332 (F18 concept question 3), answered by the founder in P-1025: "when nobody else can provide, the principal applicant provides; nobody under 18 is ever named".
What could break: (1) on a couple's item with no roles on its type, the provider changes from the spouse to the principal (the C6.14 pack's lines C6.14-1 and C6.14-12 now expect the principal); (2) a principal of unknown age is named (the decision names the principal; an unknown age is not "under 18"), but the Who provides dialog still cannot tick them until their age shows 18 or older, as before; (3) a case with no principal, or a principal known to be under 18, now has a shared item with no provider (the words say so).

## What and why
Row QA332-NO-MINOR-PROVIDER (Item R1.80; P-1025, QA-332). Today the F18 fallback names the filing's first applicant (Sample Spouse C, 17) while the dialog says "Nobody under 18 provides a document".
* `engine/runtime/case-checklist.ts` `providersFor`: the fallback is the principal applicant (never the holder); a principal known to be under 18 is not named; the words name "<name>, the principal applicant, provides it". The `holder` argument is gone.
* `web/src/runtime/providers-words.ts` (new, pure): the shared line's "Provided by" and rule words from the API's fields; with nobody named it reads "Provided by nobody yet" and "the case officer chooses who provides it", as the API says (review I-1).
* `web/src/runtime/checklist.tsx`: uses it; the dialog says "Nobody under 18 provides a document; when no one else can, the principal applicant provides it."; the shared line's rule reads "The principal applicant, as no one else can provide it".
* `api/src/document-providers.ts`: the library help and the change summary say "the principal applicant provides it".
* Outside the row's Touch list, said here (never silently): the fallback itself lives in `engine/runtime/case-checklist.ts`, not in the two files the row names, so it changes there; the same old words ("the person the item is for provides it") in `web/src/pages/providers-panel.tsx`, `web/src/pages/review-items.tsx` and `engine/validate.ts` (the expert's change line) change too, so every screen and the API agree. The Prisma schema comment with the old words is left alone (a schema file is a risky path; a comment only).

## Plan
1. The engine's fallback (done). 2. Words in the dialog, the API and the library screens (done). 3. Tests: the row's test in `tests/check_c614_providers.ts`, the C6.14 pack's lines updated (done). 4. Mutation (done). 5. Reviewer on the head.

## Done when; stop after 3 tries
The row's Done when: "A test: on the C6.14 case where nobody can provide, the fallback names the principal, never the 17-year-old; the dialog's words and the API agree. A mutation (first applicant) FAILS it."
* `tests/check_c614_providers.ts` "QA-332 pass": principal of unknown age, spouse 17, the couple's item on the spouse's list → the principal is named, never the spouse; "QA-332 fail": a principal of 17 is not named either; "QA-332: the Who provides dialog, the library help and the API's words all say the principal applicant provides it". 31/31 pass.
* `acceptance/C6.14.test.ts` C6.14-17: the same case through the API (Sample Client C, unknown age; Sample Spouse C, 17) → "Sample Client C, the principal applicant, provides it", never Sample Spouse C.
* Green `ci`, `pr-suites`, and `Reviewer: Approve <head>`.

Mutation: providers-words.ts an empty provider list reads "The principal applicant" (review I-1 undone) -> "QA-332 fail (review I-1)" fails (32/33, exit 1)
Mutation: case-checklist.ts the principal kept but the under-18 guard removed (reviewer's) -> "QA-332 fail" fails (30/31 at 298eb17, exit 1)
Mutation: case-checklist.ts the fallback names the item's holder (the spouse, the filing's first applicant on a couple's item) with no age guard -> "QA-332 pass", "QA-332 fail", "QA-332 pass: no roles", "BR-3 fail → BR-5", "BR-4 fail: turns 18 tomorrow", "BR-5 pass" fail (25/31, exit 1)

## Checks
* `tsx tests/check_c614_providers.ts`: 33/33, exit 0.
* Gate B, C6.14 pack alone on a fresh isolated copy with the configured checkpoint (`GATE_B_DATA=checkpoint node tools/gate-b.mjs --title C6.14`): 35/35, exit 0 (at 298eb17; the later commit changes only web words and the unit check).
* `npm run typecheck`: no new type errors, exit 0; eslint on the touched files exit 0; `graph.mjs --check` exit 0; `count-any.mjs`: 413 = base.
* `run-suites.sh --changed` chose 922 suites (effectively all, through `engine/runtime/case-checklist.ts` and `api/src/document-providers.ts`): per `/next` §4 only the touched files' suites ran here; the PR's full check runs the rest.

Review round 1 (Opus reviewer, 298eb1751bb6e56bbc3941a5ac2117fbefe61972): Changes. I-1 (a shared line with nobody named read "The principal applicant") fixed in the next commit with a fail test; Nit 2 (a test name no longer true) fixed; Nit 3 under Questions.
Review round 2 (diff-only, ce9382bf75525188eb314f664d697cccfbc79990): Approve (I-1 fixed; the reviewer's own mutation 32/33, exit 1). Review: `product/screens/QA332-NO-MINOR-PROVIDER/review.md`.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (QA-332: only the records PR #6986 that adds this row), main's code, qa/BUGS.md; none.
Docs read: none (no new library API)

On the demo: Case workspace › a Visitor visa case with a principal of unknown age and a spouse of 17 › Documents: the marriage certificate (Shared) is provided by the principal applicant; Change providers shows the new words.
Cost: US$0 (live AI off). Context share: about 25%.

## Questions
* For the tech lead (reviewer's Nit 3, recommendation: a later records row): `product/screens/B136/concept.md:34` still lists `first_applicant`, and the comment at `prisma/schema/library.prisma:242` still says "the person the item is for provides it"; both left alone here (another screen's concept; a schema file is a risky path, a comment only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovP7Z2bMfShArmr5BF

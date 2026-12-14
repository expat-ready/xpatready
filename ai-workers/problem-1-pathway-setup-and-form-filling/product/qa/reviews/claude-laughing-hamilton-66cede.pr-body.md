Title: forms: C1.7, C3.7, C11.8, C11.15, C11.18 — MINOR-BATCH-F1: QA-104, QA-106, QA-109 fixed; QA-105, QA-107, QA-110, QA-111, QA-134 closed as fixed on main

No migration. No shared contract changed (one new contract file, `contracts/ai-work.ts`, used only by the AI work list).

## What and why
The Lead's minor batch for the forms lane: eight old Minors from qa's 29 Oct explore (`qa/reports/2026-10-29-explore.md`). Each was re-checked on main (e57e8e959a) first.

| Bug | On main | This PR |
|---|---|---|
| QA-104 (C1.7) A form IRCC accepts Online only is attached as "PDF upload", so release is blocked | Still happens: `addFormLine` (`api/src/form-lines.ts`) gave every new line `channel: "PDF_UPLOAD"` | **Fixed.** A new line's channel now follows what the Form library records IRCC accepts, read for the combination's IRCC account (C-3): PDF upload when accepted, else the first accepted way (Online, then Paper, then Not needed only from the account's own record); a paper filing files on Paper. With no record it stays PDF upload as before. The signature is the channel's first fitting one. |
| QA-106 (C11.8) AI work list shows a bare "US$0.27 / US$5.58" | Still happens (`web/src/pages/ai.tsx`) | **Fixed.** The cell (column now "Cost") says "at most US$5.58 · US$0.27 spent" ("so far" while running; "US$0 · rules only, no AI" for rules only), in the run card's words. The list stores no "about" figure, so none is shown (never invented). |
| QA-109 (C3.7) Greyed Delete says "retire it instead", but the row offers no Retire | Still happens: an approved, never-released form used by a draft got Delete "retire it instead" while Retire said "Still used" | **Fixed.** `formCan` (pure, `api/src/form-uses.ts`) now says on Delete: "Still used: <draft>. Remove it there first, then retire it: its approved official file is kept, never deleted." Once nothing uses it, the row offers Retire as before. |
| QA-105, QA-107, QA-110, QA-111 (C11.15), QA-134 (C11.18) | Already fixed on main (K11 and C1.6 work), each with its own check | **Closed in BUGS.md** with the runs below. QA-111 (seen once) was not seen again: its check walks qa's path (a live find started elsewhere, the tab reloaded while it ran, then left alone) and the new line, count and strip refresh without a reload on every run. |

Not touched: #6758 (QA-439, deciders first) and lane F3 (QA-1127, the family questionnaire's length): no shared file.

## Plan
1. Re-check each bug on main (code read plus its check, where one exists). 2. Fix the three that still happen, each with a check that fails without the fix. 3. Close the five fixed ones in `qa/BUGS.md` → `qa/BUGS-CLOSED.md` with the runs. 4. Review, then label.

## Checks and results
* `tests/check_forms_minor_f1.ts` (new, no database, US$0): 17/17, exit 0 (15 at round 1, plus 2 for review nit 1). **Without the fixes** (source files back to main's): QA-104 2 FAIL (Online-only line attached as PDF upload; paper filing not on paper), QA-106 1 FAIL (page source still the bare pair), QA-109 3 FAIL (Delete says "retire it instead" while Retire is refused).
* Proof for the closed rows, `run-suites.sh --only …` on a fresh isolated copy (forms_*, ports +12000), commit 6d2ecf6305 (these paths unchanged from main e57e8e959a), exit 0:
  * `check_forms_k11_words.ts` 13/0 (QA-105, QA-107) · `check_c16_portal_browser.cjs` 31/0 (QA-134) · `check_forms_k11_minors_browser.cjs` 22/0 (QA-105, QA-107, QA-110, QA-111) · `check_forms_minor_f1.ts` 15/0.
  * QA-111 (seen once): `check_forms_k11_minors_browser.cjs` run 2 22/0 exit 0, run 3 22/0 exit 0: not reproduced in 3 runs of qa's path; closed as not reproduced.
* Rows: QA-105, QA-107, QA-110, QA-111, QA-134 moved to `qa/BUGS-CLOSED.md` with these runs; QA-104, QA-106, QA-109 marked "Fix in review" in `qa/BUGS.md` (qa closes them after its retest on main).

Mutation: reverting each fix makes `check_forms_minor_f1.ts` fail (6 FAIL lines named above); the three checks that pin the old behaviour where it is still right (both accepts, no record, another account's record) keep passing.

## Explainer
What changed: a new form line starts filed the way IRCC accepts it; the AI work list says its cost in words; the Form library no longer points a person at a Retire it does not offer.
Why: qa's Minors QA-104, QA-106 and QA-109, still on main.
What could break: a check that expects every new line to be a PDF upload for a form whose record says Online only; the module suites run here and on the PR.

Duplicate check: searched BACKLOG.md (no MINOR-BATCH-F1 row; the brief is the Lead's), open PRs (QA-104, QA-106, QA-109, QA-111, MINOR-BATCH-F1: none), #6758's files (no overlap), main's code and `qa/BUGS.md`; none
Docs read: none (no new library API)
Card unchanged: web-pages (the AI work list's cost cell only; no entry point, invariant, table or test changed). api-forms: the new check is in `MODULE.forms.rows/MINOR-BATCH-F1.md`.

On the demo: Immigration programs › a combination › Forms: attach a form the library records as Online only; its line says Online. AI work (/ai): the Cost column. Shared library › Forms: a form used only by a draft says what to do on its greyed Delete.
Cost: US$0. Context share: about 30%.

## Done when; stop after 3 tries
* `check_forms_minor_f1.ts` passes, the module suites pass, and the reviewer approves.

## Review
* Round 1 (screen-reviewer, 6d2ecf630535e74adede7b745cfabc1b8fb37159): Approve, 0 Important, 2 Nit, 1 Pre-existing (`product/screens/MINOR-BATCH-F1/review.md`).
  * Nit 1 (US$0 words differ from the run card): fixed in round-2 head (`contracts/ai-work.ts`: "US$0 · Saved, no new call", "US$0 · no AI (library)"; 2 new check lines).
  * Nit 2 (each new line read every edition of the workspace): fixed in round-2 head (`firstChannel` reads only this form's PDF editions, acceptsOf's own newest-edition rule).
  * Pre-existing: a released form still used by a draft gets Delete "It was released, so it is retired" while Retire says "Still used" (same class as QA-109, outside its words). Not changed here; see Questions.

## Questions
1. **Question for the tech lead:** the reviewer's pre-existing finding (released form used by a draft: Delete says retire while Retire is refused) — new qa row for the forms lane? **My recommendation:** yes, one Minor row; the fix is one branch in `formCan` with a check line, as here.
2. On a paper filing whose record names no Paper, a new line stays a PDF upload and release says why (the earlier behaviour). **My recommendation:** keep it; changing it is a product call.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowPNiNEgkNgS7oTn8x

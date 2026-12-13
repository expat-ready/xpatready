# MINOR-BATCH-F1 review, round 1

Reviewed head: `6d2ecf630535e74adede7b745cfabc1b8fb37159` (branch `claude/laughing-hamilton-66cede`) against `origin/main` `e57e8e959a`. This review follows root `REVIEW.md`. The reviewer did not build this batch.

**0 Important, 2 Nit, 1 Pre-existing**

## What was checked
* **The full diff**: 7 files, +160/−11. `form-lines.ts`, `form-uses.ts`, `contracts/ai-work.ts`, `pages/ai.tsx`, the new check, the module row and the PR body.
* **The new check run on the head.** From `prototype/`: `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_forms_minor_f1.ts` gives **15 passed, 0 failed**.
* **Mutation, done by the reviewer in a scratch worktree** (now removed):
  * The new-line channel was put back to `"PDF_UPLOAD"`.
  * The new `formCan` Delete branch was turned off.
  * The AI work cell was put back to the bare `US$x / US$y`.
  * Result: **9 passed, 6 failed**. The 6 failures are the ones the PR names: QA-104 ×2 (Online-only, paper filing), QA-109 ×3 and QA-106 ×1 (page source).
  * The 3 QA-104 checks that still pass (both accepted, no record, another account's record) pin the old behaviour where it is still right. That matches what the PR body says.
* **Every caller of `addFormLine`** (the shared function that writes a new form line) has `combination` and `formEdition` available. These are `intake.ts:140`, `form-library.ts:393`, `finder.ts:747`, `lines-bulk.ts:255`, `programs.ts:600`, `sources.ts:928` and `sources.ts:959`. Each passes either `this.db` or a Prisma transaction client, and both carry every model, so the widened `Pick` is safe.
* **Bulk copy (lines-bulk) still copies the source line's own channel.** After `addFormLine`, `lines-bulk.ts:262` overwrites the new draft with `line.copied`, which includes `channel` and `signature` (`lines-bulk.ts:431`). The new default therefore never replaces a copied line's channel.
* **Signature default is unchanged for PDF lines.** `SIGNATURE_FITS.PDF_UPLOAD[0]` is `NONE`, which is the same as the schema default (`prisma/schema/pathways.prisma:158`). A paper line now starts signed with a pen (`PEN`), and an Online line starts with no signature (`NONE`). Both fit their channel (C-2: the signature must fit the channel).
* **An Online default is correct (QA-104 vs P-102, P-145).**
  * `allowedChannels` returns Online alone only when the Form library record for that account allows nothing else. In that case a PDF upload line is already refused on save and blocks release (`check_forms_channels.ts:213`). The old default therefore produced a line that could not be released.
  * An Online line remains a "later wave" warning at review. Online-only forms go to the answer sheet with no PDF copy (M3-S5, `engine/channels.ts:66`), and that path already exists. The P-145 "copy, not for filing" path is not touched.
  * In the sample data this affects `fs.outside` (PR Portal: IMM 0008, IMM 5406, IMM 5669, IMM 5562). `check_qa144_fs_release.ts:81-82` already expects those lines as Online.
* **"Not needed" as a default is reached only when the record says so.** `engine/channels.ts:59` drops Not needed unless the record belongs to the account itself (not ANY), and Not needed comes last in the order. So a line starts as "Not needed" only when the account's own record lists nothing else. That follows C-4 (Not needed only from the account's own record).
* **The `formCan` extraction (QA-109) keeps every main branch.** Branch by branch against `e57e8e959a:form-uses.ts`:
  * Delete keeps its order: pending, approved, released, retired line, still used, retired.
  * Retire is identical. `!retiredOnly.length` is now `!retiredOnlyOn`, which takes the same label expression.
  * Restore is identical.
  * The only new branch (`form-uses.ts:63`) runs when the form was never released, something is kept (an approved file or a retired line) and at least one use blocks retiring. In exactly that case Retire answers "Still used", so the new Delete words no longer point at a refused Retire.
* **QA-106 words.** `costWords(null, worst)` gives "at most US$x" (`contracts/start-setup.ts:21`). No "about" figure is invented. The column header changed to "Cost".
* **Judgement rules (REVIEW.md §9).**
  * 12 (every file belongs to the row): the diff stat holds only this row's files.
  * 80 (no new account, key or purchase): nothing is signed up for.
  * 99 (business language): the words shown on screen are plain.
  * No other rule is touched.

## Findings
1. **Nit: words differ from the run card.**
   * Where: `contracts/ai-work.ts:9`.
   * Bug class: wording drift.
   * Symptom fix only, by design: the row stores no "about" figure.
   * What is wrong: the PR says the cell uses "the run card's words", but at zero cost the run card says "US$0 · Saved, no new call" (`web/src/components/run-card.tsx:34`), while the list says "US$0 · no new AI call". The list also calls `LOCAL` runs ("No AI (library)" in `ai.tsx:19`) "rules only, no AI".
   * Fix: use the run card's two strings, and give LOCAL its own "US$0 · library only, no AI" (or move the run card's rule into the contract and call it from both places).
2. **Nit: the library is read once per attach.**
   * Where: `api/src/form-lines.ts:17`.
   * Bug class: repeated full read.
   * What is wrong: `firstChannel` calls `acceptsOf(db, workspaceId)`, which loads every non-Online edition in the workspace together with its accept records, once for each new line. The finder (`finder.ts:747`) and bulk copy (`lines-bulk.ts:255`, inside one transaction) call `addFormLine` in a loop. The workspace data is small today, so this is safe to leave.
   * Fix: filter `acceptsOf` to the one `formKey` (or let the loop pass in an `Accepts` map read once).
3. **Pre-existing: a released form still says it will be retired when Retire is refused.**
   * Where: `api/src/form-uses.ts:63`.
   * Bug class: dead-end guard words, the same class as QA-109.
   * What is wrong: for a **released** form still used by a draft, Delete says "It was released, so it is retired, never deleted …", which points at Retire, while Retire says "Still used: X." The PR fixes only the never-released case. That matches QA-109's own row (a never-released IMM 1294), so this is not this PR's bug.
   * Fix later: the same "Remove it there first, then retire it" words whenever `stillUsed.length` and Retire is refused.

## Questions (left-out work, P-582)
* Finding 3 needs a qa row for the released-form case (C3.7, the Form library's delete and retire guard).
* "Done when … the module suites pass" has no run result in the PR body, and there is no PR or suite run on this SHA yet (`gh api …/check-runs` shows only `test` skipped and `noted` queued). The `pr-suites` gate enforces this (REVIEW.md §2), so it is not a finding here. The suites most exposed to the QA-104 default are `check_forms_channels.ts:158,233`, `check_m3s5_online_only_api.ts` and the family-sponsorship (`fs.outside`) runtime checks. Reading them, the reviewer found none that should break.
* On a paper filing (no IRCC account) where the record names no paper channel, the new line stays a PDF upload and release says why (`form-lines.ts` doc comment). That is the stated design, not a finding. The founder may prefer Paper there: it is a product choice.

## Journey test
**Not run, no score.** The caller scoped this as a Minors batch that needs no browser walk. There is no screen concept to walk; the three fixes are guard logic and words, proved by the pure check and the mutation above. The :4400 demo was not used.

## Verdict
Approve. No open Important. This is not a risky PR: no money, permissions, schema, migration or CI files are touched.

Reviewer: Approve 6d2ecf630535e74adede7b745cfabc1b8fb37159

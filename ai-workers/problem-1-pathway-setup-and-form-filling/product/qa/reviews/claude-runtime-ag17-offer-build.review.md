Reviewer: Block 144c00e17067978f9f2176dbe5a123030c5928b7

# Review: AG17-OFFER build (PR #6780), round 3

1 Important, 1 Nit, 0 Pre-existing

This is round 3, allowed by the tech lead in these words: "Lead allows round 3: AG17-OFFER, diff-only ce93a61979..349d10439b". It reviews only that diff (`git diff ce93a61979..349d10439b`; 144c00e170 adds only `pr-comments.md`), under root `REVIEW.md` §6. Round 2's report (Changes on ce93a61979) is in git history at f28ccd3382.

Every round-2 finding, from the reviewer and from the breaker, is fixed. One new Important comes from the I5 fix. The new `signer_person_id` column turns an existing suite red: `check_fo9b_merge`, FO-9b's rule that every column naming a person is classified. §6 allows no further round, so this is a **Block**, and the tech lead decides. The fix is one line in each of two lists.

What I ran (Postgres 127.0.0.1:54329, never :4400, US$0, no live AI):
* `tests/check_ag17_offer_generate.ts`: **35 passed, 0 failed**. `check_pf12_walls` 111/0. `check_cs98a_corporate_schema` 33/0. `check_fo6d_any_document` 42/0. `check_as2c_client_copy` 39/0. `check_pf26_services_money_export` 19/0. `prisma validate`: valid. `migration-slots.py check origin/main..HEAD`: PASS (against main's newest, 20261213010100).
* **`check_fo9b_merge`: 88 passed, 1 failed.** See I7.
* A scratch copy of the row's test, kept outside the repository (`/tmp/claude-0/s/522009222187/scratchpad/r3.ts`), with these probes:
  * **N3, the path taken:** the suite's two-process case really reaches the database guard. Over its own run and 5 repeats, each race gave 2 adapter sends, 1 cancel, 1 email and 1 linked request, with one fulfilled and one rejected.
  * **I4 under the wall, as `xr_app` with `app.firm_id` set:**
    * A direct delete of a sent offer is refused, and so is a delete of its `corp_job`.
    * The same case deleted from the other firm's session deletes nothing.
    * The case's own delete succeeds and takes its offers.
    * The demo reset's Prisma form, `withFirm(A, db.case.deleteMany(...))`, also succeeds on a case with a sent offer: count 1, 0 offers left.
  * **I5 edges:**
    * When the printed signatory's email is removed before the send, the send gives 422 `SIGNER_NO_EMAIL` and nothing goes.
    * When an offer is generated with no signatory and one is added afterwards, the send is a dead end (see N4).
  * **I6:**
    * No PDF (refused, correct): U+200B and an emoji.
    * PDF made: a tab, U+00A0, U+202F and U+2028.

## Round 2 findings

| Finding | Status | Evidence |
|---|---|---|
| Review I4 / break Major 1: a sent offer blocked its case's delete (demo reset) | **Fixed** | `migration.sql:66` lets a DELETE through once `runtime_case` for `OLD.case_id` is gone, as `case_milestone_refuse_change` does. The test's R2 I4 case passes. My probes ran it as `xr_app` under the wall and through the demo reset's own `withFirm` + `case.deleteMany`. A direct delete of the offer or of its job stays refused. The `check_pf12_walls` note is updated (`:41`), 111/0. |
| Review I5 / break Major 2: the person who signs could differ from the one printed | **Fixed** (new I7 and N4 come from it) | `job-offer.ts:105`: `signerPersonId` comes from the same `employer()` call that prints `employer.signatory`, and it is stored at generate. `:181-186`: the send goes to `o.signerPersonId` and gives 409 `SIGNATORY_CHANGED` when that person is no longer a live SIGNATORY of the company. The column is in the write-once compare (`migration.sql:69-70`). Tests: R1 m5 / R2 (the older signatory gains an email after generate, and the printed one still signs), and the R2 fail case (contact ended → 409, no request, no send). |
| Review I6 / break Minor 4: a tab or CRLF blocked the PDF | **Fixed** | `client-copy-template.ts:136,140`: the check runs on `docxParagraphs(...).flatMap(wrap)`, which is exactly what `textPdf` prints, so the output is unchanged. R2 I6 test passes. In the probes, U+200B and an emoji are still refused. |
| Break Minor 3: two offers could share one request | **Fixed** | `migration.sql:44`: unique index `corp_job_offer_signature_request_id_key`. Prisma `@unique` gives the same name, and `prisma validate` passes. The R2 m3 test is refused by that name. |
| Break Minor 5: re-applying the migration after a rollback failed on the enum | **Fixed** | `migration.sql:17`: `ADD VALUE IF NOT EXISTS`. The new suite case runs the rollback for real, then the migration again. |
| Review N3: the two-process race was not in the suite | **Fixed** | New R2 N3 case: two `JobOffers` instances, each with its own in-process guard. My probe shows it takes the database path every time (2 sends, 1 cancel), not the in-process `Set`. |
| Break nit 7: a send without `agent/case:show` committed and then answered 404 | **Fixed** | `job-offer.ts:216`: the send route also needs `agent/case:show`. The route row's card (`MODULE.cases.rows/AG17-OFFER.md`) still names only `agent/case:edit and agent/portal:request-work` for the send. That is wording only, so it is not raised. |
| Break nit 6: a losing send leaves orphan files | Kept, with a reason (as FO-6d's `send`) | Accepted. It was not a finding in round 2. |
| Break nit 8: a signed offer's title shows on the person record | Out of this row, noted for the Lead | Accepted. |
| Migration re-stamp 140000 → 150000 | Correct | The stamp sits after main's 20261213010100 and HUMAN-REVIEW-1's open 140000. `rollback.sql:11` names the new folder. The suite finds the folder by pattern. |

## Important (new, in the round-3 diff)

**I7. The new `corp_job_offer.signer_person_id` is not classified for person merge, so `check_fo9b_merge` is red.** Bug class: a broken rule (FO-9b / PF-26 part 3b-2, AG-2-93 rule 9: every column naming a front-office person is classified; the completeness test fails otherwise).
* **Where:** `prisma/migrations/20261213150000_shared__ag17_offer/migration.sql:31` (and `case-corporate.prisma`) adds `signer_person_id`. `check_fo9b_merge` DW2 (`tests/check_fo9b_merge.ts:97-105`) selects every `*_person_id` column in the live schema and needs each one in `api/src/front-office/duplicates/merge/columns.ts`. It is not there.
* **How it fails:** `npx tsx --tsconfig api/tsconfig.json tests/check_fo9b_merge.ts` gives `88 passed, 1 failed`, with the message `FAIL FO-9b DW2 pass: every column that names a front-office person or company … is classified … — {"unlisted":["corp_job_offer.signer_person_id"],"gone":[]}`. The PR body's check list does not include `check_fo9b_merge`. `run-suites --changed` selects ALL, so the PR's suite check, and main after the merge, would go red.
* **What it means:**
  * When the printed signatory is merged into another record, nothing says what happens to the offer's link. With the column left in place, the next send gives 409 `SIGNATORY_CHANGED`, because the contact moves to the surviving record. That is safe, but it should be the written choice.
  * PF-26's export reads the same inventory. Once the column is listed in FO-9b, `check_pf26_services_money_export` will need its place in `person-export/columns.ts` too (`SECTION`, `EXCLUDED` with a reason, or `LATER`).
* **Fix:**
  * Add `"corp_job_offer.signer_person_id": ["STAYS", "the offer names the signatory it was printed for and sent to; never re-pointed (a merged signatory means: generate again)"]` to `merge/columns.ts`, as `fo_retainer.signer_person_id`.
  * Place it in `person-export/columns.ts`.
  * Run `check_fo9b_merge` and `check_pf26_services_money_export` until both are green.

## Nit

**N4. An offer generated with no signatory can never be sent, and the refusal tells the person to do something that does not help.** `api/src/case-delivery/corporate/job-offer.ts:181`.
* **Steps:**
  1. Generate on a company with no SIGNATORY contact (201, `employer.signatory` null).
  2. Send: 422 `NO_SIGNATORY`, "This company has no signatory contact. Pick who signs from its contacts."
  3. Add a signatory as told, then send again: the same 422, every time, verified in a probe.
* Not sending is right: the printed offer names nobody. Only the code and the words mislead.
* **Fix:** when `o.signerPersonId` is null but the company now has a live signatory, answer 409 `SIGNATORY_CHANGED` ("Generate the offer again."). Otherwise keep `NO_SIGNATORY`, adding "then generate the offer again".

## Seen outside the diff (not a finding, §6; for the Lead)
* Duties holding a vertical tab (U+000B) make `POST …/job-offers` answer **500**. This comes before the PDF step: the changed converter catches its own errors and returns FAILED. So it is not this diff, but the round-1 generate path. It could be a row for the Word build to strip XML-invalid control characters.

Reviewer: Block 144c00e17067978f9f2176dbe5a123030c5928b7

Reviewer: Changes ce93a6197916eb0f902d0285898ff481bfbdb548

# Review: AG17-OFFER build (PR #6780), round 2

3 Important, 1 Nit, 0 Pre-existing

Round 2 reviews only the diff since round 1's head (`git diff 938fcd10a8..54096ce99e`; ce93a61979 adds only a records file), under root `REVIEW.md` §6. Round 1's report (Changes on 938fcd10a8) is in git history at cc71dbbdbf. This is a risky PR (§5: a migration and permission paths). Every round-1 finding is fixed. The three new Important findings below all come from round-1 fixes, and each has a small fix.

What I ran (Postgres 127.0.0.1:54329, never :4400, US$0, no live AI):
* `tests/check_ag17_offer_generate.ts`: **29 passed, 0 failed**. `check_fo6d_any_document.ts`: 42/0. `check_as2c_client_copy.ts`: 39/0 (the shared `textPdf`). `check_pf12_walls.ts`: 111/0. `check_cs98a_corporate_schema.ts`: 33/0.
* A scratch copy of the row's test, kept outside the repository at `/tmp/claude-0/s/522009222187/scratchpad/r2.ts`, with these extra probes:
  * **X1, two processes:** two concurrent `sendForCompany` calls on one offer, with the job offer's `inTx`, and no in-process guard. Result: `['ok','ALREADY_SENT']`, 1 request, 2 adapter sends, 1 cancel, 1 email. The database-side guard holds.
  * **X2, signatory changes after generate:** see I5.
  * **X3, the rollback:** `rollback.sql` run for real. The JOB_OFFER templates go from 2 to 0 and the table is dropped. The test database has no `_prisma_migrations`, so I created a stub table first.
  * **X4, deleting a case:** `delete from runtime_case` on a case with a sent offer. Result: `ERROR: corp_job_offer: a sent offer never changes` (see I4).
  * **X5, duties text:** see I6.

## Round 1 findings

| Finding | Status | Evidence |
|---|---|---|
| I1 / break M1: parallel sends | **Fixed** | `job-offer.ts:174-176`: the check and `sending.add` now run in the same tick, right after the only await. Every later step is inside `try/finally`. R1 test: 6 parallel sends give one 201 and five 409s, with 1 request, 1 envelope and 1 email. |
| I2: offer marked sent outside the send's transaction | **Fixed** (root cause) | `any-document/service.ts:169`: `inTx` runs last inside `dispatch`'s `$transaction`. If it throws, the transaction rolls back, the `catch` at `:171-173` cancels the envelope and rethrows, and the emails at `:177` are never reached. `send` passes no hook, so its behaviour is unchanged (fo6d 42/0). The R1 test forces a generic throw; my X1 runs the real `count !== 1` path across two callers. |
| I3 / break m7: a request with no prospect skipped visibility | **Fixed** | `:188-189`: with no prospect, `state()` needs `agent/case:show`, else the same 404. `fileKey` and `assertKeyVisible` both go through `state()`. Case read in this codebase is firm-wide with that key (`messages/staff-routes.ts:79` does the same), so this is consistent. Every role holding `agent/case:edit` also holds `:show` (`case-queue.ts:92`), so `dispatch`'s final `state()` does not 404 after a committed send. |
| N1: rollback kept JOB_OFFER templates | **Fixed** | `rollback.sql:9`. Run for real in X3: 2 templates before, 0 after. `xr_studio` is a superuser, so the wall does not hide the rows. |
| N2: unused `isHttp` | **Fixed** | Removed, together with the `HttpException` import. Nothing references it. |
| M2: a sent offer could be deleted | **Fixed**, but see I4 | `migration.sql:60-61,68`: BEFORE UPDATE OR DELETE. The R1 test shows that deleting the offer or its `corp_job` is refused, and that an unsent offer can be deleted. |
| m3: "/XFA" or "/Encrypt" in the duties | **Fixed** | `client-copy-template.ts` `literal`: "/" is written `\057`. `textPdfLines` decodes it back, because `\\.` matches the escape and `parseInt('057',8)` is 47, which gives "/". Its readers (`as2c`, `as2cs_share_browser`, `j_107`) all decode through `textPdfLines`. The client-money PDFs use their own `textPdf` (`invoices/documents.ts:52`), so they are untouched. No regression found. |
| m4: non-Latin text printed "?" | **Fixed**, but over-refuses (I6) | `docxTextPdf({ refuseUnprintable: true })` is opt-in and used only by `features/case-job-offer.ts`. |
| m5: the oldest signatory was picked even with no email | **Fixed**, but see I5 | `job-offer.ts:84-86`. |
| m6: no keys to the template or the request | **Fixed** | `migration.sql` adds the `(firm_id, template_id)` and `(firm_id, signature_request_id)` foreign keys, both RESTRICT. With MATCH SIMPLE, an unsent offer (null request id) is not checked. Neither parent is ever deleted (`fo_signature_request` already has a no-delete trigger). |
| n8: an array body read as `{}` | **Fixed** | `job-offer.ts:144`. R1 test: `[]` gives 422. |
| n9: `valid_from` not checked | **Fixed** | `any-document/service.ts:132`. |

## Important (new, all in the round-1 delta)

**I4. A sent offer now blocks deleting its case, so the demo reset fails.** Bug class: cascade blocked by a write-once trigger.
`prisma/migrations/20261213140000_shared__ag17_offer/migration.sql:60-61`. The trigger refuses every DELETE of a sent offer, including a delete cascaded from `runtime_case` → `corp_job` (`:43`, and CS-98a's `corp_job_case_id_firm_id_fkey` ON DELETE CASCADE).
* **How it fails:** follow the PR's own "On the demo" steps on :4400: send a job offer on a Sample-firm LMIA file, then reset the demo. `demo.ts:672` (`wipeCaseSide`, `tx.case.deleteMany({ where: { workspaceId, firmId } })`) raises `corp_job_offer: a sent offer never changes`, and the whole reset fails. Verified in X4.
* **The house precedent** the migration comment cites already handles this: `case_milestone_refuse_change` (`20261120170000_csdl3_case_milestone/migration.sql:62`) allows a DELETE when its case row is gone (`NOT EXISTS (SELECT 1 FROM public."runtime_case" c WHERE c.id = OLD.case_id)`), so a case reset still works.
* **Fix:** add the same line before `:60`. A direct delete of the offer, or of its `corp_job` alone, stays refused. The function then reads a table, so update its `check_pf12_walls` allow-list note. Add a test: deleting the case removes its sent offer, and deleting `corp_job` alone is still refused.

**I5. The offer can name one signatory and be sent to another.** Bug class: stale read (A622).
The cause is in `job-offer.ts:84-86` (m5's new rule) together with `:179`: the signatory is chosen again at send time, by a rule that now depends on email, and is never compared with the name printed on the offer (`values["employer.signatory"]`).
* **How it fails:** older signatory A has no email and newer B has one. Generate prints "Signed for …: B". Someone then adds A's email. Send now picks A. The request goes to A, who signs a letter naming B. Verified in X2: printed `Beta Sample`, send 201, signer `Alpha Sample`.
* **Before this delta,** the same steps printed A and refused the send with SIGNER_NO_EMAIL, then sent to A once A had an email, so the printed and signing person matched.
* **Fix:** store the chosen signatory's person id with the offer when it is generated (in `values` or a column), and send to that person. Answer 409 "the signatory changed; generate the offer again" when that person is no longer a live SIGNATORY with an email. This also closes the older validity-window path to the same mismatch. Test: change the contacts between generate and send, and nothing goes to a person not printed.

**I6. `refuseUnprintable` refuses whitespace the PDF never prints, so an offer with a tab or CRLF in its duties cannot be sent.** Bug class: check stricter than what it guards.
`api/src/front-office/assessment/client-copy-template.ts:139` tests the raw paragraphs, but the PDF prints `lines.flatMap(wrap)`. `wrap` splits on `\s+`, so tabs and carriage returns are never printed. `asPrinted("\t")` and `asPrinted("\r")` are "?", so the check fails anyway.
* **How it fails:** duties pasted from a spreadsheet or a Windows text (`"Item\tdetail"`, `"Line one\r\nLine two"`) get no PDF, and the send answers 409 NO_PDF, telling the person to "fix the job details' text", where nothing visible is wrong. Verified in X5: LF gives a PDF; CRLF and tab give `pdf: false`. Arrow and zero-width space are also refused, which is correct.
* **Before this delta** the same text printed correctly.
* **Fix:** run the check on what is printed: `const printed = lines.flatMap((l) => wrap(l)); if (opts.refuseUnprintable && printed.some((l) => asPrinted(l) !== l)) …`. Add the tab and CRLF cases to R1 m4's pass side.

## Nit

**N3. Two-process sends are not proved by a committed test.** Bug class: test proves less than claimed. `tests/check_ag17_offer_generate.ts` R1 (review I2) forces a generic `throw` in `inTx`, and R1 (break M1) exercises only the in-process `Set`. The real `count !== 1` path is unproved in the suite; my X1 shows it works. Fix: add X1 to the suite (two `sendForCompany` calls with the job offer's hook on one offer: 1 request, 1 cancel, 1 email).

## Whole diff, skimmed again (`origin/main...ce93a61979`)
Nothing new outside the delta. Round 1's "What holds up" still stands (firm keys on every read, route keys, PF-12 wall, ids-only audit, Sample labels).

## Questions (left-out work, P-582)
* Unchanged from round 1 and raised by the builder for the tech lead: should the signed or declined outcome be written onto the offer?
* A losing send (I2's rollback path) leaves its stored original under `signing/documents/<id>/` with no row. Every failed `dispatch` behaved the same before this PR, so this is not a finding; name it if an orphan-file sweep row exists.

Reviewer: Changes ce93a6197916eb0f902d0285898ff481bfbdb548

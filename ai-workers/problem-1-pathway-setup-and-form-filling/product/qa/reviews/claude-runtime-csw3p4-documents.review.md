# Review: claude/runtime-csw3p4-documents (R1.3 Walls between firms, CS-W3 part 4, documents)

## Round 1 (574f744c7b)

Scope: only `git diff claude/runtime-csw3p4-money 574f744c7b` (8 files). Read against root `REVIEW.md`. Not a risky PR
under §5: no money, permissions, schema, migration or CI. The walls fixture is applied to a scratch copy only.

**0 Important, 3 Nit, 0 Pre-existing**

### What I checked

(a) **Is each file placed honestly?** I checked each file's importers at the commit with `git grep`.
* `documents/client-link-door`: imported only by `features/case-document-door.ts` (constants) and `features/case-upload-doors.ts`
  (it registers the door). Where the door's hooks run: `authorize` in the tus create request; `onComplete` inside
  `withFirm(firmId, …)` (`platform/files/uploads/rail.ts:201`); `check` makes no query. PROVEN is honest.
* `documents/reupload-ask`: imported only by `features/case-upload-doors.ts`. It is called from `scan-job.ts:251` inside
  `scanOne`, which wraps its own body in `withFirm(firmId, …)` (`scan-job.ts:228`). So the firm scope does not depend on
  PlatformJobs alone, which is an even stronger reason than the one the PR body gives. Its row text names the job run, as
  the `core` and `clients` rows do. PROVEN is honest (see Nit 2 for the rule comment).
* `case-document-reads`: `case-notes/timeline.ts` imports only the `READ_ACTIONS` constant. The routes are in
  `features/case-document-reads.ts`. PROVEN is honest.
* `features/case-document-door`: after the move it holds only the two link controllers, and NO_ENTRY no longer matches.
  PROVEN is honest.
* `documents/keep-period`: its only app caller is `features/case-keep-period.ts:51` (`register()` at start-up, the weekly
  run on its bypass use, `remind` as a firm job). `remind` now sets its own firm (`keep-period.ts:149`). Nesting it inside
  PlatformJobs' `withFirm` is harmless: `withFirm` keeps `route` and sets the same firm, and the `Scope` type has only
  `firmId`, `bypass` and `route` (`firm-scope.ts:71,82`). This follows the precedent at `case-deadlines/reminders.ts:191`.
  SETS_FIRM is honest.

(b) **Would each pass line fail if the code ran with no firm?** Each one reads back a value that only a walled read can give:
* the link upload: a `case_document` row with `firm_id` = the case's firm; with no firm, `person_link` reads null and the upload gets 404;
* `/link/documents`: the line id appears in the answer;
* "Read by": `document.id` is named back;
* the re-upload ask: the address and person come from `person_link` and `case_document`;
* the keep-period list: `document_ids` includes the uploaded document;
* the reminder: `aboutA`/`aboutB` are not empty. The builder's mutation (withFirm removed) gave 116/119.

The one line that checks status only is the file check (Nit 1). It still fails with no firm, because `reach` gives 404.

(c) **Does the registration move keep behaviour?** Yes.
* `case-upload-doors.ts` is word for word the old class (diffed by eye: the same constructor, the same `onModuleInit` body).
* `registerFeatures` (`features.ts:17-29`) loads every file in `features/` and accepts `{ providers: [CaseStaffDoor] }`
  (at least one class). `case-document-door.ts` still exports two controllers.
* The provider stays in the same root module, and `UploadDoors` and `MESSAGE_PORT` stay `@Optional`. So the start-up
  order and the "no rail, no registration" behaviour are unchanged.
* The pf19r table follows the move. `case-document-door.ts` still has its `res.send`, but it no longer names a port, so
  `PORT_HOLDER` skips it and its row is correctly dropped (`check_pf19r_every_sender.ts:104-107`).

(d) **Can the new walls break later sections?** They stay on for `background`, `journeyW1` and `reset`.
* W1's link steps run through PROVEN `person-link` behind the door.
* `reset` proves it deleted, not just that it answered: it checks `left === 0 && partyLeft === 0` for the Sample firms,
  after documents created `case_document` rows in sample-firm and sample-solo. A delete hidden by the walls would fail
  that line.
* The builder's full run (119/119) covers these sections in that order.

What my evidence rests on: I read the code statically at 574f744c7b. I did not start my own isolated copy. I rely on the
builder's run (exit 0, 119/119; the mutation 116/119; pf19r 23/23). Partway through the review the working tree was
switched to main for a few seconds; I re-ran every working-tree grep against `574f744c7b` with `git grep` and `git show`.
The results were the same.

### Findings

1. **Nit (weak assertion): the file check passes on any status that is not 404 and below 500.**
   `tests/check_csw3_firm_scope.ts:803` (`checks.every((r) => r.status !== 404 && r.status < 500)`). A 401, 403 or 409
   would pass. `checkUnchanged` answers 200 with `sha256` = the stored hash (`api/src/case-document-reads.ts:94`).
   Fix: assert `status === 200` and that `body.sha256` equals `select sha256 from case_document where id = <doc>`, so the
   line names a value only the walled read gives, as the "Read by" line does.
2. **Nit (stale rule text): the PROVEN rule comment still says "only inside a request … no … queue entry".**
   `tests/check_csw3_firm_scope.ts:863-866`. The list now holds three files that also run in a job in that job's firm
   (`core`, `clients`, and now `documents/reupload-ask`), and only their row texts say so. Fix: add one clause to the rule,
   for example "or, called from a job, only inside that job's own firm scope (named in the row)".
3. **Nit (formatting): a stray trailing comma.**
   `api/src/features/case-document-door.ts:54`: `controllers: [LinkUploadsController, LinkDocumentsController], }`.
   Fix: drop the `, `.

### Questions (left-out work, P-582)
* None new. The weekly bypass use name `job:case_documents.keep_period_weekly` is kept on purpose (PR body), and no rename
  is needed for the walls. ALLOW still holds 15 files for the later part-4 areas.

Verdict: Approve 574f744c7b

## Round 2 (diff 574f744c7b..b83fa99baa)

0 Important, 1 Nit, 0 Pre-existing.

Scope: `git diff 574f744c7b b83fa99baa` only (two code files, plus this review and the break report). Static read; I rely
on the builder's fresh isolated run on b83fa99baa (check_csw3_firm_scope exit 0, 119/119).

Round 1 findings:
* **Finding 1 (weak assertion): fixed, root cause.** `tests/check_csw3_firm_scope.ts:795-796` now requires
  `status === 200` and `body.sha256` equal to the stored `case_document.sha256` for each firm's document. That value comes
  only from the walled read (`api/src/case-document-reads.ts:94`). The scan wait (`:791`, `until`, 120 s, the file's
  `plat_file` rows have left `SCANNING`) fixes the 409 the breaker hit. `scanned` is in the pass line, so a timeout fails
  the check and cannot pass it. If the scan ends in `SCAN_PENDING` or `QUARANTINED`, the check still answers 409 and the line
  fails with the status in its detail. If `fileId` is empty, the `u(0)` fallback makes the wait pass at once, but the
  200/sha256 check then fails. The result is the same either way: the check fails visibly and never passes falsely.
* **Finding 2 (stale rule text): fixed.** `:868-869` names the case: a job run in the job's own firm (withFirm: core,
  clients, documents/reupload-ask).
* **Finding 3 (stray comma): fixed.** `api/src/features/case-document-door.ts:54`.

New in the diff:
4. **Nit (weak assertion, residual): the pass line does not check `unchanged`.**
   `tests/check_csw3_firm_scope.ts:796`. `checkUnchanged` returns the stored `sha256` even when the re-hash differs or the
   file is unreadable (`found_sha256` null, `unchanged` false, still 200). So the line proves the walled read reached the
   right document, which is what CS-W3 (firm walls) asks. It does not prove the file read through the walls. Fix: also
   assert `r.body?.unchanged === true`. This does not block.

The breaker's Minor (features/case-upload-doors.ts is on no census list) is outside this diff and outside the claim.
The builder's reason matches case-at-risk-jobs.ts and client-money-metrics.ts, both of which run no case query of
their own. No finding.

Verdict: Approve b83fa99baa

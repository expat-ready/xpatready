# CS-D1-2 fresh review: PR #4484, head 7160478b19faa421b7e6e64561eb163303186583

R1.64 (an upload that resumes after a dropped connection), CS-D1 part 2, API only. This is a fresh reviewer under
REVIEW.md §6, after the round limit: a context with no earlier round on this PR. It reviewed the whole PR,
`git diff 2af105e5f..7160478b1` (2af105e5f is the merge-base with main). I formed my findings from the code and my own
runs before I opened the earlier `review.md`. The comparison is at the end.

**0 Important, 2 Nit, 1 Pre-existing**

## What I ran (isolated copies, never :4400)
* `check_csd1_doors.ts` on `fresh1` :4459 (`PLATFORM_IDENTITY=local`): **36 PASS, 0 FAIL, exit 0**.
* `check_c64_storage_api.ts` (the multipart checklist route: upload, Not applicable, 409s, races) on the same copy:
  **48/48**.
* `acceptance/C6.15.test.ts` on `fresh2` :4460, after `setup_visitor_visa` 15/15 and `setup_vv_m3` 44/46 (its own
  known gaps): **28/28**. This includes C6.15-26 (break F1, the recount now inside the transaction) and C6.15-24 (the
  set member's history line).
* `check_pff2_uploads.ts` (the rail itself, its own scratch app, staff route on the default base): **52 passed, 0 failed**.
* I did not run j_64, as briefed: it overwrites tracked screenshots. CI on 7160478b1 was still running when I wrote this.
  The pr-suites run on e5c990ca7 was cancelled because a newer push replaced it.

## Can anyone store a file where they should not? What holds
* **Another firm.** STAFF: `uploaderOf` checks the case duty and PF-3's `agent/document:create` key. `Runtime.reach`
  checks the firm of the person acting. `lineFor` (staff-door.ts:75) checks that the case's platform firm is the
  session's. SL3b bridges a sample-solo sign-in to a sample-firm case user, so only that last check refuses, and the
  test would fail without it. On the rail, an upload id belongs to `xr_firm` plus `xr_actor` (`DOOR:actorId`), so
  another firm or door gets 404 (rail.ts:113-114).
* **Another person, case or link.** `CaseChecklists.line` (case-checklist.ts:247-251) answers 404 unless the line's
  `caseId` and `subjectId` are the link's own. CL4 covers both cases (the principal's line on the same case, and a line
  on another case) and fails without the check. The upload id is owned by `CLIENT_LINK:<link id>`. CL5 checks the walls
  between routes and sessions both ways, and a swap of door name.
* **Sessions.** `PersonLinks.signed` runs on every tus request (case-document-door.ts:42). It checks that the session is
  live, the link is live, the person is still on the case, and the person is still an adult. So a link taken back, or a
  person removed, cannot finish an upload already started. The x-actor header is refused (LinkOnlyGuard). CL3 covers
  this.
* **Consent.** Nothing is staged until the person has read who sees their answers (client-link-door.ts:36; CL3 early →
  403 in words). `consentedAt` is only ever set, never cleared, so the check at the finish cannot change the result.
* **Line state and version, including changes mid-upload.** At creation, `lineUploadTarget` checks the stage, that the
  line is on the list, the version seen and the set member, then `uploadable` checks the line can take a file. At the
  finish, both doors run `lineFor` again, before CS-D1t's PDF check (SL5 and CL7: Not applicable mid-upload → 409, nothing
  stored, no staging copy; SL5v: version moved → 409). Then `storeOnLine` writes on the line only if the version is still
  the one read at check time (case-checklist.ts:403). That covers a change during the PDF check of up to 20 s.
* **Repeated finish.** Rule 4 of the rail plus the `ready` WeakMap keyed by the parsed target object: `onComplete` runs
  once (SL2, CL2).

## The multipart route, transactions and cleanup
* The order of checks is unchanged: version, then one file, then PF-F4, then the line state. The messages are the same.
  The same 409s are proved by c64 48/48.
* What changed: the recount and the audit lines now run inside the upload's transaction, so an upload is all or nothing.
  Before, a failure after the commit left a stored file with no audit line. The recount reads each line's state and
  version inside the transaction. For a line with no set, it relies on `lineKeys` being only the line's own type
  (document-sets.ts:47), so the new current file meets the line, which is equivalent to the old
  `documents.some(current)`. C6.15-26 proves it.
* Cleanup: `storeOnLine` removes its file when it throws, and `upload()` also removes it when the transaction fails.
  On the rail, the 4xx path deletes the FilesPort key and the staging copy.

## The rail change and the staff route
`generateUrl` returns `${base}/${id}`. For the staff route the base is `UPLOADS_PATH`, which is byte for byte the
Location tus made before (`relativeLocation`, @tus/server 2.4.7 BaseHandler.generateUrl). The id match uses `base`, and
the staff route passes none, so it gets the default. check_pff2_uploads 52/52 and SL1 confirm the staff route is unchanged.

## Findings
1. **Nit: a dead option next to the new one (doc drift).** rail.ts:89-91: once `generateUrl` is set, tus never reads
   `relativeLocation: true` (BaseHandler.js:30-43). The Location is still relative only because `generateUrl` returns a
   path. **Fix:** drop the option, or say in the comment that `generateUrl` keeps the Location relative.
2. **Nit: a check that cannot fail on this door (comment overstates).** client-link-door.ts:17-18 (rule 2, "the case's
   platform firm is the session's") with staff-door.ts:75. For CLIENT_LINK, the route takes `firmId` from the same case
   (case-document-door.ts:48-49), so the comparison is always true. The real walls are the link's own case and person,
   and `xr_firm`. **Fix:** say in rule 2 that this check is a no-op here and name the walls that do the work.
3. **Pre-existing: two uploads of the same person and type can collide on the one-current index (missing lock).**
   `storeOnLine` (case-checklist.ts:408) clears and inserts the current file without the advisory lock that
   `storeVersion` takes (case-documents.ts:320). Two uploads at the same moment can collide on the partial unique index
   `case_document_one_current`: a line upload and a case-level upload, or two lines whose sets share a member. The loser
   gets a 500, and the rail keeps its staging copy for a retry. The body was the multipart route's before this PR. The
   PR makes it reachable from two more doors but does not cause it. **Fix (later row):** the same
   `pg_advisory_xact_lock` at the top of `storeOnLine`.

The orphan folder copy when a commit fails after the callback is already logged as `review.md` finding 5. I do not raise
it again.

## Questions: work left out (P-582, so the tech lead can add the X-row (a row left out of the first build) or a register row)
* `design/briefs/CS-D1.md` part 2 is not all in this PR. Left out: the line moving only after the scan (`onClean`; here it
  is Received while the file is SCANNING, as the multipart route does), the officer's accept route, the `plat_file`
  row for multipart uploads, and the move tool. `review.md` Questions already lists them, and I agree with that list.
* An upload opened under a link that staff later replace (a new link id) cannot be resumed under the new link. Is that
  intended?

## Screen review items
There is no screen (part 3 builds them). D1-D20 and BIC-01-BIC-20 are N/A, except the code dimension, which holds. D17
and D20: simulated only. I did not run the graph tool (`graph.mjs`), because it rewrites `qa/GRAPH.md`, which this brief
does not let me write. `review.md` notes that it does not index `@All` routes.

## Journey test (reviewer)
**8/10**, pass, no criterion at 0. Details: `journey-test-fresh-reviewer-2026-12-01.md`. The four ½ marks are for the
screen, which part 3 owns.

## Compared with the earlier rounds (read after my findings)
`review.md` round 1 raised one Important: the check at the finish had no test. It is fixed. SL5, SL5v and CL7 are in
`check_csd1_doors.ts` and pass on my run. The raw role key and the routes.ts comment are fixed too. My Nits and the
Pre-existing above are not in the earlier rounds. Nothing I found reopens an earlier finding.

**Verdict: Approve.** No Important is open.

Fresh reviewer: Approve 7160478b19faa421b7e6e64561eb163303186583

Title: runtime: R1.3 CS-W3 part 4 documents — the five document files proven with the walls on; ALLOW 20 to 15

Stacked on #5139 (CS-W3 part 4 money): both edit `tests/check_csw3_firm_scope.ts`. Main is merged in once #5139 merges. Started by the desk for Lead 32 (6 Dec IST): "take the next ALLOW group (documents, 5 files) as a new branch". Hand-over: `qa/reviews/claude-runtime-csw3p4-handover.md` (items 2 and 3).

**R1.3 Walls between firms, CS-W3 part 4, fourth area: documents.** App code: one start-up registration moved word for word to a new feature file, and keep-period's per-firm reminder wrapped in `withFirm`. No schema, no migration, no permission change, no new bypass use.

## What and why
Five ALLOW files are moved:
* `documents/client-link-door` (the CLIENT_LINK upload door: authorize, check and finish run in the rail's request on the link's route, under the door's firm) → PROVEN, no edit.
* `features/case-document-door` (the link's upload route reads the link's case for its firm; `GET /api/link/documents`) → PROVEN. Its start-up registration (`CaseStaffDoor`, `onModuleInit`, which registers the STAFF and CLIENT_LINK doors) moves word for word to the new `features/case-upload-doors.ts` (the shape of `features/case-at-risk-jobs.ts` on #5109). The census allows no start-up entry in a PROVEN file. `check_pf19r_every_sender.ts` now names the new file as the holder of MESSAGE_PORT.
* `case-document-reads` (a document's "Read by" list and file check, staff routes) → PROVEN, no edit.
* `documents/reupload-ask` (the ask to upload a quarantined file again) → PROVEN, no edit. It runs only in the scan job's quarantine transaction, which `scanOne` opens inside `withFirm(firmId, …)` (`platform/files/scan/scan-job.ts` line 228). PlatformJobs also runs every firm job inside `withFirm(job.firmId)` (`platform/jobs/platform-jobs.ts` line 69). This is the precedent of `core` and `clients` on PROVEN, which also run in a job's firm.
* `documents/keep-period` → SETS_FIRM. The weekly run lists firms on its declared bypass use, as before. `remind()` now runs the firm's work in `withFirm(firmId, …)`. PlatformJobs already did that, so the edit changes nothing in the app. It matters for a direct call (the CS-D6 suite calls `remind` directly), which would otherwise read no case once the walls are forced.

No real defect found in this area: each file already passed its firm in every query; the walls now prove it.

Not changed (noted for the tech lead): the weekly run's declared use is named `job:case_documents.keep_period_weekly`, so `asJob` runs the whole weekly job on the bypass (breaker F2 on #5109). Here the job body is only the firm list (already on the bypass) and the queueing of each firm's job (pg-boss, no firm table), so I left the name as it is. Renaming it would change the use name in every firm's trail.

## Plan (done)
1. The registration move; the pf19r table follows it; the two module-card fragments (`features/MODULE.rows/CS-D1u.md`, `CS-D1-2.md`) name the new file.
2. `remind()` → `withFirm(firmId, () => this.remindFirm(firmId))`.
3. Walls: new scratch fixture `tests/fixtures/csw3/csw3-part4-documents-walls.sql` (case_document, person_link, person_link_session; never a migration).
4. New section `documents` in `check_csw3_firm_scope.ts`, two Sample firms, walls on. Per firm: a new case and its partner, then the partner's link sent, opened with its code and consented to (person_link and its session written and read as the door's firm). Then one upload through `/api/link/files/uploads` for the partner's own line:
   * the upload: 201 then 204, one case_document on the line in the case's own firm; the link lists its own line. Fail: neither link lists the other's line; an upload naming the other firm's line is 404 both ways and stores nothing.
   * "Read by" list and file check as each firm's owner (user-R, user-S): own document named back. Fail: the other firm's is 404 on both routes, both ways.
   * re-upload ask, as the scan job runs it (xr_app through `WalledPool`, in the job's firm): each firm's person asked at their own link's address, in that firm. Fail: firm A's document asked for in firm B's job (either firm in the event) or with no firm asks no one.
   * keep period (1 year through `PUT /platform/keep-periods/closed-client-files`; the upload cases closed 3 years ago): each owner lists its own case, holding the uploaded document. Fail: neither list holds the other's case or document.
   * the weekly run through `asJob` (as PlatformJobs runs it) queues each firm's reminder with that firm, and writes a platform.bypass line in each trail. Each firm's `remind` is called with no job scope and tells its own owner about its own case, in its own firm. Fail: no reminder names the other firm's case; the closed cases read nothing with no firm.
5. Census: ALLOW 20 → 15, PROVEN 43 → 47, SETS_FIRM 6 → 7.

Done when: on a fresh isolated copy, `check_csw3_firm_scope` passes twice with the new documents section (link upload, link documents, Read by and file check, re-upload ask, keep-period list, weekly run and reminder, each firm's own and never the other's, walls on); `check_csd1_doors`, `check_csd1u_staff_door`, `check_csd1_part3`, `check_csd6_reads_keep`, `check_pff2_uploads`, `check_bypass_uses`, `check_aud5_keep_periods` and `check_pf19r_every_sender` pass; the census holds ALLOW at 15, PROVEN at 47, SETS_FIRM at 7.

Stop after 3 tries.

Duplicate check: searched the 32 open PRs (titles, and the files of each for the five files, `check_csw3_firm_scope.ts`, `check_pf19r_every_sender.ts` and the CS-D1 card fragments: only #5139, which this is stacked on), BACKLOG.md (CS-D6 and the documents module rows: built, no CS-W3 work), qa/BUGS.md (QA-803 is CS-D1 part 2's ruling, closed), branches `claude/runtime-csw3*`; none.

Requirement text: `task-spec.py CS-W3` answers "no Release 1 row"; the row text used is BACKLOG.md's CS-W3 row, the hand-over and the Lead's brief.

Mutation: with `remind()`'s `withFirm` removed (restored after), on a fresh copy: the reminder pass line fails (nA = nB = 0, nothing told), its fail line fails, and the census SETS_FIRM line fails (`unset: documents/keep-period.ts`): 116/119. The census NO_ENTRY line fails if `CaseStaffDoor` returns to `features/case-document-door.ts`. The new walls line asserts that case_document, person_link and person_link_session read nothing as xr_app with no firm. So the upload, link, reads and re-upload pass lines read rows only a firm-scoped read can give.

## Checks
On b83fa99baa (the walls suite) and 574f744c7b (the rest). Each fresh copy was built from the branch, then started and stopped around its run.
* `check_csw3_firm_scope` on fresh isolated copies, twice: run 1 on 574f744c7b exit 0, 119/119; run 2 on b83fa99baa (after the review and breaker fixes) exit 0, 119/119. The mutation run is above: 116/119.
* `check_csd1_doors` exit 0, 36/36; `check_csd1u_staff_door` exit 0, 30/30; `check_csd1_part3` exit 0, 22/22; `check_csd6_reads_keep` exit 0, 51/51 (each on its own fresh copy, by its usage line).
* `check_pff2_uploads` exit 0, 52/52; `check_bypass_uses` exit 0, 52/52; `check_aud5_keep_periods` exit 0, 57/57; `check_pf19r_every_sender` exit 0, 23/23.
* `--changed` selects nearly every suite (files that read all of api/src), so only the suites of the touched files ran here; the PR's check runs the rest.
* eslint on the changed code files: exit 0, clean. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now. `pr-body-check.py`: exit 0.
* No screen changes, so no walk at 1440 px is owed; the link page's upload runs through the API in the suite.

Docs read: none (no new library API; the moved class is the same code; `withFirm` is this repository's own)

Card unchanged: no module gains or loses an entry point, table or test file. MODULE.cases.md (41 lines on main already, a pre-existing failure of `module-cards.py tree`) and features/MODULE.md keep their frozen lines; keep-period's reminder keeps its job and only sets its own firm; the fragments `features/MODULE.rows/CS-D1u.md` and `CS-D1-2.md` now name `CaseStaffDoor` in `case-upload-doors.ts`.

Explainer: nothing visible changes on the demo; a person's link upload, the documents' "Read by" list, the re-upload ask and the keep-period list and reminder keep working once CS-W4 forces the walls.

Cost: US$0, live AI off.

## Review and break
* Review round 1 on 574f744c7b: Approve, 0 Important, 3 Nits, all fixed in 2ca99c7c2e: the file check now reads back the stored sha256; the PROVEN rule names its job-firm callers; a stray comma.
* Breaker on 574f744c7b: Approve, no Blocker or Major. What held: the keep list's cursor with the other firm's case id (400, nothing named); `remind()` with malformed, other-firm or stale input; upload ids, documents and keep lists across firms (404); a link taken back or its person removed (401); the registration (each door once; `check_pff2_uploads` still registers its test door). Its note: on 2ca99c7c2e the new file check answered 409 "Still being checked" before the virus scan finished, so the test now waits for the scan (b83fa99baa). Minor (outside the claim, not fixed): `features/case-upload-doors.ts` is on no census list, because it runs no case query of its own (the same as `features/case-at-risk-jobs.ts` and `features/client-money-metrics.ts`). A later timer calling a door would not be caught by the census; a follow-up row if the tech lead wants one.
* Review round 2 on b83fa99baa (the diff since 574f744c7b): Approve, 0 Important, 1 Nit. Nit 4 (the file check could also require `unchanged === true`) is carried, not fixed: it is optional, and fixing it would need a third round.

## Questions
None.

---
_Generated by [Claude Code](https://claude.ai/code)_

# CS-D1-2 review, round 1: PR #4484, head ee6e462c907f7794ef85eee8c46aa471254e5c75

R1.64 (Release 1 capability: an upload that resumes after a dropped connection), CS-D1 part 2 (the case doors on the
platform's upload rail, PF-F2). API only, no screens. Reviewer: a fresh context that did not build it. Rules: root
`REVIEW.md` (round 1, full review), `screen-review` and `journey-test` skills.

**1 Important, 2 Nit, 2 Pre-existing**

**Diff read.** The stated base 62bb72c10 is behind: `git diff 62bb72c10..ee6e462c9` also shows #3815 (PF-4bs sign-in, a
migration), which is already on `origin/main` (merge-base 2af105e5f). So the PR's own diff is `2af105e5f..ee6e462c9`,
10 files, +532/-57: no migration, nothing in money or sign-in, as claimed. Rule 12 holds for that diff.

## What I ran (isolated copies on :4451 head and :4452 base, never :4400)
* `tests/check_csd1_doors.ts`: **33/33**. `tests/journeys/j_64.ts`: **20/20** (W1-W6 browser, W7 and W8 by API).
* Multipart regression: `check_c65_documents_api.ts` 74/74 on a fresh copy (one B-m7 failure appeared only when it ran
  after another suite on the same database; base and head both pass from fresh). `acceptance/C6.15.test.ts` (the substitute
  sets and break F1's recount) **28/28 on head and 28/28 on base**.
* The scenarios I checked by hand: the link session on the staff route (401), a staff token on the link route (401), the
  STAFF door named on the link route (404), each route's HEAD of the other door's upload id (404: `xr_actor` is
  `door:actor`, rail.ts:113), another person's line and another case's line (404), consent first (403), another firm (404,
  also a session bridged to this firm's case user, SL3b). `CaseParticipant.subjectId` is unique (cases.prisma:354), so a
  link cannot reach a same-person line on another case.

## Correctness and safety: what holds
* **Who may upload.** STAFF with `lineId`: `uploaderOf` (case duty and `agent/document:create`), `Runtime.reach(...,
  "answer")`, then the case's platform firm against the session's (staff-door.ts:71-77). CLIENT_LINK: `PersonLinks.signed`
  on every tus request (case-document-door.ts:397), only the link's own case and person (case-checklist.ts:247-251),
  consent first (client-link-door.ts:34). The rail keeps the link id as the uploader, so sessions never cross.
* **Multipart route unchanged in behaviour.** Same order (version and line, one file, PDF check, state); same set rule,
  version lock and wording. Recount and both audit lines now sit in the upload's transaction, in the same order ("received"
  lines, then "uploaded"); recount reads each line's state and version in that transaction. C6.15-26 still passes.
* **Cleanup.** A refused store removes the file (case-checklist.ts:394-414; the multipart route also removes it on a
  commit failure). The rail's change keeps the staff route as it was: `base` defaults to `UPLOADS_PATH` and `generateUrl`
  gives the same `/api/platform/files/uploads/<id>` (j_64 W1-W6, SL1).

## Findings
1. **Important: the check at finish is not tested (test proves nothing).** staff-door.ts:112-119 and
   client-link-door.ts:47-51 run `lineFor` again with the bytes. That run is the only thing that stops a file landing on a
   line that someone marked Not applicable or Waived, or whose version moved, after the upload opened. `storeOnLine` then
   takes the row's current version and would move such a line to Received. Rule 5 and client-link rule 4 claim this check,
   but no step in `check_csd1_doors.ts` or `j_64.ts` changes the line between creation and the last PATCH. So the
   mutation that drops `uploadable` or the version check from the finish passes every suite. **Fix:** for each door, open
   an upload, send half, mark the line Not applicable, send the rest. Expect 409 in words, no `plat_file`, no
   `case_document`, the line still Not applicable and the staging copy gone. Also for one door, open with `version` V,
   move the line (request it), finish, and expect 409 "changed after you opened it".
2. **Nit: a raw role key in the person's name (unescaped key in words).** client-link-door.ts:51,57 builds the name from
   `line.person.role`, so the audit reads "The spouse_or_partner (own link) uploaded ..." (seen on :4451). The link's other
   writes say "The spouse or partner (own link)" (person-link.ts:433). **Fix:** `roleWords(r.role)`. The CL1 regex
   `The .* \(own link\)` should pin the words.
3. **Nit: stale route note (doc drift).** platform/files/uploads/routes.ts:2-4 still says the client doors "get their
   session here". CLIENT_LINK now has its own route (`LinkUploadsController`). **Fix:** one line pointing to
   features/case-document-door.ts.
4. **Pre-existing: a raw role in the audit's "for the ..." (unescaped key in words).** case-checklist.ts:412 (and :290)
   write "for the spouse_or_partner": the multipart route did this before. This is for a later row.
5. **Pre-existing: an orphan file when the commit fails after the callback (cleanup gap).** `storeOnLine`
   (case-checklist.ts:396) and CS-D1u's `storeVersion` (case-documents.ts:318) write the documents-folder copy inside the
   rail's transaction callback. If the commit fails after the callback returns, the rail keeps the upload for a retry, the
   retry picks a new document id, and the first file stays with no row. CS-D1u set this pattern. Log it for the row that
   removes the folder copy.

## Questions: work left out (P-582, for the tech lead's X-rows)
The tech lead's brief for this PR is narrower than `design/briefs/CS-D1.md` Part 2. These items from that brief are not in
the PR:
* `onComplete` leaving the line unchanged, with `onClean` moving it after the scan. Here the line becomes Received while
  the file is still SCANNING, as the multipart route does.
* The officer's accept route and `document.accepted`.
* The `plat_file` registration for the multipart route and the move tool.
* `check_csd1_files_port.ts` cases DW7, DW8, DW8b and DW8c.
* `documents/doors.ts`: the doors went to staff-door.ts and client-link-door.ts, following CS-D1u's way.

Also: an upload opened under a link that staff later replace (a new link id) cannot be resumed on the new link. Is that
the intended behaviour?

## Screen review items (API only)
Screen dimensions D1-D20 and the BIC-01-BIC-20 scorecard: N/A, because this PR has no screen (part 3 builds the screens:
checklist and link page). The code dimension holds except finding 1. D17 and D20: simulated only.

## What I could not check
* The graph tool (`graph.mjs`) does not index `@All` routes, so it cannot see the staff route or the link route (G3 is
  silent on both).
* I did not run the mutation itself: I edited no app code. Finding 1 rests on reading every step of both suites.
* A real browser on the link route waits for part 3.

Journey test (reviewer): **7.5/10**, details in `journey-test-reviewer-2026-12-01.md`. Every ½ there is for a screen or
timing that part 3 owns, or for finding 2.

**Verdict: Changes.** Fix finding 1.

Reviewer: Changes ee6e462c907f7794ef85eee8c46aa471254e5c75

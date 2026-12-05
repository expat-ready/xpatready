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

## Round 2: diff only, `ee6e462c9..883086e08`

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff). One commit (883086e08). It changes 3 code files
(client-link-door.ts +1/-1 and an import, routes.ts comment, check_csd1_doors.ts +31/-5) and adds the round-1 records.
Builder's answers: PR comment 7299026873.

### What I ran (isolated copy rev2 on :4455, never :4400)
`tests/check_csd1_doors.ts` on 883086e08: **36/36** (33 before, plus SL5 x2 and CL7). I did not run j_64, as the brief
said: it overwrites tracked screenshots, and the diff does not touch what it covers. I did not run the mutations myself
because I edit no app code. The builder reports M7 (STAFF `check`: version and state dropped) and M8 (CLIENT_LINK
`check`: state dropped), each caught.

### Round-1 findings
* **I1 (the check at finish is not tested): fixed. It fixes the root cause, the missing test.** `finishAfter`
  (check_csd1_doors.ts:164-170) creates the upload (201), sends half (204), runs the change, then sends the rest. The
  change therefore lands between creation and the last byte, as the output shows (`create 201, first 204, status 409`).
  * SL5 (STAFF), on the second case's principal, whose lines no other step touches: Not applicable mid-upload gives 409
    with "request it again before uploading. Nothing was stored.". It then asserts no new `plat_file`, no `case_document`
    on the line, the line `not_applicable` and the staging file gone.
  * SL5v opens with `version` V, `request` moves the line, and the finish gives 409 "changed after you opened it", with
    nothing stored and no staging file.
  * CL7 (CLIENT_LINK): the officer marks the person's line Not applicable mid-upload, and the same assertions follow.

  All of this is what I1 asked. **The test fails without the fix.** storeOnLine (case-checklist.ts:403-404) only refuses
  on a version moved between `check` and the commit. So with the recheck dropped from `check`, the file would be stored
  and the line moved to Received. Neither the 409 nor the "request it again" words would appear, so the M7/M8 claim is
  consistent with the code. CL6 now reuses the Not applicable state CL7 set (`naS = stateOf(...)`). If CL7's change
  failed, CL6 would fail too, so this coupling hides nothing.
* **N2 (raw role key in the person's name): fixed in the code.** client-link-door.ts:52 now uses
  `roleWords(line.person.role)`, the same helper api/src/case-checklist.ts:21 imports. The CL1 regex
  (check_csd1_doors.ts:223) still is not pinned to the words. That is the optional half of N2, a Nit, so it does not
  block.
* **N3 (stale route note): fixed.** routes.ts:2-5 now points to features/case-document-door.ts, which holds
  `@Controller("api/link/files/uploads")` at :35.
* **P4, P5 (pre-existing): unchanged, as they should be.** They wait for a later row, and the builder's comment lists
  them as follow-ups.
* **Breaker m1-m4: answered with reasons** in the builder's comment. The breaker approved, so none of them blocks.

### New problems in the diff
None. The new import (`../../../engine/runtime/case-checklist.ts`) is the module the API already uses for `roleWords`.
The test changes only add steps and move CL6's Not applicable mark into CL7. No assertion was weakened: CL6's 409 at
creation is still checked.

Journey test (reviewer): round 1's **7.5/10** stands (`journey-test-reviewer-2026-12-01.md`). This diff changes no
journey. The ½ taken off for finding 2 is now fixed in the code, but I did not re-score the journey in round 2.

**Verdict: Approve.** No Important is open.

Reviewer: Approve 883086e08ceed92a433f791598bef05ac3b15fae

## Round 3: diff only, `9134f1b30..e5c990ca7` (a push after the round 2 Approve, REVIEW.md §6)

**0 Important, 0 Nit, 0 Pre-existing.**

Round limit: this is a push after Approve with two rounds used, so under REVIEW.md §6 it is round 3. It needs the tech
lead's `Lead allows round 3:` line, or a `Fresh reviewer:` line for the whole head. I found neither line on the PR. The
coordinator asked for this review, and the tech lead decides how it counts.

Two commits. Neither touches app code (`api/src` and `web` are unchanged in the diff).

### 523b0831e: no wait loops for the link and code emails (flaky guard, LR-151)
It removes four `setTimeout` retry loops from `tests/check_csd1_doors.ts:190-193` and `tests/journeys/j_64.ts:271-274`.
Each one becomes a single read of the demo inbox.

* **The builder's claim holds in the code.** Every demo inbox copy is written by `tx.demoMessage.create` inside the
  same `inTx` callback as the send: person-link.ts:215 (Resend of the same email), :227 (a new link) and :342 (a code).
  `inTx` (person-link.ts:61-63) is Prisma's interactive `$transaction`. The service awaits it before it returns, so the
  row is committed before the HTTP answer goes out. Both routes return the service's promise directly (person-link.ts:508,
  :519).
* **No send path writes the copy later or in the background.** The only step after the commit is `dispatch`
  (person-link.ts:106-108, the outbox worker). The local email adapter "never writes demo_message"
  (platform/messages/channels/email/local.ts:3), and nothing in platform/messages/send/messages.ts writes it either
  (:10). No other file writes `demoMessage` (I checked with grep), and person-link.ts has no `setTimeout`,
  `setImmediate` or event emitter. The inbox read (person-link.ts:485) is a plain `findMany` on the committed rows.
  The one case with no copy is `mail` returning false on an idempotent repeat (person-link.ts:100). Both tests use a fresh
  address, and each send has its own fresh key (`case.link:${id}`, `code:${codeSendId}`), so that case cannot happen here.
  It would also be an empty inbox, not a late one, so a wait loop would not have helped.
* **No assertion was weakened.** The `ok("CS-D1 CL setup …")` check still needs `!!token && !!code && !!session`.
  In j_64, the later steps still depend on `session8`, as before. Only the waiting is gone.
* **Rerun (isolated copy rev3 on :4457, `xr_studio_rev3`, never :4400):** `check_csd1_doors.ts` gives **36/36**. That
  matches the builder's count. I did not run j_64, as I was told, because it overwrites tracked screenshots.

### e5c990ca7: the CS-W3 census lists the CLIENT_LINK door and its route (62 → 64)
It adds `documents/client-link-door` and `features/case-document-door` to `ALLOW` in `tests/check_csw3_firm_scope.ts`,
with a comment (:290-295). I checked each claim in the comment against the code at e5c990ca7:

* **person_link is read only by ids the server holds.** client-link-door.ts:34 reads `personLink.findUnique({ id:
  linkId })`. Here `linkId` is `ctx.actorId` (:45), which the route sets to `link.id` from `PersonLinks.signed(req.headers.authorization)`
  (case-document-door.ts:44, :52). In `check`, it is `file.target.linkId` (:49), which the rail kept from `authorize`
  (`lineTarget(…, { linkId: ctx.actorId })`, :46). Neither comes from a request field.
* **runtime_case is read only by the session's case.** case-document-door.ts:49 reads `case.findUnique({ id: link.caseId })`
  for `firmKey`, then `firmIdByKey` (:50). Without a firm, it answers 404 (:51).
* **case-firm-door.ts scopes /api/link/*.** `doorFirm` (case-firm-door.ts:52-63) resolves every non-token link route
  from the Bearer session's firm (`ofLinkSession`). The upload path is not a token door (`TOKEN_DOORS` :46).
* **Every line read goes through CaseChecklists.** `lineFor` (staff-door.ts:71-78) calls `checklists.lineUploadTarget`,
  which calls the private `line()` (case-checklist.ts:240-250, :364-366). For a link, `line()` gives 404 unless the row's
  case and subject are the link's own. `lineFor` then checks the line's firm against the rail's firm again (:74-75). The
  rerun's CL4 and CL5 show this: 404 for the principal's line, 404 for another case's line, and 404 across staff and link
  upload ids.
* **This is the census's intended route, not a weakening.** The block above `ALLOW` lists every earlier addition the
  same way: the file, the row and the PR, and why its case-table reads are firm-safe (case-access, case-tasks-host and
  the rest). The count assertion goes up by exactly two, with the reason added to its history text. `extra.length === 0`
  stays, and so does the planted-file probe right after it (the census must still catch a new unlisted file). The two
  files are new in this PR, so listing them with a reason is what the census asks for.
* I did not rerun `check_csw3_firm_scope.ts`. The builder reports 48/48 on a fresh copy. The change only adds two names
  and bumps the count, and I checked both by reading.

### New problems in the diff
None.

Journey test (reviewer): round 1's **7.5/10** stands (`journey-test-reviewer-2026-12-01.md`). This diff changes no
journey.

**Verdict: Approve.** No Important is open. The round 3 count is for the tech lead (see above).

Reviewer: Approve e5c990ca7

## Round 4 (approvals line, diff-only)

Reviewed `git diff eb0dd59a4..3cc81a088` only (commit 3cc81a088): one added line in `.claude/approvals.yml`.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

- Right rule: `.claude/approvals.yml:135` adds `.../prototype/studio/api/src/features/case-document-door.ts` to the strict "No-sign-in doors" rule (Claude only comments; approves only once `claude/code_review = pass`), next to `person-link.ts`, not to the catch-all.
- Exact path: the file exists at that path and declares `@OpenRead` + `@Controller("api/link/files/uploads")` (`case-document-door.ts:33-35`, the CLIENT_LINK upload door `LinkUploadsController`).
- YAML still parses (`yaml.safe_load` OK). Nothing else in the diff (1 file, 1 insertion).
- Adds protection only: a path joins a stricter rule; no path, rule or override is removed or loosened.
- `bash .../product/tools/check-approvals-policy.sh`: last line `PASS  .claude/approvals.yml: observe mode, a catch-all rule, no seat for people, Code Review only on risky rules, 27 protected paths and 25 no-sign-in door files strict, no reuse`, exit 0. Rule A8 (every no-sign-in route file covered by a strict rule) is now satisfied.

Risky PR (merge rules, LR-133): no Important to resolve.

**Verdict: Approve** 3cc81a088

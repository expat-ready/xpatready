# Break report: CS-D1 part 2 (R1.64), two more upload doors on the upload rail (PF-F2), PR #4484

Head ee6e462c9 (branch claude/dreamy-thompson-oaeuca; PR diff = 2af105e5f..ee6e462c9, the base being main after #3815).
API only. Copy `brk1` (PLATFORM_IDENTITY=local, database xr_studio_brk1), first on :4452. At about 02:33 UTC another
session started its own copy (`revb`, xr_studio_revb) on :4452, which stopped mine. Only results from my own copy are
reported here. I restarted `brk1` on :4463 with the same database and ran the rest there, then stopped it (database and
files removed). Sample data only, US$0, no model calls. Scripts are in the session scratchpad `brk-own/`. The PR's own
`tests/check_csd1_doors.ts` passed 33/33 on my copy before any attack.

## Findings (none Blocker, none Major)

**m1 (Minor): when two uploads to one line finish at once, the losing file is thrown away.**
Steps: open two uploads A and B for the same line through the STAFF door (staff upload) and send half of each. Then send
the rest of both at the same moment. Repeat with two client link (CLIENT_LINK) uploads, and with one staff upload plus
one link upload.
Expected: one file wins. The other is refused without harm or kept for a retry, since a Received line accepts a
replacement.
Actual: A gets 204. B gets 409 "Someone changed this line after you opened it ... then try again. Nothing was stored."
The rail then deletes B's stored file and its staging copy (`rail.ts:213`, from the 409 at `case-checklist.ts:404`). A
HEAD on B now answers 404, so "try again" means sending the whole file again. Underneath, the data is correct: one
`plat_file`, one `case_document`, one current file, the line `received|2`, and no stray file in FilesPort or the
documents folder. This is the multipart route's lock, but on a rail meant to resume uploads, the person loses the bytes
they already sent.

**m2 (Minor, existed before this PR, now reachable through the new STAFF line door): the reply tells another firm a line exists.**
Steps: sign in as sample-solo's Owner and POST to `/api/platform/files/uploads` with `door STAFF` and the `lineId` of a
real sample-firm line. Then repeat with a random UUID.
Actual: the real line gets 404 "No such case.". The random UUID gets 404 "No such checklist line.". So the answer shows
that a line id exists somewhere. The cause is `CaseChecklists.line` (`case-checklist.ts:253` calling `Runtime.reach`,
`runtime.ts:184`). The link door says "No such checklist line." for any line that is not the person's own, so it holds.
Ids are random UUIDs, so this stays Minor.

**m3 (Minor, a pattern carried over from CS-D1u, now also used for outsiders' uploads): two stored copies that are not linked.**
After a finish, the bytes are stored twice. One copy is in FilesPort, named by `plat_file` (scan state `SCANNING`). The
other is in the documents folder, named by `case_document.path` (`storeOnLine` writes it: `case-checklist.ts:396`).
Nothing links one to the other. The case document can be used as soon as it is written. When the virus scan (PF-F3)
later marks a `plat_file` QUARANTINED, nothing reaches the copy the case uses. Through CLIENT_LINK, that copy is now
written from an outsider's upload. Noted for the Lead; it does not break anything today, because PF-F3 is not built yet.

**m4 (Minor, test gap): the rewritten recount is never exercised through the API.**
In `CaseChecklists.recount` (`case-checklist.ts:421`, the step that rechecks the person's other lines after an upload),
the work now happens inside the upload's transaction and starts from the line list read before the upload. Reading the
code, it is equivalent to the old version: `lineKeys` (the document types a line accepts) is the line's own type when
the line has no substitute set. But no suite has a set line whose member is another line's type: `check_c615` tests only
the engine, no suite contains "also meets", and the vv.single case has no set line. So the one change in behaviour that
also reaches the old multipart route is unpinned.

Noted, not part of this PR's change: the rail accepts an upload declared as `image/gif` or `a.exe` at creation (201)
and refuses it only after every byte has arrived (415). `checkDeclared` judges only the declared size class, although
the rail's comment, rule 2, says the type is checked at creation.

## What held (attempt, then result)
- **STAFF door, wrong roles:** sample-solo's Owner on a sample-firm line → 404. Read-only and Billing roles → 403 "Your
  role cannot add documents". A sign-in linked to no case user, or linked to the client login user-P → 403 in words.
  Another sample-firm staff member doing HEAD or PATCH on the officer's upload id → 404.
- **Role ended mid-upload:** CASE_OFFICER grant ended between creation and finish → 403 at the finish, no `plat_file`,
  no `case_document`, line unchanged. After the grant was restored, the same upload id → 404 (staging gone, as the
  refusal said).
- **Signed in again mid-upload:** the old staff token → 401 "signed in on another device". The new token of the same
  person finishes the upload (204).
- **Line changed between creation and finish:** version given, officer then requests the line → 409 "changed after you
  opened it". No version given, officer marks it Not applicable → 409 "request it again". Both store nothing. On the link
  door, Not applicable meanwhile → 409, nothing stored.
- **Version values:** `abc`, `-1`, `1.5`, `0x1`, `1e2` and `99999999999999999999` → 400 in words. A stale `0` → 409.
  The current value → 201.
- **Member values:** `garbage`, another type and `../x` on a line with no set → 400 in words. An empty value → 201. No
  set line was available to test members of a set.
- **Ids and paths:** a lineId in capitals is the same line (201). A lineId with a leading space → 404. On the rail: an
  upload id in capitals, `?x=1`, `//id`, `id%00`, `id/extra` and `/api/link/files/uploads/../../platform/...` → 404. A
  trailing `/` is the same upload.
- **Swapping doors:** STAFF metadata on the link route, and CLIENT_LINK metadata from a staff token on the staff route →
  404. Metadata names starting `xr_` or `XR_` → 400. `lineId` sent together with another case's `caseId` → the line wins;
  the target is built only from the line.
- **Link isolation:** the principal's line, a line on another case, and a line before consent (403 in words) are all
  refused. A link resent before consent → 403. The person kept private: their own link still uploads to their own lines
  (as intended). The client login's multipart upload to that person's line → 403 (regression check passed).
- **Link session ends mid-upload:** after `POST /api/link/end` → 401. Link taken back → 401 "taken back". Link resent
  (superseded) → 401 "replaced by a newer one". Person made a minor (date of birth set to 10 years ago) → 401 "cannot
  have their own link". None of these stored anything. A new session of the same link continues the upload (204, the line
  Received). The resent link's new session on the old link's upload id → 404.
- **Repeated finish:** PATCH, HEAD and PATCH sent at the same moment on one upload → a single `plat_file` and a single
  `case_document`.
- **Size and type:** 20 MB + 1 → 413 in words. 0 bytes → 400. More bytes than Upload-Length → 413. Declared JPEG with
  PDF bytes → stored as `photo.pdf`.
- **Hostile file names:** `../../../etc/passwd.pdf` is stored as `passwd.pdf`. An RTL-override character and CR/LF are
  stripped. An Arabic name is kept. A 2,000-character name is cut to 194 characters. `<script>` becomes `script.pdf`. The
  stored path is always `people/<subject>/documents/<uuid>.pdf`.
- **Data underneath:** FilesPort's case-documents files equal the `plat_file` rows (24/24), and `case_document` files on
  disk equal the rows (26/26), so refused finishes leave no stray files. Audit lines are written as `staff:<id>` or
  `person:<subject>`, with the firm set on rail rows.
- **Multipart route still behaves as before:** officer → 201 Received, audit actor `user-O`. Stale version → 409.
  Another firm's actor → 404.
- **Not run live:** a line whose stage has ended (adding a stage, or moving a line to another stage, was blocked by
  database constraints). Both doors' `check()` reach the same `stage_ended` 409 code path (`case-checklist.ts:258`) that
  the multipart route uses.

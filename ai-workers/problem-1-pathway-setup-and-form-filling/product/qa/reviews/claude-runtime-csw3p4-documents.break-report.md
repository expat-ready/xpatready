# Break report: CS-W3 part 4 documents (R1.3, the firm walls on the case side), commit 574f744c7b

Breaker run, 5 Dec 2026. The change under test is `git diff claude/runtime-csw3p4-money 574f744c7b`. I used an isolated copy
only (`isolated.sh brk_docs 4498`, PLATFORM_IDENTITY=local, live AI off, US$0), with a fresh copy for each run. It is stopped now.
I committed nothing and edited no source file. The attacks ran from a copy of `tests/check_csw3_firm_scope.ts` kept in the
scratchpad. That copy ran the suite's own setup (api, areas, queue and notes, deadlines, money, documents) with all three
walls fixtures applied, and my attacks were added inside the `documents` section, before its `finally`. So every attack ran
as xr_app with `case_document`, `person_link` and `person_link_session` walled.

Note on HEAD: while this run was going, the branch moved to 2ca99c7c2e (review round-1 nits). Its API change is one
trailing comma, so the attacks below apply to both commits.

## Findings

No Blocker. No Major.

**Minor 1. The census cannot see a start-up entry once it sits in another file** (`tests/check_csw3_firm_scope.ts` NO_ENTRY,
`api/src/features/case-upload-doors.ts`). The move takes `onModuleInit` out of `features/case-document-door.ts`, and that
is what lets the file pass NO_ENTRY. The census never reads `case-upload-doors.ts`, because that file runs no case query
of its own. The closures it registers (`caseClientLinkDoor`, `askAgain`) do run case queries.
- Today this is safe. `authorize` and `check` run inside the rail's request (the door's firm), and `onQuarantined` runs in
  the scan job's firm.
- I proved that with attacks X3, X6 and X7 below, and with the suite's re-upload-ask tests.
- The gap: a later change that calls a door from a timer would go into a file that is not on PROVEN, and no check would
  catch it. The PROVEN rule depends on reviewers knowing this. Steps: `grep -n onModuleInit api/src/features/case-upload-doors.ts`,
  then confirm that file is on none of ALLOW, PROVEN or SETS_FIRM and that the census still passes.

**Note (2ca99c7c2e, not 574f744c7b).** On a fresh copy at 2ca99c7c2e the unchanged suite gave 118/119. The failing test is
the new round-1 assertion "(documents, reads) … its file check answers for it with the stored file's sha256". Both firms'
`POST /runtime/documents/:id/check-unchanged` answered **409 "Still being checked"** because the virus scan had not
finished. This looks like a timing gap in the test, not a wall leak: the other firm's document still gave 404.

## Attempts that held (run with the walls on)

| # | What I did | Expected | Actual |
|---|---|---|---|
| X1 | Firm B owner: `GET /runtime/documents/past-keep-period?after=<firm A case id>`, also in upper case | 400, nothing named | 400 "The page cursor is not one this list gave." both times, no id echoed. Firm A, same cursor: 200 |
| X1' | `after=` set to `x'or'1`, `%00`, 37 characters, the nil UUID | 400 | 400 for each. An empty `after=` gives 200 (allowed by `KeepListCursor`) |
| X1b | The list with no session, and with `x-actor: user-S` only | 401 | 401 both times |
| X2 | `remind()` called directly with firmId `not-a-uuid`, an SQL-like string, the nil UUID, `""`, `null`, an array, a stale week, and an extra `firmId` in the payload | 0, no notice | 0 each time (strict payload, UUID test). Upper-case firm A: 1 notice, to firm A's owner, about firm A's case, run as firm A |
| X3 | Firm A's link creates an upload (201). Firm B's link then sends HEAD, PATCH and DELETE on that upload id; firm B staff sends HEAD on the staff rail | 404, upload kept | 404 on all four. Firm A's HEAD still 200 |
| X4 | Firm B's link: `GET /link/documents?case=<A case>`, and the staff routes `/runtime/documents/<A doc>/reads` and `check-unchanged` with the link's Bearer token | A not reached | Only B's own lines listed. Staff routes 401 |
| X5 | Firm B owner: firm A's document id in upper case on `reads` and `check-unchanged` | 404 | 404 both |
| X6 | `askAgain` with firm B's key in firm A's job (event says firm A, then firm B), and with B's key with B's id in upper case in B's job | no cross-firm ask | "not-a-case-document" for both cross cases. The upper-case same-firm event asked B's own person, in firm B |
| X7 | Firm B's link taken back (`DELETE …/people/:S/link`), then `GET /link/documents` and a new upload | 401 | 401 both ("This link was taken back on 5 Dec.") |
| X7b | Firm A's person deleted from `case_participant` while their session and a pending upload were live | 401 everywhere | 401 on the list, a new upload, and HEAD of the pending upload |
| X8 | A case with no `firm_key`, or a key that disagrees with `firm_id` (the upload route reads the firm from the key only) | cannot happen | Cannot be set up: `firm_key` is NOT NULL, `case_firm_from_key` refuses a mismatched firm id on insert, and `case_firm_fixed` blocks any later change. Route line 32's 404 stays as a backstop |
| X9 | Registration move: app start-up and `tests/check_pff2_uploads.ts` | each door registered once; PF-F2 registers its own test door | App started with no UploadDoorTaken in the log. The CLIENT_LINK upload works in the live copy. `check_pff2_uploads`: 52 passed, 0 failed (it loads only `features/platform-files.ts`) |
| S | The unchanged suite `check_csw3_firm_scope.ts` on a fresh copy | all pass | Every documents test passed (the only failure is the 2ca99c7c2e note above) |

Things that do not count as findings:
- The first attack run showed missing `ranAs` values and false "not-a-case-document" answers. My scratchpad copy had no
  `"type":"module"`, so the firm-scope module was loaded twice. With that fixed, the run gave 73/73 suite tests passing,
  plus the attacks above.
- `reminders sweep` failed in that first run only. It passed on the fresh run.

Verdict: Approve 574f744c7b

# qa capability R1.64: upload that resumes after a dropped connection (1 Dec ~02:5x IST)

Cloud qa, Opus 5.5 medium, for Lead 9. Main head 1cecb10c3; R1.64's last named part, CS-D1u (#4455), merged at 261cbcd75 (30 Nov 21:09Z). GitHub's runners, live AI off, no model call, US$0. No local Postgres in this copy, so the walk is the recorded one on GitHub (P-700).

## Verdict: Partial (parts missing per MVP-CHECKLIST; Conflict raised, QA-803)

The staff "Other documents" door works by screens and underneath: 16 PASS, 0 FAIL, on two runs. But the checklist uploads, the path staff and clients use for a case's required documents, are still one-shot. A dropped connection there does not resume. The MVP checklist gives R1.64's parts as "PF-F2 (tus rail); CS-D1 (case doors)" and "R1.64/R1.67: CS-D1 parts 1-3". #4455 says "Completes: R1.64", but it also says "The rest of CS-D1 (client doors, key backfill, readers) stays CS-D1." Those two sources disagree, and settling which one wins is the tech lead's call. I give no Works.

## Evidence

| Run | sha | Job | Result |
|---|---|---|---|
| walks [46513756469](https://github.com/expat-ready/xpatready/actions/runs/46513756469) (push to main) | 261cbcd75 | walk j_64 142183909753 | 16 PASS, 0 FAIL |
| item-proof [46513753209](https://github.com/expat-ready/xpatready/actions/runs/46513753209) (R1.64) | 261cbcd75 | prove (R1.64) 142183846079 | 16 PASS, 0 FAIL; gate "verdict PASS: 1 of 1 planned run(s)" |

Main's next commit, 1cecb10c3 (#3675, runtime AUD-3b session), skipped walk j_64 because it touched nothing j_64 walks. Counts are taken from the job logs (a push walk job is green even with FAIL lines).

### What the walk shows (j_64, by screens unless marked)
- **W1 (1440 px):** the case officer opens a Sample case's Documents, signs in inline, and uploads a ~6 MB Sample PDF. Offline mid-upload, the panel says "Upload paused: reconnecting" and nothing is stored (`files 0, docs 0`). Back online it says "Resumed, 45%" … "Resumed, 75%", so the upload continues from where it stopped rather than restarting. The document is listed on the panel, and the stored sha256 is the original's.
- **W2 (underneath):** one plat_file row (SCANNING) and one new document version. A repeated finish (an empty PATCH at the end, then HEAD) answers the same file id, with no second row and no second version.
- **W3 (API):** another firm's Owner gets 404 on HEAD and PATCH of W1's upload id.
- **W4:** a .pdf-named file of a refused kind shows "This type of file is not accepted. Allowed here: PDF, JPEG and PNG. Nothing was stored." once. No row, no document, no stored file.
- **W5 (Pixel 7):** the same cut and resume works. The block fits the phone. The current file is marked "current", and the earlier one is folded behind "1 earlier version".
- **W6 (1024 px, keyboard only):** focus returns to Add after signing in and after uploading. axe finds no A/AA violation. A Read-only member is told "Your role cannot add documents to cases. Nothing was stored."

**Gate A (P-348c):** the walk ends with the document listed, versioned and current on the case's Documents panel, which is where the next step (reading or replacing it) starts. For this door the output is usable.

## What is not resumable (the reason for Partial)
- `web/src/runtime/checklist.tsx:161`: a checklist line's upload is `new FormData()` … `fd.append("file", f, f.name)`, one request with no tus.
- `web/src/runtime/other-documents.tsx` is the only screen that imports `lib/resumable-upload.ts`.
- `api/src/features/case-document-door.ts:17` registers one door, `STAFF` (other documents only). No client or checklist door is registered on `UploadDoors`.
- The client on a phone, the person most likely to lose a connection, uploads through checklist lines. That path still restarts from zero after a drop.

## Clauses (qa/clauses.tsv)
- 1 "A dropped upload resumes where it stopped (tus)": **not**. It holds on the staff Other-documents door only (W1, W5); checklist uploads are one-shot.
- 2 "a finished file is stored once": **confirmed** (W2 repeated finish, W5 sha256 and one row).

## Bugs
- **QA-803 · Conflict · Minor** (new): R1.64's parts. The MVP checklist and the backlog row name the case doors (CS-D1: staff and the client's checklist upload), but #4455 "Completes: R1.64" with the staff Other-documents door only. Expected: the Lead rules either (a) R1.64 needs the checklist and client doors on the rail (the row stays Partial; CS-D1's client door becomes R1.64's last part), or (b) the staff door is enough for Release 1 (write it on main; qa then records Works on these runs with the ruling cited). Owning lane: runtime (CS-D1) or the Lead.
- No open Major on R1.64.

## Questions for the tech lead
1. Which applies to R1.64: (a) or (b) above? My recommendation is (a). The requirement is about a dropped connection, and the person it protects most is the client uploading from a phone through the checklist.
2. #4455's own question (`checkedCaseFile` runs inside the finish transaction, 5 s by default): not tested here with a large file. A 6 MB PDF passed.

## Suggestions
- *Needed for the proof · Capability:* register the checklist-line door (staff and client) on `UploadDoors` and switch `checklist.tsx` to `lib/resumable-upload.ts`; extend j_64 with a checklist-line cut and resume.

## Not tested
No headed walk by hand (no Postgres in this copy; the recorded walk has video and steps). The shared demo :4400 was not opened from the cloud.

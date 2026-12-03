# CS-D1-2 journey test (reviewer), 1 Dec 2026, head ee6e462c907f7794ef85eee8c46aa471254e5c75

R1.64 (an upload that resumes after a dropped connection), CS-D1 part 2: the STAFF door with a checklist line and the
CLIENT_LINK door (a person's own link, C6.16). API only: the screens come in part 3 (the concept's "Not built" line for
this part), so W7 and W8 are walked by API. Isolated copy on :4451 (`PLATFORM_IDENTITY=local`), never :4400.

## Journeys
1. Main, case officer: upload a PDF for a checklist line, drop the connection after half, resume from the server's offset,
   finish. Held (SL1, W7): 201, then 204, HEAD at half, 204 with the file id; the line is Received; one document with the
   same sha256; the audit line reads `staff:<id>`.
2. Main, the partner on their own link: the same steps through `/api/link/files/uploads`. Held (CL1, W8): the Location is
   under the link route, the document's uploader is `person:<subject>`, the line is Received.
3. Recovery, double finish: an empty PATCH and a HEAD after the finish. Held (SL2, CL2): the same file id, one row, one
   document.
4. Error, a chunk at the wrong offset: 409, nothing stored twice. Held.
5. Error, a bad file: bytes that are not a PDF (415, PF-F4's words) and a PDF that does not open (400). Held: no row, the
   line unchanged.
6. Wrong role or person:
   * another firm, also a session bridged to this firm's case user: 404. Held.
   * another person's line or another case's line from the link: 404. Held.
   * no session (401), simulated person (400), staff token on the link route (401), link token on the staff route (401),
     each door's upload id on the other route (404). All held.
7. Consent: before "who sees your answers" is read, 403 in words; after it, 201. Held.
8. Line state: Not applicable gives 409 "request it again before uploading"; a stale version gives 409 "changed after you
   opened it". Held at creation. **Not walked:** the line changed between creation and finish (review finding 1).

## Data underneath
I read `plat_file`, `case_document`, `checklist_line` and `audit_event` after each step. Each record exists once with the
values sent, and the audit actor is right. One wording problem: the link's audit line reads "The spouse_or_partner (own
link) uploaded ..." (review finding 2).

## Break it
I tried the door names swapped, the routes crossed, the upload ids crossed, a repeated finish and a hostile file: none got
through. The multipart route still passes C6.15 (28/28) and c65 (74/74).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | SL1, CL1, W7, W8 pass |
| Next step obvious | ½ | no screen yet (part 3); tus headers only |
| Plain words | ½ | refusals in words; the audit name shows a raw role key (finding 2) |
| Feedback and state | 1 | Upload-Offset, Upload-File-Id, the line moves to Received |
| Correct data | 1 | one row each, sha256 matches, the right uploader |
| Error recovery | 1 | resume, 409 at a wrong offset, the same id on a repeat |
| Accessibility and screen sizes | ½ | not in this part; j_64 W1-W6 (staff panel) pass |
| Speed | ½ | not measured against STANDARDS §9 |
| Visual quality | ½ | no screen in this part |
| Trust and sources | 1 | origin kept: `staff:<id>`, `person:<subject>`, "(own link)" |

**7.5/10, below the 8 pass mark.** The fixes, most valuable first:
* part 3's screens (they raise next step, accessibility and visual quality);
* `roleWords` in the link's name (finding 2);
* timing against §9.

No criterion is at 0.

## What I could not test
A real screen reader, a browser on the link page (part 3) and an intended user's unaided walk (D17 and D20 stay with the
founder).

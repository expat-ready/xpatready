# CS-D1-2 journey test (fresh reviewer), 1 Dec 2026, head 7160478b19faa421b7e6e64561eb163303186583

R1.64 (an upload that resumes after a dropped connection), CS-D1 part 2. Two doors on the upload rail (PF-F2): STAFF
with a checklist line, and CLIENT_LINK, which is a person's own link (C6.16). This part is API only. The screens come in
part 3, so every journey below was walked by API on an isolated copy (`fresh1` :4459, `PLATFORM_IDENTITY=local`), never
on :4400. Runs: `check_csd1_doors.ts` 36/36, `check_c64_storage_api.ts` 48/48, `check_pff2_uploads.ts` 52/52 and
`acceptance/C6.15.test.ts` 28/28 (on `fresh2` :4460).

## Journeys (persona · goal · result)
1. **Main, case officer:** "add the passport page to this line, even if my Wi-Fi drops". Create, send half, drop, HEAD,
   send the rest. **Held** (SL1): 201, 204, HEAD answers the half, 204 with `Upload-File-Id`. The line is Received, with
   one document carrying the original's sha256 and an audit line `staff:<id>`.
2. **Main, the partner on their own link:** "send my document from the link I was emailed". The same steps on
   `/api/link/files/uploads`. **Held** (CL1): the Location is under the link route, `uploaded_by` is `person:<subject>`,
   and the audit reads "The spouse or partner (own link) uploaded …".
3. **Recovery, a double finish or a lost answer:** an empty PATCH and a HEAD after the end. **Held** (SL2, CL2): the same
   file id, one `plat_file`, one document.
4. **Error, a chunk at the wrong offset:** **Held**. The answer is 409 and nothing is stored twice.
5. **Error, a hostile file:** bytes of an executable behind a `.pdf` name, and a PDF that does not open. **Held** (SL4,
   CL6): refused at the finish in words ending "Nothing was stored.", with no row and the line unchanged.
6. **Wrong role or person:** another firm's staff, an unknown line, the principal's line through the partner's link,
   another case's line, a staff token on the link route, a link session on the staff route, x-actor, and a swap of door
   name. **Held** (SL3, SL3b, CL3, CL4, CL5): 404, 401 or 400, nothing staged.
7. **Consent first:** the person has not yet read who sees their answers. **Held** (CL3): 403 "Read who sees your
   answers first …", nothing staged. After consent, 201.
8. **Change mid-upload (two people at once):** the officer marks the line Not applicable, or requests it, while the
   person is still sending. **Held** (SL5, SL5v, CL7): 409 in words at the finish, nothing stored, no staging copy.
9. **Across the boundary:** the line's state moves to Received, so the checklist read right after shows it with the
   document. **Held** (the `stateOf` and `docsOn` reads).

## Data underneath
For each journey I read the database: `plat_file` (door, SCANNING, sha256, key `case-documents/<person>/<upload id>`),
`case_document` (one per line, the uploader) and `checklist_line.state` (exactly one change), plus the audit line.
Roles are enforced on the server: the door, the reach check and the firm check.

## Break it (reading and runs)
* Same person and type uploaded at once through two doors: a possible 500 on `case_document_one_current`.
  Pre-existing; the body of this code predates the PR (fresh-review.md finding 3). Minor.
* Link replaced mid-upload: the old upload cannot be resumed under the new link. Asked under Questions in
  fresh-review.md.
* Nothing else broke.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-2 finish after a drop on both doors |
| Next step obvious | ½ | There is no screen yet (part 3). The tus answers carry the offset and the file id |
| Plain words | 1 | Each 409, 403 and PF-F4 refusal is in words ending "Nothing was stored."; role words, not keys |
| Feedback and state | 1 | HEAD gives the offset, `Upload-File-Id` names the file, and the line becomes Received |
| Correct data | 1 | One row and one document, same sha256, the right uploader and audit |
| Error recovery | 1 | Resume, repeated finish, mid-upload change → 409 with no leftovers |
| Accessibility and screen sizes | ½ | No screen (part 3); not testable here |
| Speed | ½ | The suite runs quickly, but no browser timing was taken against STANDARDS §9 |
| Visual quality | ½ | No screen (part 3) |
| Trust and sources | 1 | Every upload is audited with who did it; Sample data labelled |

**8/10. Pass** (8 or more, no 0). To raise the ½ marks: part 3's checklist and link-page screens, walked in a browser
with axe, the 400/1024/1440 px widths, keyboard only and timings.

## Not tested
A real browser on either door (part 3), a real screen reader, and an intended user's unaided walk. D17 and D20 stay with
the founder.

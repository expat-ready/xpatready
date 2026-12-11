# Journey test: AG9-REJECT (reviewer, 11 Dec 2026), head 0a7520016a39f748c50896a5a8960ff7d4c24045

Isolated copy on :4470 (never :4400), headless Chromium `/opt/pw-browsers/chromium`, Sample case, Sample partner with their
own link. Script in the reviewer's scratch folder (not committed). US$0, live AI off.

## Journeys
1. **Client, 400 px (main path, start):** opens own link, Send me a code, types it, uploads `passport-first.pdf` on
   "Fee payment receipt" → line Received for staff. Held.
2. **Case officer, 1440 px, keyboard only:** focus ⋯ → Enter → menu shows Accept the file, Reject the file…, … → Reject →
   dialog "Reject the file: Fee payment receipt for Sample Partner", focus in Reason → Enter with nothing → "Give the reason
   in words: the client reads it with the request to upload again." → types a French and Japanese reason → Enter → Rejected
   with the reason under the pill in 817 ms; focus back on "Actions for Fee payment receipt…"; one audit line with the reason.
   axe: 0 on the dialog with its error and on the panel. Held.
3. **Client, 400 px (screen boundary):** reload → "Still needed" with "The file you sent could not be accepted. Reason: … Please
   upload it again." in red, and Upload a new file…; no sideways scroll; axe 0. Uploads `passport-sharp.pdf` → pill Received,
   reason gone; staff side Received, "1 earlier". Held (see finding 3 below).
4. **Case officer, 1024 px:** Received again, no sideways scroll → ⋯ → Accept the file → Approved; audit "accepted …
   (Received to Approved)". **Failed the bar:** the line said "Checking for viruses…" and `plat_file` was SCANNING when Accept
   was offered and taken (review finding 1).
5. **Case officer, 720 px wide (1440 at 200 %):** Approved line fits; Reject dialog 512 px wide inside the view; Escape and
   Cancel return focus to the line's ⋯ (Reject and Not applicable alike).
6. **Error and break:** 501-character reason refused 400 "A reason is at most 500 characters." (the input stops at 500);
   blank or spaces-only refused (RJ1); reason "Is this the right passport?" → client reads "passport?." (Nit); client actor
   calling accept → 403; another firm's staff → 404 (RJ2); stale view → 409 in words (RJ3); a second tab left open after the
   line changed still shows its old menu until it refreshes, and its action is then refused 409 (existing lock).

## Data underneath
Each reject and accept: one `audit_event` row on the line, with from and to states and the reason; `checklist_line.version` up
by one; the rejected file kept (`current` false after re-upload, 2 documents on the line); nothing else changed on the case.

## Findings (numbers as in review.md)
* 1 Important: Accept runs on a file still being virus-checked (`api/src/case-checklist.ts:369`, `web/src/runtime/checklist.tsx:247`).
* 2 Nit: "?." in the client's words (`api/src/case-checklist.ts:147`).
* 3 Nit: "Uploaded ✓" under "could not be accepted" on the client's page (`web/src/runtime/link-page.tsx:215`).
* 4 Pre-existing: `GET /api/demo/status` 403 console error on the case page (`web/src/App.tsx:312`).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Reject → client sees it → re-upload → review → accept, all on the product's own screens |
| Next step obvious | 1 | Client: "Still needed" plus "Upload a new file…"; officer: Accept/Reject in the line's menu |
| Plain words | 1 | Dialog and client words plain; "?." Nit only |
| Feedback and state | ½ | Accept offered beside "Checking for viruses…"; "Uploaded ✓" under a rejection |
| Correct data | 1 | One audit line each, version lock, file kept as history |
| Error recovery | 1 | Empty and long reasons refused in place; stale view 409 in words |
| Accessibility and screen sizes | 1 | axe 0 (dialog, panel, link page); keyboard path; 400, 1024, 200 % with no sideways scroll; focus returns |
| Speed | 1 | Reject visible in 817 ms; link page and panel well under budget in use |
| Visual quality | 1 | Team components; reason under the Rejected pill wraps cleanly with mixed scripts |
| Trust and sources | ½ | An unchecked file can be marked Approved; client words are Sample (no team copy yet) |
| **Total** | **9/10** | **Pass** (8 or more, no 0) |

Fixes that raise the halves, most valuable first: refuse Accept until the scan is done (finding 1); word the rejected file
as not accepted on the client's page (finding 3).

## Not tested
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); the email or message to the client
on reject (not built; AG-9-10 left-out work, review.md Questions); a hostile file (unchanged upload door, covered by j_67 DW1, DW2).

# AG9-REJECT break report (accept or reject a file on a checklist line)

Head tested: `0a7520016a39f748c50896a5a8960ff7d4c24045` (branch claude/clever-curie-1zpa8e), diff `origin/main...0a7520016a`.
Where it ran: isolated copy `brk_ag9` on :4476 (`isolated.sh … start --ttl 40 PLATFORM_IDENTITY=local`, stopped after each run), never :4400.
Tools: a throw-away tsx script (API, Prisma, tus through the partner's own link) and Playwright (`/opt/pw-browsers/chromium`) at 1024 px and 375 px. Cost: US$0.
The builder's `tests/check_ag9_reject.ts` passed 12/12 here first.
Note: during the second run, another session left uncommitted edits in this working tree (case-checklist.ts, checklist.tsx,
the test). Every finding below is checked against the committed source at 0a75200, not against those edits.
Screenshots (not committed): /tmp/claude-0/s/644892058975/scratchpad/shots/{dialog-1024,staff-row-375,link-375}.png

## Findings

**F1 Major: staff can accept a file that is still being checked for viruses.**
What I did: the partner uploaded through their own link (tus, door CLIENT_LINK). Its `plat_file` row read `SCANNING`, and the line read Received with `scan: "SCANNING"`.
I then sent POST `/checklist-lines/:id/accept {version}` as user-O.
Expected: refused until the scan is CLEAN. The concept says "a file in review is accepted", and a file nobody can read yet (the scan gate) is not reviewable.
Actual: **200, the line became Approved.** Accept refuses only `QUARANTINED` (api/src/case-checklist.ts:369). The menu offers "Accept the file"
whenever there is a current file (web/src/runtime/checklist.tsx:247), so the same happens from the UI.
No code moves an Approved line back when that scan later quarantines the file (only `accept` checks QUARANTINED), and readiness counts
`approved` as received (api/src/readiness-inputs.ts:18). So a case can reach Ready to file on a file the virus check removed.

**F2 Minor: the client's page shows the rejected file as "Uploaded ✓" right under the rejection.**
What I did: rejected a line, then read GET /api/link/documents as the partner and opened /link at 375 px.
Expected: the file's words agree with "Still needed / could not be accepted".
Actual: the line reads "Still needed", then "The file you sent could not be accepted. Reason: …", then `passport.pdf · Uploaded ✓`
(api/src/case-checklist.ts:189: the rejected file stays `current: true`, and its client words come only from its scan state). See link-375.png.

**F3 Minor: a reason made only of invisible or blank-looking characters is accepted, and the client reads an empty reason.**
These were each accepted with 200, and `ask` showed "Reason: ㅤㅤ." or similar:
- U+3164 HANGUL FILLER ×2
- U+2800 BRAILLE BLANK
- U+00AD SOFT HYPHEN ×2
- combining U+0301 ×2

`INVISIBLE` (contracts/documents.ts:23) covers only U+200B–200F, 202A–202E, 2060–2069 and FEFF, and `trim()` covers only white space.
Waive shares the same rule. It matters more here because these words go to the client.

**F4 Minor: the client's words double the punctuation.**
A reason ending in "?" or "!" is shown as "Is this the right passport?." The cause is `reason.replace(/\.?$/, ".")` (api/src/case-checklist.ts:147).

**F5 Minor: the screen and the server count "500 characters" differently.**
- The server's zod `.max(500)` counts code points. 251 emoji (502 UTF-16 units) were accepted and stored at length 502. 500 emoji (1000 units) would pass too.
- The dialog's `<Input maxLength={500}>` (web/src/runtime/checklist.tsx:311) counts UTF-16 units, so it stops at 250 emoji.

Nothing breaks, but the limit the API accepts and the one the dialog enforces differ.

## What held (attempt, then the result)
- **No reason, spaces only, or zero-width characters only:** 400 "Give the reason in words…". Nothing changed and no audit line was written (builder RJ1, re-run).
- **Length:** 501 ASCII characters got 400 "A reason is at most 500 characters". 500 was stored. 500 plus 2 ZWSP was stored at 500 (stripped first).
- **Wrong types:** a reason as a number or an array got 400 in words. A body of `null` got 400 (not valid JSON). A version of −1 got 400. A version of "1" gave the stale-view 409, not a crash.
- **Markup** `<img src=x onerror=alert(1)><b>bold</b>`: stored and shown as text on both pages, with no HTML run.
- **Arabic text and line breaks:** stored and shown.
- **Who may act (reject and accept):**
  - Another firm (user-S): 404.
  - Configuration people (user-A, user-B, user-C): 404.
  - Another client (user-Q): 404.
  - The case's own client (user-P): 403.
  - An unknown actor, or no x-actor: 401.
  - The link's Bearer session on the staff route: 403. A `/api/link/…/reject` route: 404 (it does not exist).
  - Same-firm staff not on the case (user-T): allowed. This matches the existing Request action (also 200, `reach` is firm-wide), so it is not new.
- **Another person's link on the same case:** the partner's GET /api/link/documents never contains the principal's rejection reason. A tus upload onto the principal's rejected line through the partner's link got 404.
- **No staff identity leaks to the client:** the link JSON has no "Case officer", no `user-O` and no `state_by`. The `ask` carries only the reason.
- **Two sessions, double clicks:**
  - Two concurrent rejects with the same version: 200 and 409 "Someone changed this line…", exactly one `rejected` audit line, and the first reason kept.
  - Two concurrent accepts with no version: one 200 and one 409, one `accepted` audit line.
  - A stale version: 409 on both verbs.
  - In the browser, another session rejected while the page was open. The page's Accept then showed the 409 words on the line (role=alert), and the state stayed Rejected.
- **A quarantined file:** accept got 422 "the virus check removed its file". Reject got 200. The client then sees "Still needed" plus the reason, and the file reads "Removed: … Please upload it again".
- **A line with no file:** accept and reject both got 409, with no audit line.
- **A rejected line:** it cannot be accepted (409). A new upload, through the link or by staff, brings it back to Received and clears the reason (RJ5).
- **Reject from Approved** (REJECT_FROM includes approved): works, one audit line, "Approved to Rejected".
- **Dialog, keyboard only, at 1024 px:**
  - The ⋯ menu opens with Enter and arrows reach "Reject the file…".
  - The dialog's name is "Reject the file: <document> for <person>", and its description is read through aria-describedby.
  - Focus lands on Reason.
  - Enter with it empty shows the error on the field (aria-invalid=true, aria-describedby set to the note).
  - Enter with text saves, closes, and returns focus to "Actions for …". Escape also returns focus there.
- **375 px:** no sideways scroll on the staff page or the client's /link page (scrollWidth 375). The reason wraps (link-375.png, staff-row-375.png).

## Not tried
- A line of an ended stage, or a line no longer on the list. Neither could be set up in vv.single in the time available. Both go through the shared `line()` (409 stage_ended / not on list).
- A shared or set line whose rejected file also counts on another line. vv.single has no set lines.
- Reload or back in the middle of the reject dialog (nothing is saved until Reject is pressed).

Verdict on 0a7520016a39f748c50896a5a8960ff7d4c24045: not ready. One Major (F1, a file still being virus-checked can be accepted) and four Minors.

## Round 2: head `bc7742e20320b3bb9f9d879354bd3f9bff65dd88` (only `git diff 0a7520016a..bc7742e203`)
Run on isolated copy `brk_ag9b` on :4477 (stopped afterwards), API plus Playwright. Screenshot (not committed): /tmp/claude-0/s/644892058975/scratchpad/shots/r2-link-375-zalgo.png
**Held.** F1 fixed: accept on a file still SCANNING or SCAN_PENDING gets 409 in words, also in the Being checked state; once CLEAN it is accepted. The menu hides Accept while the check runs. F2 fixed: the client's file reads "Not accepted".
F3 fixed: each of these is refused with 400 on the `reason` field: combining marks only, U+2800, the four Hangul fillers, Khmer U+17B4/17B5, variation selectors, tag characters, Mongolian selectors, U+034F, U+061C, filler+combining, punctuation only, an emoji only. No race found: I ran 12 tries of a client-link upload landing during a version-less accept. Each time the upload lost on its version lock (409), and no SCANNING file was approved.
**Findings.**
- **R2-1 Minor: F4 is only partly fixed.** `/[.?!]$/` (api/src/case-checklist.ts:147) still adds a full stop after other end marks, and the client reads:
  "cut off…." (ellipsis), "被裁剪。." (CJK full stop), "الصحيح؟." (Arabic question mark), "(see page 2.)." and "\"expired.\"." (closing bracket or quote), "Missing:." (colon).
- **R2-2 Minor: Accept does not come back once the virus check passes.** The page keeps "Checking for viruses…" and hides Accept until a reload (20 s with no reload; checked at 1024 px), because the checklist is not read again (web/src/runtime/checklist.tsx:247). Staff must guess to reload.
- **R2-3 Minor: F3 allows stacked marks.** A letter followed by up to 499 combining marks ("Zalgo" text) passes, because it has a letter (contracts/documents.ts:48). At 375 px the marks draw over the line's label on the client's page (r2-link-375-zalgo.png).
- **R2-4 Minor, from reading the code (not reproduced in 12 tries): an accept sent with no version is not re-checked.** The scan check runs on the line read at api/src/case-checklist.ts:371. `setState` then reads the line again (:374) without the check. A client upload landing in between could be approved while SCANNING. The UI always sends the version, which closes this; a direct API call need not.

Verdict on bc7742e20320b3bb9f9d879354bd3f9bff65dd88: F1–F3 hold and no Blocker or Major remains. Four Minors are open (R2-1 to R2-4), plus F5 (unchanged, listed for a row, not re-tested).

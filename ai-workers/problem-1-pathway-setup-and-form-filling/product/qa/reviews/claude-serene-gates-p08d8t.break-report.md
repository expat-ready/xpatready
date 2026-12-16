# Break report: claude/serene-gates-p08d8t @ 4ce22cb911 (CP1-UPLOAD-STATE, the client's link shows a file's virus-check state)

Base origin/main 7af19e53f. Isolated copy `cp1br` on :4472, PLATFORM_IDENTITY=local (never :4400); stopped after the run.
Probes: a Playwright script against the copy (scratchpad, not committed), with the same setup as
`studio/tests/check_cp1_upload_state_browser.ts`: a Sample vv.single case, the partner's own link opened with its code, three open lines.
Scope: the link page's documents section (`web/src/runtime/link-page.tsx` LinkDocuments / LinkDocumentLine),
`api/src/case-checklist.ts` forLink, `contracts/person-link.ts`.

**Verdict: Changes.** One Major, three Minor. The core flow held (checking, then sent or removed, the line reopened, a scanner ERROR left checking).

## Findings

### M1 (Major): a failed poll throws away an upload that is still running on another line
- What I did: uploaded an EICAR test file on line A, so A was checking and the page asked again every 4 s. Then I started a 2 MB upload on
  line B (its upload requests slowed to 2.5 s each by the route, so the upload was still running). One GET /api/link/documents answered 503.
- Expected: the upload on B carries on. The page says a dropped connection pauses and resumes. At worst the list shows an error next to the lines.
- Actual: the whole list was replaced by "Your documents could not be loaded" (`link-page.tsx:188`, `if (q.isError) return …`).
  Every LinkDocumentLine unmounted, and the unmount effect aborted the running upload (`link-page.tsx:210`, `handle.current?.abort()`).
  The next poll succeeded and the list came back. Line B read "Not requested · Upload a file…" with an empty status line.
  `case_document` held 0 rows for line B. The upload was lost and nothing said so.
- Why it is this PR's: before this PR the list asked again only after an upload or when the window got focus. The new
  `refetchInterval` (`:185`) asks every 4 s, right after an upload. That is when a client is most likely to start the next one,
  and on the weak phone connections the rail was built for. The same path also clears every line's status line (up state), so the
  words that would be announced are lost.
- Repro: start the copy. Open a link with a session. Upload an EICAR PDF on line 1. Slow `/api/link/files/uploads**` and start an
  upload on line 2. Make one `/api/link/documents` answer 503. Line 2's upload is gone and no file is stored.
- Fix direction (not done): keep the lines on screen when a refetch fails while data is held (`q.isError && !q.data`). Only a 401 ends the session.

### m1 (Minor): a file the scanner could not check makes the page ask again every 4 s with no end
- Did: a file whose stored bytes were removed before the scan (the stand-in answers ERROR, so it stays SCAN_PENDING).
- Expected: the checking words stay (as the row asks), and the asking slows or stops after a while.
- Actual: 5 GET /api/link/documents in 20 s, for as long as the tab is visible, up to the session's 8 hours. Each call runs
  `stored()` (createMany plus 3 to 4 queries; `case-checklist.ts:204-225`). A scanner outage keeps every file SCAN_PENDING, so every
  open client link then asks every 4 s at the same moment. A hidden tab stops asking (react-query's default), so this is Minor.
- Repro: as U4 in the PR's check, then count the requests over 20 s.

### m2 (Minor): the line's state word says "Received" while its only file is still being checked
- Did: uploaded a file at 320 px (screenshot, on the reviewer's copy: `320-checking.png`).
- Actual: the line's state word reads "Received" next to "Uploaded ✓ — we're checking it". If the scan then finds the file infected,
  the state word changes to "Needed again". "Received" therefore promises more than the file's own words do. The staff state word is
  passed through unchanged (`link-page.tsx:224`).
  Expected: while every file on a line is checking, the client's state word does not promise receipt (the same rule as `reopened`, `:220`).
  Sample wording; a copy question for the founder's copy pass, not a logic bug.

### m3 (Minor): after a reload the status line is empty, so the change to sent or removed is never announced
- Did: reloaded while a file was being checked.
- Actual: the file line still reads the checking words (it is right). The `role="status"` span (`:234`) is empty, because its words
  come only from `up` (this session's upload). When the poll turns the file to "Sent ✓" or "Removed", a screen reader hears nothing.
  The file's `<p>` is not a live region. The same happens after M1's unmount.
- Expected (the PR body says "so the person hears each change"): announce a file's change between checking and sent/removed when there
  was no upload in this page view.

## Code read only, not run (no set line in the Sample vv.single release; none for the principal either)
- Sets with members: `reopened` needs every current file to be removed. On a substitute set (any member counts) with A CLEAN and
  B QUARANTINED, the line keeps its staff state. B reads "please upload it again", but the file line does not name the member, so the
  client cannot tell which "Upload <member>…" button to use. The second part is pre-existing (files carry no member key). Not scored.
- A line staff waived or marked not applicable while its file is QUARANTINED: `takes_file` is false (UPLOAD_FROM, `contracts/documents.ts:14`).
  The file still says "Please upload it again" with no button. A rare edge; not scored.

## What held
- Checking words at once: the status line and the file line read "Uploaded ✓ — we're checking it" as soon as the upload ended,
  for the clean, EICAR and ERROR files.
- Infected file: QUARANTINED. The state word became "Needed again" (danger tone), the file showed the plain removal words with no
  virus or scanner name and no signature detail, and "Upload a new file…" was offered.
- Removed, then a clean replacement: the removed file left the list (no longer current). The state word went back to the line's own
  ("Received"). The status line read checking, then "Sent ✓" without a reload. Polling stopped once nothing was checking (confirmed by code read: `:185`).
- Scanner ERROR: the file stayed SCAN_PENDING, kept the checking words, never showed "Needed again", and showed no removed file.
- 401 mid-poll: I revoked the link session in the database while a file was checking. The page showed "This link does not work. Ask
  whoever sent it for a new one." and asked 0 more times in the next 10 s.
- Another person on the case: the partner's GET /api/link/documents returned only the partner's 3 lines. Each file carries only id,
  file_name, words, removed and checking: no scan state name, no key, no firm, no uploader.
- Non-English and very long names: a Cyrillic, Arabic and Japanese file name with 180 more characters wrapped at 320 px and at 512 px
  (1024 px at 200 % zoom), with no sideways scroll.
- Keyboard focus stayed on another line's upload button across two polls (lines are keyed by id, `:196`). No page errors.
- Words come from one place: `LINK_FILE_WORDS` is used by both the API and the page, and nothing else reads the old words.

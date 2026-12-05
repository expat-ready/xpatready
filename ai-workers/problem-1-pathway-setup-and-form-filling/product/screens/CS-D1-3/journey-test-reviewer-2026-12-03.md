# Journey test: CS-D1 part 3, reviewer role, 3 Dec 2026

Head c2e607632511ec226071baaf0f88c59fb8c14bd3, on my own isolated copy (:4473, `isolated.sh csd1p3rv … PLATFORM_IDENTITY=local`,
stopped after), headless Chrome via `acceptance/lib/launch-options.cjs`, axe WCAG 2.2 A/AA. Sample people and synthetic PDFs only.
The walk script and screenshots are in the reviewer's scratchpad (not committed).

## Journeys
1. **Officer, main path, keyboard (1440 px):** on a Sample case, a checklist line's ⋯ › Upload a file… while signed out →
   sign in on the line → Upload again → the file goes up → the line shows it with "Checking for viruses…".
2. **Partner, main path, phone (Pixel 7):** opens their own link, reads who sees their answers, "Your documents" → Upload a file…
   with Enter → "Uploaded ✓".
3. **Error, held file:** the partner's PDF carries the EICAR test string → quarantined → the link page says it was removed and asks
   for it again; staff read "Removed — infected file"; one re-upload email queued.
4. **Wrong role / privacy:** no session, a session before consent, and the principal's lines through the partner's link
   (the builder's L1, L2, W8 fail; re-run here).
5. **Dropped connection:** not re-walked. The builder's j_64 W7, W8 (23/23 on their copy) cut the network mid-file on both screens.

## What happened
* J1: the menu opened and "Upload a file…" showed the sign-in card on the line, but **focus stayed on ⋯, after the card in the
  page order: 40 Tabs never reached it, one Shift+Tab did. Nothing announced it** (review I-2). Typed sign-in with Enter, then focus
  went back to ⋯. Arrow keys reached Upload and Enter opened the file chooser (keyboard works once signed in). Words seen: "Uploading, 0%",
  "Uploading, 100%", "Uploaded", then "· Checking for viruses…" on the file. Upload took 340 ms. After 25 s and a reload made before the
  scan finished, the words were unchanged: the screen does not refresh by itself (review N-2). The line read Received at once (pre-existing P-1). No console or page errors.
* J2: "Your documents" lists the partner's three lines. Each upload button is 109×44 px. axe found no violations, there was no sideways
  scroll, and focus went back to the button after the upload. "Uploaded ✓" showed twice (file row and status) until a reload (N-2).
* J3: QUARANTINED in about 5 s after the sweep. After a reload: "my-receipt.pdf · Removed: this file could not be kept. Please upload it
  again." and the button "Upload a new file…". The email says to use "Upload a file", which is not on the screen (N-1).
  `msg_outbox`: one row to the partner's address, QUEUED. The builder's suite (17/17) also shows the file answers 410 and the line keeps its state.
* J4: 401 with no session; 403 "Read who sees your answers first (Before you start), then upload your documents."; own lines only
  (keys: id, label, state_words, version, takes_file, members, files).

## Data underneath
One `case_document` per upload with its sha256. `plat_file`: CLEAN for the officer's file, QUARANTINED for the EICAR file. One
`file.quarantined` event and one outbox row keyed by the file. The line state is in the database.

## Break it
Reading as another person through the link: refused (L2). A hostile file: quarantined, never served. Failure injection in MessagePort
was not run live; by code it rolls back the quarantine (review I-1, Important).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2, J3 done on the product's own screens |
| Next step obvious | ½ | Sign-in card out of reach of Tab (I-2); email names a button that isn't there (N-1) |
| Plain words | ½ | Words plain and free of codes; email or button mismatch (N-1) |
| Feedback and state | ½ | Stale "Checking for viruses…" until reload; duplicated "Uploaded ✓" (N-2) |
| Correct data | 1 | One row, sha256, one event, one email row |
| Error recovery | 1 | Removed words and re-upload button on the link page; 410; refusals in words |
| Accessibility and screen sizes | ½ | axe clean, 44 px, no sideways scroll; focus not moved to the inline sign-in (I-2) |
| Speed | 1 | 340 ms upload of a small PDF; the page answers at once |
| Visual quality | 1 | Pixel 7 screenshot: section fits the link page's look |
| Trust and sources | 1 | Email subject marked Sample; no AI involved; the client never sees scanner details |

**8/10, pass (no 0).** To raise it: move focus into the line's sign-in card (I-2); refetch while a file is scanning (N-2); match
the email's words to the button (N-1).

## Could not test
A real screen reader; 200 % zoom; an intended user's unaided walk (D17/D20 stay with the founder); a real email delivery; the
dropped connection on my copy (relied on the builder's W7/W8).

## Round 2 (head 00a0ebdd1bd0f4b620bd2a89b0696814c8a3d012, diff since c2e607632 only)
Own fresh copies :4474 (`csd1r2`) and :4475 (`j64r2`), both stopped after; headless Chrome via `launch-options.cjs`.
* J1 again, keyboard only at 1440: Enter on ⋯ › Upload a file… → focus lands on the card's first field (I-2 fixed). Escape on the menu
  → focus back on ⋯. **Card already showing, ⋯ › Upload a file… again → focus on BODY; the next Tab is "Cases home"** (review I-3).
* J3 again by suite: 19/19; the re-upload email now says "with the upload button next to …" (N-1 fixed). A send that fails (plain
  throw or SQL error) leaves the transaction committing without the email row (my probe; review I-1 fixed).
* Builder journeys j_64: 25/25 on my copy, twice (W6 keyboard Add path unaffected).

| Criterion | R1 | R2 | Evidence |
|---|---|---|---|
| Next step obvious | ½ | 1 | Focus lands in the sign-in; the email names the button the page shows |
| Plain words | ½ | 1 | N-1 fixed |
| Feedback and state | ½ | ½ | Stale "Checking for viruses…" and double "Uploaded ✓" left (N-2) |
| Accessibility and screen sizes | ½ | ½ | Main path fixed; focus lost on Upload chosen again with the card open (I-3) |
| Others (task, data, recovery, speed, visual, trust) | 6 | 6 | Unchanged from round 1 |

**9/10, pass (no 0).** To raise it: fix I-3; refetch while a file is scanning (N-2).

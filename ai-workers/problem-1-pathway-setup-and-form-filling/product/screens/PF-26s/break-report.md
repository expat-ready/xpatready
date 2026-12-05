# PF-26s break report: "More › Export personal data" (R1.34, one person's data export)

Breaker, 5 Dec. Target: commit 4b7c4e663e on `claude/runtime-pf26s`. The isolated copy `pf26sbrk` on :4503 ran with
AI_LIVE=off, PLATFORM_IDENTITY=local and PLATFORM_SAMPLE_SEED=on, and is now stopped. Its web/dist was built at 01:56,
which is the 892fdf72a9 app code that 4b7c4e663e carries. Scope: concept-addendum §2-§4 with §8 overriding.
Client records (§5) are not in scope. While I was testing, the builder pushed 85ea9dc965 (review round 1) to the same
checkout. Below I say which findings that commit touches. Attack scripts are in my scratchpad, not committed. US$0.

## Findings

### M1 (Major): a QUEUED export that passes 30 minutes keeps saying "Preparing export…" for good, and polling stops
* Steps: add a lead as user-R. Seed a `platform_person_export` row for its person, requested by R, state QUEUED,
  `created_at` = now − 29 min 45 s (a lost build, the case §8.9 covers). Open the lead and leave the page open for 50 s.
* Expected (§8.9): once past `createdAt` + 30 min, the line shows "Export failed" + "Try again", and polling stops.
* Actual: polling stops, but the line still reads "Preparing export…". The line read `preparing` at load, at +35 s and
  at +50 s. The list was fetched 4 times by +35 s and 0 times from +35 s to +50 s. The person sees a "preparing" status
  that will never change and has no Try again until they reload. `rules.ts` `lineOf` is correct (R0 passes), but
  `api.ts:36` runs `lineOf(…, Date.now())` only when the component renders. `api.ts:34` turns the interval off once
  `lineOf` says failed. The poll after that brings back the same data, so structural sharing keeps the same `q.data`
  reference and nothing re-renders. No timer, re-render or state change moves the line across the 30-minute boundary.
  The browser check only seeds rows that are already past 31 min (T3), so it misses this. 85ea9dc965 does not change it.
* Fix: not mine to make. A fix needs a re-render at `createdAt + STALE_MS`, or a time tick in the hook.
* Evidence: screenshot `b3-stale.png` (scratchpad), and the counts above.

### m1 (Minor): Cancel while Send is in flight closes the dialog, then it opens again by itself
* Steps: fill Why, click Send, and press Cancel (or Esc) before the POST answers (I held the POST 2.5 s).
* Expected: Cancel closes the dialog, or Cancel is disabled while sending.
* Actual: Cancel is enabled. The dialog closes, then reopens in "sent" when the POST lands, and focus moves into the
  dialog. The export was still requested, which is fine, but the dialog the person closed comes back unasked.
  `export-dialog.tsx:35` (`onSuccess: () => onMode("sent")`) and `:48` (Cancel is not disabled while `send.isPending`).
  85ea9dc965 does not change this.

### m2 (Minor): an old download error stays beside the new state (fixed in 85ea9dc965)
* Steps: a READY row → Download (stubbed 500) → "Could not download…" → More › Export › Send.
* Actual at 4b7c4e663e: the line read "Preparing export… / Could not download the export. Please try again."
  The `export-menu.tsx` `ExportLine` error is never cleared when the state changes. 85ea9dc965 adds
  `useEffect(setError(null), [kind])`. I did not re-run that commit.

### m3 (Minor, from reading the code, not run): a 401 on Download does not end the session
`api.ts:51` calls `fetch` directly, not `staffApi`. An expired session, or one signed in elsewhere, gets a 401, which
maps to "Could not download the export. Please try again." (`rules.ts` `downloadOutcomeOf`). The sign-in card never
shows, unlike every other staff call (`platform/session.ts:100`), so repeated clicks fail with the same sentence.

## What held (each was tried)
* **Who sees "More":**
  * user-R (Owner) and user-T (Case Manager, a sibling who can see R's lead; the API answers T 200) see "More" and the line.
  * user-O (Case Officer, no export key) sees neither, and the API answers O 403 on allowed, list and POST.
  * user-S (sample-solo) gets "Lead not found", and the API answers 404 "No such person in your firm".
* **Another user's or firm's export:**
  * T: read and download of R's export id → 404, and T's list is empty.
  * S: download of R's export → 404. O: download → 403.
  * The export id under another person's path → 404.
* **The token:** no token → 401. `?token=` in the query is ignored (401). Download with R's Bearer header → 200 and the real JSON.
* **Double Send:** a double-click plus Enter, with the POST delayed 1.5 s → 1 POST and 1 row.
  Five concurrent API POSTs → 5 × 201, one id, one row (the API returns the open QUEUED request).
* **Why field:**
  * The API refuses 301 characters, "!!!" and a NUL character, each with its own field message.
  * In the browser, 400+ Arabic characters are cut to 300 by `maxLength`.
  * 300 Arabic characters sent from the browser give "sent" and "Preparing export…".
* **Download answers:**
  * 409 → "Not ready yet". 500 → "Could not download the export. Please try again.".
  * A refused connection → the same sentence.
  * 410 → "This download has expired" + "Request again".
* **Workspace tab:** with the dialog open, Ctrl-click a link and Alt+PageDown to another tab. In the shown tab: no dialog,
  no overlay, and 0 list fetches in 12 s while hidden. On Alt+PageUp the dialog is back in "ask" and polling resumes
  (PF-31, workspace tabs).
* **Keyboard:**
  * Space and Enter open "More". Esc closes the menu, and focus goes back to "More".
  * Opening the item puts focus in Why. Enter submits. Esc in "sent" returns focus to "More".
  * "Request again" opens the dialog, and Esc returns focus to "More".
* **Width and zoom:**
  * 375 px: "More" is inside the screen (x 303-359) and the dialog is 343 px wide.
  * 1024 px: fine. 640×384 (200 % of 1280×768): no sideways scroll.
  * A very long Arabic/Latin name does scroll sideways at 375 and 1024, but it does the same with "More" hidden
    (stubbed 403). The cause is the lead page's existing Person and Owner panels, so it is not this change.
* **Real end to end:** with the gate open (allowed 200), the line went from Preparing to "Download (expires …)" within 60 s.
* **Sign-out and sign-in:** they drop the cached answers. All keys start with "fo", which `setStaffToken` removes.
* No page errors in any run.

## Not tried
* Screen-reader announcement of `role="status"` (no reader in this session).
* An axe run beyond the PR's own T5.
* Reload while Send is in flight: my in-browser POST delay held the request, so the run proves nothing.

Verdict: Changes. Major: M1 (`web/src/modules/front-office/person-export/api.ts:34-36`).

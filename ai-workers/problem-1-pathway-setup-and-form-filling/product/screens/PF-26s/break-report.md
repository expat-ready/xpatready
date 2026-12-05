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

## What held in round 1 (each was tried)
* Who sees "More": R (Owner) and T (Case Manager; the API answers T 200) yes; O (Case Officer, no export key) no, API 403
  on allowed, list and POST; S (sample-solo) gets "Lead not found" and the API 404.
* Other user's or firm's export: T read/download of R's export 404, T's list empty; S 404; O 403; wrong person path 404.
* Token: none → 401; `?token=` ignored (401); R's Bearer header → 200 and the real JSON.
* Double Send: double-click + Enter with the POST held 1.5 s → 1 POST, 1 row; 5 concurrent API POSTs → one export, one row.
* Why: the API refuses 301 characters, "!!!" and NUL, each with its field message; `maxLength` cuts 400 Arabic characters
  to 300, which send fine.
* Download: 409 → "Not ready yet"; 500 and a refused connection → the plain sentence; 410 → expired + "Request again".
* Workspace tab: a dialog open in a hidden tab does not leak; no polling while hidden; it comes back on return (PF-31).
* Keyboard: Space/Enter open "More"; Esc returns focus; Why gets focus; Enter sends; focus back on "More" after closing.
* 375 px, 1024 px, 640×384 (200 % zoom): "More" on screen, dialog fits. A very long name scrolls sideways with "More"
  hidden too (the lead page's existing panels), so not this change. Real flow reached "Download (expires …)" in 60 s.
  Sign-out drops every cached answer ("fo" keys). No page errors.
* Not tried: screen-reader announcement, axe beyond T5, reload mid-Send (my in-browser delay held the request).

Round 1 verdict: Changes. Major: M1 (`web/src/modules/front-office/person-export/api.ts:34-36`).

## Round 2 (last, P-916): aedbf83fcc
Fresh copy on :4503, rebuilt from aedbf83fcc (the dist carries the new words), now stopped. Each check was run in a browser.
* **M1 fixed.** Same seed (QUEUED 29 min 45 s): `preparing` at load, then "Export failed" + "Try again" by +25 s; 0 list
  fetches from +25 s to +40 s. Hidden tab at the limit: 0 fetches while hidden, `failed` on return, no fetches after.
  A newer QUEUED arriving before the old one's limit: still `preparing` at +32 s (the old timer does not flip it).
  Unmount (navigate away before the limit, Back after it): no page error, no console error, `failed` after Back.
* **m1 fixed.** Cancel while Send waits: the dialog stays closed, focus is on "More", the line says Preparing. Esc while
  sending, then reopen and type: the late answer leaves the new Ask and its text alone (`send.reset()` drops it).
* **m3 fixed.** A stubbed 401 on Download ends the session; the sign-in card shows and "More" goes.
* **m4 (Minor, new): a failed Send after the dialog was closed is never shown.** `export-dialog.tsx:39`
  (`if (!shown.current) return`). Steps: Send, Cancel, and the POST answers an error. With a stubbed 503 NOT_STARTED the
  dialog stays closed and the line is empty, so the person is never told the request failed. The real API writes a FAILED
  "(queue)" row for NOT_STARTED (`service.ts` ~174), so the line would show it then. A network error or another 5xx
  leaves no trace.
* **m5 (Minor, new): a 401 on Download always ends with "NOT_SIGNED_IN".** `api.ts:65` drops the server's code, so
  SIGNED_IN_ELSEWHERE shows the plain sign-in card instead of "signed in elsewhere" (`platform/frame.tsx:116`).
  `staffApi` keeps the code (`platform/session.ts:100`).

Verdict: Approve. Blocker: none. Major: none (M1 fixed in `api.ts:37-46`; m4 and m5 are Minor).

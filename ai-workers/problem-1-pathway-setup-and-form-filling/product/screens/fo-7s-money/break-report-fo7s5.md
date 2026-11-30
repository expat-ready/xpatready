# Break report: FO-7s5 (R1.111, Send statement and Money › Exports), round 1

PR #4403 (draft), branch claude/amazing-cerf-d5lb8y, at commit ec24e4195. While I worked, the branch moved on to b2d2c0c8c (review round 1: one test and a date-format change in `exports/contract.ts`). `statements/send-statement.tsx` and `exports/page.tsx` did not change, so every finding below still applies at b2d2c0c.
I ran my own isolated copy, `brk_fo7s5`, on :4444 with AI_LIVE=off and PLATFORM_IDENTITY=local, and seeded it with `check_fo7s5_statements_browser.ts`, which passed 27 of 27. Then I attacked through Playwright (Chromium from `chromiumOptions()`), curl and psql. Export fixtures were written straight into `var/isolated-brk_fo7s5/front-office-files/<firm A>/money-exports/`: an expired one (`request.json` "at" set 8 days back), a failed one (`failed.json` with no `done.json`) and one stuck in Preparing (a request with no job). I stopped the copy at the end. US$0.
Scope is concept-payments.md (j) and the FO-7s5 item. Server routes are FO-7r's: I tested them for walls but did not file findings against them.

## Findings

### M1 (Major): a client with no email address: Send shows no reason at all in the default Everything mode
- **Steps:** add a won person with `email = null` (NoEmail Client). Open /money/parties/person/<id>, click **Send statement…**, keep **Everything** (the default) and click **Send statement**.
- **Expected:** "Nothing was sent" with the API's words: "NoEmail Client has no email address on file: add one first. Nothing was sent."
- **Actual:** the API answers 422 with `fields.to` and nothing is sent (statement.sent audit lines stay at 0 → 0). The panel shows no words at all: the text "no email" is not in the panel and `[data-statement-refusal]` count = 0. The Send button stays live and does the same silent nothing on every click.
  - In **Dates** mode the same words do show, but under the **To date** field, styled as a date error (screenshot `noemail-DATES.png`). That field shares its label "To" with the recipient row below it.
- **Cause:** `statements/send-statement.tsx:94` treats any API `to` field as the date field, and `:129` keeps the general Notice off for `to`. While Everything is chosen the date fields are not on screen (`:118`), so the words go nowhere.
- **Same hole:** FO-7r's "more than 5,000 lines: choose a shorter period" refusal also names `to`. An Everything send for a large client would also fail silently.
- **Breaks:** the brief's "Send must refuse in words" and concept (j) "refusals in the API's words".

### Minor
- **m1. Start export has a weaker double-click guard than Send.** It relies on `start.isPending` (`exports/page.tsx:97`), and each attempt makes a new `crypto.randomUUID()` (`:93`). Five `el.click()` calls in one script task gave 5 export jobs (6 → 11 folders).
  - Real input held: dblclick, triple click, four rapid mouse presses, two clicks one task apart and 8 Enter presses each gave exactly 1 job.
  - Send's `sending` ref held in every case: 1 audit line for 5 clicks in one task, and 1 for 8 Enter presses.
  - Because the id is not kept for a retry, a POST whose answer is lost and then retried makes a second job. Holding one id per form opening, as the money panels do, would close both gaps.
- **m2. A stuck export has no way out.** When an export stays Preparing (fixture `aaaaaaaa-…-000000000003`, no job), the page polls every 2 s indefinitely. It keeps saying "This page updates by itself", and "Start another export" is hidden while Preparing (`exports/page.tsx:84`). The only exit is the Exports menu.
- **m3. A damaged export address quietly shows a blank form.** `?export=` with a junk value (`../../etc`, `<img src=x onerror=…>`, empty, or a cut-short id) shows the blank **New export** form, and the bad value stays in the address (`exports/contract.ts:59` maps it to "no id"). A shortened link from an email reads as "my export is gone" with no words. An unknown well-formed id correctly says "Export not found". No script ran and nothing broke.
- **m4. Send statement shows a date error before anything was typed.** Switching the period to **Dates** at once shows "Choose a from date, a to date or both." in red under From (screenshot `panel-375.png`). Exports waits for a first try (`tried`); Send statement does not (`send-statement.tsx:94`, `:120`).
- **m5. A long client name breaks out of the panel at 375 px and at 200 % zoom.** With an unbroken 300-character name (Zoë Ñandú 李小龙 W…W مرحبا):
  - the panel description "A statement for …" and the heading "What … gets" (`send-statement.tsx:109`, `:132`) run past the panel's right edge and are clipped;
  - the page itself still has no sideways scroll, and the To row wraps correctly.
- **m6. A failed trust check hides Trust ledger without saying so.** The Trust ledger box depends on `trust.isSuccess` (`exports/page.tsx:135`). With trust on, any error other than 404 from the shortfall read (a 500 or a timeout) drops Trust ledger without a word. The API would accept it.
- **m7. Two different fields are both labelled "To".** The period's to date and the recipient row both carry the label "To" in the same panel (`send-statement.tsx:121`, `:126`). M1 shows the cost: the recipient's refusal appears under the date field.

## What held
- **Walls:**
  - Case Officer user-O: Send → 403 `agent/invoice:issue` and POST exports → 403 `agent/billing:export`. In the UI there is no "Send statement…" button, no Exports menu item, and /money/exports (even with a valid `?export=`) says "You do not have access to exports".
  - sample-solo user-S on firm A's party: statement and send → 404 "No such client in your firm", and the UI says "Client not found". On firm A's export: GET 404 and file 404. A path trick (`..%2Frequest.json`) → 404.
- **Periods:**
  - to before from: refused in the UI ("The last day is before the first day." / "The to date is before the from date.") and by the API (422 `to`).
  - Typed 1998/1999 dates: the API's words ("from 2000 to 2999") show under From.
  - 2000-01-01 to 2999-12-31 is accepted and comes back Ready.
  - A duplicate kind → 422 "Name each file once". Sending with no period → 422 `period`.
- **Trust off vs on:**
  - sample-solo (trust off): Exports offers 6 files and no Trust ledger. The page and the statement contain no word "trust". The statement shows separate INVOICES CAD and INVOICES USD blocks. POST TRUST_LEDGER → 422 "There is no trust ledger".
  - Firm A (trust Yes): Trust ledger is offered, and the statement shows Trust blocks per currency.
- **Currencies:** every statement block shows only its own currency and no figure adds currencies together. CSV rows carry their own currency.
- **Export states:**
  - Failed: plain words and no Download.
  - Expired: "This link has expired. Start the export again." (a 410 while the page was open was already covered by the suite).
  - Upper-case id works. A duplicated `&export=` takes the first value.
  - Reload keeps `?export=`. Back after a start returns to the form.
- **Session ending mid-flow:** while the page was polling, signing the same actor in elsewhere replaced the page with "Signed in elsewhere … Sign in again here". No page errors.
- **Keyboard:** the export form goes by Tab, Space and Enter in a sensible order (menu → dates → files → Start export). With nothing ticked it says "Choose at least one file." The panel opens and closes by keyboard (suite).
- **Layout:** at 375 px and 1440 px at 200 % there is no sideways scroll on Exports or the panel (apart from m5).
- **Scope:** no schedule, repeat or monthly control anywhere.

Screenshots: /tmp/claude-0/-home-user-xpatready/fbbcf856-96c3-516c-ba81-0dd05d5cd9b4/scratchpad/{noemail-EVERYTHING,noemail-DATES,panel-375,panel-1440at200,failed,session-end}.png (session scratchpad, not committed).

## Round 2 (diff-only, ec24e4195 → c6bba7e50)
Own copy `brk2_fo7s5` on :4447 (AI_LIVE=off, PLATFORM_IDENTITY=local), seeded by the suite (30/30 pass). Extra fixtures: a no-email client, a 300-character no-email client (Zoë Ñandú 李小龙 W…W مرحبا), and two 5,200-line clients (one with email, one without), written by SQL as `check_fo7r_statement_send.ts` P4 does. Attacks through Playwright with route interception, and psql. Copy stopped at the end. US$0.

### Re-tries
- **M1 (no email): fixed.** Everything → banner "Nothing was sent: NoEmailR2 Sample has no email address on file: add one first. Nothing was sent." Dates (from only) → the same banner, nothing under To date. statement.sent stayed at 0 after three clicks.
- **M1's 5,000-line twin: fixed.** Everything and Dates (from 2000-01-01) both say "This statement has more than 5,000 lines: choose a shorter period." in the banner, and 0 audit lines. Editing a date clears it. Download PDF says the same words.
- **m1: fixed.** Five clicks in one task during a slow 503 → 1 POST; five more after the error → 1 POST, then 1 job; 6 Enter presses → 1 POST, 1 job. A lost answer (server stored, client saw a reset) then a retry sent the **same id** and made 1 job (2 → 3 folders).
- **m2: fixed.** A stuck Preparing export now shows "Start another export", which leads to the form.
- **m3: fixed.** `?export=` empty, `junk`, `<img onerror>`, `../../etc`, a leading space and a cut-short id all show "Export not found" with Start another export. No dialog ran and there were no page errors. An upper-case id still works. Keyboard Enter on the button opens the form, and Back returns to the notice. Case Officer with `?export=junk` still gets "You do not have access".
- **m4: fixed.** Switching to Dates shows no red words. Send is off, and the preview says "Choose the dates to see the statement." Clearing a typed date returns to that state. to < from still says why.
- **m5: partly fixed.** The description and the heading no longer carry the name, and the sent state at 375 px has nothing past the edge. See n1 for the new spot.
- **m6: fixed for trust-on firms.** With a 500 or a 502 HTML answer from GET …/trust/shortfall, the form says "Could not check the firm's trust setting, so the Trust ledger file is not offered. Reload the page to try again." A 404 gives no note. When a later read succeeds, Trust ledger comes back ticked. See n2.
- **m7: fixed.** The labels are "From date", "To date" and "Send to".

### New findings
- **n1 (Minor): a long name breaks out of the M1 banner.** The new refusal banner prints the client's name (`send-statement.tsx:132`, `[data-statement-refusal]` has no `overflow-wrap:anywhere`). With the 300-character name, the W-run runs past the Notice and the panel edge and is clipped, at 375 px and at 1440 px / 200 %. The page has no sideways scroll. Screenshots: `long-375.png`, `long-1440at200.png`.
- **n2 (Minor): the trust note names trust on a firm whose trust is off.** sample-solo (trust off) with a 500 from the shortfall read sees "Could not check the firm's trust setting … Trust ledger" (`exports/page.tsx:116`). The same firm normally sees no word "trust" (checked: false). The rule in round 1's "What held" (no trust word while trust is off) only breaks during an outage. Neutral words would keep it ("Some files could not be offered…").
- **n3 (Minor): a 409 "id already used" leaves the form stuck, in system words.** To set it up, I forwarded the first POST with other files (so the server stored that id) and dropped its answer. Every later Start re-sends the same id (`exports/page.tsx:94`). The result is 5 POSTs and 5 times "The export did not start: This export id is already used for another period or files.", which names an internal id and does not say what to do. Only changing a date or a file gets a fresh id, and then 1 new job. Ordinary use cannot reach this: every field change resets the id, and a same-body repeat gets 202. The one gap is the offered files changing under the form (a trust refetch flipping `trustShows`), which sends a different body without resetting the id. Screenshot `exp-409.png`.

### What held (new code)
- **Changing the period after a failed start** (500 not forwarded): the two retries reused the id, and editing From gave a new id and 1 job.
- **Editing during a request:** typing a new From while a POST was in flight, then letting it fail, sent a new id with the new period. The ref guard was released after each error (onSettled), and Start worked again every time.
- **Layout:** no sideways scroll on Exports (the form and the damaged-address notice) at 375 px, 1024 px and 1440 px / 200 %.
- **Exports period words** still wait for a first try: no words for to < from before Start; after it, "The last day is before the first day." and "Choose the first day of the period."
- **Outside the diff (not a finding):** a 500 with an empty `{}` body shows the refusal text "500" (the shared StaffApiError message).

Screenshots: /tmp/claude-0/-home-user-xpatready/fbbcf856-96c3-516c-ba81-0dd05d5cd9b4/scratchpad/r2/{m1-everything,m1-dates,bulk-everything,bulk-dates,long-375,long-1440at200,long-sent-375,exp-409,trust-unknown}.png (session scratchpad, not committed).

Verdict: Approve
No Major or Blocker remains: M1 is fixed in both period modes and for the 5,000-line refusal. n1–n3 are Minor.

## Round 3 (latest push, 429ff7a77 → c602f6aa2)
Own copy `brk3_fo7s5` on :4449 (AI_LIVE=off, PLATFORM_IDENTITY=local), seeded by the suite (30/30 pass), then Playwright with route interception, psql and a count of stored `request.json` files. Copy stopped at the end. US$0.

### Re-tries
- **Link end (FO-7s5 E3, the "Links expire" line): held.** Real export: expiresAt `2026-12-07T06:41:23.827Z` shows "7 Dec 2026, 06:41 UTC". Rewriting the answer: `…12-06T23:59:59.999Z` → 6 Dec, 23:59; `…12-07T00:00:00Z` → 7 Dec, 00:00; `2026-12-31T23:59Z` → 31 Dec 2026; `2027-01-01T00:00:30+00:00` → 1 Jan 2027, 00:00; `…12-07T01:30+05:30` → 6 Dec, 20:00; `…12-06T20:15-05:00` → 7 Dec, 01:15; `2028-02-29T23:30Z` → 29 Feb 2028. The words were the same with the browser set to Pacific/Kiritimati (+14), America/Los_Angeles, Asia/Kolkata and UTC. The day never moves with the viewer's zone.
- **n2 / BR-1 (no trust word while trust is off): fixed, including the error path.** On sample-solo (trust off) and on sample-firm set back to Unanswered, I made GET …/trust/shortfall fail five ways: 500 problem+json, 502 HTML, network abort, 403, and 200 with a junk body. Every time the page text, aria labels and file choices held no "trust". The note reads "Could not load every file choice. Reload the page to try again." Trust ledger was not offered and there were no page errors. Screenshot `br1-solo-500.png`.
- **n3 (409 "id already used"): fixed.**
  - Faked 409 once, then 5 Enter presses: 2 POSTs with different ids, 1 new job, and the address carries the new id.
  - The real 409: the server holds the id with other files (answer lost), and the retry gets a genuine 409 from the API. The next Start sends a new id, gets 202 and makes 1 job from the form.
  - Two 409s in a row: a new id each time, never the used one.
  - The words are "The export did not start / This export could not start. Start the export again." They name no internal id and say what to do.
- **Non-409 errors keep the id: held.** A 409, then a 500, then a 503 HTML page, then success. The ids were A, B, B, B: one change, after the 409 only. Then 1 job. The words were "Something went wrong." and "Something went wrong on our side. Please try again."
- **n1 (long name in the refusal banner): fixed.** Three no-email clients: a 260-character `ZoëWWW…Ñandú` with no spaces, a mixed `Zoë Ñandú 李小龙 W… مرحبا`, and a 30×李小龙 name with an Arabic family name. At 375 px, 1024 px and 1440 px / 200 % (720 CSS px), the `[data-statement-refusal]` text wraps inside the Notice: its right edge is 18–29 px inside the panel's. Nothing in the panel goes past its edge, and the page has no sideways scroll. Screenshots `wrap-375-{0,1,2}.png`, `wrap-1440at200-0.png`.

### New findings
None in the diff.

### Outside the diff (not findings)
- When expiresAt cannot be read as a date ("not a date", forced by interception), the page shows its error screen ("This page could not be shown"). The old whenWords did the same, and the API always sends ISO.
- After any failed Start, focus falls to `<body>`, because the button is disabled while the request is pending. A keyboard user has to Tab back. This predates the push.
- A dropped connection still says "Please try again." (shared wording).

Screenshots: /tmp/claude-0/-home-user-xpatready/fbbcf856-96c3-516c-ba81-0dd05d5cd9b4/scratchpad/r3/{br1-solo-500,r3-409,bad-date,wrap-375-0,wrap-375-1,wrap-375-2,wrap-1440at200-0}.png (session scratchpad, not committed).

Verdict: Approve
No Major or Blocker: n1, n2 and n3 are fixed, and the link-end words are right in every zone and at every midnight edge tried.

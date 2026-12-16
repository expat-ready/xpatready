# Journey test: R1.52 (connected mailbox), PF-19ms part 1 (email connection screens), reviewer role, 7 Dec 2026

Commit 90b0a7c3f9df93d691cb0116ffc35e9db4ee241c. The code is the same at 227546b34c, which changes records only.
Test copy on screens port :4446 (`isolated.sh pf19msrv`, fresh database each run, AI off, local sign-in, fake mailbox). Never :4400.
The :4471 copy could not be used: it already held 4 mailboxes from another session, and the test refuses a copy that has any.
Sample data only, US$0.

## Journeys (persona · goal · result)
1. **Owner, main path (W1-W4).** "Connect our info@ mailbox, file the stranger's email, then see their next email on the
   prospect."
   Steps: Connections → Connect your email → Gmail → test consent → back with "Connected." → Unmatched shows the email
   "via ••••@firm.example" → Link → search "Client A" → tick "Add this address…" → Link → the next email files itself →
   the prospect's Email section shows both threads.
   Result: **held**, by keyboard only, in `check_pf19ms_browser.ts` runs 1-8.
2. **Alternate: a colleague linked it first.** The Owner opens Link while the Case manager links the same email.
   Result: "Already linked by a colleague." and the row leaves at about 200 ms (probe). The test's own check of this is
   flaky (review Important 1).
3. **Empty.** A Read-only person opens Unmatched with nothing of their own.
   Result: "Nothing to file. Every email has found its record."
4. **Error.** A cancel at the provider gives "Not connected: the sign-in was cancelled." A reason word that is not one of
   the app's own gives the plain "could not be read" line. A bad cursor gives a named 422.
5. **Wrong role.**
   * Read-only person: no Connections entry, the page says the API's words, a firm connect is 403, and Link is greyed with the reason.
   * Billing / Finance: reading a record's email is 403.
   * Another firm's Owner: 404 everywhere, checked by API on :4446.
6. **Own versus all.** With "everyone sees all" off:
   * a prospect the person does not own gives 404 on the read and on Link;
   * a lead the person does not own gives 404 and becomes readable once its owner is deactivated, the same as the lead's own page (by hand on :4446).
7. **Recovery.** A reload after the provider's return does not show the line again, because the query was dropped. Escape on Disconnect keeps the
   mailbox and returns the focus. A Failed card offers Disconnect, then connect again.
8. **Across the screen boundary.** Unmatched → Link → the prospect's page Email section (W4). Reply is PR 2.

## Automated replay
* `tests/check_pf19ms_browser.ts` (42 checks; axe WCAG 2.2 A/AA on each state at 1440 and 1024; keyboard-only W1, W3, W4,
  BR-4; 201 rows with no sideways scroll):
  * run 1 (`JOURNEY_STRICT=1`): 41/42;
  * run 2: 42/42;
  * run 3: 41/42;
  * a copy with extra logging: 5 of 5 at 42/42.
  * The one failure is always the 409 step (review Important 1).
* My own walk at 1440, 1024 and 720 px (200 % zoom) on Connections, Email, Unmatched (501 rows) and a prospect:
  no console or page error, no sideways scroll, every page under 0.9 s to network idle.

## Data underneath
* W1: one firm mailbox, CONNECTED, main, its credential sealed.
* W3: the email filed `fo-prospect` by STAFF; one `msg_address_link` row.
* W4: filed by RULE.
* 409 case: the colleague's link stands, no address learned.
* Disconnect: DISCONNECTED, and the filed email stays on the record (2 rows).
* No address, code or token in api.log.

## Break it (15 minutes)
* **Paging with tied timestamps.** 300 rows sharing one microsecond `created_at` → paging returned 251 of 501.
  Not reachable from the app's own writes today, which are whole milliseconds (review Nit 2). Minor.
* **Another firm's ids** on emails, link and deliver → 404.
* **Extra query or body fields** → named 422.
* **A malformed id** → 404 before the body is read.
* **An Unmatched entry suggesting a lead id that does not exist** → hidden, nothing shown.
* **Two people linking the same email** → one 200 and one 409.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W1-W4 end to end on the product's own screens (the fake provider stands in only for Google) |
| Next step obvious | ½ | Link opens on the suggestions, but search finds only prospects: an OPEN lead that is not suggested cannot be chosen (review Questions) |
| Plain words | 1 | "Nothing to file. Every email has found its record.", "Your role can't file emails — ask a colleague." |
| Feedback and state | 1 | "Connected." status line, toasts, "501 emails to file", "Show more (50 of 501 shown)" |
| Correct data | 1 | Database checked after each journey; the lead and prospect rules match FO-2's reads |
| Error recovery | 1 | 409 handled, cancel and unknown reasons in words, Failed card's way out, Escape safe |
| Accessibility and screen sizes | 1 | axe clean at 1440 and 1024; 720 px with no sideways scroll; keyboard walks; focus returns |
| Speed | 1 | Pages 0.66-0.88 s; the list about 0.1 s for 50 rows with suggestions |
| Visual quality | 1 | Team cards, pills and panel; one primary button per panel (screenshots on :4446) |
| Trust and sources | 1 | "via ••••@…" on each row and thread; the full mailbox address is never shown; no AI |

**9.5 / 10, pass** (8 or more, and no criterion at 0).
To raise "Next step obvious": add leads to the Link search through `GET /front-office/leads`.

## Not tested
A real screen reader. An intended user's unaided walk (D17 first-use intuitiveness and D20 user pain solved stay with the founder). A real Gmail
account. Two browser tabs saving the same mailbox (there is no editable record on these screens apart from Link, which is covered by the 409 case).

## Round 2 (commit 3932dba57389848e8a708026e336d8cfd0455cf2, diff from 90b0a7c3f9 only)
Fresh test copy on :4446 (`isolated.sh pf19msr2`, AI off, local sign-in), new database for each run, stopped afterwards. Never :4400 or :4471.
* **Replay:** `check_pf19ms_browser.ts` gave 45/45 on 3 fresh copies (exit 0 each time). The 409 step (journey 2) now waits for the row to leave, and it passed every time.
* **Journey 7 (recovery), keyboard focus, walked by me with Playwright as the Case officer:**
  * Link panel at 1440 and 400 px: the footer Close, the header X and Escape each return the focus to the row's Link. Opening the panel again and pressing Escape returns it again. This was breaker M1.
  * Disconnect at 1024 px: the dialog opens with the focus on Cancel. Cancel returns the focus to Disconnect. After a confirmed Disconnect the dialog is gone and the focus is on "Connect your email", not on `<body>`. This was breaker M2. No console or page error.
* **Journey 6 (own versus all), lead half, now in the suite:** with "everyone sees all" off, the Case manager gets 404 on the email and on the page for the Owner's lead, and 200 on both for their own lead. An unassigned lead gives 200 on both, the same as the lead's own page.
* **Data:** after Disconnect the mailbox is DISCONNECTED and the filed email stays on the record (suite).

| Criterion | Round 2 | Change |
|---|---|---|
| Accessibility and screen sizes | 1 | My round-1 score missed breaker M1 and M2. Both are fixed now, so the 1 holds on evidence. |
| Next step obvious | ½ | Unchanged. Lead search is still only a question for the Lead in the PR body. |
| The other 8 | 1 each | Unchanged; the diff does not touch them. |

**Round 2: 9.5 / 10, pass.**

## Round 3 (commit 11b8903cad628366544db8c474b0f292902ac2bf, diff from 561edf8851 only, Lead 46)
Fresh test copy on :4446 (`isolated.sh pf19msr3`, AI off, local sign-in), stopped afterwards. Never :4400. The diff touches the small-screen menu (`frame.tsx`), the Email section heading and two fold-out arrows, so I walked only those parts.
* **Journey 1 at phone width (320 and 375 px), as the Owner:** the page heading is on the first screen of every My account page I opened (top 255 px, no page scroll), and the page never scrolls sideways. Tab reaches every menu entry, and each focused entry scrolls into view inside its row. axe shows no violations on the three menus.
* **What got worse:** on Email, Automatic messages, Import and Help & support, the current page's entry starts out of sight in the My account row, and the row shows it scrolls only by a cut-off word at the edge. The place line still says where you are (review.md Round 3, Nits 1 and 2).
* **Fold-outs:** "Connect your email" and each thread now carry the turning arrow. The record page's section is called "Emails", so it is no longer confused with the Email field.

| Criterion | Round 3 | Change |
|---|---|---|
| Accessibility and screen sizes | 1 | The heading is no longer pushed below the fold, and keyboard and axe are clean at 320 and 375 px. Nits 1 and 2 are polish and do not cost the point. |
| Next step obvious | ½ | Unchanged. |
| The other 8 | 1 each | Unchanged. |

**Round 3: 9.5 / 10, pass.**

# Break report: R1.52-F3 (QA-927), Move and Un-file on a filed email

Commit 5a9a1c7488 (branch claude/laughing-goldberg-r0saf2), diff `git diff origin/main...5a9a1c7488`: `web/src/modules/platform/mailbox/refile.tsx`, `thread-panel.tsx` (paths under `prototype/studio/`).
Run on an isolated copy `r152bk` on :4443 (`isolated.sh … --ttl 45 AI_LIVE=off PLATFORM_IDENTITY=local`), stopped after. Live AI off, no model call, US$0.
Set-up as in `tests/check_r152f3_refile_browser.ts`: the firm mailbox connected through the stand-in; leads Client E, Client G, a lead with a 100-character family name and the given names "Zoë 李小龍 محمد", the prospect Client F; six emails delivered from client-e@ and filed to Client E's lead.
For the colleague's-mailbox case the firm mailbox was disconnected, then the Case Officer connected a personal one at My account › Email (the stand-in gives every mailbox the same address, so both cannot be live at once).
Scope: the brief's F3 item only (Move…, Un-file, the stale-screen re-read, the routes it calls).

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|-----|-----------|----------|--------|-------|
| 1 | Major | Code read (the Sample seed has no corporate prospect, so I could not try it on screen): Move → search for a company prospect | The search covers the prospects and open leads the person may see. The server takes any prospect: `matcher.ts:92` labels `subjectCompany`, and `move` checks only `exists` and `visible` | The panel calls `GET /front-office/prospects` with no `type`. The server then defaults to `INDIVIDUAL` (`prospects.ts:212`), so a CORPORATE prospect can never be offered and an email cannot be moved to one from this screen. Unmatched's Link has the same gap (`unmatched-page.tsx:29`, shared query key `for-link`) | `refile.tsx:62`; `api/src/front-office/sales/prospects.ts:212` |
| 2 | Minor | Two people (Owner and Case Manager) open Move on the same email; both pass the re-read; both press Move at the same moment (and twice more by API) | The loser is told, and the list is brought up to date, as on the "colleague moved it" path | The server holds: always 1 move and 1 audit line, and the loser gets a 409. But that path does not refresh the list: the panel says "This email's filing changed meanwhile. Reload and try again.", and after closing, the Emails section still lists "Bank letter", which is now on another record. Only a `Gone` from the re-read calls `onGone()`; a 409 CHANGED from the POST does not | `refile.tsx:85-87` (`x instanceof Gone` only) |
| 3 | Minor | A 500-row cap on the re-read: a record with more than 500 filed emails (`MAX_MESSAGES = 500`, `threads.ts:24`) | The stale-screen check still guards | `stillOn` returns true whenever `shown < total`. On such a record the check is skipped, and the server then moves the email from wherever it is now (the colleague's record). This is stated in the code comment; flagged because it is silent to the user | `refile.tsx:50` |
| 4 | Minor | Un-file → the response is lost after the server applied it (a Playwright route that fetches, then aborts) → press Un-file again | Words that fit what happened | The first attempt says, correctly, "Something went wrong, and we could not tell whether it was done. Reload the page to see where the email is." The retry says "A colleague moved or un-filed this email meanwhile.", but the person did it themselves | `refile.tsx:34` (`gone`), `:153` |
| 5 | Minor | Move → choose → Move with the POST slowed by 2.5 s → press Esc while it is busy | Same as Un-file, which refuses to close while busy (`if (!o && !busy)`) | The Move panel closes at once (`onOpenChange` has no busy guard). The move still completes and a toast appears; nothing is lost, but it is inconsistent with Un-file and gives no sign the action is still running | `refile.tsx:91` |
| 6 | Minor | Open the top thread ("Lease"), Un-file its only message | The other threads stay as they were | "Payslip", which was never opened, is now expanded (`aria-expanded=true`). Thread keys are list positions (`String(threads.size + 1)`, `threads.ts:59`) used as React keys, so a thread's open state passes to whichever thread takes its place after any Move or Un-file. The key scheme is older; F3 is the first thing on this screen that removes a thread | `thread-panel.tsx:64` |
| 7 | Minor | Search "zoe" for "Zoë…"; search "  client   f  " (extra inner spaces) | Found | 0 results each. The match is a plain lower-case substring (no accent folding, inner spaces not collapsed). "Zoë", "李小龍" and "Client F Sample" are found | `refile.tsx:66` |
| 8 | Minor | Code read: the search lists are client-side over at most 500 leads and 500 prospects (`take: 500` in `leads.ts:61` and `prospects.ts:226`), and results are cut to 20 | An older record can be found, or the person is told to narrow the search | A firm with more than 500 open leads cannot find the older ones, and more than 20 hits are cut silently, with no "showing 20, type more" line | `refile.tsx:71` |

No Blocker found.

## What held (tried, passed)
* **Roles.** Read-only (view, no `agent/communication:resolve-unmatched`) sees no Move or Un-file, and the API answers 403 (in the check). Billing/Finance has no email view, so no section. Owner, Admin, Case Manager and Case Officer all hold both keys.
* **Colleague's personal mailbox.** The Owner reads the Case Officer's "Personal note" thread but gets no buttons on it, and the Owner's POST move and unfile on it are both 404 with nothing changed. The Case Officer sees the buttons on their own thread, and can move and un-file it.
* **Record the person may not open.** With "everyone sees all" off, the Case Officer's lead list is empty, and a POST move of an email on the Owner's lead is 404 "No such email." with nothing changed.
* **Stale screen, single actor.** An email moved by someone else after the panel opened is not moved again: the panel says so and the list refreshes (in the check). The 2-way race (UI and API, 3 runs) never moved an email twice: always 1 `mail.refiled` line.
* **Double click.** A double-click on Move gave 1 move and 1 audit line.
* **Keyboard.**
  * Opening Move puts the focus in the search box; Tab goes to the radios, and the arrow keys choose one.
  * Esc closes the panel.
  * Un-file's Cancel takes the focus.
  * After a done action the focus lands on the Emails heading.
* **Long and non-English text.** A 100-character family name and Arabic, Chinese and accented given names wrap in the option, the toast and the panel, with no sideways scroll (panel 559/559).
* **Widths.** At 400 px, 1024 px and 640 px (200 % zoom of 1280), there is no page or panel sideways scroll, and Move stays in view.
* **Errors in words.** A network failure shows "Something went wrong, and we could not tell whether it was done. Reload the page to see where the email is.", never a code.
* The record the email is on is never offered.

## Not tried
Hostile uploads (F3 has none). 100 programs / 400 combinations (not this screen). Firms with more than 500 emails or leads were judged by code only (findings 3, 8).

## Round 2 (head b7dda58893; changes `git diff 5a9a1c7488..b7dda58893`)

Same isolated copy `r152bk` on :4443 (`--ttl 45 AI_LIVE=off PLATFORM_IDENTITY=local`), stopped after; live AI off, US$0. Set-up by `tests/check_r152f3_refile_browser.ts` (18/18 passed on this copy), then a scratch Playwright script: new leads, a Sample prospect and a company prospect (`engage/corporate`), and emails delivered through the stand-in. Where a precise timing was needed, a Playwright route made the colleague's move just before the browser's POST reached the server. The 409 test also used a Playwright `fulfill` that returned the server's own Problem body.
Run note: this working tree is shared. Another session committed 3a73033a17 and 6dab33de77 (tests and docs only) during the run. The first web bundle was built while a mutant (`stale(x)` removed from Move) was on disk, so the copy was restarted, and the rebuilt bundle was checked for `stale` in both catches before the results below were taken.

### Round-1 findings, status
| # | Status | Evidence |
|---|--------|----------|
| 1 (M1) Company prospects in Move | Fixed | "societe generale d'etudes" finds a company prospect with a 100+ character name, labelled "Company prospect · …"; Move files the email there (check M3). At 1024 px and 640 px (200 % zoom) the panel measures 559/559 and the page has no sideways scroll; Move stays visible. Aside: Unmatched's Link is still Individual-only (`unmatched-page.tsx:29`, unchanged). |
| 2 (m1) A 409 refreshes the list | Fixed | A 409 CHANGED from Move's or Un-file's POST: the email leaves the list, and after closing the focus goes to the Emails heading. |
| 3 (m2) The 500-email re-read cap | Follow-up, unchanged | `refile.tsx:58` `\|\| r.shown < r.total`; `threads.ts:24` `MAX_MESSAGES = 500`. |
| 4 (m3) The "gone" words | Fixed | The words now read "This email was moved or un-filed after this page was opened…" (no "colleague"). See N2 for the server-409 path. |
| 5 (m4) The panel closes while busy | Fixed | With the re-read slowed by 1.5 s and the POST by 2.5 s: Esc, an outside click and the header ✕ all leave the panel open, and the footer Close is disabled. Exactly 1 move. |
| 6 (m5) Open state passes to the next thread | Fixed | Un-filing the top thread's only message leaves 0 threads expanded. See N4. |
| 7 (m6) Accent- and space-free search | Partly fixed | "zoe", "ZOË", "  zoe   o ", "jurgen" and a no-break space now match. See N3 for what still fails. |
| 8 (m7, m8) 20-result cut; 500-row lists | m7 fixed, m8 follow-up unchanged | 23 matches → 20 shown plus "Showing the first 20 matches. Type more of the name or number to narrow."; narrowing to 11 hides the line. `take: 500` is still in `leads.ts:61` and `prospects.ts:226`. |

### New findings
| # | Sev | What I did | Expected | Actual | Where |
|---|-----|-----------|----------|--------|-------|
| N1 | Major | Move and Un-file: the colleague's move lands after the page's re-read (`stillOn`) and before its POST reaches the server | A stale save is refused: 409 (STANDARDS §4 [M] optimistic concurrency). The server's own comment says "never a silent overwrite" | Move answers **200**: the email is moved again, from the colleague's record T to the chosen prospect (`mail.refiled` 2 lines: move, move). Un-file the same way: **200**, un-filed from T (2 lines: move, unfile). The POST does not say which record the page saw, and the server moves the email from wherever it is now. So the re-read only narrows the window; it does not close it. Same root as round-1 #3, but at any list size | `refile.tsx:95-96`, `:163-164`; `api/src/platform/messages/mailbox/sync/unmatched.ts:159-176`, `:181-186` |
| N2 | Minor | A 409 CHANGED from either POST | Words that fit a list that has already refreshed, like `REFILE_WORDS.gone` | The panel shows the server's "This email's filing changed meanwhile. **Reload** and try again." while the list behind it is already up to date. A 404 "No such email." gets the server's words in the same way | `refile.tsx:100`, `:168`; `unmatched.ts:67` |
| N3 | Minor | Search "lukasz" for "Łukasz Øster", "oster", "strasse" for "Straße", "anna" for full-width "Ａｎｎａ", and "o'brien" for "O’Brien" | Found (the m6 aim, "plain search words") | 0 results each. NFD and mark-stripping do not fold Ł, Ø or ß, full-width letters (NFKC is not used), or the typographic apostrophe that phone keyboards type. Each one is found when typed exactly | `refile.tsx:45` |
| N4 | Minor | Open the two-message thread "Pair", then Move its first (oldest) message | The thread the person was working in stays as it was | The key is the first message's id, so the remaining "Re: Pair" thread remounts **collapsed**. Another open thread stayed open (fine) | `thread-panel.tsx:66` |
| N5 | Minor | Move with a target the server answers 404 RECORD_NOT_FOUND (gone or no longer visible). The 404 body was taken from the real server and returned with `fulfill` | The email is still here, so the focus goes back to Move, and the vanished target is dropped from the results | `stale()` treats every 404 as "the email left": `left()` sets `gone`, the focus goes to the heading although the Move button is still there, and the target is still offered (search lists are cached 60 s and not refreshed) | `refile.tsx:49`, `:70-75` |
| N6 | Minor | Type a search that gives more than 20 matches, using a screen reader | The "first 20" line is announced | The line is not in a live region. Only "Searching…" has `role=status`, so the cut is visual only | `refile.tsx:124` |
| N7 | Minor | A lead created by someone else within 60 s of the panel's lists loading, then searched in the same session | Found, or the person is told the list may be out of date | "No records match" until `staleTime: 60_000` ends. The 60 s cache predates this round; it now also covers the company list | `refile.tsx:70-75` |

No Blocker found.

### What held (round 2)
* Company prospects: offered and moved to; an individual and a company prospect never appear twice; the record the email is on is not offered (check M2).
* After a 409 on either action the list refreshes and the focus goes to the heading. A Gone found by the re-read still changes nothing (checks M2 and U3).
* While busy: Esc, an outside click and ✕ are ignored, and the footer Close is disabled. One move, one audit line.
* Search: inner and outer spaces collapse (including a no-break space); Hindi "मोहन" and the accented and Arabic names are still found when typed as written; ZOË and zoe match Zoë.
* Widths 1024 px and 640 px (200 % zoom) with a long company name: no sideways scroll; Move stays in view.

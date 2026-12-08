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

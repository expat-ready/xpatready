# PF-11s break report — Security & your data › Export, the index, and the hold page's "Download your data"

5 Dec 2026 · a breaker (did not build the page) · commit 84f194f0d47ae06e1e3ec4921101c7839430c940 · isolated copy
`pf11s_brk` on :4479 (AI_LIVE=off, PLATFORM_IDENTITY=local), stopped after · US$0. Sample firm: Owner user-R, Case
Officer user-O, plus an Admin, a Billing / Finance and a second Owner (long non-English name) added by SQL. Probes were
Playwright scripts (scratchpad, not committed); the screenshots named below are in the session scratchpad only.
Scope: concept "Choices" C1–C6, "States" and EX1–EX4.

## Major

1. **The "By" column is one or two letters wide at 1024 and at 1440 px.** What I did: opened Export as the Owner and as a
   second Owner and looked at the table. Expected: "You" or a name on one line (concept States: the column hides only
   below 640 px). Actual: the cell is 38.8 px wide at both 1024 and 1440 (measured), so "You" reads Y/o/u down the page and
   "Representative (Sample)" takes about 20 lines, which makes each row very tall. The cause is `w-full` on the Details
   header together with `[overflow-wrap:anywhere]` on the By cell (`web/src/modules/platform/saas/export/export-page.tsx:21`,
   `:27`). EX4 passes because axe and the sideways-scroll test cannot see this. Screenshots: owner-1440.png, own2-1024.png.
2. **A lost answer on Request: the page says something false, then the next request silently does nothing (C5).** What I
   did: the server created the row and the browser connection was then reset (Playwright `route.fetch()` then `abort`).
   Expected: no claim about whether anything was requested, and the retry is the same request. Actual: the note says
   "We couldn't request the download. **Nothing was requested.** Try again." (`contract.ts` `requestError`), while the new
   row appears Queued in the history below it. `op.current` is kept (`export-page.tsx:84`) and is only cleared by a later
   server answer. I waited for that row to turn Ready, then pressed "Request a download" again. The server answered **200**
   (the old row; 0 rows created) and the status region said "We're making your download…" and kept saying it, because the
   old row is already in `seen` (`:62-66`, `:82`). The Owner thinks a new copy is being made, and none is. The operationId
   should be dropped once the list shows that row, or the 200 answer should be read (`repeated` / the row's state).

## Minor

3. **Focus falls to the page body while a download runs.** Pressing Download by keyboard disables the button: `Button`'s
   `busy` sets `disabled` (`components/ui/controls.tsx:37`), even though `aria-disabled` is passed (`export-page.tsx:31`).
   Measured: `disabled=true`, activeElement BODY. The challenge answer m5 ("never `disabled`") is not true in practice.
   Focus comes back only when the success note appears.
4. **If the session changes during a download, focus stays on the body and the page says nothing.** No file was saved,
   which is correct (C6 held). But the person gets no note and loses their place (`export-page.tsx:102`).
5. **On hold, an Admin's Export page has no deletion line.** C4 says the line is read "when the person holds
   `agent/subscription:pay`", and an Admin holds that key (checked in `platform_role_permission`). The code also requires
   `:request` (`export-page.tsx:72`), so the Admin sees the date on Plan and billing but not on Export. This departs from
   C4 without saying so.
6. **A Billing / Finance person on a held firm gets no panel at all.** Plan and billing shows only "Plan details are for the
   firm's Owner and Admin", because `GET /api/platform/billing` answers 403 for that role. C4 says "Others: the owner-only
   sentence". This role can open the page but is never told the data will be deleted.
7. **The index contradicts itself for people with no access.** The page intro "Download a copy of your firm's data and see
   who changed what." sits directly above "Only the firm's Owner and Admins can see…" (Case Officer, Billing / Finance at
   `/platform/your-data`; `export-page.tsx:172`).
8. **Known, recorded in the PR: the deletion date is drawn in the browser's time zone.** A hold event at 04:30 UTC shows
   "29 Jan 2027" in a Toronto browser and "30 Jan 2027" in a London browser, on both the panel and Export. The challenge
   (item 10) and the PR body defer this to PF-5s. It is listed here only so the open point stays visible.

## What held
* Roles in the API, checked directly (PF-11 part 1). Admin: POST 403, list 200, download of the Owner's row 403. Billing /
  Finance and Case Officer: 403 on all three. Second Owner: may request (201) and gets 404 on the first Owner's row. An
  Owner of the other firm gets 404 on that row. A bad operationId gets 422; no token gets 401.
* Concurrency: 5 POSTs at once with one operationId gave 201 + 4×200 and one row. Three fast Enter presses and a
  double-click each created exactly one row. The button stays off while the person's own row is Queued, and also after a
  reload mid-queue; the status region then says Queued again.
* The status region: focus moves there after Request, it says Queued once, and it changes to "Your download is ready.
  Press Download to save it." when the row turns Ready. A Ready row in tab 1 that was downloaded in tab 2 still downloads,
  and tab 1 then reads Downloaded. A Ready row expired by SQL, then pressed: the server's 410 words appear and take focus,
  and the row turns Expired. A Failed row reads "Not made: too large for one download. Request a new download."
* The menu entry: Owner, second Owner and Admin see "Security & your data" (no separate Activity log entry). Case Officer
  and Billing / Finance do not, and by address they see only the no-access words. The index lists Export and Activity log;
  the Activity log crumbs read My account › Security & your data › Activity log.
* On hold: the Owner's panel shows the date from `hold.deletionDate` plus the agreed line. Its link, opened by keyboard,
  reaches Export, which repeats the same line, and the list loads while on hold. The Admin sees the date and the owner-only
  sentence, with no link. The panel names no legal duty, regulator or number of years.
* axe (WCAG 2.2 A/AA): clean with no sideways scroll at 1024 and 1440 for Owner, Admin, Case Officer, Billing / Finance and
  the second Owner on Export, and on the index and the held Plan and billing page. Also clean at 1024 px at 200 % zoom
  (512 px wide). No keyboard trap found. No page errors.
* Not tested: "set to cancel" with no hold. `cancelAtPeriodEnd` comes from the billing stand-in's live subscription, and I
  could not set it on this copy without changing code. Only the pure `panelLine(null)` covers that case.

Verdict: Changes 84f194f0d47ae06e1e3ec4921101c7839430c940

## Round 2
5 Dec 2026 · faeab1460b (diff since 84f194f0d4) · fresh `pf11s_brk` on :4479, stopped after · US$0 · scratchpad probes.
**Held (re-tried).** M1: "You", "Representative (Sample)" and a 33-character email-style name each sit on one line at
1024 and 1440. M2: a lost answer makes no claim; the row shows; once it is Ready, the next press is 201 (a new row), said
as Queued. m3: double click and 15 Enter presses on a slowed Download gave 1 fetch, 1 file and 1 audit line; focus stays on
the button (`aria-disabled`, never `disabled`); a forced click on another row's Download while busy is ignored. m4: the
note says no file was saved and takes focus; Sign out mid-download saves nothing. m5 and m7: fixed as stated.
m6 and m8 are deferred in the PR body, so I did not re-test them. No page errors.

### Minor
9. **A repeat answer is not announced if its words match the words already shown.** What I did: lost the answer while the
   list also failed, waited until the row was Ready, then pressed again. Actual: 200, no row made (correct), but the region
   already read "Your download is ready…". `setStatus("")` and the timed value were batched into no change, so focus
   stays on BODY, and the region tells the person to press Download while no list is shown
   (`export-page.tsx:85`, `:71`). This needs a lost POST and a failed list together.
10. **The lost-answer note says "pressing again asks only once"** (`contract.ts` `requestUnknown`). That stops being true
    once the list shows the row and `op.current` is dropped (`export-page.tsx:63`): a later press makes a second download.
    The behaviour is fine; the words should match it.
11. **The fix sets a minimum width on the table.** `min-w-[14rem]` on Details and `break-word` on By
    (`export-page.tsx:27`, `:29`) cause this. At 200 % zoom (512 px), with only "You" rows, the table region scrolls 64 px
    and Download ends at 547/512 px. Round 1 measured no scroll there. At 1024 px, a 50-character name with no spaces or
    hyphens widens By to 386 px, and every Download button sits past the edge (1149/1024 px; r2-o2-1024-1.png). The page
    itself does not scroll, and Tab scrolls the button into view. EX4's new check reads only each name's first word.

Verdict: Approve faeab1460bba49a46ef2f22a8095acb1d4e17680

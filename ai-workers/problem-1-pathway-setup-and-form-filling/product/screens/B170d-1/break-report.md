# B170d-1 "View form": break report

Branch `claude/screens-view-form-pages` @ f26d762f1d (draft PR #6000). Isolated copy http://localhost:4471 (database
xr_studio_screens_view), 8 Dec 2026. Live AI off, US$0, no priced button pressed. Nothing in app code was changed.
Scope: BACKLOG.md row B170d-1 (line 1412). This folder has no concept.md, challenge.md or build-notes.md, so the row's
"Done when" (pages shown read-only; an engine-refused form says why, never blank; switch off gives today's page) is the bar.
Cases made for this run: `c7d9821b-8e78-451b-a4ba-07253c4295c2`, `4da7ee12-223f-4dc1-8ca9-471bd77c8dd7` (BREAK-B170d1-*).
Screenshots are in the session scratchpad (`/tmp/claude-0/s/504950123331/scratchpad/`, `shots/` and `v_*.png`), not committed.

## Findings

**1. Blocker: IMM 5645 and IRM 0002 show as an almost blank "Page 1 of 1" with an engine debug label, and no warning.**
Steps: as `user-O`, `GET /api/runtime/form-copies/b0fbe956-fcd9-49c6-bfcc-760a0485bcc3/view?page=1` (IMM 5645, case
c63198c6…) and `…/ede2212e-3532-47a8-b98b-fe482da39bfa/view?page=1` (IRM 0002, SAMPLE-VV-FAMILY-1).
Expected: the form's pages with the copy's answers, or `not_available` with the reason (the row's "never blank").
Actual: `{status:"page", page:1, pages:1}`. The drawn page has the IRCC header, the form title and footer, the text
`layout="lr-tb"` in grey Courier (the engine's placeholder `<g class="ph">`, height 0) and nothing else: none of the
form's boxes or answers (3 `.f` fields, 1 `.ph`). In the app it shows as "Copy of … · Page 1 of 1" with no Previous/Next and
no warning. A person reads it as "this copy is empty". The engine did not lay out the body (`lr-tb` layout not supported)
but did not refuse the form, and `pageOf` / `run-engine.mjs` pass on any page with a non-empty `html`
(`engine/xfa/index.ts:209`, `engine/xfa/run-engine.mjs:300-305`). Nothing checks for a placeholder.
Screenshots: `v_b0fbe956-fcd9-49c6-bfcc-760a0485bcc3.png`, `v_ede2212e-3532-47a8-b98b-fe482da39bfa.png`.

**2. Major: unlimited engine processes per request. One person can use up the server's memory.**
Steps: as `user-O`, send 24 `GET …/form-copies/362192b6-…/view?page=1` requests at once and watch `pgrep -f run-engine.mjs`.
Expected: a cap or queue (for example a few engine runs at a time, the rest wait or get a 429/503 that says why).
Actual: 24 child processes and 24 `/tmp/xr-view-*` folders at once. The children's memory rose to 7.0 GB within 13 s
(about 300 MB each; the machine has 16 GB). Every answer took 18.4 s, close to the 20 s time limit. With 10 at once,
each took 7 s instead of 1.7 s. At about 50 at once the memory runs out; I did not go that far because the copy is shared.
A client that disconnects does not stop its child: after 6 requests aborted at 0.3 s, 6 children were still running.
They ended only when their own work finished (`api/src/form-view.ts:43-53`, `engine/xfa/index.ts:175-193`: no abort
signal, no concurrency limit). Any case officer or representative of the firm can do this with a short script.

**3. Major: the keyboard focus is lost after Next and Previous.**
Steps: at 1440 px, open "View form" on IMM 5257 (case 58f648a1…) with Enter, Tab to Next, press Enter.
Expected: the focus stays on Next (or moves to the heading) so the person can keep paging.
Actual: Next becomes `disabled` while the page loads (`disabled={… || q.isFetching}`, `web/src/runtime/form-view.tsx:100-101`),
so the browser moves the focus to `<body>`. This happened on all 4 Next presses (page 2 to 5), both right after the press
and after the page arrived. A keyboard or screen-reader user has to Tab back from the top of the page every time. The same
happens with Previous, and on the last page, where Next stays disabled.

**4. Minor: the read-only view shows the form's own "Validate" and "Clear Form" buttons (IMM 5257 page 1) and "Save / Reset
Form / Print Form" (IMM 5645, IRM 0002) as solid buttons.** They do nothing in the frame, but they look like live controls
on a page labelled read-only. Screenshot `shots/1024-1-1-open.png`.

**5. Minor: the reason for a refused form is in engine words and says the same thing twice.** IMM 5476: "Our form engine cannot
open it: the engine cannot read this form yet: Unsupported XFA feature: picture text pattern has an unsupported symbol "A"
in "A9A 9A9" at IMM_5476.Page1.SectionB.question7.postalcode.#format.#picture. Download the copy…". The words are not
plain (XFA, SOM path), and "cannot open/read" appears twice (`form-view.tsx:108` wraps `index.ts:144`). It is never blank,
which meets the row's bar.

**6. Minor: each page costs a full engine run.** Every page, even with no other load, takes 1.6-2.0 s and starts a new
process that reads, scripts and lays out the whole form again. Page 1 of IMM 5257 is a 1.65 MB JSON answer. Pages are kept
on the screen (staleTime Infinity), but each person who opens the view pays again.

## What held
- Access: `user-R` (representative) and `user-O` (case officer) read the copy. The client `user-P` got 403 "Only the case officer
  can do this.", the same as Download. The other firm's `user-S`, client B `user-Q` and the configuration roles A/B/C got
  404 "No such copy.". With no or an unknown `x-actor`: 401. An unknown id, a non-UUID or `%00`: 404.
- Copy states: QUEUED gives 404 "This copy has no file.". A copy whose validated file is kept elsewhere (7768ce32…) gives
  409 with the words, and the panel shows them ("The form could not be shown"), never blank. The button is offered only
  for GENERATED copies with a file.
- Page values: 0, -1, 1.5, 1e3, 01, abc, an empty value, " 1", 1000, repeated `page`, `page[a]`, an extra field, and a
  100 000-digit value all get a 400 that says why (431 for the oversized header line). 999 gives `no_page` "This copy has 5 pages".
- No child processes or `xr-view-*` folders were left after every test (counted 0 each time). The API stayed up.
- Frame: `sandbox=""` and `srcdoc`, CSP `default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:`.
  No `<script>`, `<a>`, `<form>`, `<nav>`, `<base>`, meta refresh or `on*=`. No dialog, no title change, no request to
  another host. The answers are escaped: `St. A & "B" 'C'` and `O'Brien-Zoë` are drawn as text. HTML in a name, city
  or passport number is refused when typed ("Use English or French letters…", "…only these signs"), so it never reaches a copy.
- Keyboard: opening moves the focus to the panel heading. Close (Enter) returns it to the "View form" button. Tab order:
  heading, Previous, Next, Close. Nine fast View/Close toggles ended with one panel, in the right state.
- Widths: 1440, 1024 and 720 px (200 % zoom) have no sideways scroll on the page (scrollWidth equals the width). At 720 px
  the 816 px form page scrolls inside its frame only. The panel for an earlier copy (compact line) is full width (1220 px).
- A reload while a page is drawing comes back with the panel closed, not stuck. IMM 5476 in the app gives the warn notice
  with the reason.

Verdict: not ready to merge. Finding 1 (a blank-looking form with no warning) breaks the row's "never blank"; findings 2 and 3 need fixing first.

## Round 2 (head 7c9169eb4b, same copy :4471, 8 Dec 2026; US$0, no priced button, nothing changed in app code)
**Held.** B1: the IMM 5645 and IRM 0002 copies answer `not_available` NOT_DRAWN in the API and the panel. The engine run on all 23 official forms in `official-sources/ircc/forms/`: only IMM 5257 and IMM 1295 draw (0 placeholders; their `issues` are only overflow, line-height and justify notes), every other form is refused, so no form is shown partly drawn.
M2: 12 at once gave 8 pages and 4 × 503 in words; at most 2 engine processes and 2 `xr-view-*` folders (sampled every 50 ms); 8 aborted at 0.6 s stopped their processes at once and the next page drew in 1.6 s; 403/404/400 lookups take no slot; each burst after aborts and 4xx still gave 8 of 8 pages; 0 processes and 0 folders left.
M3: focus stays on Next and Previous through pages 1→5→1; at the ends `aria-disabled` and "this is the first/last page", and Enter or Space does nothing. Minor 4 (buttons washed out) and minor 5 ("Why, in the engine's own words:", said once) held.
Scroll box: Tab after Close reaches it, the focus ring shows, the arrow keys and Page Down scroll it at 1440, 1024 and 720 px (200 %), ArrowRight scrolls sideways at 720 px, and the page itself never scrolls sideways.

**R2-1. Major: a busy or refused page while paging drops the focus to `<body>` and removes Previous/Next, and "Try again" offers no way to try again.** Steps: open View form on IMM 5257 (case 3bb9964a…), go to page 2, fill the line (8 requests from another person), Tab to Next, press Enter. Expected: the shown page stays, with the busy words, Previous/Next (or "Try again") and the focus kept. Actual: only "The form could not be shown · View form is busy … Try again in a moment.", no Previous or Next, the focus on BODY; Enter does nothing; when the line clears the error stays. Only Close and View form again works, back at page 1 (`web/src/runtime/form-view.tsx:46,59,67`: `pages` is null on an error or `not_available`, so the buttons go). A later page that answers TIME_LIMIT does the same. The 503 is the new limit's normal answer, so the round-1 M3 focus loss comes back on this path.

**R2-2. Minor: a request that goes away during the copy lookup is not noticed: it still takes a slot and draws for nobody.** Steps: 8 requests to `…/87e0ef3b…/view?page=1`, cut by the client at 0.1 s (the lookup takes about 0.3 s). Actual: 0.5 s later 2 engine processes ran and the line held the rest; for about 8 s another person (`user-R`) got 503 "View form is busy". The `close` listener is added after `await this.f.file(…)` (`api/src/form-view.ts:68-70`), so a close before then is missed. A script that sends 8 and hangs up at once keeps View form busy for every firm without holding a connection.

**R2-3. Minor: Close (or leaving the case) mid-draw does not cancel the page.** The screen's query passes no abort signal (`web/src/lib/api.ts:65`), so the engine run finishes for a closed panel (seen: `200 page=3` after Close) and holds a slot for about 2 s. Only a reload or a closed tab reaches the new server-side abort.

**R2-4. Minor: a slot is lost if the temp folder cannot be made.** `mkdtempSync` (`api/src/form-view.ts:73`) is outside `try … finally { free() }`, so a throw there (full or read-only `/tmp`) never frees the slot; after 2 such errors View form stays busy until a restart. Found by reading the code, not reproduced (that needs the disk changed).

**R2-5. Minor: the next page opens at the last page's scroll position.** Scroll the box to 380 px on page 1 and press Next: page 2 shows from 380 px (its middle), not from its top, because the box is kept between pages.

Verdict: not ready to merge. Blocker 1 is fixed and Major 2's limit holds, but R2-1 brings back the lost focus, and a dead end, on the limit's own busy answer.

## Round 3 (head d6a1af3882, same copy :4471, 8 Dec 2026; US$0, no priced button, nothing changed in app code)
Method: real bursts on IMM 5257 copy 362192b6… (case 58f648a1…, 5 pages; up to 12 requests at once, engine processes of the API counted every 50 ms), plus Playwright with intercepted answers (a 503 or a TIME_LIMIT answer on a chosen page) so the client paths are hit without loading the shared copy. Scripts: session scratchpad `r3/`.

**Held.** R2-1: a busy Next keeps page 1, "Page 1 of 5" and the bar, shows "Page 2 could not be drawn … Try again" (`role=alert`), focus stays on Next; Next again asks again and draws page 2. Same at the last page (page 4 shown, page 5 busy: Next still says "page 5 of 5", then draws 5 and turns "this is the last page"). Close in the failed state returns focus to "View form"; reopening shows page 1 from the cache, no failure left over. Six fast Enters or clicks on Next move one page each and send one request each.
R2-2: 8 requests cut at 0.1 s (during the copy lookup) started 0 engine processes; another person then drew a page in 2.5 s. R2-3: Close while page 1 or page 2 draws, and leaving the case mid-draw, abort the request (`net::ERR_ABORTED`) and the engine process is gone within 250 ms; reopening and Next draw page 2 normally. R2-4: the folder is made inside `withViewSlot`; a pure run of `form-view-slots.ts` (20 at once, every third work throwing, 2 aborted while waiting, 1 aborted while drawing, a pre-aborted signal, an abort in the same tick the slot is handed over, a synchronous throw) never had more than 2 running, answered the rest "busy", and ended `{running:0, waiting:0}`. R2-5: page 2 and page 5 open at scrollTop 0 after the box was scrolled to 380 px; a failed page keeps the shown page's scroll.
Server: 12 at once → 8 pages, 4 × 503 in words; at most 2 engine processes and 2 `xr-view-*` folders; 8 aborted at 0.6 s (2 drawing, 6 waiting) left 0 processes at once and the next page drew in 2.4 s; 403/404 lookups take no slot and a following 8 drew 8 of 8; 0 processes and 0 folders after every burst.
Barcode rule (`pageOf`, pure): `notDrawn` absent, `[]`, `["barcode"]`, `["barcode","barcode"]` draw; `["Barcode"]`, `["barcode "]`, `[""]`, `["barcode", 'layout="lr-tb"']` refuse NOT_DRAWN; a non-list or non-text list is BAD_ANSWER. Only the engine's exact barcode reason passes.
Keyboard at 1024 and 1440 px: heading → Previous → Next → Close; after a busy Next the order is Next → Close → Try again → scroll box; no sideways scroll on the page.

**R3-1. Major: "Try again" drops the keyboard focus to `<body>`, both after a failed Next and when the first page failed.** Steps: open View form on IMM 5257 (case 58f648a1…), Next while busy (503), Tab to "Try again", press Enter. Expected: the focus stays on Try again (or moves to Next or the heading) while the page is asked again and after it arrives or fails again. Actual: the notice and its button are removed while the request runs (`failed` needs `!loading`, `web/src/runtime/form-view.tsx:64`), so the focus goes to BODY. It stays there when the retry fails again (the notice comes back without focus) and when page 2 is drawn. The same happens on the first page: open View form while busy (503) → "The form could not be shown … Try again" → Enter → BODY during the retry and after page 1 is drawn. React Query puts an errored query with no data back to `pending` when it refetches, so `q.isLoading` swaps the error for the skeleton (`form-view.tsx:91-92`). This is the round-1 M3 focus loss again, now on the retry this round added. The builder's browser test presses Try again by keyboard but does not check the focus afterwards.

**R3-2. Major: a timed-out first page reads as "Our form engine cannot open this form yet", has no Try again, and stays until a reload.** Steps: page 1 answers `not_available` TIME_LIMIT ("the engine took longer than 20 s … and was stopped", which a loaded server gives). Actual: "This form cannot be shown here · Our form engine cannot open this form yet, so it is not drawn here. Download the copy to read it in Adobe." with only Close. Close and View form again sends no request and shows the same (the answer is cached as data with `staleTime: Infinity`, `form-view.tsx:53`). A temporary overload is shown as a permanent "this form is not supported", with no way to retry except reloading the browser page. The `not_available` branch (`form-view.tsx:93-96`) treats TIME_LIMIT, NO_PROCESS, NO_ANSWER and ABORTED like the engine refusing the form. Expected: those codes say "could not be drawn just now" with Try again, and are not cached.

**R3-3. Minor: a timed-out later page is not asked again when the person comes back to it.** Steps: page 2 shown, page 3 answers TIME_LIMIT (failure notice, correct), Previous to 1, Next to 2, Next to 3. Expected (PR body: "Next or Previous to that page asks again"): a new request. Actual: no request (requests stayed `1,2,3`); the cached TIME_LIMIT failure shows at once. Try again still works, so it is not a dead end. A 503 is not affected: React Query does not cache errors as data.

**R3-4. Minor: the limit is one line for the whole server.** One person's script that keeps 8 requests going (each about 2–3.5 s) leaves every other firm's case officers with "View form is busy". There is no share per person or per firm. Under the shared copy's load, the 6th waiting request in a burst took 12–14 s while showing only "Drawing page N…".

Verdict: not ready to merge. The round-2 items hold and the slots are sound, but R3-1 (focus lost on Try again) and R3-2 (a time-out shown as a permanent refusal with no retry) are still on the failed-page path.

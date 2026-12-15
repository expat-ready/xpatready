# CP1-PORTAL-PAY: break report (PR #7188, commit 2ef1d0c343)

Breaker run, money and permissions focus. Isolated copy on http://localhost:4435, database `xr_studio_runtime_pay` (never :4400).
Setup: CP1-STILLNEEDED's Sample family (`tests/runtime/cp1-family.ts`), invoices issued through FO-7b's routes, each draft given
its case by SQL (as `tests/check_cp1_portal_pay.ts`). For the card session: an ACTIVE `money_payment_account` row written by SQL
on the fake card rail (`anyAccount`). Scope: the backlog row's "Build" (the client-scoped issue, the client invoice read, payment
to-dos, the Home Pay button). The pay page itself is CP1-MONEY-DOOR's and is not judged here.

**Verdict: not ready. 1 Major, 5 Minor. No Blocker. Permissions held everywhere I pushed.**

## Findings

### M1 (Major): two live links on one invoice hand out an already-expired card page for up to 10 minutes
- Cause: `session()` puts the link's own token in `successUrl`/`cancelUrl`, and so in the idempotency key (`api/src/client-money/card/pay.ts:236-240`).
  It then expires every other open page of the invoice (`:245`). Before this PR an invoice had one live token, so a repeat key
  always meant the same live page. With the portal token beside the emailed one (`open()`, `:171-172`), the two links' pages
  expire each other. A repeat click inside the same 10-minute slot then gets back its earlier page, which is already expired.
- Repro (invoice INV-0028, IPART): staff `POST …/invoices/:id/pay-link` → TE; portal `POST /api/portal/todos/:id/pay` → TP.
  1. `POST /api/public/pay/TE/session` → page E: live (200).
  2. `POST …/TP/session` → page P: live. Page E: 404 (expired).
  3. `POST …/TE/session` again → the **same URL as E** (expired, 404). Page P is now expired too (404).
  4. `POST …/TP/session` → the same URL as P, expired (404).
  Result: **no live card page from either link** until the slot rolls over (≤10 min). Only a fresh portal issue (a new token) gives a live page.
  After it, the emailed link's Pay is dead again (`fresh portal issue then session: 200; E again: 404`).
- Expected: each Pay click on a working link opens a page that takes a card ("one page at most takes a card", but always one).
- Actual: the client who tried the emailed link, then the portal, then the email again, is sent to Stripe's expired-session page.
  The same applies between a portal token and an FO-6j (signing-link) pay token, which is stored in the same `pay_link_token_hash`.
- Fake-rail reproduction. Stripe returns the stored response for a repeated idempotency key, so the session is the same (now expired) one.

### m1 (Minor): a pay link issued from the portal outlives the account and staff cannot end it
- Issue TP, then `POST /api/platform/clients/:personId/portal/suspend` → the portal door is 401, but `GET /api/public/pay/TP` is still 200.
  It also still makes a card session. The same holds after the case is withdrawn (door 404, link 200, session made) and after the portal is switched off (door 404, link 200).
- Staff `makeLink` replaces only `pay_link_token_hash` (after a staff replace: old email 404, new email 200, **portal 200**).
  `makeLink`'s own contract says "A new link replaces the old one (the old one stops working)". Staff now have no action that ends every
  live link on an invoice. AG10-D4 covers the *emailed* link staying alive with the portal off. It says nothing about a paused account's link.
- `pay.ts:154` (only the portal issue ever writes the column; nothing clears it but payment/settlement via `notPayable`).

### m2 (Minor): the pay door has no rate limit; every click is one audit line
- 40 sequential `POST /api/portal/todos/:id/pay` in 3.8 s: all 200, 40 `invoice.portal_pay_link_made` lines on the invoice
  (each rotates the token). One signed-in client (or a script holding their session) can flood the invoice's history.
  `api/src/portal-todos.ts:104`.

### m3 (Minor): after a failed Pay, focus is lost
- Route the POST to 404/500/abort, then click "Pay Invoice INV-0028". The alert shows and the button comes back enabled, but
  `document.activeElement` is `BODY`. The button was disabled while busy, which dropped its focus. A keyboard user starts again
  from the top. `web/src/modules/portal/home-page.tsx:352` (`disabled={state === "busy"}`).

### m4 (Minor): one failure message for every cause
- A network drop, a 500 and a 404 all say "It may be paid already. Refresh your to-dos and try again."
  (`home-page.tsx:329,348`). The to-do list is not refetched on a 404, so the paid invoice's row stays until a manual reload.

### m5 (Minor): the Pay button is 36 px tall at 375 px
- At 375 px the row's primary action measures 157×36 px. EXPERIENCE UXL-09 requires ≥44 px for primary buttons on phones.
  The link to-dos beside it use `min-h-11`, and staff `CopyPayLink` uses `max-sm:h-11`. `home-page.tsx:352`.

## Attempts that held
- **Crafted to-do ids**, all a plain 404 with nothing written: upper-case invoice part, `PAY:`, `~~pay:`, a trailing `~`, two
  ids chained, a leading space, `%257E` (double-encoded), no case part, the invoice id as the case id, a malformed id.
  Two variants resolve to the same own to-do and are fine: an upper-case *case* part and a raw `%7E`.
- **Cross-client, both directions**, all 404 and in no list:
  - A's invoice on B's case (as A under either case id, and as B).
  - B's invoice on A's case (as A, and as B under either case id).
  - B's session on A's to-do.
  - Another firm's invoice (the PR's check).
- **States**, each with no to-do and a 404 door: draft, written off (through the write-off route), deposit (flag set by SQL),
  paid, credited (the PR's check). The trust request is not an invoice (the PR's check).
  A partly paid invoice shows and opens for the remainder (CAD 300.00 of 500.00). USD 99.99 shows and opens correctly.
- **Roles**: staff token on the portal door → 401 TOKEN_REFUSED; no token → 401; a portal token on staff
  `POST …/invoices/:id/pay-link` and `GET …/invoices/:id` → 401. A merged-away person is refused in the guard (`client-identity/service.ts:73`, code read).
- **Race**: 8 portal issues and 2 staff `makeLink` calls at once. All answered 200. Exactly one portal token and one emailed token
  open afterwards. There are 8 audit lines, and only SHA-256 hashes are stored. No raw token is in any audit summary or detail.
  The row lock serialises them.
- **Suspended account** → the door is 401. **Withdrawn case** → no to-dos, door 404. **Portal off** → door 404. **Firm on PAYMENT_HOLD** →
  door 404, no to-do, the pay page offers no card, and session gives 409 NOT_AVAILABLE. The firm status was restored afterwards.
- **FO-6j interplay (code read)**: the portal line `invoice.portal_pay_link_made` is outside `lastLinkLine`'s actions, and
  `signedStep` compares only `pay_link_token_hash`. A portal issue therefore never makes a signing link REPLACED, and never ends it.
- **Home UI**:
  - Width: at 1024 px and at 512 px (200 % zoom of 1024) there is no horizontal overflow and the row fits.
  - Keyboard: Tab reaches "Pay Invoice …" and Enter opens `/money/pay/<token>`.
  - Back: after Back the button reads "Pay Invoice …" and is enabled (no stuck "Opening…").
  - Retry: after a failure the retry works.
  - Hostile server answer: a path to another origin (`https://evil.example/money/pay/x`) is refused by `PayDoor`'s regex. The page does not navigate.
- **Personal-data export**: it drops `portalPayTokenHash` (`person-export.ts:52`). No other reader of the column exists.

Scripts used (not committed): the scratchpad's `brk1.mts` … `brk5.mts`, run with `studio/node_modules/.bin/tsx` against :4435.

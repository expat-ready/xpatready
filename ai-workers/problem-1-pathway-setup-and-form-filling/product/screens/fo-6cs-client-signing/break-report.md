# FO-6cs — break report (the client's signing page /sign/:token)

Breaker: a fresh agent that did not build the page. Commit 24484aa60 (PR #4369). Isolated copy `brk_fo6cs` on :4572
(`isolated.sh … start --ttl 60 PLATFORM_IDENTITY=local`), set up as `tests/check_fo6cs_signing_page_browser.ts` does
(Sample firms seed, a retainer template, a prospect with a cleared conflict check by SQL, Send by the staff API, the link
from `GET /api/demo/platform-inbox`). Playwright scripts and screenshots were kept outside the repository (scratchpad).
Scope: concept §3 BR-1…BR-8 and §4 layout; the "Not built" line, j_55's inbox race, W4 on a declined retainer and
j_61 W4-W8 are left out. File:line refer to 24484aa (the copy served that build). While this ran, the checkout moved to
c49701c33 ("review round 1": storage, polling, a lost answer on the field, frame renewal); that commit was **not** retested. Paths are under `prototype/studio/web/src/modules/front-office/public-sign/` unless written in full.

## Findings

### Blocker
None.

### Major
**M1. A lost connection on Decline throws away the client's reason and leaves a page with nothing to press.**
Did: frame step, opened Decline to sign, typed a reason (Arabic text and an emoji), set the browser offline, pressed
**Decline agreement**. Expected: the panel stays open with the typed reason and the network sentence on the field, so the
client can try again. Actual: the whole page becomes "This page could not be loaded. Please try again." with 0 buttons
and 0 text areas. The reason is gone; the request is still VIEWED (nothing declined); the only way back is a manual reload
and typing the reason again. Same for **Send me a code** offline (D2: dead page, 0 buttons). Cause: `fail()` maps every
status 0 to the page-wide error view (`sign-page.tsx:29`, `:105`) before the panel can show it (`:267`). A phone on a weak
signal is the concept's first persona (§1).

**M2. The frame's 10-minute signing link is never renewed, so a client who reads for over 10 minutes cannot sign.**
Did: code → consent → frame, then waited 11 minutes on the page (tab visible) and pressed **Sign** in the frame.
Expected (challenge m2): the page fetches a fresh `session` when `expiresAt` passes, or the client is not left stuck.
Actual: no `GET …/session` call in the 11 minutes; the frame answers "This test link does not work… more than 10 minutes
old. Open the signing link again"; the outer page still says "Read the agreement … below and sign it there" and keeps
polling WAITING; nothing is signed (`signed_at` null). The client recovers only by reloading on their own. `expiresAt`
is parsed (`contract.ts:21`) and never used (`FrameStep`, `sign-page.tsx:220-248`). The stand-in's nonce is 10 minutes
(`fake-page.ts:4`, `port.ts` LINK_MINUTES); a vendor's embedded link expires the same way (FO-6v).

### Minor
**m1. The token is still written to sessionStorage (challenge M2's test is not met).** Did: opened `/sign/<token>` in a
fresh context and read sessionStorage. Actual: `xr.workspace.v1:local` = `{"tabs":[{"path":"/sign/bc1e…l20","title":"Bc1e26c2…l20"}]}`
(the token in the path and again as the tab's title). With Studio tabs already kept in that browser tab, the active kept
tab (`/programs`) is overwritten by `/sign/<token>`. Adding `sign` to `PUBLIC` (`components/workspace.tsx:50`) changes
only `personAreaOf`; the store filters only `STAFF` (`workspace.tsx:130`). Challenge M2 asked for "no `/sign/` path in
`xr.workspace.v1:*`". Same-origin and per tab, so the risk is low, but the commit message says M2 is fixed.

**m2. `/Sign/<token>` (any case) opens the live page without the Referrer-Policy header.** React Router matches
`/Sign/…`, `/SIGN/…` (the page renders, state `waiting`), but `api/src/main.ts:262` checks `req.path.startsWith("/sign/")`
case-sensitively: `curl -I /Sign/<token>` has no `Referrer-Policy`. The emailed link is lower case, so only a retyped or
rewritten link is hit; the React meta still applies after load.

**m3. An expired signing session sends the client back to step 1 without a word.** Did: verified the code, then set
`session_expires_at` in the past (the 30-minute cookie running out), ticked and pressed **Continue to sign**. Actual: the
page jumps to "Confirm it is you · Send me a code"; the door's "Enter the code we emailed you first." is dropped
(`sign-page.tsx:201`, `onNeedCode()` shows nothing). The client does not know why they are asked again.

**m4. An Arabic or Hebrew firm name garbles the heading.** Firm name `مكتب الهجرة النموذجي`, 375 px: the H1
`dir="auto"` (`sign-page.tsx:113`) takes the direction from the firm name, so the English sentence is drawn right to left
with its full stop at the start (".retainer agreement to sign", screenshot `r-rtl-375.png`). The header line alone is right.

**m5. A long firm name without spaces breaks the decline panel's width.** A 168-character firm name (with `<img onerror>`
markup: drawn as text, no script ran) at 375 px with the panel open: 1025 px of sideways scroll, 552 px at 1024. The H1
and header wrap (`[overflow-wrap:anywhere]`); the Notice does not (`sign-page.tsx:278`; screenshot `l-long-375.png`).

**m6. The reason counter is not the door's count, and the page blocks on its own.** 495 letters + 10 zero-width spaces:
the page shows "505 of 500 characters" and refuses before any call (`sign-page.tsx:262`); the door, called directly with
the same text, answers 200 Declined (its `cleanReason` drops U+200B, `api/src/front-office/signing/decline.ts:36`).
Challenge m5 asked to let the door's 422 decide. Edge case only (pasted text).

**m7. The counter is a live region read on every keystroke.** `<span aria-live="polite">n of 500 characters</span>`
(`sign-page.tsx:279`): a screen reader announces the count after each character typed. Challenge m4: "announced at most
when it passes the limit".

**m8. Fifteen reloads in one minute lock the page, Decline included.** Each load costs two door calls (state + the silent
session probe), so the 15th reload shows "Too many tries…" with nothing to press, for up to a minute. Within the door's
rule; noted because the probe doubles the cost of every reload.

## What held
* **Token leaks:** HTML of `/sign/<token>` sends `Referrer-Policy: no-referrer`; the frame request carries no Referer;
  the page title is "Sign your retainer agreement" (no token); the copy's `api.log` holds no token (routes are logged as
  `/api/public/sign/:token`); the frame URL holds a nonce, never the link token.
* **Tampered / other firm's token:** another firm's prefix on a real secret → "This link does not work.", no firm named.
* **Double Decline:** a double click sends one POST (200); a second tab's later Decline gets the door's 409 sentence
  ("This agreement was declined. Reply to … if that was a mistake.") and nothing to press; one decline kept.
* **Decline racing a sign:** Sign in the frame, then Decline before the next poll → "This agreement has been signed.",
  request stays CLIENT_SIGNED.
* **Two tabs:** the second tab of the same browser opens straight on the frame (shared cookie); polling of two tabs at
  the frame step stays under 30 a minute.
* **Decline panel at the frame step:** Keep the agreement brings the frame back (same nonce, page still signable) and
  returns focus to Decline to sign.
* **Back / forward:** Back after the code leaves the page; Forward resumes at the consent (CONSENT_NEEDED probe), no code
  asked again; Back/Forward after a decline shows the declined sentence.
* **Markup:** a firm name with `<img onerror>` is drawn as text in header, heading and panel; no dialog fired.
* **Layout:** 375 px with the frame and 512 px (1024 at 200 %) with the frame: no sideways scroll.
* **Keyboard:** at the frame step Tab goes frame → new-tab link → Decline to sign → back to the top; no trap.
* **Emoji:** 100 family emoji count as 500 (code points, as the door counts); no page error in any run.

## Round 2 (diff-only, 24484aa60..34ea8eeab)
Copy `brk2_fo6cs` on :4574 (`--ttl 45 PLATFORM_IDENTITY=local`), same setup; scripts and screenshots in the scratchpad, copy
stopped. Caveat: `web/dist` is shared by every copy and was rebuilt from the builder's uncommitted `workspace.tsx` during this
run (04:19); the sign-page files were identical to 34ea8eeab throughout, the storage check below ran on that rebuilt bundle.

**Still open — Major. M2 is fixed only when the phone's clock matches the server's.** The renewal timer counts down to the
door's `expiresAt` with the browser's own clock (`sign-page.tsx` FrameStep, `Date.parse(expiresAt) - Date.now() - 30_000`).
(a) Phone 2 minutes behind (`page.clock.install`, time = now − 2 min, real 10 min 40 s on the frame): no `GET …/session`
after the consent, the frame says "This test link does not work", nothing signed (`signed_at` null), the outer page still
says "Read the agreement … and sign it there". Any clock more than 30 s behind gets round 1's M2. (b) Phone 12 minutes ahead:
in 30 s, 7 `…/session` calls and 6 frame reloads: the frame reloads every 5 s (`Math.max(5_000, …)`), so a client filling the
vendor's form loses it every 5 s. Without skew it works: `expiresAt` shortened to +40 s → one renewal 10 s later, the frame
changes, no further calls in 50 s, Sign in the renewed frame → CLIENT_SIGNED.

**New — Minor. A failed renewal is silent.** Session cookie ended (SQL, `session_expires_at` +5 min) before the frame's
renewal: the renewal gets 401 SESSION_NEEDED, dropped by `() => undefined`; nothing is said; at 10 min the frame is dead
("This test link does not work"), not signed, and the page never sends the client to the code (m3's note is not used here).
Only a client on the frame for more than 30 minutes meets it.

**Still open — Minor. m2 in another spelling.** `/Sign/` and `/SIGN/` now send `Referrer-Policy: no-referrer` (held), but
`/%73ign/<token>` is sent without it and React Router decodes it: the live page renders (state `waiting`). `//sign/<token>`
also lacks it but renders no signing page. A hand-made address only.

**Held (re-tried):**
* M1: offline Decline at the frame step (375 px, Arabic + emoji reason) → panel stays, reason kept, "No answer came back.
  Check your connection and try again." on the field, Decline and Keep still there; back online, Decline → DECLINED with the
  reason intact. Offline Send me a code, Confirm code (code kept in the field) and Continue to sign (tick kept): the same
  sentence on the step, buttons kept; back online Continue opens the frame.
* m1: a fresh tab on `/sign/<token>` stores `{"tabs":[]}`, at the code and the frame steps; no token in sessionStorage. A
  tab that already kept `/programs` keeps it after opening the link and Back (checked on the rebuilt bundle above only).
* m3: session ended at the consent → back to "Confirm it is you" with "Your signing session ended. Enter the code we emailed
  you first.", focus on the step heading.
* m4: Arabic and Hebrew firm names at 375 and 1024: H1, the frame sentence, the decline Notice, the "You declined" and the
  reload's "Reply to …'s email" headings all LTR with the name in `<bdi>` (screenshot `n-rtl-375-panel.png`).
* m5: a 168-character firm name without spaces (with `<img onerror>`): no sideways scroll at 375 or 1024 with the panel open;
  drawn as text, no dialog.
* m6: 495 letters + 10 zero-width spaces: the page sends, the door answers 200 Declined (counter still shows "505 of 500",
  cosmetic). 501 letters: the door's 422 "At most 500 characters" on the field.
* m7: no `aria-live` left on the counter.
* m8 was not retested (the reload path did not change in the diff).

# Break report: R1.62 PF-4ps (b3), round 2 (client portal Home and Case page)

PR #5491, branch `claude/funny-albattani-jhev3f`, head b9782dfd12030804e016b20cbd12061d6aaed7b4. PF-4ps = the client portal shell and the staff Portal access panel. R1.62 = "a client signs in and sees only their own cases and the progress stream with 'last update'". Scope: the round-1 fixes (Major 1, Minor 1, Minor 3, Nit 3) and the code they add (`ReadFailed`'s re-read of `/me`, the `/portal/:firmKey/*` catch-all, `NotFound`'s tab title, focus on Try again). Left for the Lead (Minor 2, Minor 4, Nit 1, Nit 2) was not tested again.

**How tested.** Isolated copy `brb3b` on :4495 (`AI_LIVE=off PLATFORM_IDENTITY=local`, US$0), served from the head's own web build (`web-fresh.sh`; bundle `index-QyzzaREd.js` contains the new copy). The working tree was clean at the head. The copy was stopped at the end. Fixture: the sample clients from `tests/check_pf4ps_portal_home_browser.ts`. Suspend, unsuspend and revoke went through the staff API. Fresh client sessions came from `/api/portal/session/local`. Playwright with Chromium. A MutationObserver logged each h1/state change, to catch flicker. Every `/api/*` request was counted, to catch loops. Window focus was simulated with `visibilitychange`.
**FIRM_NOT_AVAILABLE (the firm switching the portal off).** The server has no way to send it today. `api/src/platform/client-identity/service.ts:74` asks `firmAllows(firmId, "portal.read")`, and `firm-allows.ts:6` is PF-27's stub, which always returns `true`. So I simulated it with Playwright routing: 403 `{code:"FIRM_NOT_AVAILABLE"}` on `/me`, `/cases` and `/stream`.

## Findings

**Minor 1: if a page read is refused with a kept-session code but `/me` then answers 200, the page stays on a loading skeleton with no way out.**
Steps: Client A is on Home. One `/api/portal/cases/:id` answer is replaced with 401 `CLIENT_PAUSED`, and `/me` is left alone. A clicks a case card. The same happens on Home with one 403 `FIRM_NOT_AVAILABLE` on `/api/portal/cases` after "Your cases" is clicked.
Expected: the page reads again once the gate's `/me` says the session is fine. Failing that, it shows "We couldn't load this. Try again." (BR-6: there is always a way on).
Actual: the Case page shows h1 "Your case" over a skeleton. It was unchanged after 30 s, with exactly 1 case read and 1 `/me` read, and the skeleton has no Try again. On Home, the "Your cases" section stayed in its skeleton for 8 s. Only a tab focus change (`refetchOnWindowFocus`) or a reload recovers it.
Cause: `web/src/modules/portal/home-page.tsx:86-88`. On a KEEPS_SESSION code (the codes that keep the session), `ReadFailed` invalidates only `["portal", firmKey, "me"]` and returns `<Loading>`. When `/me` succeeds, the gate keeps drawing the page, and the failed read is never retried.
Reach: with today's server this needs a race. A suspend ends every session, so after a restore `/me` answers `SESSION_ENDED`, not 200. Once PF-27 lands, a firm hold lifted between the two reads would reach it. Suggestion: call `retry()` after the invalidation settles, or fall back to the Try again box.
Screenshot: `t3-race.png`, in this run's scratch folder (not kept).

**Nit 1: `/portal`, `/portal/` and `/portal/%2e%2e` still open the staff Studio shell.**
`/portal` and `/portal/` draw "ExpatReady · Content" with the demo shell, which calls `/api/runs`, `/api/draft`, `/api/session` and `/api/review-queue`. `/portal/sample-firm/%2e%2e` is normalised by the browser to `/portal/` and lands on the same shell. `/portal/%2e%2e` lands on `/` (Immigration programs).
No client data appears. These addresses have no firm key, so they are outside the new `/portal/:firmKey/*` (`routes.tsx:19`). They are listed because BR-2 says the planes never mix and the catch-all's comment promises the portal's own Not found. The Lead decides whether `/portal/*` belongs to the portal.

## Re-break of the fixes: what held
* **Major 1 is fixed. A pause mid-session shows the Paused page in every walk.**
  * Paused on Home, then a card click: "Your access is paused" in the server's words. There was no "We couldn't load this" frame in the h1/state log.
  * Paused on a Case page, then "← Your cases": Paused, with 1 `/cases`, 1 `/stream` and 2 `/me` reads.
  * Paused on a Case page with no click, then the tab regains focus: Paused. Log: "Sample work permit" → "Your access is paused".
  * Paused on Home, then focus, with both sections refused at once: one `/me`, then Paused.
* **No invalidate loop or flicker.**
  * Idle 6 s on Paused: 0 requests.
  * A second focus: 1 `/me` and nothing else.
  * Reload while paused: 1 `/me` (plus branding), straight to Paused.
  * Browser Back and Forward while paused: Paused, 0 requests.
* **Pause, then restore, then navigate (concept W5).**
  * In-app Back/Forward right after Restore still shows Paused and makes no read. The next focus or reload makes one `/me` read, which answers `SESSION_ENDED`, and the page shows Sign in. That matches W5: "the client's next load shows 'Please sign in again'". A fresh sign-in then reaches Home.
  * Restore while the page shows Paused, then focus: Sign in.
* **FIRM_NOT_AVAILABLE (routed).**
  * A card click shows "Not available right now" in the neutral words, with a Sign out button. A reload shows the same.
  * Idle 5 s: 0 requests.
  * When the 403s stop, a focus re-reads `/me`, the case and the stream, and the page returns. There is no flicker.
* **Revoke mid-session.** On a Case page, "← Your cases" shows "This portal account is closed" in the server's words.
* **Catch-all (Minor 1 fixed).** These all draw "We can't find that page" in the portal frame, with tab title "We can't find that page · Sample immigration firm" and focus on the h1, never the staff shell:
  * `/cases/<own id>/extra`, `/cases/<B's id>/x` (B's number is not shown)
  * `/sign-in/x`, `/activate`, `/activate/`
  * `/x%00`, `/cases/%E0%A4%A/x` (no URIError)
  * a 3,000-character segment, `/nope?x=<script>`, `/nope#frag`

  `//` goes Home, and `/forgot-password/` opens Forgot password.
  * With no session: `/nope`, `/cases` and `/cases/x/y` redirect to Sign in.
  * With another firm's session (Client B's token on `/portal/sample-solo/nope`): Sign in, and the token is also ended on the server (`/me` 401).
  * After a revoke, a reload of an odd path shows Sign in.
  * Tab goes to "Go to your cases". axe (WCAG 2.2 A/AA) found 0 violations, and there is no sideways scroll at 375, 1024 and 512 px at 2× (200 % zoom).
* **Tab titles (NotFound's microtask).**
  * Not found page → "Go to your cases": "Your cases · …".
  * Not found case → Back: "Your cases · …".
  * Forward: "We can't find that case · …".
  * Not found case → a good case on the same route: "Your case · …". The title is never stale.
* **Minor 3 is fixed (focus after retry, keyboard only).**
  * Home stream Try again: focus goes to `#portal-updates`.
  * Case read Try again: focus goes to `#case-error`, then to the case h1 once the read succeeds.
  * A Try again that fails again keeps focus on `#case-error`, and Tab reaches Try again.
  * The Case page stream's Try again: focus goes to `#case-updates`.
* **Nit 3 is fixed.** "Stage" and "Not shown yet" are in `HOME`, and the arrow is `aria-hidden`.
* No page errors in any walk.

Verdict: Pass b9782dfd12030804e016b20cbd12061d6aaed7b4

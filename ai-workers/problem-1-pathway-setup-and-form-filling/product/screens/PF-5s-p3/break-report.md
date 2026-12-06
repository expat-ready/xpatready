# PF-5s-p3 break report: the hold banner for every staff member (PAYMENT_HOLD)

Commit `ddbac55782444d4d831e539d6a06f0df690a8a86` (branch `claude/screens-hold-banner`, diff `origin/main...ddbac5578`).
Copy: `isolated.sh brk_pf5sp3 4663 start --ttl 60 PLATFORM_IDENTITY=local`, stopped afterwards (database removed). Every
firm's status put back to ACTIVE, as it was. Sign-in: the local stand-in (sample-solo Owner, sample-firm Case Officer).
The browser was Playwright Chromium via `acceptance/lib/launch-options.cjs`. The scripts are in the session scratchpad, not
committed. Scope is the row as briefed: the hold read, `HoldBanner` in `frame.tsx`, Home's "Needs you" paused line, and
Home's My Tasks showing nothing on hold. Wording must name no legal duty (SA-2-38).

## Findings (no Blocker, no Major)

**m1 Minor: the banner is up to 60 s stale in both directions, and nothing refreshes it early.**
`trial-banner.tsx` HoldBanner: `staleTime: 60_000`. The app-wide default is `refetchOnWindowFocus: false`
(`web/src/lib/api.ts:52`). No 402 PAYMENT_HOLD answer invalidates `["pf","billing-hold",token]`, and neither does
Plan and billing's re-read after a payment (`saas/billing-page.tsx:85` and `:129` invalidate only the `["pf","billing",…]` keys).
- What I did: Owner on Home, firm ACTIVE. I set PAYMENT_HOLD and moved within the app to Tasks, then to Home.
- Expected: the banner once pages answer 402.
- Actual: no banner. Tasks showed "Could not load the tasks." Home's Needs you showed "Paused while your firm's
  subscription is on hold." with no banner beside it and no "Go to Plan and billing" link. The banner came only after a reload.
- Reverse: with the page open on hold, I set ACTIVE and moved within the app to Tasks. The banner still said "Your firm's
  subscription is on hold. Most of the app is paused…" while the pages worked.
- Risk: an Owner who pays on Plan and billing sees the page's own status update, but the banner above it keeps saying
  "on hold" for up to a minute.

**m2 Minor: a hold for a missing business address gets the payment wording.**
The server holds a firm for two reasons: "payment needed" and "business address needed" (`api/src/platform/billing/webhook.ts:34`
and `:147`, `account.ts:63`). The read answers only `{ held }`. The banner always says "Most of the app is paused until a
payment goes through." Staff without the billing key also read "…can add a card or pay the open invoice."
- On an address hold, the invoice is a draft, not open, and the fix is to save the business address.
- The Owner who follows the link does see the right reason on Plan and billing (`billing-page.tsx:152`). Everyone else is
  sent to ask for a payment.
- The 402's own `HOLD_WORDS` (`routes.ts:24`) already had this gap; the banner repeats it on every page.

**m3 Minor (accuracy of the PR's claim; outside the row's Home and Tasks scope): "every staff page" is not true.**
On hold, I walked every link in the staff menu as the Owner. The banner shows on Home, Tasks, Bookings, Reports,
Complaints, the account pages, the settings pages, Plan and billing, Activity log and Help & support.
- It is absent on Leads, Pipeline and Web form (their own frame, `front-office/sales/sales-frame.tsx:83`, mounts only
  PlatformBanner), on Clients (`runtime/clients.tsx:70`) and on Cases (`runtime/cases.tsx:71`).
- Cases on hold shows no alert at all.
- The row asks for Home and Tasks, so this is not a defect of the row. The PR body's Explainer ("on every staff page")
  should say which pages instead.

## What held
- **Wrong role or no session:** with no token the route answers 401 NOT_SIGNED_IN; with a garbage token, 401 TOKEN_REFUSED.
  POST, PUT and DELETE on the route answer 404, so nothing can be written through it. Tokens from the system and client planes
  are refused by the existing plane-separated stand-in keys (`system-identity/local.ts:3`, `client-identity/local.ts:2`).
  This route adds no gap there.
- **Cross-firm:** with sample-solo on hold, sample-firm's Case Officer gets `{held:false}`, including with `?firmId=<solo>`
  and an `x-firm-id` header added. The firm comes only from the session (`banner.ts` `held`). Signing in to sample-solo
  with sample-firm's email: 401 UNKNOWN_STAFF.
- **The answer gives nothing away:** `{"held":true}` only, with no plan, amount or date.
- **The hold is not widened:** `/me/needs-you` still answers 402 PAYMENT_HOLD. `/billing/banner` answers `{show:false}` on
  hold, so the trial banner and the hold banner never show together.
- **Other 402s:** the only other 402 is plan-change's PAYMENT_FAILED (`plan-change/service.ts:171`). `isHoldError` checks
  `code === "PAYMENT_HOLD"`, so it is never mistaken for a hold. `problemOf` always returns an object, so `.code` cannot throw.
- **Home on hold:** the heading shows, Needs you shows the paused line after one retry, My Tasks shows nothing, and there is
  no red "Could not load what needs you."
- **The link:** the Owner gets "Go to Plan and billing". On Plan and billing the banner stays and the link goes. The Case
  Officer is told the Owner or an Admin can pay, with no link (as in the row's own check).
- **Sizes:** 320, 400 and 1024 px, and 640 px at 2x (200 % zoom of 1280): no sideways scroll, and axe WCAG 2.2 A/AA found
  0 violations on Home on hold. At 400 px the banner wraps cleanly beside its link.
- **Keyboard and reading order:** the banner is inside `main`, before the h1, with `role="status"`. At 1440 px the side
  menu comes first and then the banner link (tab 38). At 400 px the banner link is tab 6. Focus order matches the layout.
- **Words:** no legal duty is named (no "must", "law", "legal", "obliged" or "regulation"). The text states ExpatReady's own
  facts only (SA-2-38).
- **Session change:** the query key includes the token, so signing out and signing in as another firm's staff member never
  reuses the last firm's answer.

Verdict: Approve ddbac55782444d4d831e539d6a06f0df690a8a86

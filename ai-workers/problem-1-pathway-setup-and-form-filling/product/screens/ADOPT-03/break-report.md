# ADOPT-03 break report (error boundary per route; not-found inside the staff shell)

Under test: PR #6811 at commit bd4bf68c96, branch claude/relaxed-turing-mwegvs. Isolated copy `break_adopt03` on :4477
(PLATFORM_IDENTITY=local, AI_LIVE=off, Sample firms seeded; stopped afterwards). Browser: Playwright Chromium; axe-core
WCAG 2.2 A/AA. Scope: the BACKLOG row's "Build" text (boundary inside each frame, Try again, a way home, planes kept apart,
unknown staff address inside the shell, a test switch that is off in production builds).
Note: while this run was in progress the builder pushed 63fdc3b527 ("review round 1": the race fix, a query move
clears the error) to the same checkout. Every finding below was **seen on bd4bf68c96**. Where 63fdc3b527 looks like it
fixes one, the note says "looks fixed in 63fdc"; that is from reading the code only, not from a new run.

## Findings

**M1 (Major): client-facing public pages have no boundary in their own frame.** The pay link, web form, booking and
signing pages use their own frames, not the shared Frame, and none of those frames got a RouteBoundary.
- Steps: set sessionStorage `xr-test-throw` to `/money/pay/<token>`, `/front-office/web-form/abc`, `/book/sample-firm` or
  `/sign/abc`, then open that address.
- Expected: the row says "the portal and public pages get their own frame's version", so the error should show inside
  that frame.
- Actual: `/api/demo/status` is never called and no `[data-route-error]` appears. A real render error there goes to the
  tab-wide IR-12 page instead, with no firm frame around it. `/pricing`, `/legal/terms`, `/status`, `/sign-in` and `/link`
  (shared Frame) do fail inside their frame, so the test's one public case (`/pricing`) misses the client pages.
- Where: `modules/client-money/pay/pay-page.tsx:34-39` (local `Frame`), `modules/front-office/sales/web-form-page.tsx:108`,
  `modules/front-office/booking-public/frame.tsx:32` (PublicFrame), `modules/front-office/public-sign/frame.tsx:41`
  (SignFrame). Only `components/frame.tsx`, `modules/platform/frame.tsx` and `modules/portal/frame.tsx` import
  RouteBoundary.

**M2 (Major): the test switch could fail the wrong boundary, so the staff-frame boundary went unproven (looks fixed in
63fdc).** The rule was "only the innermost boundary throws", using a mutable `nest.inner` flag. That flag is only set
after PlatformFrame has loaded `/api/platform/me`.
- Steps: `/tasks` with the switch on and `/api/platform/me` delayed by 1.5 s (Playwright route). It also happened with no
  delay in 2 of about 10 runs.
- Expected: the error shows in PlatformFrame's boundary, and at 375 px the small staff menu (Home, Tasks, Leads…) stays.
- Actual: the error is a direct child of `<main>` (the outer Frame boundary caught it), and `[data-staff-menu-small]`
  count = 0 at 375 px. In the bd4 test, the 375 px chrome check (`[data-ws-slot], [data-workspace]`) still passed. A
  mutation that removed PlatformFrame's boundary would not have been caught.
- Where: `components/ui/route-boundary.tsx:26` and `:64-66` at bd4bf68c96. In 63fdc a `probe`/`pageBoundary` prop puts
  the switch only in PlatformFrame's boundary.

**M3 (Major, existing before this PR, outside the boundary's reach): a malformed address blanks the whole tab.**
- Steps: open `/money/pay/%E0%A4%A`, `/portal/%E0%A4%A`, `/platform/templates/%E0%A4%A`, `/c/%E0%A4%A` or
  `/front-office/leads/%E0%A4%A`, signed in or not.
- Expected: an error or not-found state inside a frame, or at least the IR-12 tab-wide page.
- Actual: `#root` is empty (a white page), with the page error `URIError: URI malformed` at `decodeURIComponent`, called
  from a `useState` in the workspace.
- Where: `components/workspace.tsx:57` (`guess()` decodes the last path segment without try). This file is not in the
  diff. It is listed because the row's stated problem is "a render error blanks the page", and this case still does.

**m1 (Minor): Try again leaves keyboard focus on `<body>`.** Keyboard: Tab to Try again, press Enter (switch off). At
1024 px on `/pricing` and `/tasks`, `document.activeElement` = BODY. The portal is fine: its PageHeading takes focus. A
keyboard or screen-reader user has to start again from the top of the page.
- Where: `route-boundary.tsx` `again` (bd4 line 40).

**m2 (Minor): a link to the address you are already on does nothing while the page has failed.** On `/home` with the
switch then turned off, the error state's own "Go to your home" link is `/home`; clicking it keeps the error. The same
happens with the staff menu's "Tasks" link on a failed `/tasks`, and with a workspace tab: fail `/tasks` in a tab, go to
Home, then click Tasks (that focuses the same tab), and the error is still there. Only Try again or a reload clears it.
The boundary resets only when `pathname` changes.
- Where: `route-boundary.tsx:39` (`componentDidUpdate`). 63fdc adds the query to the reset key; same-address links still
  do nothing.

**m3 (Minor): an unknown address with different letter case falls out of the shell.** `/PLATFORM/x` signed in shows
the public not-found page (public footer, no staff menu). Yet `/Platform/team` opens Team inside the staff shell, because
React Router matches routes case-insensitively. `STAFF_ADDRESS` is case-sensitive.
- Where: `App.tsx:77-78` (no `i` flag; `PUBLIC_UNDER_STAFF` has the same gap).

**m4 (Minor): an unknown console address is public.** `/system/x` (our own console, a staff area with its own frame)
shows the public not-found page, not the not-found body in the console frame. `STAFF_ADDRESS` lists firm areas only.
- Where: `App.tsx:77`. This is minor if the row means firm staff only; the founder or Lead decides.

**m5 (Minor, defence in depth): the switch's "local" test is looser than IR-12's.** The switch counts any status except
404 and 5xx as local (`s !== 404 && s < 500`), so 401, 403, 429 or a 3xx end status all count. `/_throw` requires `.ok`.
In production `demoOff` answers 404 before any guard (`api/src/demo-off.ts:21-26`), and the CDN's custom error answers
are refused (`deploy/cdk/lib/service-checks.ts:696`), so nothing leaks today. A WAF or proxy answering 403 or 429 on
`/api/demo/*` would turn the switch on for anyone who sets the key in their own browser.
- Where: `route-boundary.tsx:30` (bd4), `:25` (63fdc).

## What held
- **Not-found inside the staff shell.**
  - Signed in: `/platform/x`, `/home/x`, `/tasks/x/y`, `/settings`, `/settings/x`, `/account/x`, `/money`,
    `/front-office` and `/money/payx/y` show the not-found body inside the staff shell (staff menu present, no public
    footer, title "Page not found · ExpatReady").
  - Signed out, the same addresses show the staff sign-in card.
  - These stay the public not-found page: `/money/pay`, `/money/pay/abc/done/x`, `/front-office/web-form`,
    `/front-office/web-form/x/y`, `/book/x/y/z`, `/homes`, `/platform%2Fx`.
  - `/cases/x` and `/clients/x` keep their own routers. `/portal/sample-firm/x` goes to the portal sign-in (no staff
    chrome).
- **The switch is off where it should be.** It never fired on the pay, web-form, booking or signing pages (no call
  made). The builder's 404 and 502 fail-side cases pass. Production answers 404 for `/api/demo/*` before any guard.
- **No loop.** Three Try again presses with the switch on gave three single error states (new timestamp each time, no
  render loop, 2 console errors per round). Try again with the switch off recovers on every frame tested.
- **Errors clear on real navigation.** Moving to another address clears the error. With the switch still on, Back
  fails the page again and Forward shows Home. A reload of a workspace tab clears it.
- **The planes stay apart.** A portal failure shows only portal chrome (header and footer, home link
  `/portal/sample-firm`, no staff menu). Staff failures keep the staff header and menus (inner boundary, 2 staff menus)
  once the race is avoided.
- **The reference never shows a token.** The reference line names the address and masks tokens (`referenceOf`). No
  stack trace or "on purpose" text is shown.
- **IR-12's `/_throw` still works.** It shows the tab-wide `[data-error-page]`, signed in and out.
- **Accessibility and layout.** axe-core WCAG 2.2 A/AA found 0 violations, both on the error state and on the full page,
  for the portal, `/pricing` and `/tasks` at 1440, 1024, 512 (1024 at 200 % zoom) and 375 px. None scrolls sideways.
  The error state has one h1 and role=alert.

Probe scripts (not committed): /tmp/claude-0/s/872319616198/scratchpad/b/p1.cjs-p12.cjs.

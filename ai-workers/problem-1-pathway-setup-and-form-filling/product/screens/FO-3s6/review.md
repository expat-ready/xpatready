# FO-3s6 · review round 1 · PR #5490 · head 5d48b3cc0d36f3afe18b1ca46df664ef75c36737

**0 Important, 3 Nit, 2 Pre-existing.** Verdict: **Ship** (Approve). Risky PR (OAuth sign-in, tokens, shared contract `ports/calendar.port.ts`): no open Important.

Reviewer: a fresh context that did not build it. Read: `brief.md`, `concept-draft.md`, `challenge.md` (B1, M1, M2, m1-m3), the PR body, and `git diff ae9a36f0da..5d48b3cc0d` in full. Paths below are under `prototype/studio/`.

## What I ran (this tree, nothing edited)
* `check_fo3s6_google_binding.ts`: 19 passed, 0 failed.
* An isolated copy `fo3s6r` on :4445, never :4400, stopped after. On it: `check_fo3s5_calendar_browser.ts` 24/24, and my own walk at 1440, 1024 and 400 px and 200 % zoom, by keyboard and by mouse.
* A scratch probe of `makeCalendarBinding` with loopback https addresses (Nit 1).
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.
* Journey test: `journey-test-reviewer-2026-12-06.md` in this folder. **Score 9.5/10, pass.**

## Answers to the points asked
* **Localhost or http redirect off local?** Never http: `publicOrigin` (`links.ts:14`) refuses http off local, and `httpsOrigin` (`adapter.ts:41`) requires `https://`. Unset, unreadable or http addresses all give NOT_BOUND (test cases 1). The redirect is `origin + CALENDAR_CALLBACK_PATH` (`adapter.ts:54`). The token request carries the same address (case 3). The one gap: an *https* loopback address. See Nit 1.
* **Can the fake be bound off local?** No. Every path off local returns `fake: null` and either no port or the Google adapter (`adapter.ts:47-56`). `FakeCalendarPageController` is still registered on local only (`front-office-calendar.ts:57`), and `assertFakeCalendarPageAllowed` still runs.
* **Sign-in key and cookie weakened?** No. `signinKeyOf` and the cookie mark are unchanged. The binding also needs `signinKey` before it binds (`adapter.ts:52`). In the callback, the cookie check (`routes.ts:118`) runs before `exchange`, and `exchange` checks the state before it checks the scopes (`google.adapter.ts:82-90`). So a forged request, or a browser that did not start the sign-in, can never see `partial`. The state and the tokens are sealed by the key ring's AES-GCM box, never the fake box (case 4).
* **Health job's address (`binding.origin`).** Holds. Off local the address is the https origin whenever a calendar is bound. When nothing is bound, the connections are null and the job never registers (`front-office-calendar.ts:48`), so the `?? appUrl()` fallback runs on local only, where `origin === appUrl()`. It is also cleaner than `STUDIO_PUBLIC_URL` as typed: `origin` drops a trailing slash or a path. No test covers this line (Nit 2).
* **Dismiss focus (a build discovery outside the brief's touch note).** It meets WCAG 2.4.3 (focus order) and 2.4.7 (focus visible):
  * Keyboard Dismiss focuses Connect Google, or Reconnect.
  * When connected, it focuses `h2#cal-state` (`tabIndex={-1}`), with a 2 px outline and `:focus-visible` true.
  * Mouse Dismiss also focuses Connect Google.
  * axe is clean on every state.
  * Other notices are untouched: only the back-notice's Dismiss changed. `tabIndex=-1` on the three headings adds no tab stop.
  * Done when 5 needs it, it sits in a file on the touch list, and the PR body discloses it. Accepted.
* **Tests that pass for the wrong reason.** None found:
  * Without the `routes.ts` change, case 3 would get `failed`, not `partial`.
  * Without the focus change, the fo3s5 step would read `BODY`, not Connect Google: the button that had the focus is removed from the page.
  * The fo3s2 line 223 assertion expects the new code.
  * Case 1 checks the exact `redirect_uri` in Google's consent address. A NOT_BOUND that came from the wrong cause would still fail the `origin === null` check.

## Concept fit (BR-1 to BR-4, §5)
* BR-1, both binding rules: met (cases 1 and 2).
* BR-2: met, apart from Nit 1.
* BR-4 and the §5 words: met, word for word (`contract.ts:52`).
* M1: `check_fo3s2` line 223 is updated.
* m3, and production waiting on PF-19gg (the shared Google grant on disconnect): both stated in the PR.
* The new port code is appended to the `CalendarRefusedCode` union only. Nothing else matches on that union exhaustively (grep).

## Issues
**Nit 1 · `api/src/front-office/calendar/adapter.ts:41` · bug class: loopback address accepted.**
* Off local, `STUDIO_PUBLIC_URL=https://localhost:4400` or `https://127.0.0.1` binds Google with a localhost redirect. Probe output: `https://localhost:4400 -> https://localhost:4400/api/public/calendar/callback`.
* The PR says the binding "never sends Google a wrong return address". That holds only for http.
* It needs an operator to set a wrong value, and Google refuses an address that is not registered, so it is not blocking.
* Fix: in `httpsOrigin`, also refuse the hosts `localhost`, `127.0.0.0/8` and `[::1]`, and add a NOT_BOUND case to the `offs` list in `check_fo3s6`.

**Nit 2 · `api/src/features/front-office-calendar.ts:36-38, 50` · bug class: wiring left untested.**
* No test calls `calendarBinding()` or `CalendarHealthJobs` (grep of `tests/` and `acceptance/`).
* Removing `google` from the call, or reverting the health job to `appUrl()`, leaves every suite green.
* If it breaks, it fails safe: NOT_BOUND, the calendar says "not available". Done when 7's manual staging walk is what proves it.
* Fix, small: one case that sets the env (`PLATFORM_ENVIRONMENT=test`, the pair, the ring, an https `STUDIO_PUBLIC_URL`), resets the memo and asserts that `calendarBinding().port` is the Google adapter and `.origin` is the https origin.

**Nit 3 · `web/…/my-calendar/my-calendar-page.tsx:73` · bug class: focus with no target.**
* When the calendar is not available (`!v.available`), there is no Connect button and no `#cal-state` heading. The `?.focus()` finds nothing and the focus falls to the page body.
* The callback sends `not-connected` exactly when nothing is bound. Main behaves the same, so this is not made worse.
* Fix: fall back to the page's `h1` (with `tabIndex={-1}`), or to `main`.

**Pre-existing 1 · `api/src/front-office/calendar/google.adapter.ts:87-90` (FO-3s2) · bug class: grant left live after a refusal.**
* When Google gives tokens but they are refused (scopes missing, no refresh token, or an unreadable answer), the adapter throws without revoking them. The person's Google account keeps a live grant to the app, and nothing is stored on our side.
* This PR makes the path reachable on servers.
* For a later row (next to PF-19gg): before throwing, revoke the refresh token (or the access token) at `revokeUrl`.

**Pre-existing 2 · `api/src/features/platform-mailbox.ts:15` (PF-19mc) · bug class: localhost fallback off local.**
* `publicBase()` still falls back to `http://localhost:4400` off local for the Gmail redirect. Challenge B1 already named it as not this row.
* For a later row: use `publicOrigin()`, as this PR does for the calendar.

## D1-D20 (this row's slice; one line each)
D1 requirement fit 9: BR-1, BR-2 and BR-4 met; the real-Google walk is pending. · D2 data integrity 10: a partial grant stores nothing; one row for a full grant. · D3 reuse 10: `publicOrigin`, the AES-GCM box and the `gmailFor` pattern are reused. · D4 rule integrity N/A. · D5 stability 9: reload, back and replace navigation all behave. · D6 governance N/A. · D7 AI trust N/A. · D8 orientation 10: breadcrumb My account › Calendar. · D9 flow 10: one next action, which gets the focus. · D10 language 9: the §5 words, with "Connect again" next to a "Reconnect" button (concept wording). · D11 feedback 10: warn tone, `role=status`. · D12 visual 10: the same Notice as the other back notices. · D13 accessibility 9: axe clean, keyboard, 200 % zoom; Nit 3. · D14 team look 10. · D15 speed 10: under 310 ms. · D16 testability 8: BR-1 to BR-4 each have a pass and a fail case; Nit 2. · D17 simulated only. · D18 provenance N/A. · D19 closure 7: closed on the fake; real Google waits on the founder's steps. · D20 simulated only.

## BIC-01 to BIC-20
N/A: My account › Calendar is a staff settings screen, not a case-side screen (EXPERIENCE §6 scope), and the concept does not opt in.

## Questions (work this PR leaves out, P-582: left-out work is named)
* The `STUDIO_PUBLIC_URL` change to the CDK stack for staging, and registering the redirect address on staging's Google client. Founder and Lead steps, as stated in the PR.
* Pre-existing 1 and 2 need rows.
* Nit 1 could become a shared `publicOrigin` rule. It also covers staff email links, so that is PF-4bs's code, not this row's.

## Could not check
Real Google: no client, no network calls, US$0. A real screen reader. An intended user walking it unaided (D17, D20). The CI run on the PR.

Reviewer: Approve 5d48b3cc0d36f3afe18b1ca46df664ef75c36737

## Round 2 · diff only `5d48b3cc0d..3f6c27a75a` · head 3f6c27a75a882aee67b1f7514f123fa1208562af
**0 Important, 1 Nit, 0 Pre-existing (new).** Round 1 had no Important, so there was none to check for a fix.

Read: only that diff (`adapter.ts`, `check_fo3s6_google_binding.ts`, `my-calendar-page.tsx`, plus the records files).

Ran:
* `check_fo3s6_google_binding.ts`: 27 passed, 0 failed.
* A scratch probe of `makeCalendarBinding`, nothing edited. Results:
  * NOT_BOUND: `https://localhost:4400`, `https://foo.localhost`, `https://staging.example.` (trailing dot), `https://staging.example/a@b`, `https://[2001:db8::1]`.
  * Binds: `https://Staging.Example.com`, the URL parser lowercases it to `https://staging.example.com`.

The browser suite was not re-run: the builder reports fo3s5 24/24 on a fresh copy, and this diff changes no step.

* **Nit 1 (loopback address), fixed.** `adapter.ts:40-53` refuses loopback hosts, IP addresses, wildcard hosts and any address with `@`, and accepts only a DNS name. It fixes the root cause: the check sits where the redirect is built. Seven new NOT_BOUND cases and one pass case (CloudFront, load balancer, domain, punycode) mean both directions are tested. Refusing an `@` in a path as well is stricter than needed, but it fails safe (NOT_BOUND).
* **Nit 3 (focus with no target), fixed.** `my-calendar-page.tsx:73` now falls back to `#cal-root` when neither Connect/Reconnect nor the heading exists.
* **Nit 2 (wiring untested), left.** Reason: it fails safe, and Done when 7's staging walk proves it. Accepted; it stays a Nit.
* **Pre-existing 1 and 2.** Sent to the Lead as rows. Accepted.

**Nit R2-1 · `my-calendar-page.tsx:77` · bug class: focus not shown.**
* The new fallback target `#cal-root` has `outline-none`. In the one case where Dismiss lands there (the calendar is not available), keyboard focus moves to a container with no visible sign (WCAG 2.4.7, focus visible). Common practice for a `tabIndex=-1` landing container, and it happens rarely, so this is a Nit.
* No browser step exercises this fallback, because a local copy always has the calendar.
* Fix: use `focus-visible:outline-2` (or the team's focus ring) instead of `outline-none`, or focus the page's `h1`.

Reviewer: Approve 3f6c27a75a882aee67b1f7514f123fa1208562af

**Head moved, records only:** `git diff --stat 3f6c27a75a..666d86bd9f` touches only the PR body (`qa/reviews/claude-fervent-feynman-r2fxa8.pr-body.md`) and `qa/built/FO-3s6.md`. There is no code or test change and no new finding, so the round 2 verdict carries over to the new head.

Reviewer: Approve 666d86bd9ff53c393af5a7db38001ac3f00254a7

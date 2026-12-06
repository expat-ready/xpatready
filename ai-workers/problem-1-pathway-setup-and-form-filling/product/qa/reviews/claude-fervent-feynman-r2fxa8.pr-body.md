Shared contract changed: `ports/calendar.port.ts` `CalendarRefusedCode` gains `SCOPES_MISSING` (appended only). No migration.

**What and why.** R1.43 (a staff member's own calendar keeps the booking page honest), row FO-3s6, from its approved brief (`screens/FO-3s6/brief.md`, merged through #5435; Lead 41 approved it on 6 Dec under P-223 (4)). Google's real adapter (FO-3s2) was merged but bound nowhere: off `local` the calendar said "not available". This PR binds it on a server that has everything Google needs, and names a permission the person unticked on Google's page instead of "the sign-in did not work". It includes the challenge's B1, M1 and M2.

**Change.** All paths below are under `prototype/studio/`.
* `api/src/front-office/calendar/adapter.ts`: off `local`, `makeCalendarBinding` binds `GoogleCalendarAdapter` only when the Google client pair, the key ring and an https public address are all set (BR-1, BR-2). The address comes from `publicOrigin()`, which refuses an unset, unreadable or http `STUDIO_PUBLIC_URL` there (challenge B1).
  * Redirect = that origin + `CALENDAR_CALLBACK_PATH` (`/api/public/calendar/callback`). It never uses the localhost fallback.
  * Tokens are sealed by the ring's AES-GCM box. Providers are `["GOOGLE"]`. With any of the three missing, the answer stays `NOT_BOUND` as before. The fake is never used off local.
  * The binding gains `origin`. The health job's email link now uses it, so a break email off local never carries a localhost link (challenge B1, "the break email's link is localhost too").
* `api/src/features/front-office-calendar.ts`: hands `platformConfig().google` to the binding.
* `ports/calendar.port.ts` + `google.adapter.ts` (one line): a missing scope is refused with `SCOPES_MISSING`, not `PROVIDER_ERROR`.
* `calendar/routes.ts`: the callback sends `SCOPES_MISSING` to `?calendar=partial`. Nothing is stored (BR-4).
* `web/…/my-calendar/contract.ts`: `WORDS.back.partial` has the concept's §5 words. `my-calendar-page.tsx`: the header comment's outcome list, and the change below.
* `tests/check_fo3s2_google_adapter.ts` l.223 now expects `SCOPES_MISSING` (challenge M1).
* New `tests/check_fo3s6_google_binding.ts`, and one step added to `tests/check_fo3s5_calendar_browser.ts`.
* Module card rows: `api/src/front-office/MODULE.rows/FO-3s6.md`, `web/src/MODULE.rows/FO-3s6.md`. Also `qa/built/FO-3s6.md`.

Build discovery (outside the brief's "header comment only" for `my-calendar-page.tsx`): Done when 5 asks that "Dismiss returns focus". On main, Dismiss unmounted the notice and the focus fell to the page body. Dismiss now puts the focus on Connect or Reconnect, or else on the section heading (`tabIndex={-1}` on the three `h2#cal-state`). That is 8 lines in the same file. Build discovery 2 (CI `fast`, check_qa182_no_box_words, P-63): the concept's §5 text "leave every box ticked on Google's page" uses a word P-63 bans in any message the app shows. The notice now says "Connect again and allow every permission Google asks for." (the adapter's own wording); the meaning is unchanged. Card unchanged: the module card's frozen lines are untouched; the row files carry the additions.

**Done when** (each with its test):
1. `tests/check_fo3s6_google_binding.ts` 27/27 (exit 0) on 3f6c27a75a, case 1:
   * env test + pair + ring + `https://staging.sample.example` → a `GoogleCalendarAdapter` with providers `[GOOGLE]`; Google's consent URL carries `redirect_uri=https://staging.sample.example/api/public/calendar/callback` exactly.
   * Fails, each → NOT_BOUND: `STUDIO_PUBLIC_URL` unset, http, http localhost, https localhost, 127.0.0.1, [::1], 0, a wildcard, a user part, an IP, not an address; pair without ring; id without secret; no environment.
2. Same test, case 2: production with no pair (unset, or none handed over) → NOT_BOUND. Production with all three → Google. Every binding off local has `fake === null`. Local still binds the fake.
3. Same test, case 3, through `CalendarCallbackController`, the bound adapter and a scratch database:
   * A recorded Google token reply without `calendar.events` → 303 `/account/calendar?calendar=partial`, with 0 `fo_calendar_connection` rows.
   * Full scopes → 303 `?calendar=connected`, 1 row.
   * The token request's `redirect_uri` is the https one.
4. Same test, case 4: the stored token matches `sb1.v1.<iv>.<tag>.<ct>` (the ring's AES-GCM) and holds no token in clear. It opens with that ring. It is not `fake1.…`, and another ring cannot open it.
5. `tests/check_fo3s5_calendar_browser.ts` 24/24 (exit 0) on an isolated copy (fo3s5 :4435). The new step: `?calendar=partial` shows the §5 words, axe-core has no WCAG 2.2 A/AA violation, and Dismiss by keyboard removes it and focuses Connect Google. The 23 earlier steps still pass.
6. `run-suites.sh --changed` selects every suite (a shared contract), so the related suites ran by their usage lines (Checks below); ci runs the rest on the PR. `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
7. Manual, US$0, not a merge blocker: J-43 C1-C3 on staging with the Google test user, on an account with no mailbox connected (challenge m3). This waits on two founder steps: `STUDIO_PUBLIC_URL` on staging's task (its own pipeline PR, Lead's Q2) and the redirect address registered on staging's Google client. Until then staging stays NOT_BOUND by B1's rule. Production waits on PF-19gg and Google's verification of `calendar.events` (Lead's Q3).

stop after 3 tries on the same failing test, then ask the tech lead.

**Mutation** (each applied alone on 5d48b3cc0d in a scratch worktree, then reverted; check_fo3s6 back to 0 FAIL after each; on 3f6c27a75a also the loopback guard removed: 3 FAIL, the user-part check removed: 1 FAIL):
* The callback's `SCOPES_MISSING` → `partial` mapping removed: 1 FAIL.
* The fake box used off local instead of the ring's: 2 FAIL.
* The redirect built from the localhost `appUrl`: 2 FAIL.
* The https-origin guard removed: 5 FAIL.
* The client secret no longer required: 1 FAIL.
* `test` treated like `local` (the fake bound): 13 FAIL.
* Equivalent: the `startsWith("https://")` check in `httpsOrigin` (publicOrigin already refuses http off local) and `!s.ring` (with no ring, `signinKey` is null off local, so the guard still holds).

**Checks.** Related suites by their usage lines (`run-suites.sh --only`, 10 suites) on e98ba10662. The code is the same as the head; later commits change records only.
* PASS: check_fo3s6_google_binding 19/19 (27/27 after the round-1 fixes, with check_fo3s5 browser 24/24 again on a fresh copy, typecheck 0 new, eslint clean), check_fo3s5_calendar_browser 24/24, check_fo3s2_google_adapter 83/83, check_fo3s4_calendar_sync 70/70, check_fo3s1_calendar_schema 57, check_fo3_booking 133, check_fo3sr_routes 29/29, check_fo3st1_calendar_browser 32/32, check_pf1_module_routes 28/28.
* check_pf28_inputs: FAIL here on two lines outside this diff.
  * `plat_system_integration 0→11` during the probes: PF-119's integration checks store, merged 4 Dec.
  * DW2 on `POST /api/platform/complaints/:id/handler`.
  * Neither shares a file with this PR; the PR's ci runs it on GitHub's runners.
* typecheck.mjs: PASS (15 known, 0 new). eslint on the changed files: clean. graph.mjs --check: G1 0, G2 0, G4 0, G5 0. count-any: 413 at base, 413 now.
* Walk at 1440 px: the fo3s5 browser check (Not connected → partial notice → Dismiss → Connect Google → Allow → Connected …), exit 0. Screenshots stay on the copy under `product/screens/FO-3s5/screenshots/` (01b-partial-1440).

**Explainer.** On staging (and later production), once the server has Google's client, its key ring and its public https address, a staff member can connect their real Google calendar under My account › Calendar. Google's own page asks them to allow access, and they come back connected. If they untick one of the permissions, the page tells them plainly to connect again and leave every box ticked, and nothing is stored. A server missing any of those settings keeps saying the calendar is not available. It never sends Google a wrong return address.

**Plan.** (1) Duplicate check. (2) Port code, adapter refusal, check_fo3s2 line. (3) Binding and feature wiring. (4) Callback `partial`, words, page. (5) check_fo3s6 and the fo3s5 step. (6) Module rows, qa/built. (7) Suites, walk, mutation. (8) Reviewer and breaker on the exact head, fixes. (9) The Approve line staged for the Lead; hand-over comment. The CDK line for `STUDIO_PUBLIC_URL` is a separate pipeline PR for the founder (Lead's Q2), with no app code mixed in.

Duplicate check: read origin/main ae9a36f0da; searched BACKLOG.md (FO-3s*, R1.43), the open PRs' titles and branches (gh api pulls, 6 Dec: none names FO-3s6 or calendar), main's code (`calendar/adapter.ts` still NOT_BOUND off local; no `SCOPES_MISSING`) and qa/BUGS.md; none.

Docs read: none (no new library API; the Google adapter, oauth helper, Nest, Prisma and Playwright as already used here).

Not mine: FO-3s1/2/4/5 (merged); FO-3s45-n; PF-19gg (shared Google grant on disconnect); FO-3s3 Microsoft (R1.43-later, P-916); production's Google client (founder step, P-580).

**Review rounds** (my own Opus reviewer and breaker, REVIEW.md §6):
* **Reviewer round 1** on 5d48b3cc0d: Approve, 0 Important, 3 Nits, 2 Pre-existing. Journey score 9.5/10; the half point is the staging walk, which waits on the founder's steps.
  * Nit 1: an https loopback `STUDIO_PUBLIC_URL` still bound Google. Fixed in e4d94abf65, with 3 fail cases.
  * Nit 2: no test covers `calendarBinding()` or the health-job wiring. Left: it fails safe (the page says "not available"), and Done when 7's staging walk covers it.
  * Nit 3: with the calendar not available, Dismiss had nothing to focus. Fixed in 3f6c27a75a.
  * Pre-existing, for the Lead as rows: (1) a grant refused at the exchange (missing scope, no refresh token) is not revoked at Google; (2) the Gmail redirect still falls back to localhost off local (PF-19mc, challenge B1).
* **Breaker round 1** on 5d48b3cc0d: Approve, no Blocker or Major, 3 Minor.
  * m1: an IP, wildcard, loopback or user-part `STUDIO_PUBLIC_URL` bound Google. Fixed in 3f6c27a75a: only a public DNS name binds. 4 more fail cases; the stack's real address kinds still pass.
  * m2: as Nit 3, fixed.
  * m3: NOT_BOUND gives no reason. Left: the brief says "NOT_BOUND as now". A named reason would be a small follow-up if the Lead wants one.
* **Reviewer round 2** on 3f6c27a75a (the diff since 5d48b3cc0d only): Approve, 0 Important, 1 new Nit.
  * Nit R2-1: when the calendar is not available, Dismiss puts the focus on `#cal-root`, which shows no focus ring (WCAG 2.4.7). It is rare, and a local copy can't reach it. Left for a small follow-up, because a code change now would need a third round.
  * Later commits change records only.

**Questions**
* Question for the tech lead (the Q2 pipeline PR, not opened yet): `deploy/cdk/lib/service.ts` has three modes, not one line.
  * CloudFront edge: `STUDIO_PUBLIC_URL=https://<distribution's name>`.
  * No domain: `https://<load balancer's name>`.
  * Domain: only `*.staging.<domain>` has a record, so which host the app answers at is not known.
  * Recommendation: one pipeline PR that sets the edge and no-domain modes from the same value `PLATFORM_ADDRESS_SUFFIX` already uses, plus a `service.test.ts` case. The domain mode waits for your answer on its host. Tell me which mode staging runs and I open it.
* Question for the tech lead: is the Dismiss focus fix above acceptable in this PR? Done when 5 needs it. Recommendation: keep it (8 lines, same file, WCAG 2.4.3).

On the demo: nothing changes on :4400 (local keeps the fake). To try the new notice there, open `/account/calendar?calendar=partial`. Cost: US$0 (no live Google call, no secret, live AI off).

Context share: about 40% of this session.

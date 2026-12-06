# FO-3s6 · fresh challenge (skill screen-concept §B) of `concept-draft.md`

Independent challenger, did not draft it. Read on this checkout (origin/main 2a48711c3 + the draft): calendar/{adapter,routes,google.adapter,connections,health.job,fake-calendar-page}.ts, features/{front-office-calendar,platform-mailbox,front-office-booking}.ts, platform/oauth/oauth.ts, platform/config/settings.ts, platform/identity/session/links.ts, ports/calendar.port.ts, my-calendar/{contract.ts,my-calendar-page.tsx}, tests check_fo3s2/s4/s5, deploy/RUNBOOK-secrets.md, deploy/cdk/lib/service.ts, Dockerfile, BACKLOG rows FO-3s1..5, FO-3s45-n, PF-19gg, brief.md. Paths below are under `prototype/studio/` unless named.

## Verdict
**Build after these changes.** The gap is real and the binding is the right, small fix; but as drafted the bound adapter on staging would send Google a `http://localhost:4400/...` redirect (B1), and the touch list misses a merged test the new refusal code breaks (M1).

## Objections
**B1 · Blocker · the redirect address is localhost on staging.** What breaks: Connect Google on staging goes to Google with `redirect_uri=http://localhost:4400/api/public/calendar/callback`; Google answers `redirect_uri_mismatch` (or, if registered, sends the browser to the person's own machine). The break email's link is localhost too. Evidence (fact, high): `features/front-office-calendar.ts:26` `appUrl = STUDIO_PUBLIC_URL ?? http://localhost:…`; the task's environment sets no `STUDIO_PUBLIC_URL` (`deploy/cdk/lib/service.ts:232-242`; no hit for it anywhere in `deploy/` or `Dockerfile`, only in `tools/first-owner.ts`); `links.ts:2` claims "set by the stack" but the stack does not. The same default sits in `features/platform-mailbox.ts:15` (PF-19mc; not this row). Fix: build the redirect with `publicOrigin()` (`platform/identity/session/links.ts:11`: https required off `local`, 503 otherwise) and, off `local`, stay `NOT_BOUND` with a named reason when it refuses (BR-1 gains "and an https public address"); add test case 1b (env test, pair + ring, no `STUDIO_PUBLIC_URL` → NOT_BOUND). Setting `STUDIO_PUBLIC_URL` on staging's task is a CDK pipeline change the founder merges (Q1). Label: **Needed for the proof**.

**M1 · Major · a merged test breaks and is not on the touch list.** What breaks: switching the missing-scope refusal from `PROVIDER_ERROR` to `SCOPES_MISSING` fails `tests/check_fo3s2_google_adapter.ts:223` (`refusedAs(…, "PROVIDER_ERROR")`). Evidence: `google.adapter.ts:90`, test l.220-223. Fix: add `tests/check_fo3s2_google_adapter.ts` (one line, assert `SCOPES_MISSING`) to the concept's §2/§6 and the brief's touch list; also the "only the three words" comments in `routes.ts:11` and `my-calendar-page.tsx:5,31`. Label: **Needed for the proof** (if BR-4 stays).

**M2 · Major · "Needed for the proof" is claimed for BR-4 (`partial`) but the proof does not need it.** R1.43's Done when (qa/CAPABILITIES.md l.189) and J-43 C1-C3 are walked with every box ticked; `partial` is a UX improvement, not the capability. Judgment, medium: it is still worth keeping, because the current answer (`routes.ts:124-125` → "the sign-in did not work. Please try again.") gives no next step and a person who unticks loops; it costs a contract value, one appended port code and one Notice. Fix: keep BR-4, relabel it *Not built* (UX, EXPERIENCE "one clear next step") in §6b, so a review does not hold the merge on it; the fake's switch (brief: `ports/fakes/calendar.fake.ts`) is needed only if test 3 runs on the fake; test 3 on the Google adapter with a recorded token reply (as check_fo3s2 already does with `grantOnly`) needs no fake change. Drop the fake from the touch list. Label: **Not built**.

**m1 · Minor · "pair set, ring unset → NOT_BOUND" in env `test` cannot happen at start.** Off `local` the key ring is a required setting (`settings.ts:67` `s(…)`, RUNBOOK l.29: a missing one stops the app). Keep it as a unit case of `makeCalendarBinding` (defensive), but do not present it as a staging state. Label: **Not built**.

**m2 · Minor · production would bind the moment its pair is set, before PF-19gg.** PF-19gg (BACKLOG l.927) "waits on … before Google's production client is staged"; Q2 says this row binds on any server with the pair. Fix: one sentence in Q2/the PR: production's pair waits on PF-19gg and Google's verification of `calendar.events` (concept Q1). No code. Label: **Not built**.

**m3 · Minor · the manual walk may collide with the mailbox on the same Google account.** PF-19mc's mailbox disconnect revokes the grant (`platform/messages/mailbox/connections.ts:14`); a Google revoke ends every token of that client for the account, so the staging test user's calendar would go FAILED. Fix: walk J-43 with no mailbox connected on that account; say so in the PR. Label: **Needed for the proof** (evidence hygiene only).

## What is sound
* The gap is real: `adapter.ts:30` returns `NOT_BOUND` off `local`; nothing else binds a port; `calendar.port`, adapter, sync, health and screen are merged (FO-3s1/2/4/5) and the concept redoes none of them; FO-3s45-n, PF-19gg, FO-3s3 rightly kept out.
* Nothing else breaks when bound: no test asserts NOT_BOUND off local (grep of tests/); the fake page's start assert (`fake-calendar-page.ts:25-26`) concerns only `FakeCalendarPageController`, still registered on `local` only (`front-office-calendar.ts:56`); the browser leaves by `window.location.assign` (`my-calendar-page.tsx:43`), not governed by CSP; the callback is a top-level GET, so the `SameSite=Lax` sign-in cookie travels.
* Two production tasks: the state is sealed with the ring's AES-GCM box (`oauth.ts:79-92`), so either task opens it; the nonce store is per process (`oauth.ts:48-72`) but a replay to the other task still needs the browser's cookie mark (`routes.ts:118`, keyed by `signinKeyOf`, same in every task, `adapter.ts:22-26`, tested `check_fo3s4:446-455`) and Google takes each code once. Sound.
* Health job on staging: it reads only existing connections (`health.job.ts:46`), so it mails only people who connected, once per break (`broken_notified_at`); with Google's Testing mode that is one email a week to the test user (concept Q1), truthful. Registration is per runner (`front-office-calendar.ts:41-50`).
* BR-1 copies `gmailFor` (`platform-mailbox.ts:18-21`); BR-3 one adapter per server is how `calendarBinding()` already works (`front-office-calendar.ts:31-38`).

## Back-end plan
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Google bound off local | none (fo_calendar_connection, FO-3s1) | `makeCalendarBinding({environment, ring, google, publicOrigin})` | BR-1 + B1: pair AND ring AND https origin, else NOT_BOUND; never the fake | check_fo3s6 cases 1, 1b, 2 |
| Redirect | — | `${publicOrigin()}/api/public/calendar/callback` | BR-2 | case 1 (exact string) |
| Tokens sealed | tokenCredential | callback → `connections.connect` | AES-GCM box from the ring | case 4 |
| Partial grant | none stored | GET /api/public/calendar/callback → 303 `?calendar=partial` | BR-4, code `SCOPES_MISSING` appended | case 3 (recorded reply, adapter), check_fo3s2 l.223 updated, check_fo3s5 step |
| Done when | sync/health as merged | — | BR-5 | manual J-43 C1-C3 on staging (after Q1 and redirect registration) |

## Questions for the founder
1. **Staging's public address.** Recommendation: add `STUDIO_PUBLIC_URL=https://<staging host>` to the task in `deploy/cdk/lib/service.ts` (a pipeline file you merge), and register that host's `/api/public/calendar/callback` on staging's Google client. Until then the row merges with Google unbound on staging (NOT_BOUND by B1's rule) and the manual walk waits. Unverified: whether Google accepts staging's host if it is a no-domain load-balancer name.
2. **Partial-grant notice in this row?** Recommendation: yes, as *Not built* UX in the same PR (small); alternative: its own row after the binding.
3. (Concept Q1, 7-day Testing-mode tokens) Recommendation: accept on staging, as the draft says.

## Lead response
—

## Agreement
—

## Build discoveries
—

# Review: claude/runtime-demo-off (DEMO-OFF, Lead 43's ruling on #5518), round 1

Reviewed commit: `5012b290ac1d63359e2af7328d87f4afe9535e14` (diff `origin/main...5012b290`; merges into current main without conflict). Independent reviewer and breaker; I did not write it. Server-only change: no screen, so no journey score applies.

**0 Important, 1 Nit, 0 Pre-existing**

## Evidence
* `npx tsx --tsconfig api/tsconfig.json tests/check_demo_off.ts demooffrv 4486`: **12/12 passed**. Local control: load, Sample case, inbox, platform inbox and status answer 200. Production copy: reset gives 404 with an empty body and `runtime_case` keeps its rows. Inbox gives 404 with an empty body. The other 12 demo calls give 404. Health and session still answer.
* Breaker: own copy `demooffbk` on :4487 with the production() settings, `curl --path-as-is`. Stopped afterwards.
  * Bare 404 (the gate): `/api/demo/status`, `/API/DEMO/STATUS`, `/api/demo/./status`, `/api/demo/status.`, `/api/demo/status/`, `/api/demo/status;x`, `/api/demo/status?x`, POST `/api/demo/reset/`, HEAD, OPTIONS, PROPFIND, `X-HTTP-Method-Override`, and absolute-form `http://x/api/demo/status`.
  * Nest's problem-JSON 404, which means no route matched and no demo handler ran: `/api%2Fdemo/…`, `/api/demo%2Fstatus`, `/api//demo/…`, `/api/./demo/…`, `/api/x/../demo/…`, `/api/demo./…`, `/api/demo;x/…`, `/api/d%65mo/…`, `/api/demo%00/…`, `/api/demo%20/…`, and POST `//api/demo/reset`.
  * `GET //api/demo/status` and `GET /api%2Fdemo/status` return 200, but the body is the web app's `index.html` (the page fallback), not demo data.
* Every demo controller declares `api/demo…` (`main.ts:134`, `person-link.ts:541`, `demo-sample-case.ts:34`, `demo-reset-to-six.ts:7`, `demo-finished-story.ts:8`, `messages/demo-inbox.ts:54`, `billing/stand-in.ts:141`, and `forms.ts:538`+`:542` `demo/forms-story`). There is no global prefix, so no demo handler is reachable under another path. `api/system/firms/:id/demo` is a firm marker, not demo scaffolding.
* Order: `demoOff` is mounted at `main.ts:246`, before FO-2's limit, PF-28's input limit, `stripeRawBody` and Nest's own parsers, guards and middleware (those register at init). Only PF-23's logger runs before it.
* `offLocal` cannot throw at request time. `platformConfig()` is memoised, and `config/service.ts:11` loads it when the app is built, so a refused configuration stops start-up. It never fails open on a running server.
* The `check_qa621` edit still proves its point: the createCase gate is held by the persona-route 403 lines just above. The new line checks that a 404 with an empty body (`r.json()` gives null) writes nothing.
* Other suites: every isolated copy defaults to local (`isolated.sh:90`). The billing stand-in exists only on local (`runtime-ports.ts:43`), so its link is not lost off local.

## Findings
1. **Nit** (dangling reference): `api/src/demo-off.ts:5` points to `features/case-firm-door.ts offLocal`. That function is not in this branch or on main; it lives only on open #5518. Fix: name #5518, or match `platform/identity/session/service.ts:39`, which uses the same check.

## Questions (left-out work, P-582)
* Off local, the web app's Demo menu and start page call routes that now return 404. `web/src/runtime/link-page.tsx:241` (demo inbox) does not handle a 404, while `:243` (platform inbox) does. The PR body already asks this as a screens row.

Reviewer: Approve 5012b290ac1d63359e2af7328d87f4afe9535e14

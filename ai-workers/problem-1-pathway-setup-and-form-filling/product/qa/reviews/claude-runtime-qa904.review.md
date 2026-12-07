# Review: QA-904 (refused staff portal action, Problem Details `status`), round 1

Head reviewed: 7efd2d33e7ad8fc26abffd9f67b978fc6f16910b (branch claude/runtime-qa904). Reviewer: independent, did not write it.

0 Important, 1 Nit, 0 Pre-existing

## What was checked
* **Every caller of `refuse()` is covered.** All four (`api/src/platform/client-identity/staff/service.ts:88,97,106,218`: invite, resend, reinvite, the shared state-transition path) go through the one changed line `:278`.
* **No reader of the old string `status`.** `StaffApiError` takes the HTTP status from `res.status` (`web/src/modules/platform/session.ts:96-101`); the panel tests `e.status === 409` on that number and refetches (`web/src/modules/platform/client-access/panel.tsx:41-44`); no web, test or contract file reads `body.status` from a PORTAL_STATE answer (`tests/check_pf4ps_access_panel_browser.ts:203` reads only `code`). `tests/qa/qa_r162_walk.cjs:131` expects `status === 409`, so it now agrees.
* **The test proves the fault.** `tests/check_pf4pw_portal_access.ts:178`: run at head, 74 passed, 0 failed. With `accessState: status` put back to `status` it fails (`"status":"PENDING_ACTIVATION"`), 73 passed, 1 failed. Scratch database on :54329; :4400 not used; live AI off, US$0.
* **The name `accessState`.** The GET access-state answer calls the state `status` because it is a resource; inside Problem Details `status` is reserved for the HTTP code (RFC 9457 §3.1.4), so the 409 needs a different name. `accessState` says what the value is, and the panel does not read it (it refetches). I see no problem for readers.
* **Root cause or symptom:** it fixes the root cause of this bug (the caller put a member named `status` among the extras). The way it can happen again is still there (see N1).

## Findings
**N1, Nit, bug class "reserved member overwritten".** `api/src/platform/identity/keys.ts:63`: `problem()` spreads `...extra` after `status`, so any caller can still replace `status`, `type`, `title` or `detail`. A search of `api/src` found no other single-line caller doing it today. Fix (later row, not this PR): spread `extra` first, or reject the reserved keys in `problem()`.

## Questions (left-out work, P-582)
* Whether `problem()` should guard the reserved members (N1) is a possible row for the Lead.

Reviewer: Approve 7efd2d33e7ad8fc26abffd9f67b978fc6f16910b

# Break report: L-60, the firm's payment settings set-up (round 1)

PR #5693, branch claude/friendly-wozniak-dtnni6, head 537fa15c7d (base 7f07ae66f6). The break agent, 7 Dec 2026.
Isolated copy `br60` on :4442 (`PLATFORM_IDENTITY=local`), started fresh twice, stopped at the end. Sample firms only;
live AI off; US$0. Playwright through `acceptance/lib/launch-options.cjs` `chromiumOptions`. Screenshots were taken in
the session's scratchpad (not committed). Code read: `git diff 7f07ae66f6..537fa15c7d`. Scope: the routes and screen
parts this PR builds (P-26); the shared "Confirm it's you" dialog and Card payments are not findings here.

## Findings

No Blocker. No Major.

**m1 (Minor): the "Set up payments" button is 36 px tall at 375 px (UXL-09 "touch targets", P-795 asks 44 px).**
Repro: Owner (user-R, sample-firm, no settings row), viewport 375x900, open `/money/settings/getting-paid`, measure
`[data-set-up-payments]`. Observed: `{"width":128,"height":36}`. Expected: at least 44 px, as the trust question's Yes/No
buttons on the same page (`max-sm:h-11`, `trust/question.tsx:69-70`). It is the page's only action for a new Owner.
File: `web/src/modules/client-money/settings/set-up/section.tsx:76` (no `max-sm:h-11`).

**n1 (Nit): a non-JSON body is ignored, not refused.** Repro: Owner, `POST …/money/payment-settings` with
`content-type: text/plain` (or no content type) and body `firmId=x`. Observed: 200 `{"saved":true,"created":true}`.
Expected per the PR claim "a body with any field is refused": 400/415. Harmless (the body never reaches the write; the
firm comes from the session; Bearer auth, so no CSRF), but the claim is wider than the code: `service.ts:53`
(`body ?? {}` turns "no parsed body" into `{}`).

**n2 (Nit): the audit line's `after` is a hard-coded copy of the schema defaults**, not the row written.
`service.ts:60`. If a migration changes a default (say `due_in_days`), the audit line would state the old value. Reading
the created row (already re-read at :61) and recording it would keep it true.

**n3 (Nit): dead code in the check.** `tests/check_l60_payment_settings.ts:49-50`: the PlatformClock subclass overrides
`now()` with plain `Date.now()` and never uses `ahead`; the step-up case works only because the service's own clock
(:58) adds `ahead`. The check also builds the service by its own factory, so `features/client-money-settings.ts`
(the real wiring of PlatformClock into the step-up) is covered only by `feature.controllers[0]` identity, not by a call.

**n4 (Nit): check order.** A stale-sign-in Owner sending `{"firmId":"x"}` gets 422 (body) rather than 401 (step-up)
(`service.ts:52-54`: Owner, then body, then step-up). Not wrong; noted so the order is a decision.

## What I tried that held

API (curl against :4442):
- Roles: Case Officer (user-O), Case Manager (user-T), and user-T re-granted in turn ADMIN, BILLING_FINANCE, READ_ONLY
  (old grants ended in SQL): every POST 403 `OWNER_ONLY` "Only the firm's Owner sets up payments."; every GET 200
  `{saved, savedAt}` only. Owner role ended mid-session (SQL `ended_at`): next POST 403; restored: 200. No row, no audit.
- Another firm: sample-solo's Owner GET reads its own `saved:false` while firm A is saved; `?firmId=…&firmKey=sample-solo`
  in the query is ignored. Forged token 401. PUT/PATCH/DELETE 404.
- Stale sign-in: sample-solo Owner's token after >5 min: POST 401 `STEP_UP_REQUIRED` ("Confirm it's you … Setting up
  payments needs a sign-in in the last 5 minutes."), no row. Older token after a new sign-in: 401 `SIGNED_IN_ELSEWHERE`.
- Bodies: `null`, `"x"`, `0`, `false`, `{bad` → 400 `BODY_NOT_JSON`; `[]` → 422 "This must be an object."; `{"__proto__":
  {"x":1}}` → 422 naming `__proto__`; `{"constructor":{"prototype":…}}`, `{"firmId":…}` → 422 naming the key; 5,000 extra
  keys → 422 (1.7 KB answer); 2 MB string → 413. No row in any case. Empty POST → 200 (as claimed).
- Concurrency: 50 parallel POSTs on a firm with no row → 1 `created:true`, 49 `created:false`, 1 row, 1 audit line
  `payment_settings.created`. 20 POSTs racing one `PUT …/trust/answer {"answer":"YES"}` → PUT 200, trust stays YES,
  `updated_by` unchanged; later POSTs never reset trust (also covered by the check).
- Deleting an answered firm's row is refused by the database trigger (`money_trust_answer_move`): trust cannot be reset by
  removing the row.
- `tests/check_l60_payment_settings.ts` run locally: 12 passed, 0 failed.

Browser:
- Case Officer at 1440 and Case Manager at 375: "Set up payments" heading, "Your firm's Owner has not set up payments
  yet.", no button, no trust question.
- Owner at 375: button reached by Tab; Enter plus a double click at the same time → exactly 1 POST; "Saved: Payment
  settings saved. You can now answer the trust question." gets focus; trust question appears; reload shows no set-up
  section and the trust question. No horizontal scroll (scrollWidth 375).
- Owner at 1024: Yes on Getting paid → "Saved … Trust is in the Money menu."; menu reads Invoices | Payments | Trust |
  Getting paid | …. At 512 px wide (1024 at 200 % zoom): no horizontal scroll.
- Invoices, Owner, no settings: Yes → "Set up payments first: … Nothing was changed." with the link; link reached by
  keyboard, Enter → `/money/settings/getting-paid` with the set-up section.
- Step-up at 1024 (stale Owner, sample-solo): click → "Confirm it's you" dialog; Cancel → dialog closes, focus back on the
  button, nothing sent; Escape → same; open the dialog, go to Invoices, Back → no send, section still shown; "Sign in
  again" → exactly 1 POST under the new sign-in, "Saved", trust question shown, still on Getting paid. One audit line per firm.

## Verdict

**Approve** (no Blocker or Major; one Minor and four Nits, none of which can reset trust or a saved field).
m1 36 px set-up button at 375 · n1 non-JSON body accepted · n2 audit `after` hard-coded · n3 dead clock in the check · n4 body checked before step-up.

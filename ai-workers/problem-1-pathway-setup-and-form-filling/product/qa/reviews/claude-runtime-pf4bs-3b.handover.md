# Hand-over: PF-4bs after part 3b's QA PR (runtime lane, 3 Dec)

**In flight.** Branch `claude/runtime-pf4bs-3b` holds QA-831 (one neutral password refusal), QA-833 (`sign_in_refused` with `wrong_code` / `old_code`) and qa I's W5 as a browser test. The PR body is `qa/reviews/claude-runtime-pf4bs-3b.pr-body.md`. The Founder desk opens the PR and marks it ready, and the Lead posts @claude review after any fix. Review r1 was Changes; its Important is fixed with a fail test in 0945a5cfc.

**Next: part 4 (API only, its own PR; BACKLOG PF-4bs "Part 4").** It needs the following.
* `POST /api/platform/session/callback` takes `{code, password}`, today `CallbackInput = strict({ code })` in `api/src/platform/identity/session/routes.ts`. On Cognito the steps are:
  * `redeem(code)`, then `pg_advisory_xact_lock(hashtext(sub))` with `lock_timeout` 5 s.
  * `AdminGetUser` must say `FORCE_CHANGE_PASSWORD`, else 401 `SIGN_IN_CODE_REFUSED`.
  * `AdminSetUserPassword` with `Permanent`. A policy refusal is a 422 naming the rule, and the code stays usable (`OneTimeCodes.giveBack` in `provider.ts`).
  * Then the set-up step, which is the `step: "set-up"` answer the sign-in card already handles.
  * The local stand-in needs its own path (today it signs in straight away with `secondStep: true`).
* `POST /api/platform/staff/:id/set-password-link`: needs `agent/staff:manage`, is audited, and sends through `MailPort`. It goes only to the address Cognito holds for that `sub`, and only when that equals the staff row's email; otherwise 409.
* `tools/first-owner.ts` (staging's first Owner). Refused in production, once any staff member of the firm has signed in, and by the seat check. Has `--resend`.
* Absolute links from `STUDIO_PUBLIC_URL`, refused in production when it is unset.
* The tests are `tests/check_pf4bs_callback.ts`, per the BACKLOG row's part 4 Done-when lines.

**Then: part 3b's web half (on top of part 4).**
* `web/src/modules/platform/callback-page.tsx`: `{code}` → a set-password form → `{code, password}` → the set-up step of `password-sign-in.tsx`, reused.
* A replayed or expired link shows the door's words and the way to ask for a new link.
* A password the policy refuses shows the rule, and the code stays usable.
* The "Send a new set-password link" button on the staff page: only for an `agent/staff:manage` holder and a person still in `FORCE_CHANGE_PASSWORD`; it says that the link was sent, and on a 409 that the address differs.
* QA-832 (Lead 6: fixed here): the fifth wrong code should say "Too many wrong codes", not "That took too long".
* 3a's Nits:
  * a check for an empty set-up key (m-b);
  * a check for Copy key's status words (m-d);
  * `!b.key.trim()` at `password-sign-in.tsx:64`.
* The tests are `tests/check_pf4bs_callback_browser.ts` at 1440 and 375 px, keyboard only, axe clean.

**To confirm on staging:** whether a real Cognito pool answers a reused code with `ExpiredCodeException` (→ `old_code`) or `CodeMismatchException` (→ `wrong_code`, which is acceptable per Lead 6).

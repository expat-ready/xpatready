# PF-4pa part 2 (#4759): answers to the Copilot review

Answered by the runtime lane, 3 Dec. The fixes are in the commit after c427a3f69; see the PR's head. Each fix has a test in `tests/check_pf4pa_activation.ts`, and removing the fix makes that test fail.

1. **`sign-in.ts:85`: the firm closed during sign-in (comment 4781379744).** Fixed. The transaction now re-reads the firm under a share lock (`select status from platform_firm … for share`) before it touches the account. If a closure is still in progress, the sign-in waits for it to commit and then sees it. A `DELETED` firm answers 401 `FIRM_CLOSED`, and no token is issued, no `last_sign_in_at` moves, no audit line is written and no `SIGN_IN` event is recorded.
   - Test, fail case: "a firm closed while the sign-in waits on the firm row → 401 FIRM_CLOSED, no token, last sign-in unmoved, no line, no event". Another connection holds an uncommitted closure, and the test polls `pg_locks` until the sign-in waits.
   - Test, pass case: "the firm open again, the same client signs in".
   - Mutation: without the `DELETED` check in the transaction, the fail case fails (81/1).
2. **`routes.ts:50`: no `Cache-Control: no-store` on a response with a token (comment 4781379802).** Fixed. `@Header("Cache-Control", "no-store")` is now on `POST /api/portal/session/sign-in`, as on the staff sign-in doors. It is also on part 1's activation door (`POST /api/portal/invitations/:firmKey/:token/activate`, same row PF-4pa), which returns a session as well.
   - Tests: a sign-in's 200 and activation's 200 are `no-store` (pass), and a refused and a limited sign-in are `no-store` too (fail side).
   - Mutation: without the header on sign-in, both tests fail (80/2).

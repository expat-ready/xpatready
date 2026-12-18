Title: runtime: STAGING-STAND-IN-SIGNING — staging (test) binds the stand-in signing page; production never does

**Row:** `product/BACKLOG.md` › STAGING-STAND-IN-SIGNING (finding: STAGING-SIGNING-RAIL). Film path now (P-1102): the Maple walk's retainer signing, film scenes 3-6. Brief: Lead 15, 18 Dec 08:4x IST. US$0, no vendor call, live AI off.

**Finding (Lead 15, confirmed on main):** staging runs with `PLATFORM_ENVIRONMENT=test` (`deploy/cdk/lib/service.ts:190`) and the deploy supplies no BoldSign webhook secret, so `signingChoiceOf` returned `"fake"`: the in-memory rail whose links point at `signing.fake.invalid` and never open. The stand-in page (`"fake-page"`) was bound only for `local`.

**What changed**
1. `api/src/front-office/signing/choose.ts`: `signingChoiceOf` binds `"fake-page"` for `local` **and `test`** (`STAND_IN_ENVIRONMENTS`). BoldSign still wins when both its secrets are set, in every environment. Production and an unset environment keep today's behaviour: the in-memory fake, never the stand-in page.
2. `api/src/front-office/signing/fake-page.ts`: the page's start guard (`assertStandInPageAllowed`, Lead 29 on #3490: fail closed) and its request-time check follow the same list: allowed in `local` and `test`; production, unset and any other value still stop the start / answer the one 404.
   * Found by `check_pf24w_environment.ts` (J-15 W1): on `test` the page's controller is now made at start, and its constructor read `process.env.PLATFORM_ENVIRONMENT`, a second read. The page now reads it through PF-24's loader (`platformConfig()`), as the feature already does; tests swap the source with `useStandInEnvironment` instead of writing `process.env`.
   * On screen: "This is a stand-in signing page for a test copy or staging. It is not a real signature service." under the existing heading "Test signing page (no real signature)" (kept: browser suites read it). No vendor named, no legal claim (Unconfirmed: no counsel). Recording mode may hide the label (P-1047); the film's fictional-firm line covers it (P-1019).
3. `signingFrameOrigin` / `security-headers.ts` frame-src: unchanged and still right. The stand-in page is same-origin (`'self'`); `test` adds no origin. BoldSign's page stays the only other origin (ST5).
4. No CDK change, no new secret, no BoldSign account (P-1006). Comments only in `features/front-office-signing.ts`, `signing/port.ts`, `tests/check_forms_qa53.ts`.

**Tests**
* `tests/check_fo6v_bind.ts` (36 passed): new ST1 test→fake-page (and its port's link opens `/api/public/sign-fake/…`), ST2 local→fake-page, ST3 production (and unset) → never fake-page, no frame origin, ST4 both BoldSign secrets → boldsign in test/local/production, ST5 frame-src, ST6 the feature registers the page on `test` and starts, never on production. The C1 lines that said `test → fake` now say `test → fake-page` (the rule this row changes) and add production → fake.
* `tests/check_fo6_fake_page.ts` (22/22): the "no stand-in page in test" line is now "registers it on staging (test)"; "no page in production" stays; the start guard is checked against `production`, unset, `""`, `staging`, `Local` (all refused) and `local`, `test` (allowed); new: on `test` the controller is made and a live nonce opens the page; with no environment the controller cannot be made and the page is 404; the page says "stand-in signing page" and names no vendor. No assertion was removed for production.
* **Mutation (Done when):** `signingChoiceOf` with `test → "fake"` (only `local` → fake-page) makes `check_fo6v_bind.ts` fail: **32 passed, 4 failed** (ST1, ST6 and the two C1 lines). Restored → 36 passed.
* Local run (this cloud copy, PostgreSQL 18 on :54329): `check_fo6_fake_page`, `check_fo6v_bind`, `check_fo6v_adapter`, `check_pf24w_environment`, `check_fo6_door`, `check_fo6_signing`, `check_fo6_signing_port`, `check_forms_qa53`, `check_boldsign_relay`, `check_dd1a_security_headers`, `check_fo6j_sign_then_pay`, `check_fo6ds_r154_browser`, `check_fo6cs_signing_page_browser`, `check_pl13_pay_sign_mobile_browser`: all PASS. `npm run typecheck`: no new type errors (15 known). eslint on the changed files: clean.

**Permissions path:** the change opens the existing public route `POST|GET /api/public/sign-fake/:doc/:signer/:nonce` on staging (its only key is a 256-bit, 10-minute, single-use nonce held in the process's memory; never in production). Breaker run before review: `qa/reviews/claude-staging-stand-in-signing.break.md` (on 00f0433732): **0 Blocker, 0 Major, 4 Minor**; 9 planted breaks, the named mutation among them, all caught by the suites.
  * m1 fixed: a new line in `check_fo6_fake_page.ts` checks that the page's own environment source is PF-24's loader (`platformConfig().environment`). The breaker's plant (the page always answering `test`) now fails it: 22/23.
  * m3 fixed: the route's `@OpenRead` text and the test labels say "local copies and staging only (never production)", not "local only".
  * m4 hardened: `STAND_IN_ENVIRONMENTS` is frozen. `useStandInEnvironment` stays as an exported test seam, the same pattern as `useSigningPort`. No route reaches it.
  * m2 open, for the Lead: signing on staging works on **one task only**, and nothing says so at start. The CDK default is 2 tasks; staging runs 1 by the founder's choice (`-c xr:serviceTasks=1`). A deploy without that flag gives 2 tasks, and then a link can land on the other task and get a 404. This row makes no CDK change (P-1006).

**Staging notes (for the walk):** the fake's envelopes and nonces live in one process's memory, so the walk works on staging's one task (`xr:serviceTasks=1`, the founder's choice) and a deploy or restart in the middle of a signing ends that signing (send again). With 2 tasks behind the load balancer a link could reach the other task and answer 404. Links use `STUDIO_PUBLIC_URL`, which the deploy sets in every mode.

**Done when (open after merge):** after the staging deploy the desk signs one Maple retainer on staging on the stand-in page (screenshot).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoEK686sqcrNtToUGD

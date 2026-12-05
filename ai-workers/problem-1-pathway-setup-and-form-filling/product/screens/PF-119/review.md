# PF-119 part 1 (R1.119, the Integrations status page): review, round 1

Reviewed: `claude/screens-pf119-integrations` at 38a61af8341b4bad553c1f669b23b61596d688c1, diff against origin/main 4b161555b2 (12 files). Reviewer: a fresh context that did not build it. Rules: root `REVIEW.md` (wins on severity, rounds and stopping), screen-review and journey-test skills (no screen in this part, so D1–D20, the BIC table and the browser walk are N/A; part 2 carries them). **Risky PR** (a migration and a permission key, REVIEW.md §5): each Important must be fixed or resolved with a one-line reason before Approve.

**4 Important, 3 Nit, 2 Pre-existing**

## Evidence run
* `tsx --tsconfig api/tsconfig.json tests/check_pf119_integrations.ts`: **20 passed, 0 failed** (exit 0).
* My own scratch run (deleted after): the feature's real providers (`features/platform-integrations.ts`) built against the walled `Db` with `wallUnscopedQueries()`. The job registers `platform.integrations.check` with `*/5 * * * *` UTC. `runAll()` inside `asJob(...)` writes 10 rows as the app role, and `list()` reads them. `xr_data` holds INSERT, SELECT and UPDATE on the table, with no DELETE. An upsert under an empty firm passes the `plat_system_no_firm` policy.
* Redaction probe with 12 error shapes (results under Important 4).
* No live call, no port 4400. US$0. `tsc` on the whole API ran out of memory on this machine, so the typecheck is not confirmed here (CI runs it).

## Important
1. **A check reads "Working" when the bound adapter cannot work.** Bug class: the check reads a weaker rule than the chooser on main. Each line below is a case where the page says Working on a test or live server while the service refuses every use:
   * `adapters.ts:137-140` email: Working if SES `GetAccount` answers. On main, `emailAdapter` gives SES no sender (`messages/send/channels.ts:20`), so `sesEmail.deliver` throws "no verified sender is set" on every send (`channels/email/ses.ts:43`). The plan itself says this check should read Not working (`plan.md:17`).
   * `adapters.ts:174-178` payments: Working on the secret key alone. Main needs the webhook secret as well, or billing's webhook is shut (`firms/runtime-ports.ts:39-41`, `notReady`). The card rail needs the key and `PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET`, or it binds the fake rail with card payments off (`features/client-money-card.ts:44-50`).
   * `adapters.ts:152-155` sign-in: Working on a pool id alone. `CognitoIdentity` refuses every token when there is no client id or the pool is not in ca-central-1 (`identity/cognito.ts:26-28`), and the firm pool's `PLATFORM_COGNITO_CLIENT_ID` is optional in `config/settings.ts:48`.
   * `adapters.ts:162-167` AI: the row says the check "reads the key's presence and the last call's outcome". It reads only `STUDIO_AI_LIVE`. With live runs on and no key file (`p2/guard.ts:398-402` refuses), it reads Working "none yet".

   **Fix:** read each bound adapter's own readiness instead of re-deriving it: `BILLING_PORTS.notReady`, `cardRail().notReady`, the identity port's not-ready reason, and a `sender` input that is null today. For AI, check that the key file exists (never read it). Not ready reads Not set up, with the setting named. Add a fail case for each to `check_pf119_integrations.ts`; today no case has a half-configured server.
2. **The Background jobs line can never turn red, and every row can go stale without saying so.** Bug class: a check that cannot observe its own failure. The check runs inside the job queue (`features/platform-integrations.ts:71`). `PlatformJobs.ready()` fails only when the runner is not started (`jobs/platform-jobs.ts:64`), and then no check runs at all, so nothing is written. `list()` (`checks.ts:290-301`) keeps showing the last Working rows with no age judgement. The fail test at `check_pf119_integrations.ts:623-625` therefore proves a state that cannot be reached in production. SA-08 §3.2 asks for "how many jobs are waiting and how many have failed, so a stuck queue is visible". `plan.md:27` promised waiting and failed counts, and they are not built. **Fix:** in `list()`, a row whose `checkedAt` is older than a Sample limit (for example 3 runs, 15 minutes) reads Not working "the checks have not run since <time>". At minimum this applies to jobs; the other rows get a stale marker. Add the waiting and failed counts to the jobs facts (main's `stuck-check.ts` or pg-boss counts). Test it with the clock moved past the limit and no run (pass and fail).
3. **The permission key is not the requirement's key.** Bug class: contract name drift. SA-08 v2.13 §10 (`domain/requirements-2026-11-02/.../SA-08-...md:759`) names it `system/integration:view` in the singular, like every `system/*` key seeded on main (`firm:read`, `breach:read`, `platform-config:view` …). The PR seeds `system/integrations:view` (`migration.sql:401`, `rollback.sql:427`, `routes.ts:337`, test `:525`). **Fix:** rename it in all four places and in the plan and PR body. The roles are right: SA8-D15 (SA-08:103), SA-8-41 (SA-08:474) and SA-07 v2.17 Appendix A (:907) all give the Owner, Admin and Support, so Question 1 is settled by the sources.
4. **A provider's error text is stored nearly as given, against the house pattern.** Bug class: provider text not reduced. Main's SES adapter keeps only an error's name and HTTP status, because "the SDK's text can quote a request" (PF-23, observability; `ses.ts:57-60`). Here the full message goes through `redact()`, which passes these unchanged:
   * an AWS account id in an AccessDenied ARN (`arn:aws:sts::123456789012:assumed-role/...`)
   * internal IPv4 and IPv6 addresses (`ECONNREFUSED 10.0.12.34:443`)
   * a bearer token under 32 characters
   * Stripe `cus_` and `acct_` ids
   * a short stored-file path that holds a client's name

   **Fix:** in `realProbes` (`adapters.ts:193-214`), catch each SDK error and throw only `${name} ${$metadata.httpStatusCode}` (plus a fixed words map, for example AccessDenied → "the server's role may not ask this"). Keep `redact()` as the second net and add the ARN and IP shapes to it. Add these shapes to the redaction test.

## Nit
1. `checks.ts:262-268`: the time limit decides the answer but does not stop the work. Nothing is written after the limit (the upsert waits for the race, `:272-285`, which I checked), but a hung probe keeps its socket. `fetch` has no signal (`adapters.ts:204`), and the S3 and SES clients have no `requestTimeout` and are never destroyed (`:195-201`). This repeats every 5 minutes. Fix: `AbortSignal.timeout(CHECK_LIMIT_MS)`, `requestHandler: { requestTimeout, connectionTimeout }`, and `client.destroy()` in `finally`.
2. AUD-3 (the audit backlog's firm-data declarations): `IntegrationsController.list`'s `@NoFirmData` is correct, but `check_aud3_access.ts:227-229` does not load this feature, so the new opt-out is outside the list where "a new opt-out must be added here". Add the feature there, or leave it as the PR's named Lead question.
3. `adapters.ts:144` and `features/platform-integrations.ts:63` restate main's rules (and lower-case `PLATFORM_FILES`, which `files/choose.ts:36` does not). Call `filesAdapterOf()` and reuse the `emailAdapter` rule instead, so there is one rule each.

## Pre-existing (logged, not for this PR)
1. `messages/send/channels.ts:20`: SES gets no sender, so every email outside local is refused (already named in the PR and in P-842's note).
2. `front-office/signing/handlers.ts:13`: BoldSign is never bound, so e-signing uses the fake everywhere (named in P-842).

## Checked and holding
* Each Done-when line has a pass and a fail case, and the run passes 20/0. The exception is the jobs fail case (Important 2).
* No check sends a message or calls a model. `CheckInputs` holds no mail port and no model caller, and the probes are SES `GetAccount`, S3 `HeadBucket`, the Cognito JWKS GET and Stripe `balance.retrieve`, all read-only.
* The migration is additive. It has FORCE row-level security, `plat_system_no_firm`, and DELETE and TRUNCATE revoked. The DO block is PF-8b F7's shape. Rollback and re-apply are tested, and so is `migrate diff`.
* POST, PUT, PATCH and DELETE answer 404 and change nothing. A firm token gets 403 and no session gets 401.
* Job registration follows `platform-erasure.ts`.

## Questions (left-out work, for the Lead)
1. The audit archive (`plan.md:25`) is in the survey but not in `adapters.ts`. Is it added, or left out with a reason?
2. SA-08 §3.2's mailbox apps, WhatsApp and invoice copies lines are not listed (no adapter on main). Do they need an X-row?
3. On deploy, the task role needs `ses:GetAccount` and `s3:ListBucket`, or those lines read Not working (AccessDenied). `HeadBucket` is a billed S3 request class: about 8,640 a month, under US$0.01. Is that accepted as "US$0"?
4. Alerting (SA-8-27) and part 2 (the page) are already named in the row.

## Journey test (reviewer role; the one score for this check)
There is no screen, so I walked the API as our Owner, Support and Auditor, a firm user and no session (the suite's app, plus my wiring run). The Owner reads the list, the Auditor gets 403 and a firm user gets 403. Each item that is not Working has a what-to-do line, and a failed check keeps the last success time. Answers came back in 13–31 ms.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Owner GET 200, every service listed |
| Next step obvious | ½ | What-to-do lines are present, but a wrong Working hides the next step (Important 1) |
| Plain words | 1 | State words and what-to-do lines |
| Feedback and state | ½ | A stale row is not marked as stale (Important 2) |
| Correct data | ½ | Wrong Working on half-configured servers (Important 1) |
| Error recovery | 1 | Failure recorded, last success kept, back to Working afterwards |
| Accessibility and screen sizes | N/A | Part 2 |
| Speed | 1 | 13–31 ms |
| Visual quality | N/A | Part 2 |
| Trust and sources | ½ | Raw provider text (Important 4) |

**Score: 6 of 8 applicable criteria, 7.5/10 scaled. Below the pass line of 8.** The fixes for Important 1, 2 and 4 raise it. Not tested: the browser criteria, a screen reader and an intended user's walk (D17 and D20 stay with the founder), and `graph.mjs` (it writes `GRAPH.md`, which is outside the files I may write).

**Verdict: Block.** In REVIEW.md §4 terms this is Changes: four open Important findings, each with a clear fix. To fix: Important 1 (wrong Working), 2 (the jobs line and stale rows), 3 (the key name), 4 (the provider's error text), each with a failing test first.

Reviewer: Changes 38a61af8341b4bad553c1f669b23b61596d688c1

# PF-119 part 1: break report (R1.119, integrations status)

Branch `claude/screens-pf119-integrations` @ 38a61af834, diff against origin/main 4b161555b2. Breaker: qa, 4 Dec 2026. Cost US$0: no provider was reached and no model was called.
Scope: PR body `qa/reviews/claude-screens-pf119-integrations.pr-body.md` and `screens/PF-119/plan.md`. The page itself is part 2, so it is out of scope here. There is no concept.md for this row, so the PR's "What changes" and "Done when" lists set the scope.
Paths below are under `prototype/studio/`. Scratch scripts: `studio/var/pf119-break/` (git-ignored): `redact_attack.ts`, `redos.ts`, `race.ts`, `config.ts`, and `http.ts` (a copy of the check with added attacks).
Runs: the branch's `tests/check_pf119_integrations.ts` passed 20/0. The isolated copy `pf119brk` ran on :4471 (TTL 20 min) and was stopped. Its database and files are gone and no `pf119` database is left.
Note: while this ran, someone else left uncommitted edits in the worktree (12:00 UTC: the key renamed to `system/integration:view` in checks.ts, routes.ts, migration.sql, rollback.sql and the tests). All results here are for commit 38a61af. Those edits were not tested.

## Findings

**M1 Major: on every test or live server, Email shows "Working" while no email can be sent.** Outside local, `PLATFORM_SES_REGION` is required (`config/settings.ts:52,157`). So SES is always bound there, and always without a sender (`features/platform-messages.ts:34`). Because of that, `deliver` throws "no verified sender is set" on every message (`messages/channels/email/ses.ts:42`). The check only asks GetAccount and reports WORKING.
- Run: `var/pf119-break/config.ts`, "prod SES (no sender on main)" gives `email WORKING {"adapter":"Amazon SES",…}`.
- The plan says this case should read Not working with what to do (`screens/PF-119/plan.md`, Email row). The PR names the gap under "Found on main" but the code does not report it.
- `api/src/platform/integrations/adapters.ts:46-48`. Expected: Not working (or Not set up) with "set a verified sender". Actual: Working.

**M2 Major: when the job queue is down, the "Background jobs" line can never show it, and every other line goes stale without saying so.**
- `runAll` runs only inside the `platform.integrations.check` job (`features/platform-integrations.ts:30`). So the jobs check (`adapters.ts:80`) only runs when the queue is working, and its NOT_WORKING branch cannot happen in the app.
- If the runner stops or the schedule is lost, `list()` (`checks.ts:72-83`) keeps serving the last rows with no staleness rule. Every line, including "Background jobs: Working", stays as it was.
- A server whose job never ran says "The first check runs within 5 minutes of the server starting" forever (`checks.ts:74`).
- Expected: a row older than about 2 intervals reads as stale or not checked, or the jobs line is read live at GET time (`PlatformJobs.ready()`). This is the stuck-queue case SA-08 §3.2 asks to make visible.

**m1 Minor: the redaction regexes run in polynomial time, on the API's one thread.** `EMAIL` and `CREDENTIAL_URL` (`api/src/platform/integrations/redact.ts:3-4`) run over the whole error text before it is cut to 300 characters (`:11-12`).
- Measured with `var/pf119-break/redos.ts`, on text like `"a@a@…"`: 2,000 characters take 0.8 s, 4,000 take 6.9 s, and 10,000 take 108 s.
- With no `@`, `"a.a.…"` at 50,000 characters takes 2.4 s.
- `redact` runs in `one()`'s catch (`checks.ts:46`), so the whole API stops answering for that time.
- How it gets there: the AI check passes `drafting_job.message` through. Main writes that message with no length limit in places (`pqr-drafts.ts:240` `out.note`, `finder.ts:311`), up to 1,000 characters elsewhere, and provider error text is not bounded either.
- Fix shape: cut the text, by code point, to about 1,000 characters before any regex runs.

**m2 Minor: Payments shows "Working" while card payments are off.** The card rail needs both the key and `PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET`, which is optional (`features/client-money-card.ts:43-50`). Billing's webhook needs `PLATFORM_STRIPE_WEBHOOK_SECRET` (`firms/runtime-ports.ts:39-41`). The check looks only at the key (`adapters.ts:83-86`).
- Run: `config.ts`, "local, stripe key but no webhook secrets" gives `payments WORKING`.
- The PR's claim that billing, plan change and the card rail "share the one key" does not hold for whether they work.
- A restricted `rk_` key without Balance read reads Not working while payments do work (reasoned, not run).

**m3 Minor: Firm staff sign-in shows "Working" while every sign-in is refused.** The cases:
- `PLATFORM_POOL_MFA_REQUIRED=false`, where `cognito.ts:43` refuses every token;
- no `PLATFORM_COGNITO_CLIENT_ID` on a local copy, where `cognito.ts:27` is not ready;
- a pool outside ca-central-1 (settings allow any region, `settings.ts:47`; the adapter refuses it, `cognito.ts:28`). Here the check asks a ca-central-1 address for that pool id and says `region: ca-central-1`.

Run: `config.ts`, "firm MFA off" and "local firm cognito no client id" both give WORKING. `adapters.ts:61-65`: the check reads `via` and the pool id, not whether the adapter is ready.

**m4 Minor: the AI line gets both directions wrong.**
- A content failure ("No official document checklist among this combination's sources yet…", `draft-qd.ts:103`) reads **Not working** for the provider.
- `BLOCKED` ("Blocked by the AI provider's account usage limit", `sources.ts:464`), which is the real provider outage, reads **Working**.
- Run: `config.ts`, "ai content failure" and "ai blocked by usage limit". `adapters.ts:74` tests `FAILED` only, on the newest LIVE job of any kind, including steps that never called the model (`people-ai.ts:164`).

**m5 Minor: common secret shapes pass through redaction.** Run: `var/pf119-break/redact_attack.ts`. Each input below comes out unchanged:
- `password=hunter2`
- `Authorization: Basic dXNlcjpwYXNzd29yZA==`
- a short bearer token (18 characters)
- a 31-character hex token
- a short JWT
- `postgres://u:pa/ss@10.0.0.5/db` (a `/` in the password makes the address check miss, `redact.ts:3`)
- a URL-encoded email (`jane.doe%40example.com`)
- `ops@10.0.0.1`
- AWS ARNs with the account id and role name ("User: arn:aws:iam::123456789012:user/ci-deployer is not authorized…", the usual AccessDenied text for SES or S3)
- internal IPs

A zero-width character splits a key, so its tail shows (`[key hidden]​defghijklmnopqrstuv`). `redact.ts:3-6`.

**m6 Minor: the rollback leaves the 5-minute schedule behind.** `rollback.sql` drops the table and the key, but not pg-boss's `platform.integrations.check` schedule. On the isolated copy that schedule sat in `platform_jobs.schedule`. After the code is rolled back, a job is queued every 5 minutes with no worker, and the stuck-job check (`jobs/stuck-check.ts`, every minute) raises `job_stuck` for it. `prisma/migrations/20261204130000_shared__pf119_integrations/rollback.sql:4`.

**m7 Minor: overlapping runs can leave an older result on top of a newer one.** A slow success that started first is written after a newer failure. The row then reads WORKING with `last_success_at` later than `last_error_at`.
- Run: `race.ts`, "out-of-order final" gives `WORKING|HeadBucket answered 403|…`.
- The cause: `checkedAt`, `lastSuccessAt` and `lastErrorAt` are taken when the row is written, not when the check ran (`checks.ts:55`). Writes go one service at a time with no guard on the newer result.
- pg-boss runs one scheduled job per tick, so this only happens with a manual or second runner.

**n1 Nit:** `redact` strips only C0 control characters and DEL (`redact.ts:10`). C1 characters, bidi overrides (U+202E) and zero-width characters are stored and served, unlike main's `lineText` (`system-identity/guard.ts:40`). The cut at `:12` counts UTF-16 units, so it can split a character in two (main's `lineText` counts by code point, breaker m7).
**n2 Nit:** one failed upsert (for example a constraint) stops the loop, so the services after it are not written (`checks.ts:54-66`; `race.ts`, "Bad_Name" leaves `after` unwritten). An Error whose `message` getter throws makes `runAll` reject and write no rows at all (`checks.ts:46`).
**n3 Nit:** S3 and SES clients are created on every run with no request timeout (`adapters.ts:105,110`), and the Cognito `fetch` has no abort (`:113`). A probe that hangs past the 5-second limit is left running, holding a socket, each run.
**n4 Nit:** "free" is not quite true for HeadBucket: S3 bills HEAD requests. That is 288 a day, about US$0.004 a month, so the US$0 claim still holds in practice. A SES sandbox account (`productionAccess: No`) reads Working.
**n5 Nit:** the feature copies main's email rule (`features/platform-integrations.ts:16`) instead of reading the bound adapter's `.provider`, so the two can drift.

## What held
- **Who can read.** Owner, Admin and Support get 200. Auditor, Billing, Content publisher, and a member with all three of those roles get 403. A firm staff token gets 403. No session, a session without the second step, and a token in the query string get 401. Removing a member's grants after their token was issued turns 200 into 403. Every call writes an audit line (13 ALLOWED, 5 MISSING_PERMISSION).
- **Other verbs and path tricks.** POST, PUT, PATCH and DELETE on the route, `/payments` and `/run` give 404 and change nothing. OPTIONS, SEARCH and PROPFIND give 404. HEAD is guarded (401 and 403). An `x-http-method-override` header gives 404.
  - `/API/SYSTEM/INTEGRATIONS`, a trailing slash, `/../`, `/api/platform/../system/…` and query strings still reach the guard: firm 403, none 401.
  - `//`, `%69`, `;x` and sub-paths give 404.
  - The answer holds only `items` and `readOnly`.
- **Walls.** As `xr_app` with no firm, the app can insert, upsert and update. TRUNCATE and DELETE are refused. Inside a firm session an insert breaks the row policy and an update changes 0 rows. The key is seeded on exactly the three roles.
- **Upserts and checks.** 8 runs at once on an empty table finish with no P2002 error and 10 rows. A check that throws a plain object, a Symbol, a NUL or 800 characters ends as Not working, redacted and at most 300 characters. A hanging check times out and the others still run. The last success time is kept when a later check fails.
- **Cost.** US$0: no model caller and no mail port reach the checks, and the probes only read. On the isolated copy the real feature registered `*/5 * * * *`, the 12:00 UTC tick wrote 10 rows (9 Stand-in, jobs Working), and GET showed "Not checked yet" before that tick.
- **Rollback.** It runs in one transaction, removes the table and key, and the migration applies again. `prisma migrate diff` is clean.

Verdict: Changes. Major: M1 `adapters.ts:46-48`, M2 `checks.ts:72-83` + `features/platform-integrations.ts:30`. Minor: m1 `redact.ts:3-4,11`, m2 `adapters.ts:83-86`, m3 `adapters.ts:61-65`, m4 `adapters.ts:74`, m5 `redact.ts:3-6`, m6 `rollback.sql:4`, m7 `checks.ts:54-55`. Nit: n1 `redact.ts:10,12`, n2 `checks.ts:46,54-66`, n3 `adapters.ts:105-113`, n4 `adapters.ts:110`, n5 `features/platform-integrations.ts:16`.

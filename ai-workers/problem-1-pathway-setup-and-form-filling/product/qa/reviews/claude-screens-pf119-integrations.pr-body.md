Title: screens: R1.119 — PF-119 part 1: the Integrations status checks, store and read-only route (migration)

migration: 20261205115300_shared__pf119_integrations (one new table, one key seeded; additive)

**What and why.** Item R1.119 (integrations status), backlog row PF-119, part 1 of 2 (schema + runtime). SA-8-26: "A read-only Integrations status page shows each Expat Ready service's state, key facts and last error." Main has PF-23's `/api/health/ready` (database and job queue only) and no per-service status.

**What changes**
* **One check per outside service** the app reaches through a port, listed from main's adapter choosers (`integrations/adapters.ts`; survey with file:line in `screens/PF-119/plan.md`): email, file storage, firm staff sign-in, our staff sign-in, client portal sign-in, AI drafting, background jobs, payments (Stripe), e-signature, virus scanning. Each reads which adapter is bound: a fake or local one is **Stand-in on this copy**; none on a test or live server is **Not set up** with what to do; a real one asks the provider one free, read-only question (SESv2 GetAccount, S3 HeadBucket, the Cognito pool's public keys, Stripe balance retrieve) and is **Working**, or **Not working** with its error.
* **US$0:** no check makes a paid call or sends a message. The AI check never calls a model: it reads the newest live drafting job's outcome. A check's inputs hold no model caller and no mail port.
* **A check never reads Working for an adapter that refuses every call** (review I1): each reads the bound adapter's own not-ready reason from main's own rules (SES sender, Stripe's webhook and Connect secrets, the Cognito app client and two-step rule, the AI key file's presence). Only a provider-side reason turns the AI line red.
* **Out of date says so** (review I2): a row older than 15 minutes (Sample) reads Not working, "the checks have stopped", with what to do. The jobs line carries Waiting and Failed counts (SA-08 §3.2).
* **Each check has a time limit** (Sample: 5 seconds). A check that throws or hangs reads Not working, with its time and its words, redacted. A real provider's error is reduced to its name and HTTP status first (as PF-23's SES adapter); `redact.ts` then hides addresses with credentials, emails, ARNs, IP addresses, tokens, Stripe ids, paths and key shapes, on the first 600 characters only. The other checks still run.
* **Store:** `plat_system_integration`, one row per service, overwritten (no history, no graphs). A failed check keeps the last success time and the facts. No firm_id; closed to every firm session (policy `plat_system_no_firm`, as PF-4s's tables); the app's role never deletes a row.
* **Job:** `platform.integrations.check` on PF-14's runner, every 5 minutes (Sample, cron `*/5 * * * *`, UTC).
* **Route:** `GET /api/system/integrations`, read-only. Every item that is not Working carries a what-to-do line in words (SA-08 §3.2: "Each red line states what to do or who to call"). No other verb is routed (404). A service not yet checked says "Not checked yet".
* **Who may view (the row's Question 1, answered from the requirements):** SA8-D15 ("The Integrations status page is read-only for the Owner, Admin and Support") and SA-07 v2.17 Appendix A's Platform row "Integrations status page — view, read-only (SA8-D15)": Own, Adm, Sup. New key `system/integration:view`, seeded on those three roles.

**Sample readings:** the 5-second limit, the 5-minute schedule, the 15-minute age limit (SA-08 sets neither); the state words "Stand-in on this copy" and "Not checked yet".

**Found on main while listing (named, not changed here):** the SES email adapter is given no sender, so it refuses every send outside local (`messages/send/channels.ts`); BoldSign's adapter is never bound, so e-signing is the fake everywhere (`front-office/signing/handlers.ts:13`, as P-842's note says). On a test or live server this page shows e-signature as Not set up, with what to do.

**Plan** (as built): `screens/PF-119/plan.md` (survey) → schema + migration → `integrations/` (`redact.ts`, `checks.ts`, `adapters.ts`, `routes.ts`) → feature wiring and job → `tests/check_pf119_integrations.ts` → `MODULE.rows/PF-119.md`.

**Done when** (BACKLOG PF-119 part 1; each line has a pass and a fail case in `tests/check_pf119_integrations.ts`):
* a bound fake adapter reads Stand-in on this copy; a check that throws reads Not working with its time, its redacted words and a what-to-do line;
* redaction: an error holding a URL with a password, an email address and a key-shaped string shows none of them;
* US$0: the AI check makes 0 model calls, and the email check sends 0 messages (the checks' inputs hold neither; only the counted free probes are asked);
* a check that hangs past its limit reads Not working "did not answer in time", and the other checks still run;
* the last success time is kept when a later check fails;
* read-only: POST, PUT, PATCH and DELETE under `/api/system/integrations` answer 404 or 405 and change nothing;
* a staff member with the viewer key reads 200 and one without it gets 403; a firm staff token is refused by the plane wall;
* the migration applies and rolls back (the check job's schedule goes with it);
* review round 1: an adapter that is not ready never reads Working; a stale row reads Not working; provider errors keep name and status only; a run never overwrites a newer row.

Stop after 3 tries on any one failing check, then ask the tech lead.

Mutation: the SES readiness gate removed (`if (i.notReady.email) …` deleted) -> check_pf119_integrations fails "PF-119 fail (review I1, breaker M1/m2/m3): …" (exit 1)
Mutation: the age rule off (`if (false) {` for the stale branch) -> check_pf119_integrations fails "PF-119 fail (review I2, breaker M2): …" (exit 1)
Mutation: the rollback's schedule delete pointed at pgboss.schedule (not our platform_jobs) -> check_pf119_integrations fails "PF-119 pass (breaker m6): …" (exit 1)
Mutation: the spend-cap code read again on FAILED runs -> check_pf119_integrations fails "PF-119 fail (review r2 I1): …" (exit 1)
Mutation: the address redaction switched off (`one.replace(CREDENTIAL_URL, (m) => m)`) -> check_pf119_integrations fails "PF-119 fail (redaction): …" and 1 more (18/2, exit 1)

**Checks:** `check_pf119_integrations.ts` 35/0 · pf12_walls 110/0, aud3_access 67/0, pf8b_f7_data_walls 17/17, pf4s_system_signin 104/104 (its DW4 seeded-key list gains system/integration:view), pf14_jobs 95/0, pf115_registry 26/0, bypass_uses 52/0, each exit 0 · typecheck exit 0: 15 known errors on main, 0 new.

**On the demo:** no screen yet (part 2). At :4400, signed in as the Sample Platform Owner: `GET /api/system/integrations` lists every service as Stand-in on this copy (jobs Working) after the first check.

**HeadBucket (accepted by Lead 22):** one billed S3 request (under US$0.01 a month); in this part it runs with the 5-minute check job, as there is no Refresh until part 2's page.

**Deploy role:** until the deploy role holds `ses:GetAccount` and `s3:ListBucket`, the Email and File storage lines read Not working with "Permission missing on the deploy role" (AWS's 403 AccessDenied, fail case in the suite).
X-row request (P-582, for the tech lead to add to BACKLOG): grant the deploy role `ses:GetAccount` and `s3:ListBucket` on the files bucket, so those two lines can read Working.

**Not in this row:** the audit archive (Object Lock) line, and SA-08 §3.2's mailbox connection, WhatsApp and invoice-copy lines: main has no adapter for them, so no check; each is added with the item that builds its adapter.

**Cost:** US$0 (no model call; every probe is a fake in CI, and on a configured server each is a free read-only question).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PR branches on origin (none on integrations or pf119), main 4b161555b's `api/src/platform/` and `observability/health.ts` (PF-23's readiness: database and job queue only), and qa/BUGS.md. None found.

Docs read: @aws-sdk/client-sesv2@3.1161.0 GetAccountCommand (the package's own types, dist-types/commands/GetAccountCommand.d.ts and models_0.d.ts: ProductionAccessEnabled, SendingEnabled)
Docs read: @aws-sdk/client-s3@3.1161.0 HeadBucketCommand (the package's own types, dist-types/commands/HeadBucketCommand.d.ts)
Docs read: pg-boss@12.38.0 getQueues QueueResult readyCount, queuedCount (the package's own types, dist/types.d.ts)
Docs read: @smithy/types@4.19.0 HttpHandlerOptions abortSignal, and the S3 client's destroy() (the packages' own types)
Docs read: stripe@23.1.0 balance.retrieve (the package's own types, esm/resources/Balance.d.ts)

Card: `platform/MODULE.rows/PF-119.md` adds the table, entry points and test. No frozen line is touched.

No `Completes:` line: R1.119 still needs part 2 (the page in our console).

AUD-3: `IntegrationsController.list` declares `@NoFirmData`; `check_aud3_access.ts`'s exact list reads only the features it names, so it is unchanged here (PF-117's open PR edits that same line; the Lead may want it added there after both merge).

**Questions** (for the tech lead):
1. Who may view: answered from SA8-D15 and SA-07 Appendix A (Owner, Admin, Support). Recommendation: confirm.
2. The 5-second limit, 5-minute schedule and 15-minute age are Sample. Recommendation: keep until the engineer names other values.
3. Answered (Lead 22 on #4959): HeadBucket accepted; the deploy-role permissions are the X-row request below; the lines with no adapter are in "Not in this row".

**Explainer**
What changed: the server now checks each outside service it uses every 5 minutes and keeps one line per service: working, not working (with the error, secrets hidden), a stand-in on this copy, or not set up, with what to do. Our Owner, Admin and Support can read the list; nobody can change it.
Why: SA-8-26 asks for a read-only Integrations status page; part 2 shows this list in our console.
What could break: nothing for firms or clients. On a configured server the checks ask each provider one free read-only question every 5 minutes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSVqfacs5xFseUDyFi

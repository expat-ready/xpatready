# PF-119 part 1 (R1.119): the plan, before the build

Row: BACKLOG PF-119 (task spec `python3 -I product/tools/task-spec.py PF-119`). Requirement: SA-8-26, §3.2 of SA-08 v2.13. Branch `claude/screens-pf119-integrations` from origin/main 4b161555b2. Status: planned, not built.

## Who may view (the row's Question 1), answered from the requirements
SA8-D15 (SA-08 v2.13, decisions table): "The Integrations status page is read-only for the Owner, Admin and Support." SA-07 v2.17 Appendix A, Platform row "Integrations status page — view, read-only (SA8-D15)": Own ✔, Adm ✔, Sup ✔. Build: a new key `system/integrations:view`, seeded on `platform-owner`, `platform-admin`, `platform-support` (one DO block, PF-8b F7's shape, as PF-118's `system/firm:edit`). The PR still asks the tech lead to confirm (the row says so).

## The services (survey of main, 4 Dec; file:line in studio/)
| Service | Chooser | Real / stand-in | How to tell what is bound | Read-only check (US$0) |
|---|---|---|---|---|
| Email | `api/src/platform/messages/send/channels.ts:19-21` (`environment != local` and `PLATFORM_SES_REGION`) | `sesEmail` / `localEmail` | adapter `.provider` "ses" or "local" (re-run `emailAdapter(platformConfig())`) | SESv2 `GetAccount` (own client, same region). Note: `emailAdapter` passes no sender, so SES refuses every send (`ses.ts` ~:43): a check reports Not working with what to do. |
| File storage | `api/src/platform/files/choose.ts:33` (`PLATFORM_FILES` local/s3) | `S3Files` / `LocalFiles` | `boundFiles() instanceof S3Files` | `HeadBucket`; region `PLATFORM_FILES_REGION` (ca-central-1 default) |
| Firm staff sign-in | `platform/identity/service.ts:52-57` (`PLATFORM_IDENTITY`) | `CognitoIdentity` / `LocalIdentity` | `IDENTITY_PORT` `.via` | JWKS fetch (`CognitoIdentity.warm()`, free); ca-central-1 |
| Our staff sign-in | `platform/system-identity/service.ts:36-39` (`PLATFORM_SYSTEM_IDENTITY`) | `CognitoIdentity` / `SystemLocalIdentity` | `SYSTEM_IDENTITY_PORT` `.via` | as above |
| Client portal sign-in | `platform/client-identity/service.ts:32-36` | local only (Cognito: not set up stub) | `CLIENT_IDENTITY_PORT` `.via` | none: Not set up outside local |
| Payments (Stripe billing, plan change, Connect card rail) | `platform/firms/runtime-ports.ts:38-48`; `features/platform-billing-rules.ts:20-23`; `features/client-money-card.ts:43-52` | `StripeBilling` / `fakeBilling`; `StripeCardRail` / `fakeCardRail` | `BILLING_PORTS` `.billing instanceof StripeBilling`; `cardRail().rail instanceof StripeCardRail` | `balance.retrieve()` (free); mode LIVE/TEST from the key prefix |
| E-signing | `front-office/signing/handlers.ts:13` (always `fakeSigning()`; BoldSign never bound) | `boldSignSigning` / `fakeSigning` | `signingPort().provider` "FAKE" / "BOLDSIGN" | GET a list endpoint; today: Stand-in everywhere (named in the PR as a gap, P-842's note) |
| Virus scan | `features/platform-files.ts:42-51` | local `EicarOnlyScan`; no real adapter | `ScanJob` null on s3 | none: Not set up on s3 |
| Audit archive (Object Lock) | `platform/audit/write-once/s3.ts:140-146` (`PLATFORM_AUDIT_ARCHIVE_BUCKET`) | `S3AuditArchive` / null | `CLOSURE_ARCHIVE` token | `HeadBucket` |
| AI provider | `api/src/sources.ts:79` `aiLive()` (`STUDIO_AI_LIVE=approved`) | p2 runner (child process) / stub launcher | `aiLive()` | never a model call: the latest LIVE `drafting_job` row (status, finished_at, message) is the last call's outcome |
| Background jobs | `platform/jobs/platform-jobs.ts:44-46` (always pg-boss) | `PgBossJobs` | — | `PlatformJobs.ready()` + waiting/failed counts (SA-08 §3.2 "Waiting · Failed") |

Not built on main (no row): WhatsApp, mailbox connection apps, Zoom, Google, invoice copies. They are not listed (a check needs an adapter).

## Shape
* `prisma/schema/platform-integrations.prisma`: `plat_system_integration` (service pk, state, facts jsonb, last_success_at, last_error_at, last_error, checked_at); no firm_id, policy `plat_system_no_firm`; one row per service, overwritten.
* `api/src/platform/integrations/`: `checks.ts` (one check per service: `{ service, run(): Promise<{state, facts}> }`, each with a 5 s limit, Sample), `redact.ts` (URLs with credentials, emails, key-shaped strings), `store.ts` (upsert keeping `last_success_at` on failure), `routes.ts` (`GET /api/system/integrations`, `@SystemKeys("system/integrations:view") @NoFirmData`), job `platform.integrations.check` every 5 minutes (Sample, cron `*/5 * * * *`, UTC; handler then schedule in onModuleInit).
* States: Working, Not working, Stand-in on this copy, Not set up; each not Working carries a what-to-do line (SA-08 §3.2: "Each red line states what to do or who to call").
* Tests: `tests/check_pf119_integrations.ts` per the row's Done when (fake adapters, a counting fake for the AI check, a hanging check, redaction, read-only verbs, keys, plane wall, migration apply/rollback).

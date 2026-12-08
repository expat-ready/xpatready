# Production readiness review (PRR), 8 Dec 2026

**Format:** Google's *Site Reliability Engineering* book (O'Reilly, 2016), Appendix E "Launch Coordination Checklist", its ten headings in its order; each question answered for about 100 Canadian immigration firms (P-562). **Status words:** Ready · Partial · Not ready. **Evidence:** qa's capability register `qa/CAPABILITIES.md` (verdicts with run ids), the refreshed launch list `mvp-checklist-c-refresh.md` (C1–C33), the estate code `prototype/studio/deploy/cdk/`, runbooks `prototype/studio/deploy/RUNBOOK-*.md`, and `design/aws-staging-needs-2026-12-03.md`. Snapshot of `main` 471857333.

**Overall: Not ready for the first real firm's data.** Release 1 is 106 of 110 capabilities Works; the blocking gaps are operational and legal, listed at the end.

| # | SRE checklist heading | Status | Evidence and gap |
|---|---|---|---|
| 1 | **Architecture** (request flow, server types, client request types) | Ready | `c4-context.md`, `c4-container.md`: one image, one API process with the engine and jobs, PostgreSQL, S3; walls between firms by database session (R1.4 Works) |
| 2 | **Machines and datacenters** (regions, redundancy) | Partial | Staging runs in ca-central-1 (R1.1 Partial: staging green, production skipped, run 47123775939). Production estate (Multi-AZ database, 2 tasks) is written in `deploy/cdk/` but not created; first-create path is an open question (`aws-staging-needs-2026-12-03.md` §5 risk 4) |
| 3 | **Volume estimates, capacity and performance** | Not ready | STANDARDS §9 budgets exist; no load test yet. Row: **DD-5 LOAD-RESTORE** (k6 at 10× today's firms on staging) |
| 4 | **System reliability and failover** (what happens when a machine, datacenter or dependency fails) | Partial | Backups with point-in-time restore and a ca-west-1 copy; drill passed (R1.14 Works, nightly restore-drill job). Outside services fail soft: email outbox retries, jobs retry and never run twice (R1.9 Works). Production Multi-AZ not yet created; the drill on a deployed stack is DD-5 |
| 5 | **Monitoring and server management** | Partial | One logger, no personal data, alarm reaches a person, 90 days (R1.13 Works); integrations status page (R1.119 Works). Gap: named on-call people (C17) |
| 6 | **Security** (design review, audit, access) | Partial | Two-step staff sign-in (R1.5 Partial, 4 of 5 clauses); permissions deny by default (R1.6 Works); tamper-evident audit chain (R1.97 Works); secrets managed (R1.15 Works); virus scan and file-type check (R1.66, R1.67 Works). Gaps: QA-897 walls finding (R1.3 Partial); outside penetration test (C5, founder to book); security evidence row **DD-1 SEC-EVIDENCE** (gitleaks, ZAP baseline, Scorecard, headers) |
| 7 | **Automation and manual tasks** (runbooks, deploy, rollback) | Partial | `RUNBOOK-deploy.md`, `RUNBOOK-restore.md`, `RUNBOOK-secrets.md`; deploy workflow with smoke test and rollback to the last good image (C20). Four AWS behaviours "Unconfirmed" until the first production deploy (`aws-staging-needs` §5 risk 5). Production image without dev packages: **DD-3 PROD-IMAGE** |
| 8 | **Growth issues** (what breaks at 10×) | Not ready | Not measured; DD-5. Cost at scale: `cost-per-firm.md` (estimate) |
| 9 | **External dependencies** (third-party services, their failure) | Partial | Each outside service has a read-only health check (R1.119; `adapters.ts`); BoldSign and the client sign-in pool are not bound on main (fake / local stand-in); subprocessor list with locations is **PL-5 TRUST-EXTRAS** |
| 10 | **Schedule and rollout planning** | Partial | Release 1 list `MVP-CHECKLIST.md`; launch conditions in `RULES.md`; a narrow first-firm launch scope is not written (C33). Staging and production in separate AWS accounts before real data (`aws-staging-needs` §5 risk 6) |

## Blocking before the first real firm (from C1–C33, refreshed)
1. Production estate created and deployed in ca-central-1; staging and production in separate accounts (C12, C20).
2. Walls between firms fully proven: QA-897 fixed and j_3 green (C1, C2; R1.3).
3. Outside penetration test (C5) and DD-1's security evidence.
4. Load test and a restore drill on the deployed stack (C15; DD-5).
5. Named on-call and support people; a named privacy officer (C17, C19, C25).
6. Counsel's read of retainer, trust handling, terms, data location, licences and the processor agreement (C23, C24, C26; `processor-agreement-template.md`). *Unconfirmed: no counsel.*
7. The private repository switch at the gate (C11).

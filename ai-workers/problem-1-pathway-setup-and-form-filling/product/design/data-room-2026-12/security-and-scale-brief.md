# Security and scale brief, for an outside technical reviewer (SEC-5; DD-4 pack, CR-832; P-999)

**Status: skeleton, 13 Dec 2026.** Final after the SEC-1..SEC-4 reports; lines marked **Pending** fill in as they land. Read on `main` 1624c66b80. Staging only: production holds no client data (P-988). Every line below ends with its evidence (a file in this repository: bare names are in this folder, `qa/` paths under the `product/` folder; a GitHub Actions run id or PR number; or a capability row id from `qa/CAPABILITIES.md`). Legal points: *Unconfirmed: no counsel*.

## 1. Hosting
* One container image (NestJS API, React web, engine, jobs) on AWS ECS, PostgreSQL on RDS (KMS-encrypted), files in S3, all in ca-central-1 (`c4-container.md`; R1.1).
* Staging is live and passes its deploy smoke test; the production estate is written in CDK but not created (`prr.md` item 2; R1.1).
* Database backups: point-in-time restore on, with a copy in ca-west-1 (`c4-container.md`; R1.14).

## 2. Tenancy: walls between firms
* Each request's firm is set on its database session from the signed-in person only; row-level security returns nothing when no firm is set; the bypass role is used only by named jobs and every use is audited (R1.4).
* Walls held in the qa register and CI suites (R1.3; `qa/reports/2026-12-11-after-merge-6409-IJ-1.md`).
* **Live on staging (SEC-1): 9 of 9 walls held** for leads, lead timelines and people activity: firm B's staff, signed in through the real sign-in page, got 404 on firm A's records by API (reads and writes), firm B's lists held none of them, typed page addresses showed no firm A data, and firm A's records read the same after (deploy run 49071571691, smoke check 8; `qa/reviews/claude-runtime-staging-walls.pr-body.md`, #6775).
* The case wall was **not shown live**: firm A had no case on staging (same run, `WARN walls` line; `qa/reviews/claude-runtime-staging-walls.pr-body.md`).

## 3. Identity
* Staff sign in through Amazon Cognito with a required second step; wrong, expired and repeated codes refused (R1.5).
* Passkeys sign in on the real pool; R1.5 is **Partial** (4 of 5 clauses) (R1.5; `prr.md` item 6).
* Permissions deny by default (R1.6); tamper-evident audit chain (R1.97); secrets in a managed store, checked live on staging (R1.15; `qa/evidence/2026-12-06-R1.15-secrets-live-check-staging.md`).

## 4. Backups and restore (SEC-4)
* Point-in-time restore of staging's database into a new, private, encrypted instance took **12 min 16 s** against a 4-hour RTO (`../../../prototype/studio/deploy/evidence/restore-drill-2026-12-12.md`).
* Not yet checked on staging: migrate status, row counts, app health, audit chain on the restored copy, S3 version restore; owed as a later run (`../../../prototype/studio/deploy/evidence/restore-drill-2026-12-12.md` "Not yet checked"; R1.14).
* The CI restore drill passed on 21 Nov, restore 21 s (nightly run 44893988642; R1.14; `qa/evidence/2026-11-21-R1.14-drill.txt`).

## 5. Scale (SEC-3)
* Budgets: read p95 ≤ 300 ms, write p95 ≤ 600 ms, at 10x today's firms, Sample load (SA-1B-278; BACKLOG SEC-3).
* **Pending:** p95 per route. The first two staging runs measured nothing (the smoke user's firm had no Sample case; runs 48917824945, 48917925791; PR #6529, open).
* **Pending:** misses, each with a row (BACKLOG SEC-3).

## 6. Web scan (SEC-2)
* OWASP ZAP 2.17.1 baseline (passive, unauthenticated) of staging: **High 0, Medium 2, Low 5, Info 4** (run 48917211551; `zap-baseline-2026-12-12.md`).
* Both Mediums (no CSP, no anti-clickjacking) are fixed in code by DD-1a, merged (#6514); their staging re-scans are SEC-2a and SEC-2b (`zap-baseline-2026-12-12.md`; BACKLOG SEC-2a, SEC-2b).
* **Pending:** the re-scan result (run 49089724668, #6800, in progress at writing).
* Supply chain: CycloneDX SBOM and licence scan (`sbom-and-licence-scan.md`).

## 7. Known gaps, stated plainly
* **The staging deploy token can act as the AWS account administrator.** Accepted by the founder for Stage 1 only; separate AWS accounts for staging and production come before any real client data (`../../../prototype/studio/deploy/RUNBOOK-deploy.md` "Accepted risk", founder 30 Nov).
* Security headers (CSP, HSTS) are on main through DD-1a but not yet proven on staging (#6514; BACKLOG SEC-2a, SEC-2b).
* SOC 2: not started as an audit; the gap list has 25 met, 22 partly met, 14 gaps of 61 criteria (`soc2-tsc-gap-list.md`; BACKLOG PL-5).
* No load numbers yet (section 5; BACKLOG SEC-3).
* The case wall is not yet shown on staging, only in CI (section 2; R1.3).
* The ZAP scan saw only public pages; an authenticated or active scan would be a new row (`zap-baseline-2026-12-12.md` "Scope limit").
* Privacy: data map, PIA draft, processor-agreement template and breach register exist; *Unconfirmed: no counsel* (`data-map.md`, `pia-draft.md`, `processor-agreement-template.md`, `breach-register.md`).

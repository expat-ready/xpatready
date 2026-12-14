# Security and scale brief, for an outside technical reviewer (SEC-5; DD-4 pack, CR-832; P-999)

**Status: final draft, 14 Dec 2026** (skeleton 13 Dec, #6809). SEC-1, SEC-2 (with SEC-2a, SEC-2b) and SEC-4 are filled from their reports. SEC-3 is the one line still marked **Pending**: its numbers go in section 5 when the load run lands, after IJ-4, IJ-5 and STAGING-RESET-STREAMS (PR #6529). Read on `main` 246f1fa9a. Staging only: production holds no client data (P-988). Every line below ends with its evidence (a file in this repository: bare names are in this folder, `qa/` paths under the `product/` folder; a GitHub Actions run id or PR number; or a capability row id from `qa/CAPABILITIES.md`). Legal points: *Unconfirmed: no counsel*.

## 1. Hosting
* One container image (NestJS API, React web, engine, jobs) on AWS ECS, PostgreSQL on RDS (KMS-encrypted), files in S3, all in ca-central-1 (`c4-container.md`; R1.1).
* Staging is live and passes its deploy smoke test; the production estate is written in CDK but not created (`prr.md` item 2; R1.1).
* Database backups: point-in-time restore on, with a copy in ca-west-1 (`c4-container.md`; R1.14).

## 2. Tenancy: walls between firms
* Each request's firm is set on its database session from the signed-in person only; row-level security returns nothing when no firm is set; the bypass role is used only by named jobs and every use is audited (R1.4).
* Walls held in the qa register and CI suites (R1.3; `qa/reports/2026-12-11-after-merge-6409-IJ-1.md`).
* **Live on staging (SEC-1): 9 of 9 walls held** for leads, lead timelines and people activity: firm B's staff, signed in through the real sign-in page, got 404 on firm A's records by API (reads and writes), firm B's lists held none of them, typed page addresses showed no firm A data, and firm A's records read the same after (deploy run 49071571691, smoke check 8; `qa/reviews/claude-runtime-staging-walls.pr-body.md`, #6775).
* The case wall was **not shown live**: firm A had no case on staging (same run, `WARN walls` line; `qa/reviews/claude-runtime-staging-walls.pr-body.md`). On 14 Dec staging still held no released combination, so no case could be opened (deploy run 49183901277, check 6b `WARN seed`; `qa/reports/2026-12-14-capability-SEC-3.md`).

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
* Load profile: firms_today=1 sizes the load for 10 Sample firms, which gives 40 virtual staff, a 5 min ramp and 20 min steady. The test covers four routes: case list, case page and form-fill read against the read budget, and answer save against the write budget (`qa/reports/2026-12-14-capability-SEC-3.md` "What was checked"; `../../../prototype/studio/tools/load/sec3-lib.mjs` `sampleLoad`).
* Limit: all 40 virtual staff share one sign-in as the one staging smoke staff user, so the load reads **one** Sample firm's data, not 10 firms' (`../../../prototype/studio/tools/load/sec3-lib.mjs` `reportTable`; `../../../prototype/studio/tools/load/sec3.k6.js` line 8).
* No run has measured anything yet. Runs 48917824945 and 48917925791 (12 Dec) and 49073606147 (13 Dec) stopped at setup, because the smoke user's firm had no Sample case. Runs 48917824945 and 49073606147 ended with k6 exit 108 (PR #6529; BACKLOG SEC-3-SEED).
* The path to a seeded staging is on `main`: the `staging-reset` workflow (dry run by default, `main` only) and its two staging-only grants (#7014). The grants are live only once the founder deploys `xr-deploy-access` (`../../../prototype/studio/deploy/RUNBOOK-deploy.md` §1).
* On 14 Dec the founder deployed the grants, and the reset ran twice. The dry run passed its staging-only checks (run 49291479733). The real run loaded no stream: staging refuses the simulated people that the stream loader signs in as (401, by design), so staging still holds no case (run 49305975887; `../../../prototype/studio/tools/provincial-streams-load.ts` line 39; PR #6529).
* SEC-3 now waits on three rows, in order: IJ-4 (staff sign-in to the Studio, #6888), then IJ-5 (second-person rules on staff ids), then STAGING-RESET-STREAMS (the stream loader signs in as IJ-4's content staff), then a fresh reset and a staging deploy whose check 6b opens one Sample case. It is not measured by 15 Dec 05:00 IST (tech lead's ruling, PR #6529 comment 7702700167).
* **Pending:** p95 per route against both budgets, with the run id (PR #6529).
* **Pending:** misses, each with a row (BACKLOG SEC-3).

## 6. Web scan (SEC-2)
* OWASP ZAP 2.17.1 baseline (passive, unauthenticated) of staging: **High 0, Medium 2, Low 5, Info 4** (run 48917211551; `zap-baseline-2026-12-12.md`).
* Both Mediums (no CSP, no anti-clickjacking) are fixed in code by DD-1a, merged (#6514); their staging re-scans are SEC-2a and SEC-2b (`zap-baseline-2026-12-12.md`; BACKLOG SEC-2a, SEC-2b).
* Re-scan after DD-1a, 13 Dec: **FAIL-NEW 0, WARN-NEW 7, PASS 61**. Both Mediums are gone (10038 PASS: SEC-2a, #6800; 10020 PASS: SEC-2b, #6821), and so are HSTS, nosniff and X-Powered-By (10035, 10021, 10037) (run 49089724668; `zap-baseline-2026-12-12.md` "Re-scan").
* One new Medium came with the CSP: `CSP: Wildcard Directive` (10055) x 8. The scan log does not name the directive. Reading the code finds the cause: `frame-src 'self' blob: https:` (`../../../prototype/studio/api/src/platform/http/security-headers.ts:45`). This is row SEC-2c, and its fix is open (#6832; BACKLOG SEC-2c).
* SEC-2b's framing check found that the hosted web-form page gets the site-wide `frame-ancestors`, not the form's allowed sites. It is row SEC-2d (BACKLOG SEC-2d; #6821).
* Supply chain: CycloneDX SBOM and licence scan (`sbom-and-licence-scan.md`).

## 7. Known gaps, stated plainly
* **The staging deploy token can act as the AWS account administrator.** Accepted by the founder for Stage 1 only; separate AWS accounts for staging and production come before any real client data (`../../../prototype/studio/deploy/RUNBOOK-deploy.md` "Accepted risk", founder 30 Nov).
* Security headers: CSP, anti-clickjacking, HSTS and nosniff are proven on staging's public pages, by a passive scan without sign-in (run 49089724668). The CSP's wildcard `frame-src` (ZAP 10055, Medium) is still open (BACKLOG SEC-2c, #6832), and so is the web form's per-form framing (BACKLOG SEC-2d).
* SOC 2: not started as an audit; the gap list has 25 met, 22 partly met, 14 gaps of 61 criteria (`soc2-tsc-gap-list.md`; BACKLOG PL-5).
* No load numbers yet: staging needs a Sample case first (section 5; BACKLOG SEC-3; PR #6529).
* The case wall is not yet shown on staging, only in CI (section 2; R1.3).
* The ZAP scan saw only public pages; an authenticated or active scan would be a new row (`zap-baseline-2026-12-12.md` "Scope limit").
* Privacy: data map, PIA draft, processor-agreement template and breach register exist; *Unconfirmed: no counsel* (`data-map.md`, `pia-draft.md`, `processor-agreement-template.md`, `breach-register.md`).

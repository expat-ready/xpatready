# Restore drill, staging, 12 Dec 2026 (SEC-4 · PF-8rc, first cloud run)

Staging only, one time. The founder approved it as a one-time exception to P-1005/P-1006 ("yes both", typed to Founder desk 25 at 17:1x IST, 12 Dec; under US$1). It was run by Founder desk 25 in CloudShell (ca-central-1) on Lead 11's brief, following `RUNBOOK-restore.md` §3 steps 1–3, with the drill changes in that brief: single-AZ, no deletion protection, smallest instance class, deleted afterwards. **No row data, no personal data and no secret** is in this file (RUNBOOK §5).

| Field | Value |
|---|---|
| Source instance | the xr-staging stack's database (CloudFormation stack xr-staging; PostgreSQL 18.3, t4g.medium) |
| Restored instance | `xr-staging-restore-drill-20261212` (new instance; never over the source) |
| Chosen point | latest restorable time, 2026-12-12T11:30:17Z (`--use-latest-restorable-time`) |
| Start (restore issued) | 2026-12-12T11:36:37Z |
| Available | 2026-12-12T11:48:53Z |
| **Restore time (start → available)** | **12 min 16 s** |
| Restored state | available · postgres 18.3 · storage encrypted: true · the source's KMS key carried over (same key; ARN not written in this public repository, P-504) · publicly accessible: false · multi-AZ: false · db.t4g.micro |
| Teardown | deleted 2026-12-12T11:54:10Z (`delete-db-instance --skip-final-snapshot --delete-automated-backups`; a list of instances named restore-drill then printed nothing). Billed life about 18 min, 11:36:37Z to 11:54:10Z |
| Cost | about US$0.05 (db.t4g.micro and 50 GB storage for under one hour; estimate, not a billed figure) |

## What this proves, and what it does not
* **Proves:** point-in-time restore of staging's database into a **new**, private, encrypted instance works from RDS's automated backups, and how long that step takes (12 min 16 s against the 4-hour RTO of NFR5-04, for the restore step alone).
* **Not yet checked (RUNBOOK §3 step 4 and §4):** `prisma migrate status`, `migrate diff`, row counts and id checksums, the app's health on the restored copy, the audit chain (`tools/audit-chain-verify.ts`), the RPO marker rows, the S3 version restore (step 5) and the secret switch on staging (step 6). These need a one-off task in the isolated data subnets. They are owed as a later run, with no spend unless the founder approves again (P-1006).
* So C13 ("one restore drill passed") is **not** claimed by this run alone. R1.14 stays Partial until step 4's checks pass.

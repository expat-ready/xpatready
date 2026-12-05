# PF-8e cloud reads, 4 Dec 2026 (R1.1 (c), R1.13, R1.15, R1.5)

Run by the Founder desk in AWS CloudShell (ca-central-1), the founder signed in, 04:14-04:15 UTC (09:44-09:45 IST); both scripts exit 0. Package `ev-2026-12-04.tgz`, 3956 bytes, sha256 `00d749cb021b8b4b3d1c30e10c4dc6b942769630a6b45f8d741c5833f4197af1`, downloaded to the Mac on the founder's yes; `SHA256SUMS` re-checked on the Mac by Lead 15 (all OK). The outputs hold names only, never a secret value.

## What it shows
* **Stacks by region:** ca-central-1: `xr-deploy-access`, `xr-staging`, `CDKToolkit`, the database (ca-central-1a, encrypted, not public, postgres 18.3), the ECS cluster. ca-west-1 (Calgary): `xr-staging-copy` (PF-8rc's backup copy vault, by design: `deploy/cdk/lib/app.ts`; R1.14 needs it) and `CDKToolkit` with its asset bucket. No other region.
* **Buckets:** 6, of which 5 in ca-central-1 (documents, exports, imports, access logs, CDK assets) and 1 in ca-west-1 (CDK assets).
* **Lead 15 ruling on R1.1's clause:** the clause is "in Canada", and it is met. PF-8e's words "sit in `ca-central-1`" become "in Canada: service, database, files and logs in ca-central-1; the backup copy vault in ca-west-1 (PF-8rc); nothing outside Canada".
* **R1.13:** log group `/xr/staging/app` retention 90 days; 472 events in the last 10 minutes; 9 alarms, all OK.
* **R1.15:** 11 secrets in Secrets Manager under `xr/staging/`; the service reads each secret by name from the store, `PLATFORM_IDENTITY=cognito`.
* **R1.5:** three Cognito pools (staff and own-staff MFA ON with passkeys on `staging.lab.expatready.com`; clients OPTIONAL); sign-in and health answer 200 over HTTPS, HTTP redirects 301, unsigned API calls refused 401, `no-store`.
* **For qa:** the `hsts=0` column in the HTTP lines (16-p23.out) needs reading: whether the HSTS header is absent on staging's responses. Not judged here.

# qa capability R1.1 — clause 2 ("database, files and logs in Canada, read from the cloud account"), 6 Dec 2026

Run: cloud qa, Opus 5.5 medium (P-788), for Lead 35; main d5cccb8e7; live AI off, US$0, **no AWS call** (read of committed evidence only).
Source: PF-8e's committed reads (#4889), `product/reports/aws-evidence/2026-12-04/` (CloudShell ca-central-1, 4 Dec 04:14–04:15 UTC, founder signed in).

## Verdict
**Clause 2 confirmed** (data, files and logs in Canada, read from the account). **R1.1 stays Partial, no verdict (P-606)**: parts missing are the smoke's signed-in step (PF-8cs) and a production deploy.

## sha256 check (`sha256sum -c SHA256SUMS` on the files as committed on main d5cccb8e7)
```
7d0452746c860645286c77f8db43f13370dbe48a4984dc9b70734bcba2e32982  15-r11-read.sh   OK
92614b9c383391b66e04cc6219ffe4b571d32d4b2fb8c917434ab453e45232d4  16-p23.sh        OK
916e60a9e87a7f420778d768c0c0fa34116adffcad1192f73a2857888815f8ff  15-r11-read.out  OK
21c4003c6faf496fcff1735d0ff84d44111d3a75d226a2ed5649f7bc5a2245a5  16-p23.out       OK
```
4 of 4 OK. `README.md` is not in SHA256SUMS (it is the desk's summary, not an AWS answer); every claim below is read from the `.out` files, not the README.

## Every region against the clause
| What | Region in the output | In Canada | Line |
|---|---|---|---|
| Stacks xr-deploy-access, xr-staging, CDKToolkit | ca-central-1 | yes | 15-r11-read.out "== stacks in every enabled region" |
| Database `xr-staging-database…` | ca-central-1a, not public, encrypted, postgres 18.3 | yes | 15 "== RDS" |
| ECS cluster (the service) | ca-central-1 | yes | 15 stacks line; 16 cluster ARN |
| Stacks xr-staging-copy (backup copy vault, PF-8rc), CDKToolkit | ca-west-1 (Calgary) | yes | 15 stacks line |
| Buckets: documents, exports, imports, access logs, CDK assets | ca-central-1 | yes | 15 "== every S3 bucket" |
| Bucket: CDK assets | ca-west-1 | yes | same |
| Log group `/xr/staging/app` (90 days, 472 events in 10 min) | ca-central-1 (CloudShell region; same session's ECS ARN reads ca-central-1) | yes | 16 "== R1.13 log groups" |
| Secrets (11, `xr/staging/`), Cognito pools (3), KMS key, ECR repo, SES identity | in stack xr-staging = ca-central-1 | yes | 15 resource types; 16 secrets and pools |
| Any other enabled region | no stack, database or cluster | — | 15 loop prints only regions with something |

Bucket listing is account-wide (S3 is global), so "6 buckets, none outside Canada" is complete.

## Notes (no finding raised)
* **Lead 15's words "ca-west-1 holds only the backup copy vault" are not exact:** ca-west-1 also holds `CDKToolkit` and its CDK asset bucket (deploy templates and assets). Both are in Canada, so the clause holds; the wording in R1.1's note should say "the backup copy vault and CDK's asset bucket".
* **Limits of the sweep:** the all-regions loop reads CloudFormation stacks, RDS and ECS per region; log groups, secrets and Cognito were read in ca-central-1 only. A resource made outside CloudFormation in another region (e.g. a stray log group) would not show. Everything the app uses is in the xr-staging stack (ca-central-1), and the task definition reads secrets from ca-central-1's store, so qa accepts it; a per-region `logs describe-log-groups` would close it (Later, Scaffolding).
* `PLATFORM_FILES_REGION` and `PLATFORM_SES_REGION` values are not printed (names only); the buckets and the SES identity they point at are in ca-central-1.
* Staging only: a production deploy is a missing part, so the clause is confirmed for the account as it stands on 4 Dec.

## Not tested
No walk (no journey for a cloud read); the signed-in smoke (PF-8cs); production; the `hsts=0` column in 16-p23.out (R1.5's, not this clause: HSTS absent on both staging HTTPS answers — left for R1.5's scorer).

## Questions for the Lead
1. QA-877 is used twice (R1.118 on main; R1.22 on #5275's branch `claude/upbeat-dijkstra-yvvvy3`). Highest on main is QA-878, so **QA-879 is the next free number** for the R1.22 row. qa does not push to another session's branch: that branch's owner renumbers it (or the Lead says I may).
2. Clause 1 ("the app runs in ca-central-1 from PF-7's image") is also shown by the ECS ARN here, but the image digest is in deploy run 47123775939, not in these reads; left "not" for the walk that scores it.

## Suggestions
* Per-region log-group and secrets sweep in the next cloud read (*Later*, *Scaffolding*).

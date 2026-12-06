# qa capability R1.15 — Secrets in a managed store (6 Dec 2026, ~08:0x IST)

Lead 34's assignment (via the desk, 07:5x IST): score R1.15 from the founder's live run. Cloud qa, Opus 5.5 medium; no AWS call from this copy; US$0.

## Verdict: **Works** (was Partial 1/4)
Live run: `secrets-live-check.ts --stage staging`, run by the founder in CloudShell on 6 Dec at 01:50:04Z. It exited 0, with **8 of 8 PASS**. It checked commit **d5cccb8e74** (= main's head when scored), image **sha256:a320868a390b63298d65c7244aa0804557ff0a62f3df20ef453743c5def3556d**, task definition xrstagingAppTask7031B6E4:13. The output is kept word for word in `qa/evidence/2026-12-06-R1.15-secrets-live-check-staging.md`. P-339: Lead 34 rules that a run on the deployed stack counts for this platform row (it has no journey and no walk).

| # | Clause | Status | Proof |
|---|---|---|---|
| 1 | Every secret read at start from the managed store only | confirmed | S1: 12 secrets in the container, each from `xr/staging/*`, none in its environment; S3: the execution role reads exactly those 12, the task role none; S8: 13 secrets in the stack, no stray one under `xr/staging/` or `expatready/staging/`; S2: the stage key with rotation on |
| 2 | image, repository, logs and env hold none | confirmed | S4: the running image, 8 layers, Env and history hold no value; S5: `/xr/staging/app`, 14 days (219,390 events), no value; S1: env holds none; repository: push guard and pre-push green on main (5 Dec report) |
| 3 | a missing secret stops start-up naming it, never its value | confirmed (5 Dec locally; now live) | S6: task a0285188… exited 1, naming the six missing settings and showing no value |
| 4 | firms' own keys stored encrypted | confirmed | S7: the sealed-store report on the staging database finds 0 rows in either store in a non-sealed format (no plain or other row). The sealing is proved by pf24 84/84 and pf8s 39/39, twice each on 5 Dec. Read honestly: staging holds no firm key yet, so the live half proves "nothing unsealed", and the code half proves "what is stored is sealed". This is the S7 proof that qa named for this clause on 5 Dec. |

App code unchanged: main's head was d5cccb8e74 when scored, the same commit the run checked.

## Bugs
None new; none open on R1.15.

## What I could not test
I did not run the check myself (AWS is the founder's). The verdict rests on the founder's output as the desk relayed it, word for word. The tool's own redacted file `deploy/evidence/secrets-live-check-staging-*.md` stayed in CloudShell; the qa/evidence copy stands in for it.

## Suggestion
* Production gets the same live check at its first deploy (S1-S8 on `--stage production`). *Later*, *Scaffolding*.

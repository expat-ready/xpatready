# qa capability R1.15 — Secrets in a managed store (5 Dec 2026)

Mode `capability R1.15`, started by the desk for Lead 27. Cloud qa (Opus 5.5, medium). Main's head **19f1c0d39f**
(the app tree is e892863384's: 19f1c0d39f adds only `qa/human-sample.md`). US$0: no AWS call, no model call, live AI off.

## Verdict: **Partial** — 1 of 4 clauses confirmed; the other three wait on AWS (PF-8, today's window)

All three PF-8s parts are on main (part 1 sealed-store registry, part 2 the judge S1-S8 #5040, part 3 the streaming
live check #5123, merged 08:46 UTC). Everything that can be proven without the deployed stack is green, twice. What
is left is the live proof itself (P-339): no run of `secrets-live-check` on main is on GitHub (no
`deploy/evidence/secrets-live-check-*` file on main or on any branch or open PR, checked ~15:4x IST).

## Duplicate check
No open qa PR covers R1.15 (open PRs read; none names R1.15, secrets, PF-8 or evidence).

## Local half (each suite twice; each pf8s run on its own fresh scratch database, made and dropped by the run)
| Suite | Run 1 | Run 2 |
|---|---|---|
| `tests/check_pf8s_sealed_stores.ts` (registry, CHECK on a migrated DB, report, environ tripwire) | 39/39 | 39/39 |
| `tests/check_pf24_secrets.ts` (the loader: `Secret` prints its name only, refusal names settings) | 84/84 | 84/84 |
| `deploy/cdk` `node --test test/secrets-proof.test.ts` (judge S1-S8, no-value-out, live runner on the fake) | 20/20 | 20/20 |
| `deploy/cdk` `npm test` (all CDK assertion tests) | 233/233 | — |

GitHub's runners: `deploy-synth` (synth + `npm test`) green on main e892863384, run 47506380863, and on 19f1c0d39f,
run 47507061534; #5123's head b2f7c0daf7: `ci` 47494573974, `pr-suites` 47494574028, `deploy-synth` 47494573998 green.

**Real start-up probe** (the image's own start command, `tsx deploy/container-entry.mjs`, on this copy):
`PLATFORM_ENVIRONMENT=production`, one planted secret value (`PLATFORM_STRIPE_SECRET_KEY=sk_test_qaPlanted<random>`),
the rest missing. Exit **1**; stderr: `The app cannot start (PLATFORM_ENVIRONMENT=production). Missing required
settings: PLATFORM_COGNITO_USER_POOL_ID, … PLATFORM_ZOOM_CLIENT_SECRET, … PLATFORM_SECRET_BOX_KEYS,
PLATFORM_SECRET_BOX_KEY_VERSION. Values are nev[er shown]`; the planted value appears **0** times in the output.

## Clauses (qa/clauses.tsv)
| # | Clause | Status | Why |
|---|---|---|---|
| 1 | Every secret read at start from the managed store only | not | Code and synth prove it (PF-8b task definition, `taskSettingFindings`/`secretReadFindings`, judge S1/S3 on the 22 Nov recordings). The proof on the **running** service is S1 + S3 of the live check: not run on main yet |
| 2 | image, repository, logs and env hold none | not | Repository: guards + pre-push green on main. Image (S4, every layer of the running digest), log group (S5, 14 days) and task env (S1) need the deployed stack: not run |
| 3 | a missing secret stops start-up naming it, never its value | **confirmed** | App behaviour, independent of AWS: real start probe above, pf24 84/84 twice, merge-batch suites green; S6 recordings pass/fail as designed. The AWS quote (S6 live) will add the cloud line, not change the behaviour |
| 4 | firms' own keys stored encrypted | not | Locally: only `sb1.v<n>.`/`fake1.v<n>.` values pass the DB CHECK, an unsealed value fails (pf8s). On the deployed database this is S7 (`fake1` 0, other 0, versions in the ring, or "no sealed value stored yet"): not run |

## Missing parts (each one names its proof)
* **(a) S1 + S3 live** (clause 1, env of clause 2), **(b) S4 + S5 live** (image and logs of clause 2), **(c) S7 live**
  (clause 4). S2, S6 and S8 are in the same run.
* **The exact run that proves them:** on the founder's AWS session (CloudShell or the Mac), from
  `prototype/studio/deploy/cdk` on main ≥ e892863384: `node bin/secrets-live-check.ts --stage staging` → exit **0**,
  and its redacted file `deploy/evidence/secrets-live-check-staging-2026-12-05.md` committed (records PR) with the
  commit, image digest, task definition revision and every S1-S8 line PASS. qa then re-reads R1.15 from that file.
* **Waits on AWS (PF-8, today's window, 15:00 IST).** The desk is running it in the founder's CloudShell on
  e89286338 (desk note). qa did not start any paid or live run.

## Update: the live run (desk, with Lead 28's ruling)
**Ruling: R1.15 stays Partial until S7 and S8 pass on a rerun.** Run: founder's AWS CloudShell, staging, main
e89286338 (includes #5123), 2026-12-05T09:52Z, 358 s, peak 244 MB, **exit 1: 6 PASS, 3 FAIL**. Evidence word for word:
`prototype/studio/deploy/evidence/secrets-live-check-staging-2026-12-05T0952Z.md` (values withheld by design; image
sha256:a46bda9eb380…, task definition xrstagingAppTask7031B6E4:11).

| Rule | Result | Clause |
|---|---|---|
| S1 12 secrets from xr/staging/*, none in env | PASS | 1, 2 (env) |
| S2 stage key, rotation on, no Lambda; 100%/200% with rollback | PASS | — (restart path) |
| S3 execution role reads exactly the 12; task role none | PASS | 1 |
| S4 image, 8 layers, Env and history: no value | PASS | 2 (image) |
| S5 /xr/staging/app, 14 days, 155715 events (38.9 MB): no value | PASS | 2 (logs) |
| S6 one-off task exited 1 naming 6 missing settings | PASS | 3 (AWS quote) |
| S7 `msg_mailbox.credential` could not be counted (row-level security; reader may not become xr_staff_bypass) | **FAIL** | 4 |
| S8 strays `expatready/staging/PLATFORM_STRIPE_SECRET_KEY`, `…/PLATFORM_BOLDSIGN_API_KEY` | **FAIL** ×2 | — (estate hygiene) |

**Clauses now:** 1, 2, 3 confirmed (on this evidence plus the local half); 4 not (S7). **Row: Partial**, missing:
* **S7** — checker fix in the secrets-check lane (the sealed-store count must see every firm's rows without the
  bypass role being refused), then S7 PASS on a rerun.
* **S8** — founder step: delete the two 15 Nov `expatready/staging/` strays (7-day recovery window); the
  `xr/staging/` ones exist and are newer.
* **Then one rerun** of `node bin/secrets-live-check.ts --stage staging` exiting 0, its evidence committed, and a qa re-read.

## What I could not test
* The live half. I asked Lead 27 (session "Lead 27 · 5 Dec 14:45 IST") for the run's exit code and evidence file;
  the message was refused (a cloud session may not message a session on the founder's Mac without the founder's
  trust card). So this records PR carries the question instead.
* No browser walk: R1.15 has no screen and no journey (platform row). Graph and coverage not rerun (no app code
  changed since the last after-merge round; this is a single-row re-read).

## Bugs
None new (0 Blocker · 0 Critical · 0 Major · 0 Minor).

## Questions for the Lead
1. The desk's CloudShell run of `secrets-live-check --stage staging` on e89286338: exit code, and the evidence
   file? If exit 0 with S1-S8 PASS, commit the file under `deploy/evidence/` and send qa a one-line re-read
   (`/qa capability R1.15`): clauses 1, 2 and 4 then move on that file, and R1.15 can go to Works.
2. If any S-rule FAILs (S8's two `expatready/staging/*` leftovers from 22 Nov are the likeliest), name the rule:
   S8 is the founder's deletion or your written exception (row PF-8s, Q2).

## Suggestions
* *Needed for the proof, Scaffolding:* let the evidence file land by itself: a records PR from the desk's run, so
  qa reads it from GitHub rather than through a Lead message a cloud lane cannot send.
